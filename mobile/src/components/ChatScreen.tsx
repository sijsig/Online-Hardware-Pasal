import { useEffect, useState, useRef, useCallback } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Text, View, FlatList, TouchableOpacity, Image } from 'react-native';
import { Link, router, useFocusEffect } from 'expo-router';
import { AppButton, Field, Notice, PageHeader, Screen } from '@/src/components/ui';
import { useAuth } from '@/src/auth/auth-provider';
import { useMessages, useConversations, getOrCreateConversation, type Message, type Conversation } from '@/src/chat/useChat';
import { supabase } from '@/src/lib/supabase';
import { colors, spacing } from '@/src/theme';

interface ChatScreenProps {
  orderId: string;
  initiatorRole: 'customer' | 'vendor' | 'rider';
  otherParticipantName?: string;
}

export function ChatScreen({ orderId, initiatorRole, otherParticipantName }: ChatScreenProps) {
  const { session, profile } = useAuth();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [showEmpty, setShowEmpty] = useState(false);
  const flatListRef = useRef<FlatList<Message>>(null);
  const keyboardVisible = useRef(false);

  const { messages, loading, sending, sendMessage, markAsRead } = useMessages(conversationId);

  // Initialize conversation
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const cid = await getOrCreateConversation(orderId, initiatorRole);
        if (active) setConversationId(cid);
      } catch (e) {
        console.error('Failed to create conversation:', e);
      }
    }
    init();
    return () => { active = false; };
  }, [orderId, initiatorRole]);

  // Mark as read when messages load
  useEffect(() => {
    if (conversationId && messages.length > 0) {
      markAsRead();
    }
  }, [conversationId, messages.length]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (messages.length > 0) {
      flatListRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages.length]);

  const handleSend = useCallback(async () => {
    if (!newMessage.trim() || sending) return;
    const text = newMessage.trim();
    setNewMessage('');
    try {
      await sendMessage(text);
    } catch (e) {
      setNewMessage(text); // Restore on error
    }
  }, [newMessage, sending, sendMessage]);

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const isOwnMessage = (msg: Message) => msg.sender_id === session?.user.id;

  const renderMessage = useCallback(({ item }: { item: Message }) => {
    const own = isOwnMessage(item);
    return (
      <View style={{ 
        flex: 1, 
        alignItems: own ? 'flex-end' : 'flex-start',
        marginVertical: 4,
        paddingHorizontal: spacing.md,
      }}>
        {!own && (
          <Text style={{ fontSize: 11, color: colors.muted, marginBottom: 2, marginLeft: 8 }}>
            {item.sender_role === 'vendor' ? '🏪' : item.sender_role === 'rider' ? '🛵' : '👤'} 
            {item.sender_role}
          </Text>
        )}
        <View style={{
          maxWidth: '80%',
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: 18,
          backgroundColor: own ? colors.green : colors.line,
        }}>
          <Text style={{ 
            color: own ? colors.white : colors.ink,
            fontSize: 15,
            lineHeight: 21,
          }}>
            {item.content}
          </Text>
        </View>
        <Text style={{ 
          fontSize: 10, 
          color: colors.muted, 
          marginTop: 2,
          marginHorizontal: own ? 0 : 8,
          textAlign: own ? 'right' : 'left',
        }}>
          {formatTime(item.created_at)}
          {own && item.is_read && ' ✓✓'}
        </Text>
      </View>
    );
  }, [session?.user.id]);

  if (!session) {
    return (
      <Screen>
        <PageHeader title="Chat" subtitle="Sign in to view messages" />
        <AppButton title="Sign in" onPress={() => router.push('/login')} />
      </Screen>
    );
  }

  if (!conversationId) {
    return (
      <Screen>
        <PageHeader title="Chat" subtitle={otherParticipantName || 'Loading...'} />
        <Notice>Starting conversation...</Notice>
      </Screen>
    );
  }

  return (
    <Screen style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <PageHeader 
        title={otherParticipantName || 'Chat'} 
        subtitle={messages.length === 0 ? 'Start the conversation' : `${messages.length} message${messages.length !== 1 ? 's' : ''}`}
      />

      <View style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {messages.length === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl }}>
            <Text style={{ color: colors.muted, fontSize: 16 }}>No messages yet</Text>
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 4 }}>
              Say hello to {otherParticipantName || 'them'}
            </Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingVertical: spacing.md, paddingBottom: 100 }}
            inverted
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {/* Typing indicator */}
        {keyboardVisible.current && messages.length > 0 && (
          <View style={{ paddingHorizontal: spacing.md, paddingBottom: 4 }}>
            <Text style={{ fontSize: 11, color: colors.muted, textAlign: 'right' }}>
              Type a message...
            </Text>
          </View>
        )}
      </View>

      {/* Input */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 0, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line }}
        keyboardVerticalOffset={0}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: 8 }}>
          <Field
            label="Message"
            value={newMessage}
            onChangeText={setNewMessage}
            placeholder="Type a message..."
            multiline={false}
            style={{ flex: 1, backgroundColor: colors.line, borderRadius: 24, paddingHorizontal: 16 }}
            onFocus={() => { keyboardVisible.current = true; }}
            onBlur={() => { keyboardVisible.current = false; }}
          />
          <TouchableOpacity
            onPress={handleSend}
            disabled={!newMessage.trim() || sending}
            style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: newMessage.trim() ? colors.green : colors.muted,
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Text style={{ color: colors.white, fontSize: 18 }}>➤</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export default ChatScreen;
