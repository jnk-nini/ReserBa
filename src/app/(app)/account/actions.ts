"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { getServerSupabase } from "@/lib/supabase-server";
import { avatarColors } from "@/lib/avatar";
import type { FormState } from "@/lib/types";
import { cleanUsername, usernamePattern } from "@/lib/username";

// A person may correct their own name, contact number, and address. The
// database refuses any attempt to change the role or residency status here.
export async function saveProfile(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const contactNo = String(formData.get("contact_no") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const color = String(formData.get("avatar_color") ?? "");
  if (!fullName) {
    return { error: "Your name cannot be empty." };
  }
  if (color && !avatarColors.some((item) => item.key === color)) {
    return { error: "Choose one of the colours." };
  }

  const supabase = await getServerSupabase();
  // An older account has no username yet. It can be chosen once, here; after
  // that only an administrator can change it.
  const username = user.username ? "" : cleanUsername(String(formData.get("username") ?? ""));
  if (username) {
    if (!usernamePattern.test(username)) {
      return { error: "The username needs 3 to 20 letters, numbers, dots, or underscores. No spaces." };
    }
    const { data: free } = await supabase.rpc("username_available", { p_username: username });
    if (!free) {
      return { error: "That username is taken or not allowed. Please choose another." };
    }
  }
  const { error } = await supabase
    .from("users")
    .update({
      full_name: fullName,
      contact_no: contactNo || null,
      // Only residents have the address field; leave it alone for everyone else.
      ...(formData.has("address") ? { address: address || null } : {}),
      ...(color ? { avatar_color: color } : {}),
      ...(username ? { username } : {}),
    })
    .eq("user_id", user.user_id);
  if (error) {
    return { error: friendlyError(error) };
  }
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

const proofBuckets = ["residency-proofs", "payment-proofs"];

// Delete my account (right to erasure, RA 10173). The files go first, through
// the Storage API; then the database removes the personal details and the
// login. Bookings and payments stay for the HOA's accounts, under the name
// "Deleted user".
//
// shortcut: lists and removes up to 100 files per bucket; a person with more
// than that would need to press the button again.
export async function deleteMyAccount(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (String(formData.get("confirm") ?? "").trim() !== "DELETE") {
    return { error: "Type DELETE in capital letters to confirm." };
  }
  const supabase = await getServerSupabase();
  const { data: reason } = await supabase.rpc("can_delete_my_account");
  if (reason) {
    return { error: reason };
  }
  for (const bucket of proofBuckets) {
    const { data: files } = await supabase.storage.from(bucket).list(user.user_id);
    if (files && files.length > 0) {
      const { error } = await supabase.storage.from(bucket).remove(files.map((file) => `${user.user_id}/${file.name}`));
      if (error) {
        return { error: "Your files could not be deleted. Please try again." };
      }
    }
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    return { error: friendlyError(error) };
  }
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?notice=deleted");
}
