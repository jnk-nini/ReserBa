"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { getServerSupabase } from "@/lib/supabase-server";
import type { FormState } from "@/lib/types";

// A guard starts and ends a shift. The database allows only guards, keeps one
// open shift per guard, and the on-duty list everyone sees comes from it.
async function setDuty(onDuty: boolean): Promise<FormState> {
  await requireRole("guard");
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc(onDuty ? "guard_check_in" : "guard_check_out");
  if (error) {
    return { error: friendlyError(error) };
  }
  revalidatePath("/", "layout");
  return { ok: onDuty ? "You are on duty." : "You are off duty." };
}

export async function checkIn(): Promise<FormState> {
  return setDuty(true);
}

export async function checkOut(): Promise<FormState> {
  return setDuty(false);
}
