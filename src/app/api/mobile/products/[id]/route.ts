import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type Category = { id: string; name: string; slug: string };
type Vendor = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  phone: string | null;
  address_line: string;
  city: string;
  district: string | null;
  province: string | null;
  location: unknown;
  delivery_radius_meters: number;
  base_delivery_fee: number;
  estimated_delivery_minutes: number;
  commission_rate: number | null;
};
type VendorProduct = {
  id: string;
  vendor_id: string;
  vendor_sku: string | null;
  price: number | string;
  stock_quantity: number;
  reserved_quantity: number;
  vendors?: Vendor | Vendor[] | null;
};
type Product = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category_id: string | null;
  brand: string | null;
  model: string | null;
  unit: string;
  categories?: Category | Category[] | null;
  vendor_products?: VendorProduct[];
};

function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { id } = await params;
    const { data, error } = await supabase
      .from("products")
      .select(`
        id, name, slug, description, category_id, brand, model, unit,
        categories (id, name, slug),
        vendor_products!inner (
          id, vendor_id, vendor_sku, price, stock_quantity, reserved_quantity,
          is_active, approval_status,
          vendors!inner (
            id, name, slug, description, phone, address_line, city,
            district, province, location, delivery_radius_meters,
            base_delivery_fee, estimated_delivery_minutes, commission_rate
          )
        )
      `)
      .eq("id", id)
      .eq("is_active", true)
      .eq("vendor_products.is_active", true)
      .eq("vendor_products.approval_status", "approved")
      .eq("vendor_products.vendors.status", "active")
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json(
        { success: false, error: "Product not found" },
        { status: 404 }
      );
    }

    const product = data as unknown as Product;
    const vendors = (product.vendor_products ?? []).flatMap((listing) => {
      const vendor = one(listing.vendors);
      if (!vendor) return [];
      const stock = Math.max(0, listing.stock_quantity - listing.reserved_quantity);
      return [{
        id: vendor.id,
        name: vendor.name,
        slug: vendor.slug,
        description: vendor.description,
        phone: vendor.phone,
        address: vendor.address_line,
        city: vendor.city,
        district: vendor.district,
        province: vendor.province,
        location: vendor.location,
        price: Number(listing.price),
        stock,
        sku: listing.vendor_sku,
        deliveryFee: vendor.base_delivery_fee,
        estimatedDelivery: vendor.estimated_delivery_minutes,
      }];
    }).sort((a, b) => a.price - b.price);

    const transformedProduct = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      category: one(product.categories),
      brand: product.brand,
      model: product.model,
      unit: product.unit,
      specifications: null,
      vendors,
      minPrice: vendors[0]?.price ?? null,
      inStock: vendors.some((vendor) => vendor.stock > 0),
    };

    return NextResponse.json({ success: true, data: transformedProduct });
  } catch (error) {
    console.error("Product detail API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch product" },
      { status: 500 }
    );
  }
}
