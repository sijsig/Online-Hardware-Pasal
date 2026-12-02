import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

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
    const {
      label,
      recipient_name,
      phone,
      address_line,
      city,
      district,
      province,
      lat,
      lng,
      is_default,
    } = body;

    const { data: existingAddress, error: lookupError } = await supabase
      .from("addresses")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (!existingAddress) {
      return NextResponse.json(
        { success: false, error: "Address not found" },
        { status: 404 }
      );
    }

    let location: string | undefined;
    if (lat !== undefined && lng !== undefined) {
      const latitude = Number(lat);
      const longitude = Number(lng);
      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 ||
        longitude < -180 || longitude > 180
      ) {
        return NextResponse.json(
          { success: false, error: "A valid map location is required" },
          { status: 400 }
        );
      }
      location = `POINT(${longitude} ${latitude})`;
    }

    if (is_default === true) {
      const { error: defaultsError } = await supabase
        .from("addresses")
        .update({ is_default: false })
        .eq("user_id", user.id)
        .neq("id", id);

      if (defaultsError) throw defaultsError;
    }

    const updates: Database["public"]["Tables"]["addresses"]["Update"] = {};
    if (label !== undefined) updates.label = label;
    if (recipient_name !== undefined) updates.recipient_name = recipient_name;
    if (phone !== undefined) updates.phone = phone;
    if (address_line !== undefined) updates.address_line = address_line;
    if (city !== undefined) updates.city = city;
    if (district !== undefined) updates.district = district;
    if (province !== undefined) updates.province = province;
    if (is_default !== undefined) updates.is_default = is_default;
    if (location !== undefined) updates.location = location;
    
    const { data: address, error } = await supabase
      .from("addresses")
      .update(updates)
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();
    
    if (error) {
      if (error.code === "PGRST116") {
        return NextResponse.json(
          { success: false, error: "Address not found" },
          { status: 404 }
        );
      }
      throw error;
    }
    
    return NextResponse.json({
      success: true,
      data: address,
    });
  } catch (error) {
    console.error("Address PATCH error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update address" },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    
    const { error } = await supabase
      .from("addresses")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    
    if (error) throw error;
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Address DELETE error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete address" },
      { status: 500 }
    );
  }
}
