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
  const category = searchParams.get("category");
  const shop = searchParams.get("shop");
  const status = searchParams.get("status");

  try {
    let query = supabase
      .from("vendor_products")
      .select("id, product_id, vendor_id, price, stock_quantity, is_active, approval_status, created_at, products!inner(id, name, slug, category_id, brand, model, unit), vendors(name)")
      .eq("approval_status", "approved")
      .order("created_at", { ascending: false });

    if (category) {
      query = query.eq("products.category_id", category);
    }
    if (shop) {
      query = query.eq("vendor_id", shop);
    }
    if (status === "active") {
      query = query.eq("is_active", true);
    } else if (status === "inactive") {
      query = query.eq("is_active", false);
    }

    if (!isExport) {
      query = query.limit(100);
    }

    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []).flatMap((listing) => {
      const product = Array.isArray(listing.products) ? listing.products[0] : listing.products;
      const vendor = Array.isArray(listing.vendors) ? listing.vendors[0] : listing.vendors;
      return product ? [{
        id: listing.id,
        product_id: listing.product_id,
        vendor_id: listing.vendor_id,
        vendor_name: vendor?.name ?? "",
        name: product.name,
        slug: product.slug,
        category_id: product.category_id,
        brand: product.brand,
        model: product.model,
        unit: product.unit,
        price: listing.price,
        stock_quantity: listing.stock_quantity,
        is_active: listing.is_active,
        created_at: listing.created_at,
      }] : [];
    });
    return NextResponse.json({ data: rows });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch data" }, { status: 500 });
  }
}
