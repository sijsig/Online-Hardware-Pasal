import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { updateProductStatus } from "@/actions/admin/products";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const resolvedParams = await params;
  return { title: `Product ${resolvedParams.id.slice(0, 8)} - Admin`, robots: { index: false, follow: false } };
}

type Category = {
  id: string;
  name: string;
  slug: string;
};

type Product = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  brand: string | null;
  model: string | null;
  unit: string;
  is_active: boolean;
  description: string | null;
  created_at: string;
  updated_at: string;
};

type VendorListing = {
  id: string;
  vendor_id: string;
  price: number;
  stock_quantity: number;
  reserved_quantity: number;
  is_active: boolean;
  approval_status: string;
  vendors: { id: string; name: string; phone: string | null; status: string } | null;
};

type Order = {
  id: string;
  status: string;
  created_at: string;
  vendor_id: string;
  total: number;
};

type OrderItem = {
  id: string;
  quantity: number;
  unit_price_snapshot: number;
  line_total: number;
  orders: Order | Order[] | null;
};

async function getProduct(productId: string): Promise<Product | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("*")
    .eq("id", productId)
    .maybeSingle();
  return data as Product | null;
}

async function getCategory(categoryId: string | null): Promise<Category | null> {
  if (!categoryId) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("categories")
    .select("id, name, slug")
    .eq("id", categoryId)
    .maybeSingle();
  return data as Category | null;
}

async function getVendorListings(productId: string): Promise<VendorListing[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("vendor_products")
    .select("id,vendor_id,price,stock_quantity,reserved_quantity,is_active,approval_status,vendors(id,name,phone,status)")
    .eq("product_id", productId)
    .order("created_at", { ascending: false });
  return (data as unknown as VendorListing[]) ?? [];
}

async function getOrderItems(productId: string): Promise<OrderItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("order_items")
    .select(`
      id,
      quantity,
      unit_price_snapshot,
      line_total,
      vendor_products!inner(product_id),
      orders!inner (
        id,
        status,
        created_at,
        vendor_id,
        total
      )
    `)
    .eq("vendor_products.product_id", productId)
    .order("created_at", { ascending: false })
    .limit(50);
  
  return (data as unknown as OrderItem[]) ?? [];
}

async function getVendorNames(vendorIds: string[]) {
  if (vendorIds.length === 0) return new Map();
  const supabase = await createClient();
  const { data } = await supabase
    .from("vendors")
    .select("id, name")
    .in("id", vendorIds);
  return new Map((data ?? []).map(v => [v.id, v.name]));
}

const statusConfig = {
  pending: { label: "Pending", className: "bg-yellow-100 text-yellow-700", icon: "⏳" },
  confirmed: { label: "Confirmed", className: "bg-blue-100 text-blue-700", icon: "✅" },
  preparing: { label: "Preparing", className: "bg-purple-100 text-purple-700", icon: "📦" },
  ready_for_pickup: { label: "Ready for pickup", className: "bg-indigo-100 text-indigo-700", icon: "📦" },
  picked_up: { label: "Picked up", className: "bg-orange-100 text-orange-700", icon: "🚚" },
  out_for_delivery: { label: "Out for delivery", className: "bg-orange-100 text-orange-700", icon: "🚚" },
  delivered: { label: "Delivered", className: "bg-green-100 text-green-700", icon: "📦" },
  cancelled: { label: "Cancelled", className: "bg-red-100 text-red-700", icon: "❌" },
  rejected: { label: "Rejected", className: "bg-red-100 text-red-700", icon: "❌" },
} as const;

