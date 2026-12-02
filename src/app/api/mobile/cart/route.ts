import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface Vendor {
  id: string;
  name: string;
  slug: string;
  base_delivery_fee: number;
  estimated_delivery_minutes: number;
}

interface VendorProduct {
  id: string;
  vendor_id: string;
  vendor_sku: string;
  price: string | number;
  stock_quantity: number;
  reserved_quantity: number;
  vendors?: Vendor | Vendor[] | null;
}

interface Product {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  model: string | null;
  unit: string;
}

interface CartItem {
  id: string;
  product_id: string;
  vendor_product_id: string;
  quantity: number;
  unit_price: number;
  products?: Product | Product[] | null;
  vendor_products?: VendorProduct | VendorProduct[] | null;
}

interface Cart {
  id: string;
  user_id: string;
  cart_items: CartItem[];
}

function firstRelation<T>(relation: T | T[] | null | undefined): T | undefined {
  return Array.isArray(relation) ? relation[0] : relation ?? undefined;
}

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
    
    const { data: cart, error } = await supabase
      .from("carts")
      .select(`
        id,
        user_id,
        cart_items!inner (
          id,
          product_id,
          vendor_product_id,
          quantity,
          unit_price,
          products (
            id, name, slug, brand, model, unit
          ),
          vendor_products (
            id, vendor_id, vendor_sku, price, stock_quantity, reserved_quantity,
            vendors (id, name, slug, base_delivery_fee, estimated_delivery_minutes)
          )
        )
      `)
      .eq("user_id", user.id)
      .single();
    
    if (error) {
      if (error.code === "PGRST116") {
        return NextResponse.json({ success: true, data: { items: [], total: 0 } });
      }
      throw error;
    }
    
    const cartData = cart as unknown as Cart | null;
    if (!cartData) {
      return NextResponse.json({ success: true, data: { items: [], total: 0 } });
    }
    
    const items = cartData.cart_items || [];
    const subtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
    
    const vendorMap = new Map();
    items.forEach(item => {
      const vp = firstRelation(item.vendor_products);
      const vendor = firstRelation(vp?.vendors);
      if (vp && vendor) {
        const vendorId = vp.vendor_id;
        if (!vendorMap.has(vendorId)) {
          vendorMap.set(vendorId, {
            vendor,
            items: [],
            subtotal: 0,
          });
        }
        const v = vendorMap.get(vendorId);
        v.items.push(item);
        v.subtotal += item.unit_price * item.quantity;
      }
    });
    
    let totalDeliveryFee = 0;
    vendorMap.forEach(v => {
      totalDeliveryFee += v.vendor.base_delivery_fee;
    });
    
    const total = subtotal + totalDeliveryFee;
    
    return NextResponse.json({
      success: true,
      data: {
        id: cartData.id,
        items: items.map(item => {
          const vp = firstRelation(item.vendor_products);
          return {
            id: item.id,
            productId: item.product_id,
            vendorProductId: item.vendor_product_id,
            quantity: item.quantity,
            unitPrice: item.unit_price,
            totalPrice: item.unit_price * item.quantity,
            product: (() => {
              const product = firstRelation(item.products);
              return product ? { ...product, images: [] } : null;
            })(),
            vendor: firstRelation(vp?.vendors) ?? null,
          };
        }),
        subtotal,
        deliveryFee: totalDeliveryFee,
        total,
        itemCount: items.length,
      },
    });
  } catch (error) {
    console.error("Cart GET error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch cart" },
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
    const { product_id, vendor_product_id, quantity = 1 } = body;
    
    if (!product_id || !vendor_product_id) {
      return NextResponse.json(
        { success: false, error: "Product ID and Vendor Product ID required" },
        { status: 400 }
      );
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      return NextResponse.json({ success: false, error: "Quantity must be a positive whole number" }, { status: 400 });
    }
    
    const { data: vp, error: vpError } = await supabase
      .from("vendor_products")
      .select(`
        id, product_id, vendor_id, price, stock_quantity, reserved_quantity, approval_status,
        vendors!inner (id, name, base_delivery_fee)
      `)
      .eq("id", vendor_product_id)
      .eq("is_active", true)
      .eq("approval_status", "approved")
      .eq("vendors.status", "active")
      .single();
    
    if (vpError || !vp) {
      return NextResponse.json(
        { success: false, error: "Product not available" },
        { status: 404 }
      );
    }
    
    const vendor = (vp as any).vendors as Vendor | undefined;
    if (!vendor) {
      return NextResponse.json(
        { success: false, error: "Vendor not found" },
        { status: 404 }
      );
    }
    
    if (vp.product_id !== product_id) {
      return NextResponse.json({ success: false, error: "Product does not match the selected vendor listing" }, { status: 400 });
    }

    const availableStock = vp.stock_quantity - vp.reserved_quantity;
    if (availableStock < quantity) {
      return NextResponse.json(
        { success: false, error: "Insufficient stock" },
        { status: 400 }
      );
    }
    
    let { data: cart, error: cartError } = await supabase
      .from("carts")
      .select("id")
      .eq("user_id", user.id)
      .single();
    
    if (cartError && cartError.code === "PGRST116") {
      const { data: newCart, error: createError } = await supabase
        .from("carts")
        .insert({ user_id: user.id })
        .select("id")
        .single();
      
      if (createError) throw createError;
      cart = newCart;
    } else if (cartError) {
      throw cartError;
    }
    
    // cart should not be null here, but TypeScript needs the check
    if (!cart) {
      return NextResponse.json(
        { success: false, error: "Failed to create cart" },
        { status: 500 }
      );
    }
    
    const { data: existingItem } = await supabase
      .from("cart_items")
      .select("id, quantity")
      .eq("cart_id", cart.id)
      .eq("vendor_product_id", vendor_product_id)
      .single();
    
    if (existingItem) {
      const newQuantity = existingItem.quantity + quantity;
      if (newQuantity > availableStock) {
        return NextResponse.json(
          { success: false, error: "Insufficient stock" },
          { status: 400 }
        );
      }
      
      const { error: updateError } = await supabase
        .from("cart_items")
        .update({ quantity: newQuantity, updated_at: new Date().toISOString() })
        .eq("id", existingItem.id);
      
      if (updateError) throw updateError;
    } else {
      const { error: insertError } = await supabase
        .from("cart_items")
        .insert({
          cart_id: cart.id,
          product_id,
          vendor_product_id,
          quantity,
          unit_price: Number(vp.price),
        });
      
      if (insertError) throw insertError;
    }
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Cart POST error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to add to cart" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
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
    const itemId = searchParams.get("item_id");
    const clearAll = searchParams.get("clear_all") === "true";
    
    const { data: cart } = await supabase
      .from("carts")
      .select("id")
      .eq("user_id", user.id)
      .single();
    
    if (!cart) {
      return NextResponse.json({ success: true });
    }
    
    if (clearAll) {
      const { error } = await supabase
        .from("cart_items")
        .delete()
        .eq("cart_id", cart.id);
      
      if (error) throw error;
    } else if (itemId) {
      const { error } = await supabase
        .from("cart_items")
        .delete()
        .eq("id", itemId)
        .eq("cart_id", cart.id);
      
      if (error) throw error;
    }
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Cart DELETE error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update cart" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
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
    const { item_id, quantity } = body;
    
    if (!item_id || typeof quantity !== "number") {
      return NextResponse.json(
        { success: false, error: "Item ID and quantity required" },
        { status: 400 }
      );
    }
    
    if (quantity < 1) {
      return NextResponse.json(
        { success: false, error: "Quantity must be at least 1" },
        { status: 400 }
      );
    }
    
    const { data: cart } = await supabase
      .from("carts")
      .select("id")
      .eq("user_id", user.id)
      .single();
    
    if (!cart) {
      return NextResponse.json(
        { success: false, error: "Cart not found" },
        { status: 404 }
      );
    }
    
    const { data: item, error: itemError } = await supabase
      .from("cart_items")
      .select("id, vendor_product_id, vendor_products!inner (stock_quantity)")
      .eq("id", item_id)
      .eq("cart_id", cart.id)
      .single();
    
    if (itemError || !item) {
      return NextResponse.json(
        { success: false, error: "Item not found in cart" },
        { status: 404 }
      );
    }
    
    const listing = (item as any).vendor_products;
    const stockQuantity = listing ? listing.stock_quantity - listing.reserved_quantity : 0;
    
    if (quantity > stockQuantity) {
      return NextResponse.json(
        { success: false, error: "Insufficient stock" },
        { status: 400 }
      );
    }
    
    const { error } = await supabase
      .from("cart_items")
      .update({ quantity, updated_at: new Date().toISOString() })
      .eq("id", item_id);
    
    if (error) throw error;
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Cart PATCH error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update cart item" },
      { status: 500 }
    );
  }
}
