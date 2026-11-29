import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { id } = await params;
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify user is participant in conversation
    const { data: conversation, error: convError } = await supabase
      .from("conversations")
      .select("id, customer_id, vendor_id, rider_id")
      .eq("id", id)
      .maybeSingle();

    if (convError) throw convError;
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const isParticipant = 
      conversation.customer_id === user.id ||
      conversation.vendor_id === user.id ||
      conversation.rider_id === user.id;

    if (!isParticipant) {
      return NextResponse.json({ error: "Not a participant" }, { status: 403 });
    }

    // Get messages
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "50");
    const before = searchParams.get("before");

    let query = supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", id)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (before) {
      query = query.lt("created_at", before);
    }

    const { data, error } = await query;
    if (error) throw error;

    // Mark messages as read
    await supabase.rpc("mark_messages_read", { p_conversation_id: id });

    return NextResponse.json({
      success: true,
      data: (data || []).reverse(), // Return in chronological order
    });
  } catch (error) {
    console.error("Messages API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch messages" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { id } = await params;
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { content, message_type = "text", metadata = {} } = body;

    if (!content || !content.trim()) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
    }

    // Verify user is participant
    const { data: conversation, error: convError } = await supabase
      .from("conversations")
      .select("id, customer_id, vendor_id, rider_id")
      .eq("id", id)
      .maybeSingle();

    if (convError) throw convError;
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const isParticipant = 
      conversation.customer_id === user.id ||
      conversation.vendor_id === user.id ||
      conversation.rider_id === user.id;

    if (!isParticipant) {
      return NextResponse.json({ error: "Not a participant" }, { status: 403 });
    }

    // Send message
    const { data, error } = await supabase.rpc("send_message", {
      p_conversation_id: id,
      p_content: content.trim(),
      p_message_type: message_type,
      p_metadata: metadata,
    });

    if (error) throw error;

    return NextResponse.json({
      success: true,
      data: { message_id: data },
    });
  } catch (error) {
    console.error("Send message API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to send message" },
      { status: 500 }
    );
  }
}
