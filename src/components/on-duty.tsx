import { Avatar } from "@/components/app-shell";
import { formatTime } from "@/lib/time";

export type OnDutyRow = { full_name: string; avatar_color: string | null; checked_in_at: string };

// The guard (or guards) at the gate right now, from the guard_on_duty view.
export default function OnDuty({ rows }: { rows: OnDutyRow[] }) {
  if (rows.length === 0) {
    return <p className="panel text-[0.9375rem] text-ink-soft">No guard has checked in right now.</p>;
  }
  return (
    <ul className="list-card">
      {rows.map((row) => (
        <li key={`${row.full_name}-${row.checked_in_at}`} className="flex items-center gap-3 p-4">
          <Avatar name={row.full_name} color={row.avatar_color} className="size-10" />
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold">{row.full_name}</span>
            <span className="number block text-[0.8125rem] text-ink-soft">On duty since {formatTime(row.checked_in_at)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
