import type { Metadata } from "next";
import Link from "next/link";
import ActionForm from "@/components/action-form";
import EmptyState from "@/components/empty-state";
import CloseButton from "@/components/close-button";
import PageHeader from "@/components/page-header";
import { homePathFor, requireUser } from "@/lib/auth";
import { getServerSupabase } from "@/lib/supabase-server";
import { formatDateTime } from "@/lib/time";
import { markAllRead } from "./actions";

export const metadata: Metadata = {
  title: "Notifications | ReserBa",
};

// An administrator is told about new requests; a resident, about approvals.
export default async function NotificationsPage() {
  const user = await requireUser();
  const supabase = await getServerSupabase();
  const { data } = await supabase
    .from("notifications")
    .select("notification_id, message, link, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  const rows = data ?? [];

  return (
    <>
      <PageHeader title="Notifications" description="The latest 50.">
        <CloseButton fallback={homePathFor(user.role)} />
      </PageHeader>
      {rows.length === 0 ? (
        <EmptyState icon="bell" title="Nothing yet">
          New requests (for administrators) and approvals (for residents) show up here.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          {rows.some((row) => !row.read_at) && (
            <ActionForm action={markAllRead} submitLabel="Mark all as read" buttonClass="btn btn-quiet self-start" />
          )}
          <ul className="flex flex-col gap-2">
            {rows.map((row) => (
              <li key={row.notification_id} className={`panel ${row.read_at ? "" : "border-brand"}`}>
                <Link href={row.link ?? "/notifications"} className="block">
                  <span className={`block text-base ${row.read_at ? "" : "font-semibold"}`}>{row.message}</span>
                  <span className="text-sm text-ink-soft">{formatDateTime(row.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
