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

export default function NotificationToast({ userId }: { userId: string }) {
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
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const row = payload.new as { message: string; link: string | null };
          setLeaving(false);
          setToast({ message: row.message, link: row.link });
          if (audio.current?.state === "running") chime(audio.current);
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      window.removeEventListener("pointerdown", unlock);
      void supabase.removeChannel(channel);
    };
  }, [userId, router]);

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
        className={`pointer-events-auto flex items-start gap-3 rounded-2xl bg-brand p-4 text-on-brand shadow-high ${leaving ? "animate-toast-out" : "animate-toast-in"}`}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime text-brand">
          <Icon name="bell" className="size-5" />
        </span>
        <span className="min-w-0 text-[0.9375rem] leading-snug font-medium">{toast.message}</span>
      </Link>
    </div>
  );
}