function formatPrice(price: number) {
  return `Rs. ${price.toLocaleString("en-NP")}`;
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleString("en-NP", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kathmandu",
  });
}

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const productId = resolvedParams.id;
  
  const product = await getProduct(productId);

  if (!product) {
    redirect("/admin/products");
  }

  const [category, vendorListings, orderItems] = await Promise.all([
    getCategory(product.category_id),
    getVendorListings(productId),
    getOrderItems(productId),
  ]);

  const vendorNames = await getVendorNames(
    orderItems
      .map((item) => (Array.isArray(item.orders) ? item.orders[0] : item.orders)?.vendor_id)
      .filter((id): id is string => Boolean(id))
  );

  const stats = {
    totalOrders: orderItems.length,
    totalQuantitySold: orderItems.reduce((sum, item) => sum + item.quantity, 0),
    totalRevenue: orderItems.reduce((sum, item) => sum + Number(item.line_total), 0),
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/admin/products"
            className="text-gray-500 hover:text-gray-700"
            aria-label="Back to products"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{product.name}</h1>
            <p className="text-gray-600 mt-1">
              <span className="font-mono text-sm">#{product.id.slice(0, 8).toUpperCase()}</span>
              {product.brand && (
                <>
                  <span className="mx-2">·</span>
                  <span>{product.brand}</span>
                </>
              )}
              {product.model && (
                <>
                  <span className="mx-2">·</span>
                  <span>{product.model}</span>
                </>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${product.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}`}>
            {product.is_active ? "Active" : "Inactive"}
          </span>
          <button
            onClick={() => updateProductStatus(product.id, !product.is_active)}
            className={`text-sm font-medium px-4 py-2 rounded-lg ${product.is_active ? "bg-red-100 text-red-700 hover:bg-red-200" : "bg-green-100 text-green-700 hover:bg-green-200"}`}
          >
            {product.is_active ? "Deactivate" : "Activate"}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Product Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Information */}
          <section className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Basic Information</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-gray-500">Slug</dt>
                <dd className="mt-1 font-mono text-sm text-gray-900">{product.slug}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Category</dt>
                <dd className="mt-1 text-gray-900">
                  {category ? (
                    <Link href={`/admin/categories/${category.id}`} className="text-orange-600 hover:text-orange-700">
                      {category.name}
                    </Link>
                  ) : (
                    <span className="text-gray-500">Uncategorized</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Brand</dt>
                <dd className="mt-1 text-gray-900">{product.brand || "Not specified"}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Model</dt>
                <dd className="mt-1 text-gray-900">{product.model || "Not specified"}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Unit</dt>
                <dd className="mt-1 text-gray-900">{product.unit}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Vendor listings</dt>
                <dd className="mt-1 text-xl font-bold text-gray-900">{vendorListings.length}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Status</dt>
                <dd className="mt-1">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${product.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}`}>
                    {product.is_active ? "Active" : "Inactive"}
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          {/* Description */}
          {product.description && (
            <section className="rounded-xl border border-gray-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Description</h2>
              <div className="prose prose-sm max-w-none text-gray-700">
                {product.description.split("\n").map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}
              </div>
            </section>
          )}

          {/* Order History */}
          <section className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Order History</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {orderItems.length === 0 ? (
                <div className="px-6 py-8 text-center text-gray-500">No orders for this product yet</div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Order</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Shop</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Qty</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Unit Price</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Total</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orderItems.map((item) => {
                          const order = Array.isArray(item.orders) ? item.orders[0] : item.orders;
                          return (
                            <tr key={item.id} className="hover:bg-gray-50">
                              <td className="px-6 py-4">
                                <Link href={`/admin/orders/${order?.id}`} className="font-mono text-sm text-orange-600 hover:text-orange-700">
                                  #{order?.id.slice(0, 8).toUpperCase()}
                                </Link>
                              </td>
                              <td className="px-6 py-4 text-sm text-gray-900">
                                {order ? vendorNames.get(order.vendor_id) || "Unknown" : "Unknown"}
                              </td>
                              <td className="px-6 py-4 font-medium text-gray-900">{item.quantity}</td>
                              <td className="px-6 py-4 text-gray-900">{formatPrice(Number(item.unit_price_snapshot))}</td>
                              <td className="px-6 py-4 font-medium text-gray-900">{formatPrice(Number(item.line_total))}</td>
                              <td className="px-6 py-4">
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${order ? statusConfig[order.status as keyof typeof statusConfig]?.className || "bg-gray-100 text-gray-700" : "bg-gray-100 text-gray-700"}`}>
                                  {order ? statusConfig[order.status as keyof typeof statusConfig]?.icon : ""}
                                  {order ? statusConfig[order.status as keyof typeof statusConfig]?.label || order.status : "Unknown"}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-sm text-gray-500">
                                {order ? formatDate(order.created_at) : ""}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>

        {/* Right Column - Sidebar */}
        <div className="space-y-6">
          <section className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Vendor Listings</h2>
            {vendorListings.length ? (
              <div className="space-y-4">
                {vendorListings.map((listing) => (
                  <div key={listing.id} className="border-b border-gray-100 pb-3 last:border-0 last:pb-0">
                    <Link href={`/admin/shops/${listing.vendor_id}`} className="font-medium text-orange-600 hover:text-orange-700">
                      {listing.vendors?.name ?? "Vendor"}
                    </Link>
                    <p className="mt-1 text-sm text-gray-600">{formatPrice(Number(listing.price))} · {Math.max(0, listing.stock_quantity - listing.reserved_quantity)} available</p>
                    <p className="mt-1 text-xs text-gray-500">{listing.approval_status} · {listing.is_active ? "Active" : "Hidden"} · vendor {listing.vendors?.status ?? "unknown"}</p>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-gray-500">No vendors currently list this catalog product.</p>}
          </section>

          {/* Product Stats */}
          <section className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Performance</h2>
            <dl className="space-y-4">
              <div className="flex justify-between">
                <dt className="text-gray-500">Total Orders</dt>
                <dd className="font-semibold text-gray-900">{stats.totalOrders}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Units Sold</dt>
                <dd className="font-semibold text-gray-900">{stats.totalQuantitySold}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Revenue Generated</dt>
                <dd className="font-semibold text-gray-900">{formatPrice(stats.totalRevenue)}</dd>
              </div>
              <div className="flex justify-between border-t border-gray-100 pt-4">
                <dt className="text-gray-500">Active Listings</dt>
                <dd className="font-semibold text-gray-900">
                  {vendorListings.filter((listing) => listing.is_active && listing.approval_status === "approved" && listing.vendors?.status === "active").length}
                </dd>
              </div>
            </dl>
          </section>

          {/* Timestamps */}
          <section className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Timestamps</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-500">Created</dt>
                <dd className="text-gray-900 font-mono">{formatDate(product.created_at)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Updated</dt>
                <dd className="text-gray-900 font-mono">{formatDate(product.updated_at)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Product ID</dt>
                <dd className="text-gray-900 font-mono">{product.id}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
