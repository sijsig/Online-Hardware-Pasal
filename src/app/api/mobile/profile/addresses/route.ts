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
    
    const { data: addresses } = await supabase
      .from("addresses")
      .select("id, label, recipient_name, phone, address_line, city, district, province, location, is_default, created_at")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false });
    
    return NextResponse.json({
      success: true,
      data: addresses || [],
    });
  } catch (error) {
    console.error("Addresses GET error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch addresses" },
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
    const {
      label,
      recipient_name,
      phone,
      address_line,
      city,
      district = "",
      province = "",
      lat,
      lng,
      is_default = false,
    } = body;

    if (
      !recipient_name ||
      !phone ||
      !address_line ||
      !city ||
      lat === undefined || lat === null || lat === "" ||
      lng === undefined || lng === null || lng === "" ||
      !Number.isFinite(Number(lat)) ||
      !Number.isFinite(Number(lng)) ||
      Number(lat) < -90 || Number(lat) > 90 ||
      Number(lng) < -180 || Number(lng) > 180
    ) {
      return NextResponse.json(
        { success: false, error: "Name, phone, address, city, and map location are required" },
        { status: 400 }
      );
    }

    const { data: addressId, error } = await supabase.rpc("create_customer_address", {
      p_label: String(label ?? "Home"),
      p_recipient_name: String(recipient_name),
      p_phone: String(phone),
      p_address_line: String(address_line),
      p_city: String(city),
      p_district: district == null ? "" : String(district),
      p_province: province == null ? "" : String(province),
      p_latitude: Number(lat),
      p_longitude: Number(lng),
      p_is_default: Boolean(is_default),
    });
    if (error) throw error;

    const { data: address, error: readError } = await supabase
      .from("addresses")
      .select("id, label, recipient_name, phone, address_line, city, district, province, location, is_default, created_at")
      .eq("id", addressId)
      .single();
    if (readError) throw readError;
    
    return NextResponse.json({
      success: true,
      data: address,
    });
  } catch (error) {
    console.error("Addresses POST error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create address" },
      { status: 500 }
    );
  }
}
