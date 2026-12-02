import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const SHOP_FIELDS = `
  id, name, slug, description, phone, address_line, city,
  district, province, location, delivery_radius_meters,
  base_delivery_fee, estimated_delivery_minutes,
  commission_rate, status, created_at
`;

interface NearbyVendorMatch {
  vendor_id: string;
  distance_meters: number;
  delivery_fee: number;
  estimated_delivery_minutes: number;
}

function positiveInt(value: string | null, fallback: number, max: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const lat = Number.parseFloat(searchParams.get("lat") ?? "");
    const lng = Number.parseFloat(searchParams.get("lng") ?? "");
    const radius = positiveInt(searchParams.get("radius"), 10_000, 100_000);
    const limit = positiveInt(searchParams.get("limit"), 10, 100);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const { data, error } = await supabase
        .from("vendors")
        .select(SHOP_FIELDS)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return NextResponse.json({ success: true, data: data ?? [] });
    }

    const { data: nearby, error: nearbyError } = await supabase.rpc("search_nearby_vendors", {
      p_latitude: lat,
      p_longitude: lng,
      p_radius_meters: radius,
      p_limit: limit,
    });

    if (nearbyError) {
      console.error("search_nearby_vendors error:", nearbyError);
      const { data, error } = await supabase
        .from("vendors")
        .select(SHOP_FIELDS)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return NextResponse.json({ success: true, data: data ?? [] });
    }

    const matches = (nearby ?? []) as unknown as NearbyVendorMatch[];
    const vendorIds = matches.map((shop) => shop.vendor_id);
    if (vendorIds.length === 0) return NextResponse.json({ success: true, data: [] });

    const { data: vendors, error: vendorsError } = await supabase
      .from("vendors")
      .select(SHOP_FIELDS)
      .in("id", vendorIds)
      .eq("status", "active");
    if (vendorsError) throw vendorsError;

    const vendorById = new Map((vendors ?? []).map((vendor) => [vendor.id, vendor]));
    const data = matches.flatMap((match) => {
      const vendor = vendorById.get(match.vendor_id);
      return vendor ? [{
        ...vendor,
        distance_meters: match.distance_meters,
        delivery_fee: match.delivery_fee,
        estimated_delivery_minutes: match.estimated_delivery_minutes,
      }] : [];
    });

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Shops API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch shops" },
      { status: 500 }
    );
  }
}
