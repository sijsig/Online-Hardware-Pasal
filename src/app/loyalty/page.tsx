import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Loyalty } from "@/components/customer/loyalty";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Loyalty Program", robots: { index: false, follow: false } };

export default async function LoyaltyPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Floyalty");

  return (
    <main className="simple-page">
      <header className="product-page-header">
        <Link className="brand" href="/"><span className="brand-mark">H</span><span className="brand-name">hardware<span>pasal</span></span></Link>
      </header>
      <section className="account-content max-w-3xl mx-auto px-4 py-8">
        <p className="section-kicker">Rewards</p>
        <h1>Loyalty Program</h1>
        <p className="account-email">Earn points on every purchase and unlock exclusive benefits</p>
        <Loyalty />
      </section>
    </main>
  );
}
