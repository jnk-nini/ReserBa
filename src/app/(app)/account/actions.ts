"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { getServerSupabase } from "@/lib/supabase-server";
import { avatarColors } from "@/lib/avatar";
import type { FormState } from "@/lib/types";
import { cleanUsername, isPlaceholderEmail, usernamePattern } from "@/lib/username";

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
  // The username can be changed any time; an unchanged one is not checked again.
  const typed = cleanUsername(String(formData.get("username") ?? ""));
  const username = typed && typed !== user.username ? typed : "";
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

// Supabase mails a confirmation link; the email changes only after it is
// opened, and the database then copies it into the users table.
export async function changeEmail(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || isPlaceholderEmail(email)) {
    return { error: "Type a real email address." };
  }
  if (email === user.email) {
    return { error: "That is already your email." };
  }
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const origin = requestHeaders.get("origin") ?? (host ? `https://${host}` : "");
  const supabase = await getServerSupabase();
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${origin}/auth/callback?next=/account` });
  if (error) {
    return { error: error.status === 429 ? "Too many attempts. Please wait a few minutes." : "We could not change the email. It may already be in use." };
  }
  return { ok: "We sent a confirmation link. Open it (on the new address too, if you are asked) and the email changes." };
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
