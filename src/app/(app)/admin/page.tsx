import type { Metadata } from "next";
import Link from "next/link";
import EmptyState from "@/components/empty-state";
import Icon from "@/components/icon";
import OnDuty, { type OnDutyRow } from "@/components/on-duty";
import PageHeader from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { getServerSupabase } from "@/lib/supabase-server";
import { addDays, formatDate, formatDateTime, formatTime, manilaToIso, todayInManila } from "@/lib/time";

export const metadata: Metadata = {
  title: "Dashboard | ReserBa",
};

type TodayRow = {
  reservation_id: number;
  reference_no: string | null;
  start_at: string;
  end_at: string;
  guest_name: string | null;
  amenities: { name: string } | null;
  booker: { full_name: string } | null;
};

// The administrator's first screen (FR-30): what is waiting for a decision,
// and who is using the amenities today.
export default async function AdminDashboardPage() {
  await requireRole("admin");
  const supabase = await getServerSupabase();
  const today = todayInManila();
  const dayStart = manilaToIso(today, "00:00");
  const dayEnd = manilaToIso(addDays(today, 1), "00:00");

  const [requests, residents, payments, todayResult, dutyResult, shiftsResult] = await Promise.all([
    supabase.from("reservations").select("reservation_id", { count: "exact", head: true }).eq("status", "pending"),
    supabase
      .from("users")
      .select("user_id", { count: "exact", head: true })
      .eq("role", "resident")
      .eq("residency_status", "pending"),
    supabase.from("payments").select("payment_id", { count: "exact", head: true }).eq("status", "submitted"),
    supabase
      .from("reservations")
      .select(
        "reservation_id, reference_no, start_at, end_at, guest_name, amenities(name), booker:users!reservations_user_id_fkey(full_name)",
      )
      .eq("status", "approved")
      .lt("start_at", dayEnd)
      .gt("end_at", dayStart)
      .order("start_at"),
    supabase.from("guard_on_duty").select("full_name, avatar_color, checked_in_at").order("checked_in_at"),
    supabase
      .from("guard_duty")
      .select("duty_id, checked_in_at, checked_out_at, users(full_name)")
      .order("checked_in_at", { ascending: false })
      .limit(6),
  ]);
  const onDuty = (dutyResult.data ?? []) as OnDutyRow[];
  const shifts = (shiftsResult.data ?? []) as unknown as Array<{
    duty_id: number;
    checked_in_at: string;
    checked_out_at: string | null;
    users: { full_name: string } | null;
  }>;
  const todayRows = (todayResult.data ?? []) as unknown as TodayRow[];

  const waiting = [
    { count: requests.count ?? 0, label: "requests to decide", action: "Decide", href: "/admin/requests" },
    { count: residents.count ?? 0, label: "residents to verify", action: "Verify", href: "/admin/residents" },
    { count: payments.count ?? 0, label: "payment proofs to check", action: "Check", href: "/admin/requests?show=payments" },
  ];

  return (
    <>
      <PageHeader title="Dashboard" description={formatDate(new Date())}>
        <Link href="/admin/walk-in" className="btn btn-primary">
          <Icon name="plus" className="size-[1.125rem]" />
          Encode a walk-in
        </Link>
      </PageHeader>

      <section aria-labelledby="waiting-title">
        <h2 id="waiting-title" className="eyebrow mb-3">
          Waiting for you
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          {waiting.map((item, index) => {
            // The request count is the main job, so it turns dark when there is something to decide.
            const hot = index === 0 && item.count > 0;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`group flex h-full items-center justify-between gap-4 rounded-3xl border p-5 transition-[transform,box-shadow] duration-200 ease-settle hover:-translate-y-0.5 active:scale-[0.98] sm:flex-col sm:items-start sm:gap-8 sm:p-6 ${
                    hot ? "border-transparent bg-stage text-on-stage shadow-high" : "border-line bg-surface shadow-low hover:shadow-high"
                  }`}
                >
                  <span className="flex items-baseline gap-3 sm:flex-col sm:gap-2">
                    <span
                      className={`display number text-5xl sm:text-6xl ${hot ? "text-lime" : item.count > 0 ? "text-ink" : "text-ink-soft/50"}`}
                    >
                      {item.count}
                    </span>
                    <span className={`text-[0.9375rem] ${hot ? "text-on-stage/80" : "text-ink-soft"}`}>{item.label}</span>
                  </span>
                  <span
                    className={`flex shrink-0 items-center gap-1 text-sm font-semibold ${hot ? "text-on-stage" : item.count > 0 ? "text-brand" : "text-ink-soft"}`}
                  >
                    {item.count > 0 ? item.action : "All clear"}
                    {item.count > 0 && (
                      <Icon
                        name="chevron-right"
                        className="size-4 transition-transform duration-200 ease-settle group-hover:translate-x-0.5"
                      />
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="duty-title" className="mt-8">
        <h2 id="duty-title" className="eyebrow mb-3">
          Guard on duty
        </h2>
        <OnDuty rows={onDuty} />
        {shifts.length > 0 && (
          <details className="mt-3 text-[0.9375rem]">
            <summary className="cursor-pointer font-semibold">Recent shifts</summary>
            <ul className="mt-2 flex flex-col gap-1 text-ink-soft">
              {shifts.map((shift) => (
                <li key={shift.duty_id} className="number">
                  {shift.users?.full_name ?? "A guard"}: in {formatDateTime(shift.checked_in_at)},{" "}
                  {shift.checked_out_at ? `out ${formatDateTime(shift.checked_out_at)}` : "still on duty"}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section aria-labelledby="today-title" className="mt-8">
        <h2 id="today-title" className="eyebrow mb-3">
          Approved for today
        </h2>
        {todayRows.length === 0 ? (
          <EmptyState icon="calendar" title="Nothing booked today">Approved reservations for today appear here.</EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table number">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Amenity</th>
                  <th>Reserved for</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {todayRows.map((row) => (
                  <tr key={row.reservation_id}>
                    <td className="whitespace-nowrap">
                      {formatTime(row.start_at)} to {formatTime(row.end_at)}
                    </td>
                    <td>{row.amenities?.name}</td>
                    <td>{row.guest_name ?? row.booker?.full_name}</td>
                    <td>
                      <Link
                        href={`/admin/requests/${row.reservation_id}`}
                        className="font-mono font-medium text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand"
                      >
                        {row.reference_no}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
