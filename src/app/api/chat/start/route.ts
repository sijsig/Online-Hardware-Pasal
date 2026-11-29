import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { order_id, initiator_role } = body;

    if (!order_id || !initiator_role) {
      return NextResponse.json({ error: "order_id and initiator_role are required" }, { status: 400 });
    }

    if (!["customer", "vendor", "rider"].includes(initiator_role)) {
      return NextResponse.json({ error: "Invalid initiator_role" }, { status: 400 });
    }

    // Get or create conversation
    const { data, error } = await supabase.rpc("get_or_create_conversation", {
      p_order_id: order_id,
      p_initiator_role: initiator_role,
      p_initiator_id: user.id,
    });

    if (error) throw error;

    return NextResponse.json({
      success: true,
      data: { conversation_id: data },
    });
  } catch (error) {
    console.error("Start conversation API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to start conversation" },
      { status: 500 }
    );
  }
}
