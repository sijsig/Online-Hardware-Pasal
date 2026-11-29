import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminDashboardClient } from "./admin-dashboard-client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin Dashboard", robots: { index: false, follow: false } };

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    redirect("/login?next=%2Fadmin");
  }

  // Check admin permission using the new admin role system
  const { data: isAdmin, error } = await supabase.rpc('has_admin_permission', {
    p_permission: 'view_analytics',
    p_user_id: user.id,
  });

  if (error || !isAdmin) {
    redirect("/account?error=admin_required");
  }

  return <AdminDashboardClient />;
}
