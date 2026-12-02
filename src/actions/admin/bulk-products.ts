"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

interface BulkResult {
  successCount: number;
  errorCount: number;
  errors: string[];
}

async function verifyAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  
  if (profile?.role !== "admin") throw new Error("Forbidden");
  
  return supabase;
}

export async function bulkApproveProducts(submissionIds: string[]): Promise<BulkResult> {
  const supabase = await verifyAdmin();
  const result: BulkResult = { successCount: 0, errorCount: 0, errors: [] };

  for (const submissionId of submissionIds) {
    try {
      const { error } = await supabase.rpc("admin_review_vendor_product", {
        p_submission_id: submissionId,
        p_approve: true,
      });

      if (error) throw error;
      result.successCount++;
    } catch (err) {
      result.errorCount++;
      result.errors.push(`${submissionId}: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  }

  if (result.successCount > 0) {
    revalidatePath("/admin/products");
    revalidatePath("/admin/products/pending");
    revalidatePath("/admin");
  }

  return result;
}

export async function bulkRejectProducts(submissionIds: string[], reason?: string): Promise<BulkResult> {
  const supabase = await verifyAdmin();
  const result: BulkResult = { successCount: 0, errorCount: 0, errors: [] };

  for (const submissionId of submissionIds) {
    try {
      const { error } = await supabase.rpc("admin_review_vendor_product", {
        p_submission_id: submissionId,
        p_approve: false,
        p_admin_note: reason ?? undefined,
      });

      if (error) throw error;
      result.successCount++;
    } catch (err) {
      result.errorCount++;
      result.errors.push(`${submissionId}: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  }

  if (result.successCount > 0) {
    revalidatePath("/admin/products/pending");
    revalidatePath("/admin");
  }

  return result;
}

export async function bulkToggleProductStatus(productIds: string[], isActive: boolean): Promise<BulkResult> {
  const supabase = await verifyAdmin();
  const result: BulkResult = { successCount: 0, errorCount: 0, errors: [] };

  for (const productId of productIds) {
    try {
      const { error } = await supabase.rpc("admin_set_vendor_product_status", {
        p_vendor_product_id: productId,
        p_is_active: isActive,
      });

      if (error) throw error;
      result.successCount++;
    } catch (err) {
      result.errorCount++;
      result.errors.push(`${productId}: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  }

  if (result.successCount > 0) {
    revalidatePath("/admin/products");
    revalidatePath("/admin");
  }

  return result;
}
