import Link from "next/link";
import { Suspense } from "react";
import AppShell, { ShellLoading } from "@/components/app-shell";
import type { NavItem } from "@/components/nav-links";
import { requireUser } from "@/lib/auth";
import { getServerSupabase } from "@/lib/supabase-server";
import type { Role } from "@/lib/types";
import { logOut } from "../auth-actions";

// The frame around every signed-in screen: the menu of the person's role,
// and the page itself. How it looks is in components/app-shell.tsx.

// `tab` marks the links that sit in the bottom bar on a phone; the rest go
// under "More". The account is not in these lists: on a computer it is at the
// foot of the side bar, on a phone behind the round button in the top bar.
const menus: Record<Role, NavItem[]> = {
  resident: [
    { href: "/home", label: "Home", icon: "home", tab: true },
    { href: "/calendar", label: "Calendar", icon: "calendar", tab: true },
    { href: "/book", label: "Book", icon: "plus", tab: true },
    { href: "/reservations", label: "My reservations", short: "Reservations", icon: "ticket", tab: true },
    { href: "/fund", label: "Fund summary", short: "Fund", icon: "coins", tab: true },
  ],
  // On a computer the links are grouped under small headings.
  admin: [
    { href: "/admin", label: "Dashboard", icon: "gauge", group: "Today", tab: true },
    { href: "/admin/requests", label: "Requests", icon: "inbox", group: "Today", tab: true },
    { href: "/admin/walk-in", label: "Walk-in", icon: "walk", group: "Today" },
    { href: "/calendar", label: "Calendar", icon: "calendar", group: "Today", tab: true },
    { href: "/admin/residents", label: "People", icon: "people", group: "Manage", tab: true },
    { href: "/admin/amenities", label: "Amenities", icon: "building", group: "Manage" },
    { href: "/admin/equipment", label: "Equipment", icon: "box", group: "Manage" },
    { href: "/admin/ledger", label: "Fund ledger", icon: "book", group: "Records" },
    { href: "/admin/reports", label: "Reports", icon: "chart", group: "Records" },
    { href: "/admin/audit", label: "Audit log", icon: "history", group: "Records" },
  ],
  guard: [{ href: "/guard", label: "Today at the gate", short: "Today", icon: "shield", tab: true }],
};

const roleNames: Record<Role, string> = {
  resident: "Resident",
  admin: "HOA administrator",
  guard: "Guard",
};

async function Frame({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const supabase = await getServerSupabase();
  const [unreadResult, pendingResult] = await Promise.all([
    supabase.from("notifications").select("notification_id", { count: "exact", head: true }).is("read_at", null),
    // Requests waiting for a decision, shown beside "Requests" for an administrator.
    user.role === "admin"
      ? supabase.from("reservations").select("reservation_id", { count: "exact", head: true }).eq("status", "pending")
      : null,
  ]);
  const unread = unreadResult.count ?? 0;
  const pending = pendingResult?.count ?? 0;
  const waiting = user.role === "resident" && user.residency_status !== "verified";

  return (
    <AppShell
      fullName={user.full_name}
      avatarColor={user.avatar_color}
      roleName={roleNames[user.role]}
      items={[...menus[user.role].map((item) => (item.href === "/admin/requests" ? { ...item, badge: pending } : item)), { href: "/notifications", label: "Notifications", icon: "bell", group: user.role === "admin" ? "Records" : undefined, badge: unread }]}
      unread={unread}
      userId={user.user_id}
      logOut={logOut}
    >
      {waiting && (
        <p className="notice notice-info no-print mb-6">
          {user.residency_status === "rejected"
            ? "Your residency was not verified. "
            : "Your account is waiting for the HOA administrator to verify your residency. You can look at the calendar, but you cannot book yet. "}
          <Link href="/account" className="font-semibold underline underline-offset-4">
            {user.residency_status === "rejected"
              ? "See the reason and upload a new proof."
              : user.proof_of_residency_url
                ? "See your account."
                : "Upload your proof of residency."}
          </Link>
        </p>
      )}
      {!user.username && (
        <p className="notice notice-info no-print mb-6">
          You can now log in with a username.{" "}
          <Link href="/account" className="font-semibold underline underline-offset-4">
            Choose yours in Settings.
          </Link>
        </p>
      )}
      {children}
    </AppShell>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ShellLoading />}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}
