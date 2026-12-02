import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  
  if (profile?.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const isExport = searchParams.get("export") === "true";
  const status = searchParams.get("status");
  const orderStatuses = [
    "pending", "confirmed", "preparing", "ready_for_pickup", "picked_up",
    "out_for_delivery", "delivered", "cancelled", "rejected",
  ] as const;
  const statusFilter = orderStatuses.find((candidate) => candidate === status);
  const shop = searchParams.get("shop");

  try {
    let query = supabase
      .from("orders")
      .select("id, customer_id, vendor_id, total, subtotal, delivery_fee, commission_rate_snapshot, status, payment_method, payment_status, delivery_address_snapshot, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (statusFilter) {
      query = query.eq("status", statusFilter);
    }
    if (shop) {
      query = query.eq("vendor_id", shop);
    }

    if (!isExport) {
      query = query.limit(100);
    }

    const { data } = await query;
    return NextResponse.json({ data: data || [] });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch data" }, { status: 500 });
  }
}
