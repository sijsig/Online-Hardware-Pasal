import { useEffect, useState, useRef } from 'react';
import { Alert, View, Text, TouchableOpacity, FlatList, StyleSheet, KeyboardAvoidingView, Platform, TextInput, Image } from 'react-native';
import { AppButton, Card, Notice, PageHeader, Screen } from '@/src/components/ui';
import { useAuth } from '@/src/auth/auth-provider';
import { supabase } from '@/src/lib/supabase';
import { colors, spacing, radius } from '@/src/theme';
import { useOfflineMode } from './offline-mode';

type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: 'rider' | 'customer' | 'vendor';
  sender_name: string;
  content: string;
  message_type: 'text' | 'image' | 'location' | 'system';
  metadata: Record<string, unknown>;
  created_at: string;
  read_at: string | null;
};

type Conversation = {
  id: string;
  order_id: string;
  shop_name: string;
  customer_name: string;
  last_message: string;
  last_message_time: string;
  unread_count: number;
  other_party_role: 'customer' | 'vendor';
};

export default function ChatScreen() {
  const { session } = useAuth();
  const { isOnline } = useOfflineMode();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [error, setError] = useState('');
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const flatListRef = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => {
    if (session?.user.id) loadConversations();
  }, [session]);

  const loadConversations = async () => {
    if (!session?.user.id) return;
    try {
      const { data, error: convError } = await supabase
        .from('conversations')
        .select('id,order_id,customer_id,vendor_id,last_message_at,vendors(name),customers:profiles!conversations_customer_id_fkey(full_name),messages(id,content,created_at,sender_id,sender_role,is_read)')
        .eq('rider_id', session.user.id)
        .order('last_message_at', { ascending: false, nullsFirst: false });
      
      if (convError) throw convError;
      setConversations((data ?? []).map((row: any) => {
        const messages = row.messages ?? [];
        const latest = messages.reduce((last: any, message: any) => !last || message.created_at > last.created_at ? message : last, null);
        const vendor = Array.isArray(row.vendors) ? row.vendors[0] : row.vendors;
        const customer = Array.isArray(row.customers) ? row.customers[0] : row.customers;
        return {
          id: row.id,
          order_id: row.order_id,
          shop_name: vendor?.name ?? 'Vendor',
          customer_name: customer?.full_name ?? 'Customer',
          last_message: latest?.content ?? 'Conversation started',
          last_message_time: latest?.created_at ?? row.last_message_at ?? new Date().toISOString(),
          unread_count: messages.filter((message: any) => !message.is_read && message.sender_id !== session.user.id).length,
          other_party_role: 'customer' as const,
        };
      }));
    } catch (e) {
      console.warn('Failed to load conversations:', e);
    }
  };

  const loadMessages = async (conversationId: string) => {
    setLoading(true);
    try {
      const { data, error: msgError } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });
      
      if (msgError) throw msgError;
      setMessages((data ?? []).map((message: any) => ({
        ...message,
        sender_name: message.sender_id === session?.user.id ? 'You' : message.sender_role[0].toUpperCase() + message.sender_role.slice(1),
      })) as ChatMessage[]);
      await supabase.rpc('mark_messages_read', { p_conversation_id: conversationId });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !activeConversation || !session?.user.id) return;
    if (!isOnline) {
      Alert.alert('Offline', 'Connect to the internet to send a message.');
      return;
    }

    const message = newMessage.trim();
    setNewMessage('');
    setSending(true);
    setError('');

    let optimisticId = '';
    try {
      const newMsg: ChatMessage = {
        id: `temp-${Date.now()}`,
        conversation_id: activeConversation.id,
        sender_id: session.user.id,
        sender_role: 'rider',
        sender_name: 'You',
        content: message,
        message_type: 'text',
        metadata: {},
        created_at: new Date().toISOString(),
        read_at: null,
      };

      optimisticId = newMsg.id;
      setMessages((prev) => [...prev, newMsg]);
      scrollToBottom();

      const { error } = await supabase.rpc('send_message', {
        p_conversation_id: activeConversation.id,
        p_content: message,
        p_message_type: 'text',
        p_metadata: {},
      });

      if (error) throw error;
      await loadMessages(activeConversation.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to send message');
      // Remove optimistic message on error
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
    } finally {
      setSending(false);
    }
  };

  const scrollToBottom = () => {
    flatListRef.current?.scrollToEnd({ animated: true });
  };

  const selectConversation = (conversation: Conversation) => {
    setActiveConversation(conversation);
    loadMessages(conversation.id);
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  if (!session) {
    return (
      <Screen>
        <PageHeader title="Chat" subtitle="Sign in to message customers and vendors" />
        <AppButton title="Sign in" onPress={() => {}} />
      </Screen>
    );
  }

  // If we have an active conversation, show the chat view
  if (activeConversation) {
    return (
      <Screen>
        <PageHeader
          eyebrow="Chat"
          title={activeConversation.shop_name || activeConversation.customer_name}
          subtitle={`${activeConversation.unread_count > 0 ? `${activeConversation.unread_count} unread · ` : ''}${formatTime(activeConversation.last_message_time)}`}
        />

        {!isOnline && (
          <Notice tone="info" style={{ marginBottom: spacing.sm }}>
            ⚠️ Offline - messages will sync when online
          </Notice>
        )}

        {error ? <Notice tone="error">{error}</Notice> : null}

        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <MessageBubble message={item} isOwn={item.sender_id === session.user.id} />
          )}
          onContentSizeChange={scrollToBottom}
          contentContainerStyle={{ paddingBottom: 100 }}
          inverted={false}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.inputContainer}
          keyboardVerticalOffset={0}
        >
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={newMessage}
              onChangeText={setNewMessage}
              placeholder="Type a message..."
              onSubmitEditing={sendMessage}
              multiline
              maxLength={1000}
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                sending || !newMessage.trim() ? styles.sendButtonDisabled : {},
              ]}
              onPress={sendMessage}
              disabled={sending || !newMessage.trim()}
            >
              <Text style={styles.sendButtonText}>Send</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Screen>
    );
  }

  // Show conversations list
  return (
    <Screen>
      <PageHeader
        eyebrow="Messages"
        title="Chat"
        subtitle="Conversations with customers and vendors"
      />

      {!isOnline && (
        <Notice tone="info" style={{ marginBottom: spacing.sm }}>
          ⚠️ Offline - messages will sync when online
        </Notice>
      )}

      {conversations.length === 0 ? (
        <Card>
          <Text style={{ color: colors.muted, textAlign: 'center', paddingVertical: spacing.xl }}>
            No conversations yet. Start a delivery to chat with customers and vendors.
          </Text>
        </Card>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ConversationItem
              conversation={item}
              onPress={() => selectConversation(item)}
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </Screen>
  );
}

function ConversationItem({ conversation, onPress }: { conversation: Conversation; onPress: () => void }) {
  const isCustomer = conversation.other_party_role === 'customer';
  
  return (
    <TouchableOpacity style={styles.conversationItem} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{isCustomer ? '👤' : '🏪'}</Text>
      </View>
      <View style={styles.conversationContent} flex={1}>
        <View style={styles.conversationHeader}>
          <Text style={styles.conversationName}>
            {isCustomer ? conversation.customer_name : conversation.shop_name}
          </Text>
          <Text style={styles.conversationTime}>{formatTime(conversation.last_message_time)}</Text>
        </View>
        <View style={styles.conversationPreview}>
          <Text style={styles.conversationPreviewText} numberOfLines={1}>
            {conversation.last_message}
          </Text>
          {conversation.unread_count > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>{conversation.unread_count}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

function MessageBubble({ message, isOwn }: { message: ChatMessage; isOwn: boolean }) {
  return (
    <View style={[styles.messageContainer, isOwn ? styles.messageOwn : styles.messageOther]}>
      {!isOwn && (
        <View style={styles.senderName}>
          <Text style={styles.senderNameText}>{message.sender_name}</Text>
        </View>
      )}
      <View style={[styles.bubble, isOwn ? styles.bubbleOwn : styles.bubbleOther]}>
        {message.message_type === 'image' && message.metadata.image_uri ? (
          <Image source={{ uri: message.metadata.image_uri as string }} style={styles.messageImage} />
        ) : (
          <Text style={[styles.messageText, isOwn ? styles.messageTextOwn : styles.messageTextOther]}>
            {message.content}
          </Text>
        )}
        <Text style={[styles.messageTime, isOwn ? styles.messageTimeOwn : styles.messageTimeOther]}>
          {formatTime(message.created_at)}
          {isOwn && message.read_at && ' ✓✓'}
        </Text>
      </View>
    </View>
  );
}

function formatTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const styles = StyleSheet.create({
  inputContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: spacing.sm,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    backgroundColor: colors.canvas,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  input: {
    flex: 1,
    color: colors.ink,
    fontSize: 14,
    maxHeight: 100,
    paddingVertical: spacing.xs,
  },
  sendButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.green,
    borderRadius: radius.full,
  },
  sendButtonDisabled: {
    backgroundColor: colors.line,
  },
  sendButtonText: {
    color: colors.white,
    fontWeight: '800',
    fontSize: 13,
  },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.greenSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 20,
  },
  conversationContent: {
    flex: 1,
    minWidth: 0,
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  conversationName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.ink,
  },
  conversationTime: {
    fontSize: 11,
    color: colors.muted,
  },
  conversationPreview: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  conversationPreviewText: {
    fontSize: 13,
    color: colors.muted,
    flex: 1,
  },
  unreadBadge: {
    backgroundColor: colors.green,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: spacing.sm,
  },
  unreadBadgeText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '800',
  },
  separator: {
    height: 1,
    backgroundColor: colors.line,
    marginLeft: 68,
  },
  messageContainer: {
    flexDirection: 'column',
    maxWidth: '85%',
    marginVertical: 4,
  },
  messageOwn: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  messageOther: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  senderName: {
    marginBottom: 2,
    marginLeft: 4,
  },
  senderNameText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
  },
  bubble: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  bubbleOwn: {
    backgroundColor: colors.green,
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  messageTextOwn: { color: colors.white },
  messageTextOther: { color: colors.ink },
  messageImage: {
    width: 200,
    height: 200,
    borderRadius: radius.md,
  },
  messageTime: {
    fontSize: 10,
    marginTop: 4,
    textAlign: 'right',
  },
  messageTimeOwn: { color: 'rgba(255,255,255,0.7)' },
  messageTimeOther: { color: colors.muted },
});
