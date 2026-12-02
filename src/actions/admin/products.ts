"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function approveProduct(submissionId: string) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  
  if (profile?.role !== "admin") throw new Error("Forbidden");

  const { error } = await supabase.rpc("admin_review_vendor_product", {
    p_submission_id: submissionId,
    p_approve: true,
  });

  if (error) throw error;

  revalidatePath("/admin/products");
  revalidatePath("/admin/products/pending");
  revalidatePath("/admin");
  
  return { success: true };
}

export async function rejectProduct(submissionId: string, reason?: string) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  
  if (profile?.role !== "admin") throw new Error("Forbidden");

  const { error } = await supabase.rpc("admin_review_vendor_product", {
    p_submission_id: submissionId,
    p_approve: false,
    p_admin_note: reason ?? undefined,
  });

  if (error) throw error;

  revalidatePath("/admin/products/pending");
  revalidatePath("/admin");
  
  return { success: true };
}

export async function updateProductStatus(productId: string, isActive: boolean) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  
  if (profile?.role !== "admin") throw new Error("Forbidden");

  const { error } = await supabase.rpc("admin_set_vendor_product_status", {
    p_vendor_product_id: productId,
    p_is_active: isActive,
  });

  if (error) throw error;

  revalidatePath("/admin/products");
  revalidatePath("/admin");
  
  return { success: true };
}
