import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminUsersClient } from "./admin-users-client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Manage Admins", robots: { index: false, follow: false } };

export default async function AdminUsersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    redirect("/login?next=%2Fadmin%2Fusers");
  }

  // Check if super_admin
  const { data: isSuperAdmin, error } = await supabase.rpc('is_super_admin', {
    p_user_id: user.id,
  });

  if (error || !isSuperAdmin) {
    redirect("/admin?error=super_admin_required");
  }

  return <AdminUsersClient />;
}
