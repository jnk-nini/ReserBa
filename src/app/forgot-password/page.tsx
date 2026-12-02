import type { Metadata } from "next";
import Link from "next/link";
import ActionForm from "@/components/action-form";
import AuthFrame from "@/components/auth-frame";
import { requestPasswordReset } from "../auth-actions";

export const metadata: Metadata = {
  title: "Forgot password | ReserBa",
};

export default function ForgotPasswordPage() {
  return (
    <AuthFrame
      title="Forgot your password?"
      description="Type your username or email. If your account has an email, we send a link to set a new password."
    >
      <ActionForm action={requestPasswordReset} submitLabel="Send the link" pendingLabel="Sending...">
        <label className="label">
          Username or email
          <input name="who" type="text" required autoComplete="username" autoCapitalize="none" spellCheck={false} className="input" />
        </label>
      </ActionForm>
      <p className="border-t border-line pt-5 text-[0.9375rem] text-ink-soft">
        <Link href="/login" className="link">
          Back to log in
        </Link>
      </p>
    </AuthFrame>
  );
}
