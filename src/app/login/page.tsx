import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import AuthFrame from "@/components/auth-frame";
import LoginForm from "@/components/login-form";

export const metadata: Metadata = {
  title: "Log in | ReserBa",
};

// Shown when an email link could not log the person in by itself.
async function LinkNotice({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { notice } = await searchParams;
  if (notice === "locked") {
    return (
      <p className="notice notice-error">
        This account is locked. Please ask the HOA administrator.
      </p>
    );
  }
  if (notice === "deleted") {
    return <p className="notice notice-ok">Your account and personal details were deleted.</p>;
  }
  if (notice !== "link") return null;
  return (
    <p className="notice notice-info">
      If you were confirming your email, it is done and you can log in now. If you were setting a new
      password, ask for a new link and open it in this same browser.
    </p>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthFrame title="Log in" description="For residents, HOA administrators, and guards.">
      <Suspense>
        <LinkNotice searchParams={searchParams} />
      </Suspense>
      <LoginForm />
      <p className="border-t border-line pt-5 text-[0.9375rem] text-ink-soft">
        New resident?{" "}
        <Link href="/signup" className="link">
          Create an account
        </Link>
      </p>
    </AuthFrame>
  );
}
