import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface NearbyProduct {
  product_id: string;
  vendor_product_id: string;
  vendor_id: string;
  product_name: string;
  vendor_name: string;
  price: number;
  available_stock: number;
  in_stock: boolean;
  distance_meters: number | null;
  estimated_delivery_minutes: number;
  category_slug: string | null;
  rank: number;
}

interface BrowseVendor {
  id: string;
  name: string;
  slug: string;
  address_line: string;
  city: string;
  base_delivery_fee: number;
  estimated_delivery_minutes: number;
}

interface BrowseVendorProduct {
  vendor_id: string;
  price: number | string;
  stock_quantity: number;
  reserved_quantity: number;
  is_active: boolean;
  approval_status: string;
  vendors: BrowseVendor | BrowseVendor[] | null;
}

interface BrowseProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  model: string | null;
  unit: string;
  vendor_products: BrowseVendorProduct[];
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const search = searchParams.get("search");
    const lat = searchParams.get("lat");
    const lng = searchParams.get("lng");
    const radius = parseInt(searchParams.get("radius") || "10000");
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = parseInt(searchParams.get("offset") || "0");
    const minPrice = searchParams.get("min_price") ? parseFloat(searchParams.get("min_price")!) : null;
    const maxPrice = searchParams.get("max_price") ? parseFloat(searchParams.get("max_price")!) : null;
    const inStockOnly = searchParams.get("in_stock") !== "false";
    
    // Use full-text search if query provided
    if (search && search.trim()) {
      const { data, error } = await supabase.rpc('search_products_fulltext', {
        p_query: search.trim(),
        p_latitude: lat ? parseFloat(lat) : undefined,
        p_longitude: lng ? parseFloat(lng) : undefined,
        p_radius_meters: radius,
        p_category_id: category || undefined,
        p_min_price: minPrice ?? undefined,
        p_max_price: maxPrice ?? undefined,
        p_in_stock_only: inStockOnly,
        p_limit: limit,
        p_offset: offset,
      });
      
      if (error) throw error;
      
      const results = (data ?? []) as NearbyProduct[];
      
      // Transform to web app format
      const transformedProducts = results.map(item => ({
        id: item.product_id,
        vendor_product_id: item.vendor_product_id,
        name: item.product_name,
        vendor_id: item.vendor_id,
        vendor_name: item.vendor_name,
        price: item.price,
        stock: item.available_stock,
        in_stock: item.in_stock,
        distance_meters: item.distance_meters,
        estimated_delivery_minutes: item.estimated_delivery_minutes,
        category_slug: item.category_slug,
        rank: item.rank,
      }));
      
      return NextResponse.json({
        success: true,
        data: transformedProducts,
        pagination: {
          limit,
          offset,
          hasMore: transformedProducts.length === limit,
        },
      });
    }
    
    // Fallback: category browse without search query
    let query = supabase
      .from("products")
      .select(`
        id,
        name,
        slug,
        description,
        category_id,
        brand,
        model,
        unit,
        is_active,
        vendor_products!inner (
          id,
          vendor_id,
          vendor_sku,
          price,
          stock_quantity,
          reserved_quantity,
          is_active,
          approval_status,
          vendors!inner (
            id,
            name,
            slug,
            address_line,
            city,
            location,
            delivery_radius_meters,
            base_delivery_fee,
            estimated_delivery_minutes,
            status
          )
        )
      `)
      .eq("is_active", true)
      .eq("vendor_products.is_active", true)
      .eq("vendor_products.approval_status", "approved")
      .eq("vendor_products.vendors.status", "active");
    
    if (category) {
      query = query.eq("category_id", category);
    }
    
    const { data: products, error } = await query
      .range(offset, offset + limit - 1);
    
    if (error) throw error;
    
    const transformedProducts = ((products ?? []) as unknown as BrowseProduct[]).map(product => {
      const vendorProducts = product.vendor_products || [];
      const vendors = vendorProducts
        .filter(vp => vp.is_active && vp.approval_status === "approved")
        .flatMap(vp => {
          const vendor = Array.isArray(vp.vendors) ? vp.vendors[0] : vp.vendors;
          if (!vendor) return [];
          const availableStock = Math.max(0, Number(vp.stock_quantity) - Number(vp.reserved_quantity));
          const price = Number(vp.price);
          return [{
            id: vendor.id,
            name: vendor.name,
            slug: vendor.slug,
            address: vendor.address_line,
            city: vendor.city,
            price,
            stock: availableStock,
            deliveryFee: vendor.base_delivery_fee,
            estimatedDelivery: vendor.estimated_delivery_minutes,
          }];
        })
        .filter(vendor =>
          (!inStockOnly || vendor.stock > 0) &&
          (minPrice === null || vendor.price >= minPrice) &&
          (maxPrice === null || vendor.price <= maxPrice)
        );
      
      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        brand: product.brand,
        model: product.model,
        unit: product.unit,
        vendors,
        minPrice: vendors.length > 0
          ? Math.min(...vendors.map(v => v.price))
          : null,
        inStock: vendors.some(v => v.stock > 0),
      };
    }).filter(product => product.vendors.length > 0);
    
    return NextResponse.json({
      success: true,
      data: transformedProducts,
      pagination: {
        limit,
        offset,
        hasMore: transformedProducts.length === limit,
      },
    });
  } catch (error) {
    console.error("Products API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch products" },
      { status: 500 }
    );
  }
}
