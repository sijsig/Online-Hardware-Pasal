"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function recordPayout(commissionId: string, payoutReference: string) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  
  if (profile?.role !== "admin") throw new Error("Forbidden");

  const { error } = await supabase.rpc("admin_record_vendor_payout", {
    p_commission_id: commissionId,
    p_reference: payoutReference,
  });

  if (error) throw error;

  revalidatePath("/admin/payments");
  revalidatePath("/admin");
  
  return { success: true };
}

export async function recordCashCollection(paymentId: string) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  
  if (profile?.role !== "admin") throw new Error("Forbidden");

  const { error } = await supabase.rpc("admin_verify_payment", {
    p_payment_id: paymentId,
  });

  if (error) throw error;

  revalidatePath("/admin/payments");
  revalidatePath("/admin");
  
  return { success: true };
}
