import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Icon from "@/components/icon";
import OnDuty, { type OnDutyRow } from "@/components/on-duty";
import ReservationRow from "@/components/reservation-row";
import StatusBadge from "@/components/status-badge";
import { homePathFor, requireUser } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getServerSupabase } from "@/lib/supabase-server";
import { formatClock, formatDate, formatTime, manilaMinutes } from "@/lib/time";
import type { Amenity, Reservation } from "@/lib/types";

export const metadata: Metadata = {
  title: "Home | ReserBa",
};

type Row = Reservation & { amenities: { name: string } | null; payments: Array<{ status: string }> };

function greeting() {
  const hour = manilaMinutes(new Date()) / 60;
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

// The first screen after logging in. Administrators and guards go straight to
// their own first screen. A resident sees what matters today: the next
// reservation, the requests still open, and the amenities that can be booked.
export default async function HomePage() {
  const user = await requireUser();
  if (user.role !== "resident") {
    redirect(homePathFor(user.role));
  }

  const supabase = await getServerSupabase();
  const [reservationResult, amenityResult, dutyResult] = await Promise.all([
    supabase
      .from("reservations")
      .select("*, amenities(name), payments(status)")
      .eq("user_id", user.user_id)
      .in("status", ["pending", "approved"])
      .gt("end_at", new Date().toISOString())
      .order("start_at")
      .limit(4),
    supabase.from("amenities").select("*").eq("is_active", true).order("name"),
    supabase.from("guard_on_duty").select("full_name, avatar_color, checked_in_at").order("checked_in_at"),
  ]);
  const onDuty = (dutyResult.data ?? []) as OnDutyRow[];
  const upcoming = (reservationResult.data ?? []) as unknown as Row[];
  const amenities = (amenityResult.data ?? []) as Amenity[];
  const next = upcoming[0];
  const later = upcoming.slice(1);
  const canBook = user.residency_status === "verified";
  const firstName = user.full_name.trim().split(/\s+/)[0];

  return (
    <>
      <header className="mb-6 sm:mb-9">
        <p className="eyebrow">{formatDate(new Date())}</p>
        <h1 className="display mt-2 text-[2rem] sm:text-[2.5rem]">
          {greeting()}, {firstName}.
        </h1>
      </header>

      <div className="grid gap-x-4 gap-y-8 lg:grid-cols-3">
          <section aria-labelledby="next-title" className="lg:col-span-2">
            <h2 id="next-title" className="eyebrow mb-3">
              Your next reservation
            </h2>
            {next ? (
              <Link
                href={`/reservations/${next.reservation_id}`}
                className="group block overflow-hidden rounded-2xl bg-stage text-on-stage shadow-high transition-transform duration-200 ease-settle hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between gap-4 p-5 sm:p-7">
                  <div className="min-w-0">
                    <p className="display text-[1.75rem] sm:text-[2.125rem]">{next.amenities?.name}</p>
                    <p className="number mt-2 text-base text-on-stage/85">{formatDate(next.start_at)}</p>
                    <p className="number text-base text-on-stage/85">
                      {formatTime(next.start_at)} to {formatTime(next.end_at)}
                    </p>
                  </div>
                  <StatusBadge status={next.status} />
                </div>
                <div className="flex items-end justify-between gap-4 border-t border-on-stage/15 px-5 py-4 sm:px-7">
                  <div>
                    <p className="text-[0.6875rem] font-semibold tracking-[0.14em] text-lime uppercase">
                      {next.reference_no ? "Reference number" : "Request number"}
                    </p>
                    <p className="mt-0.5 font-mono text-xl font-semibold tracking-wide">
                      {next.reference_no ?? `#${next.reservation_id}`}
                    </p>
                  </div>
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {next.status === "approved" ? "Open it" : "See the status"}
                    <Icon
                      name="arrow"
                      className="size-4 transition-transform duration-200 ease-settle group-hover:translate-x-0.5"
                    />
                  </span>
                </div>
              </Link>
            ) : (
              <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 sm:p-8">
                <p className="display text-2xl">Nothing booked yet.</p>
                <p className="mt-2 max-w-md text-[0.9375rem] text-ink-soft">
                  {canBook
                    ? "Pick an amenity and a free time. Your request shows up here with its status."
                    : "You can look at the calendar now. Booking opens once the HOA verifies your residency."}
                </p>
                <Link href={canBook ? "/book" : "/calendar"} className="btn btn-primary mt-5">
                  {canBook ? "Book an amenity" : "Open the calendar"}
                </Link>
              </div>
            )}
          </section>

          {later.length > 0 && (
            <section aria-labelledby="later-title" className="lg:col-span-2 lg:row-start-2">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 id="later-title" className="eyebrow">
                  Also coming up
                </h2>
                <Link href="/reservations" className="text-sm font-medium text-brand hover:underline">
                  All reservations
                </Link>
              </div>
              <ul className="list-card">
                {later.map((row) => (
                  <li key={row.reservation_id}>
                    <ReservationRow
                      href={`/reservations/${row.reservation_id}`}
                      amenity={row.amenities?.name ?? ""}
                      startAt={row.start_at}
                      endAt={row.end_at}
                      referenceNo={row.reference_no}
                      reservationId={row.reservation_id}
                      totalFee={row.total_fee}
                      status={row.status}
                      note={
                        row.status === "pending" && row.payments.length === 0 ? "no proof of payment yet" : undefined
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

        <section aria-labelledby="duty-title" className={later.length > 0 ? "lg:row-span-2" : ""}>
          <h2 id="duty-title" className="eyebrow mb-3">
            Guard at the gate
          </h2>
          <OnDuty rows={onDuty} />
        </section>

        <section aria-labelledby="amenities-title" className="lg:col-span-3">
          <h2 id="amenities-title" className="eyebrow mb-3">
            Amenities
          </h2>
          {amenities.length === 0 ? (
            <p className="text-[0.9375rem] text-ink-soft">No amenity is open for booking yet.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {amenities.map((amenity) => (
                <li key={amenity.amenity_id}>
                  <Link
                    href={canBook ? `/book?amenity=${amenity.amenity_id}` : "/calendar"}
                    className="group flex h-full flex-col justify-between gap-6 rounded-3xl border border-line bg-surface p-5 shadow-low transition-[transform,box-shadow] duration-200 ease-settle hover:-translate-y-0.5 hover:shadow-high active:scale-[0.98]"
                  >
                    <span>
                      <span className="display block text-2xl">{amenity.name}</span>
                      <span className="number mt-1 block text-[0.875rem] text-ink-soft">
                        {formatClock(amenity.open_time)} to {formatClock(amenity.close_time)}
                      </span>
                    </span>
                    <span className="flex items-end justify-between gap-3">
                      <span className="number text-[0.9375rem] font-semibold">
                        {formatMoney(amenity.rate_resident)}
                        <span className="font-normal text-ink-soft"> an hour</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 rounded-full bg-brand-tint px-3 py-1.5 text-sm font-semibold text-brand">
                        {canBook ? "Book" : "See"}
                        <Icon
                          name="chevron-right"
                          className="size-4 transition-transform duration-200 ease-settle group-hover:translate-x-0.5"
                        />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/calendar"
            className="mt-3 flex min-h-11 items-center gap-2 px-1 text-sm font-medium text-ink-soft transition-colors duration-150 hover:text-ink"
          >
            <Icon name="calendar" className="size-4" />
            See the free hours on the calendar
          </Link>
        </section>
      </div>
    </>
  );
}
