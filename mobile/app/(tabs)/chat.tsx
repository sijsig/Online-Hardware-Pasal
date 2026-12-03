import { useCallback, useState } from 'react';
import { Text, View, TouchableOpacity, FlatList } from 'react-native';
import { Link, router, useFocusEffect } from 'expo-router';
import { AppButton, Card, EmptyState, PageHeader, Screen } from '@/src/components/ui';
import { useAuth } from '@/src/auth/auth-provider';
import { useConversations, getUnreadCount, type Conversation } from '@/src/chat/useChat';
import { supabase } from '@/src/lib/supabase';
import { colors, spacing } from '@/src/theme';

export default function ChatListScreen() {
  const { session } = useAuth();
  const { conversations, loading, error, refetch } = useConversations();
  const [unreadCount, setUnreadCount] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!session) return;
    void refetch();
    void loadUnreadCount();
  }, [session, refetch]));

  async function loadUnreadCount() {
    try {
      const count = await getUnreadCount();
      setUnreadCount(count);
    } catch (e) {
      console.warn('Failed to load unread count:', e);
    }
  }

  async function getConversationDetails(conversation: Conversation) {
    const { data: order } = await supabase
      .from('orders')
      .select('id, vendors(name)')
      .eq('id', conversation.order_id)
      .maybeSingle();
    return order;
  }

  const renderItem = ({ item }: { item: Conversation }) => (
    <TouchableOpacity
      onPress={() => {
        router.push(`/order/${item.order_id}`);
        // Or navigate to a dedicated chat screen with conversation context
      }}
      style={{ padding: 0 }}
    >
      <Card style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 20 }}>📦</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontWeight: '800', color: colors.ink, fontSize: 15 }}>Order #{item.order_id.slice(0, 8).toUpperCase()}</Text>
            <Text style={{ fontSize: 11, color: colors.muted }}>{new Date(item.last_message_at || item.created_at).toLocaleTimeString()}</Text>
          </View>
          <Text style={{ color: colors.muted, fontSize: 12 }}>Tap to open order chat</Text>
        </View>
      </Card>
    </TouchableOpacity>
  );

  if (!session) {
    return (
      <Screen>
        <PageHeader title="Messages" subtitle="Sign in to view your conversations" />
        <AppButton title="Sign in" onPress={() => router.push('/login')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader 
        title="Messages" 
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : `${conversations.length} conversation${conversations.length !== 1 ? 's' : ''}`}
      />
      
      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: colors.muted }}>Loading conversations...</Text>
        </View>
      ) : error ? (
        <EmptyState 
          title="Could not load messages" 
          detail={error}
          action={<AppButton title="Retry" onPress={refetch} />}
        />
      ) : conversations.length === 0 ? (
        <EmptyState 
          title="No conversations yet" 
          detail="Your order chats will appear here"
          action={<Link href="/(tabs)/search" asChild><AppButton title="Find hardware" onPress={() => router.push('/(tabs)/search')} /></Link>}
        />
      ) : (
        <FlatList
          data={conversations}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingVertical: spacing.md }}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </Screen>
  );
}
