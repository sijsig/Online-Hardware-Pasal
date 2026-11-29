import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("conversations")
      .select(`
        *,
        orders (
          id,
          vendors (name),
          customers:profiles!orders_customer_id_fkey (full_name)
        ),
        messages:messages!conversation_id (
          id,
          content,
          sender_role,
          created_at,
          is_read,
          sender_id
        )
      `)
      .or(`customer_id.eq.${user.id},vendor_id.in.(${user.id}),rider_id.eq.${user.id}`)
      .order("last_message_at", { ascending: false, nullsLast: true });

    if (error) throw error;

    // Transform data to include last message and unread count
    const conversations = (data || []).map((conv: any) => {
      const messages = conv.messages || [];
      const lastMessage = messages[messages.length - 1];
      const unreadCount = messages.filter((m: any) => !m.is_read && m.sender_id !== user.id).length;

      return {
        id: conv.id,
        order_id: conv.order_id,
        order: conv.orders,
        status: conv.status,
        last_message_at: conv.last_message_at,
        last_message: lastMessage ? {
          content: lastMessage.content,
          sender_role: lastMessage.sender_role,
          created_at: lastMessage.created_at,
        } : null,
        unread_count: unreadCount,
        created_at: conv.created_at,
      };
    });

    return NextResponse.json({ success: true, data: conversations });
  } catch (error) {
    console.error("Conversations API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch conversations" },
      { status: 500 }
    );
  }
}
