"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { cleanUsername } from "@/lib/username";
import PasswordInput from "./password-input";
import Spinner from "./spinner";

// The login runs in the browser, not in a server action. Supabase limits
// failed logins per address; from the server every person would arrive from
// Vercel's one address and share a single limit, so a busy hour (the survey)
// could lock everyone out.
export default function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function logIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const who = String(form.get("who") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!who || !password) {
      setError("Type your username and password.");
      return;
    }
    setSending(true);
    setError("");
    const supabase = getSupabase();
    // A username is turned into the email that Supabase logs in with. An
    // email typed here is used as it is, so older accounts keep working.
    let email = who;
    if (!who.includes("@")) {
      const { data, error: lookupFailure } = await supabase.rpc("login_email", { p_username: cleanUsername(who) });
      if (lookupFailure) {
        setSending(false);
        setError("Could not reach the server. Check your internet and try again.");
        return;
      }
      if (!data) {
        setSending(false);
        setError("The username or password is not correct.");
        return;
      }
      email = data;
    }
    const { error: failure } = await supabase.auth.signInWithPassword({ email, password });
    if (failure) {
      setSending(false);
      if (failure.message.toLowerCase().includes("banned")) {
        setError("This account is locked. Please ask the HOA administrator.");
      } else if (failure.message.toLowerCase().includes("not confirmed")) {
        setError("Please open the confirmation link we sent to your email first.");
      } else if (failure.status === 429) {
        setError("Too many attempts. Please wait a few minutes and try again.");
      } else if (failure.status === undefined || failure.status === 0) {
        setError("Could not reach the server. Check your internet and try again.");
      } else {
        setError("The username or password is not correct.");
      }
      return;
    }
    router.replace("/home");
    router.refresh();
  }

  return (
    <form onSubmit={logIn} className="flex flex-col gap-4">
      <label className="label">
        Username or email
        <input
          name="who"
          type="text"
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          className="input"
        />
      </label>
      <div className="label">
        <span className="flex items-baseline justify-between gap-3">
          <label htmlFor="password">Password</label>
          <Link href="/forgot-password" className="text-[0.8125rem] font-medium text-brand hover:underline">
            Forgot your password?
          </Link>
        </span>
        <PasswordInput id="password" name="password" required autoComplete="current-password" />
      </div>
      {error && (
        <p role="alert" className="notice notice-error">
          {error}
        </p>
      )}
      <button type="submit" disabled={sending} className="btn btn-primary btn-large mt-1">
        {sending && <Spinner />}
        {sending ? "Logging in..." : "Log in"}
      </button>
    </form>
  );
}
