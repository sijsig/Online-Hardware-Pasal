import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }
    
    const { id } = await params;
    
    const { data: order, error } = await supabase
      .from("orders")
      .select(`
        id, status, subtotal, delivery_fee, discount, total,
        payment_method, payment_status, delivery_address_snapshot,
        created_at, updated_at,
        vendors (id, name, slug, phone, address_line, city, district, estimated_delivery_minutes),
        order_items (
          id, quantity, unit_price_snapshot, line_total, product_name_snapshot, unit_snapshot,
          vendor_products (product_id, products (id, name, brand, model, unit))
        ),
        delivery_assignments (
          id, rider_id, status, offered_at, accepted_at, picked_up_at, delivered_at,
          riders (user_id, vehicle_type, current_location, profiles (full_name, phone))
        ),
        order_status_history (id, from_status, to_status, note, created_at)
      `)
      .eq("id", id)
      .eq("customer_id", user.id)
      .single();
    
    if (error) {
      if (error.code === "PGRST116") {
        return NextResponse.json(
          { success: false, error: "Order not found" },
          { status: 404 }
        );
      }
      throw error;
    }
    
    const vendor = Array.isArray(order.vendors) ? order.vendors[0] : order.vendors;
    const estimatedDelivery = vendor?.estimated_delivery_minutes ?? 45;
    
    return NextResponse.json({
      success: true,
      data: {
        ...order,
        estimatedDelivery,
      },
    });
  } catch (error) {
    console.error("Order detail error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch order" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }
    
    const { id } = await params;
    const body = await request.json();
    const { action } = body;
    
    // Verify order belongs to user
    const { data: order } = await supabase
      .from("orders")
      .select("id, status")
      .eq("id", id)
      .eq("customer_id", user.id)
      .single();
    
    if (!order) {
      return NextResponse.json(
        { success: false, error: "Order not found" },
        { status: 404 }
      );
    }
    
    if (action === "cancel") {
      if (order.status !== "pending") {
        return NextResponse.json(
          { success: false, error: "Order cannot be cancelled" },
          { status: 400 }
        );
      }
      
      const { error } = await supabase.rpc("cancel_pending_order", {
        p_order_id: id,
        p_note: "Cancelled by customer",
      });
      if (error) throw error;
      
      return NextResponse.json({ success: true });
    }
    
    if (action === "confirm_delivery") {
      return NextResponse.json(
        { success: false, error: "Delivery completion is recorded by the assigned rider." },
        { status: 403 }
      );
    }
    
    return NextResponse.json(
      { success: false, error: "Invalid action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Order PATCH error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update order" },
      { status: 500 }
    );
  }
}
