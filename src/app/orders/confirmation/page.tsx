import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Orders placed", robots: { index: false, follow: false } };

type ConfirmationPageProps = {
  searchParams: Promise<{ ids?: string | string[] }>;
};

export default async function OrderConfirmationPage({ searchParams }: ConfirmationPageProps) {
  const { ids: queryIds } = await searchParams;
  const orderIds = [...new Set((Array.isArray(queryIds) ? queryIds.join(",") : queryIds ?? "").split(",").filter(Boolean))];
  if (orderIds.length < 1 || orderIds.length > 50 || orderIds.some((id) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) {
    notFound();
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Faccount");

  const { data, error } = await supabase
    .from("orders")
    .select("id,total,status,vendors(name)")
    .eq("customer_id", user.id)
    .in("id", orderIds);

  if (error || !data || data.length !== orderIds.length) notFound();

  return (
    <main className="simple-page">
      <section className="checkout-content">
        <p className="section-kicker">Checkout complete</p>
        <h1>{data.length === 1 ? "Your order is placed" : "Your orders are placed"}</h1>
        <p className="checkout-vendor">Each shop will confirm and prepare its order separately. You can track each one below.</p>
        <div className="checkout-main">
          {data.map((order) => {
            const vendor = Array.isArray(order.vendors) ? order.vendors[0] : order.vendors;
            return (
              <article className="checkout-panel" key={order.id}>
                <h2>{vendor?.name ?? "Hardware shop"}</h2>
                <p>Order {order.id.slice(0, 8).toUpperCase()} · Rs. {Number(order.total).toLocaleString("en-NP", { maximumFractionDigits: 0 })}</p>
                <Link className="primary-link-button" href={`/orders/${order.id}`}>View order and delivery</Link>
              </article>
            );
          })}
        </div>
        <Link className="summary-back-link" href="/">Continue shopping</Link>
      </section>
    </main>
  );
}
