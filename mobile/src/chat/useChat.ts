import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/src/lib/supabase';

export type Conversation = {
  id: string;
  order_id: string;
  customer_id: string;
  vendor_id: string;
  rider_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  last_message_at: string | null;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: 'customer' | 'vendor' | 'rider';
  content: string;
  message_type: 'text' | 'image' | 'location' | 'system';
  metadata: Record<string, any>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
};

export type ChatParticipant = {
  id: string;
  name: string;
  role: 'customer' | 'vendor' | 'rider';
  avatar?: string;
};

/**
 * Hook for managing chat conversations
 */
export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadConversations();
  }, []);

  async function loadConversations() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .order('last_message_at', { ascending: false, nullsFirst: false });

      if (error) throw error;
      setConversations(data as Conversation[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load conversations');
    } finally {
      setLoading(false);
    }
  }

  return { conversations, loading, error, refetch: loadConversations };
}

/**
 * Hook for managing messages in a conversation
 */
export function useMessages(conversationId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!conversationId) { setMessages([]); return; }
    loadMessages();
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase
      .channel(`chat-${conversationId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const newMessage = payload.new as Message;
          setMessages(prev => [...prev, newMessage]);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const updatedMessage = payload.new as Message;
          setMessages(prev => prev.map(m => m.id === updatedMessage.id ? updatedMessage : m));
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [conversationId]);

  async function loadMessages() {
    if (!conversationId) return;
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setMessages(data as Message[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  }

  async function sendMessage(content: string, messageType: Message['message_type'] = 'text', metadata: Record<string, any> = {}) {
    if (!conversationId || !content.trim()) return;

    setSending(true);
    setError('');
    try {
      const { data, error } = await supabase.rpc('send_message', {
        p_conversation_id: conversationId,
        p_content: content.trim(),
        p_message_type: messageType,
        p_metadata: metadata,
      });

      if (error) throw error;
      // Message will appear via real-time subscription
      return data as string;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to send message');
      throw e;
    } finally {
      setSending(false);
    }
  }

  async function markAsRead() {
    if (!conversationId) return;
    try {
      await supabase.rpc('mark_messages_read', { p_conversation_id: conversationId });
    } catch (e) {
      console.warn('Failed to mark messages as read:', e);
    }
  }

  return { messages, loading, sending, error, sendMessage, markAsRead, refetch: loadMessages };
}

/**
 * Hook for creating/getting conversation for an order
 */
export async function getOrCreateConversation(
  orderId: string,
  initiatorRole: 'customer' | 'vendor' | 'rider'
): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to open this conversation.');
  const { data, error } = await supabase.rpc('get_or_create_conversation', {
    p_order_id: orderId,
    p_initiator_role: initiatorRole,
    p_initiator_id: user.id,
  });

  if (error) throw error;
  return data as string;
}

/**
 * Get unread message count
 */
export async function getUnreadCount(): Promise<number> {
  const { data, error } = await supabase.rpc('get_unread_message_count');
  if (error) throw error;
  return data as number;
}

export default {
  useConversations,
  useMessages,
  getOrCreateConversation,
  getUnreadCount,
};
