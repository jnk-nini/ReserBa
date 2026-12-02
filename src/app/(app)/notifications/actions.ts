"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { getServerSupabase } from "@/lib/supabase-server";
import type { FormState } from "@/lib/types";

export async function markAllRead(): Promise<FormState> {
  await requireUser();
  const supabase = await getServerSupabase();
  // Row Level Security limits this to the person's own notifications.
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (error) {
    return { error: friendlyError(error) };
  }
  revalidatePath("/", "layout");
  return {};
}
