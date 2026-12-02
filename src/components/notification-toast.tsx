"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import Icon from "./icon";

// A new notification pops up for 3 seconds with a soft two-note chime: at the
// top of a phone screen, at the bottom right of a computer screen. The page
// is refreshed at the same time so the counts in the menu stay right.

type Toast = { message: string; link: string | null };

function chime(ctx: AudioContext) {
  [659.25, 987.77].forEach((frequency, index) => {
    const start = ctx.currentTime + index * 0.12;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.5);
  });
}

export default function NotificationToast() {
  const router = useRouter();
  const [toast, setToast] = useState<Toast | null>(null);
  const [leaving, setLeaving] = useState(false);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    // shortcut: a browser keeps sound off until the person has touched the
    // page once, so a notification before the first tap is silent.
    const unlock = () => {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    };
    window.addEventListener("pointerdown", unlock, { once: true });

    const supabase = getSupabase();
    // The newest notification already seen. The first check only learns it,
    // so old notifications do not pop up when a page opens.
    let last: number | undefined;
    async function check() {
      if (document.hidden) return;
      const { data, error } = await supabase
        .from("notifications")
        .select("notification_id, message, link")
        .gt("notification_id", last ?? 0)
        .order("notification_id", { ascending: false })
        .limit(1);
      if (error) return;
      const row = data[0];
      const known = last !== undefined;
      last = row?.notification_id ?? last ?? 0;
      if (!row || !known) return;
      setLeaving(false);
      setToast({ message: row.message, link: row.link });
      if (audio.current?.state === "running") chime(audio.current);
      router.refresh();
    }
    void check();
    // shortcut: a check every 5 seconds, so a pop-up can be up to 5 seconds
    // late. Realtime is quicker but needs project settings that failed to
    // deliver; upgrade to it when those are sorted out.
    const timer = setInterval(check, 5000);

    return () => {
      clearInterval(timer);
      window.removeEventListener("pointerdown", unlock);
    };
  }, [router]);

  useEffect(() => {
    if (!toast) return;
    const hide = setTimeout(() => setLeaving(true), 3000);
    const gone = setTimeout(() => setToast(null), 3200);
    return () => {
      clearTimeout(hide);
      clearTimeout(gone);
    };
  }, [toast]);

  if (!toast) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print pointer-events-none fixed inset-x-3 top-3 z-50 [--toast-from:-0.75rem] sm:inset-x-auto sm:top-auto sm:right-6 sm:bottom-6 sm:w-96 sm:[--toast-from:0.75rem]"
    >
      <Link
        href={toast.link ?? "/notifications"}
        className={`pointer-events-auto flex items-start gap-3 rounded-2xl bg-stage p-4 text-on-stage shadow-high ${leaving ? "animate-toast-out" : "animate-toast-in"}`}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime text-on-lime">
          <Icon name="bell" className="size-5" />
        </span>
        <span className="min-w-0 text-[0.9375rem] leading-snug font-medium">{toast.message}</span>
      </Link>
    </div>
  );
}
