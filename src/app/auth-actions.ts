"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getServerSupabase } from "@/lib/supabase-server";
import type { FormState } from "@/lib/types";
import { cleanUsername, isPlaceholderEmail } from "@/lib/username";

// Server actions for logging in and out and for a forgotten password.
// Passwords are checked and stored (hashed) by Supabase Auth, never by us.

export async function logOut() {
  const supabase = await getServerSupabase();
  await supabase.auth.signOut();
  redirect("/login");
}

// Sends the "reset your password" email. The answer is the same whether or not
// the email has an account, so nobody can use this form to find out who is
// registered.
const noEmailNotice =
  "If that account has an email, a link to set a new password is on its way. Open it on this device. If you signed up without an email, ask the HOA administrator to reset your password.";

export async function requestPasswordReset(_state: FormState, formData: FormData): Promise<FormState> {
  const who = String(formData.get("who") ?? "").trim();
  if (!who) {
    return { error: "Type your username or the email you signed up with." };
  }
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const origin = requestHeaders.get("origin") ?? (host ? `https://${host}` : "");
  const supabase = await getServerSupabase();
  let email: string | null = who;
  if (!who.includes("@")) {
    const { data } = await supabase.rpc("login_email", { p_username: cleanUsername(who) });
    email = data;
  }
  // The answer is the same for every account, so this form cannot be used to
  // find out who is registered. A placeholder email cannot receive mail.
  if (!email || isPlaceholderEmail(email)) {
    return { ok: noEmailNotice };
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });
  if (error?.status === 429) {
    return { error: "Too many attempts. Please wait a few minutes and try again." };
  }
  return { ok: noEmailNotice };
}

export async function setNewPassword(_state: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");
  if (password.length < 8) {
    return { error: "The password needs at least 8 characters." };
  }
  if (password !== confirm) {
    return { error: "The two passwords do not match." };
  }
  const supabase = await getServerSupabase();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: "We could not save the new password. Open the link in the email again and retry." };
  }
  redirect("/home");
}
