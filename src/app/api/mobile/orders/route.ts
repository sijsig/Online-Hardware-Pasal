import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }
    
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const orderStatuses = [
      "pending", "confirmed", "preparing", "ready_for_pickup", "picked_up",
      "out_for_delivery", "delivered", "cancelled", "rejected",
    ] as const;
    const statusFilter = orderStatuses.find((candidate) => candidate === status);
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = parseInt(searchParams.get("offset") || "0");
    
    let query = supabase
      .from("orders")
      .select(`
        id, status, subtotal, delivery_fee, discount, total,
        payment_method, payment_status, delivery_address_snapshot,
        created_at, updated_at,
        vendors (id, name, slug, phone, address_line, city, district),
        order_items (
          id, quantity, unit_price_snapshot, line_total, product_name_snapshot, unit_snapshot,
          vendor_products (product_id, products (id, name, brand, model, unit))
        ),
        delivery_assignments (
          id, rider_id, status, offered_at, accepted_at, picked_up_at, delivered_at,
          riders (user_id, vehicle_type, profiles (full_name, phone))
        ),
        order_status_history (id, from_status, to_status, note, created_at)
      `)
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    
    if (statusFilter) {
      query = query.eq("status", statusFilter);
    }
    
    const { data: orders, error } = await query;
    
    if (error) throw error;
    
    return NextResponse.json({
      success: true,
      data: orders || [],
      pagination: { limit, offset, hasMore: (orders || []).length === limit },
    });
  } catch (error) {
    console.error("Orders GET error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch orders" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }
    
    const body = await request.json();
    const { items, address_id, payment_method } = body;
    
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Cart is empty" },
        { status: 400 }
      );
    }
    
    if (!address_id) {
      return NextResponse.json(
        { success: false, error: "Delivery address required" },
        { status: 400 }
      );
    }
    
    const allowedPaymentMethods = ["cash_on_delivery", "esewa", "khalti"] as const;
    const selectedPaymentMethod = payment_method ?? "cash_on_delivery";
    if (!allowedPaymentMethods.includes(selectedPaymentMethod)) {
      return NextResponse.json({ success: false, error: "Unsupported payment method" }, { status: 400 });
    }

    // The database RPC remains the authority for pricing, stock, fees and address ownership.
    const { data: cart, error: cartError } = await supabase
      .from("carts")
      .select(`
        id,
        cart_items (vendor_product_id, quantity, vendor_products!inner (vendor_id))
      `)
      .eq("user_id", user.id)
      .maybeSingle();

    if (cartError) throw cartError;

    const cartItems = (cart?.cart_items ?? []) as Array<{
      vendor_product_id: string;
      quantity: number;
      vendor_products: { vendor_id: string } | { vendor_id: string }[];
    }>;
    if (!cart || cartItems.length === 0) {
      return NextResponse.json(
        { success: false, error: "Cart is empty" },
        { status: 400 }
      );
    }
    
    const vendorIds = new Set(cartItems.map((item) => {
      const listing = Array.isArray(item.vendor_products) ? item.vendor_products[0] : item.vendor_products;
      return listing?.vendor_id;
    }).filter((id): id is string => Boolean(id)));
    if (vendorIds.size !== 1 || cartItems.some((item) => !item.vendor_products)) {
      return NextResponse.json(
        { success: false, error: "Checkout supports items from one vendor at a time" },
        { status: 422 }
      );
    }

    const vendorId = [...vendorIds][0];
    const { data: orderId, error: orderError } = await supabase.rpc("create_order", {
      p_vendor_id: vendorId,
      p_address_id: address_id,
      p_items: cartItems.map(({ vendor_product_id, quantity }) => ({ vendor_product_id, quantity })),
      p_payment_method: selectedPaymentMethod,
    });
    if (orderError) throw orderError;

    const { error: clearError } = await supabase.from("cart_items").delete().eq("cart_id", cart.id);
    if (clearError) console.error("Order created, but cart cleanup failed:", clearError.message);
    
    return NextResponse.json({
      success: true,
      data: { orders: [{ id: orderId, vendor_id: vendorId }] },
    });
  } catch (error) {
    console.error("Orders POST error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create order" },
      { status: 500 }
    );
  }
}
