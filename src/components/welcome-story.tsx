"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useRef, useState } from "react";
import Icon from "./icon";
import Reveal from "./reveal";
import StatusBadge from "./status-badge";

// "How a request travels", in three scenes. On a computer the section pins to
// the screen and the scene changes as the visitor scrolls through it (the
// scroll position picks the scene). On a phone there is nothing to pin, so the
// three scenes are plain cards one after another. Everything drawn here is
// sample data.

const steps = [
  {
    title: "A resident sends a request.",
    text: "They pick a free hour from the calendar. The fee, the deposit, and the down payment are computed from your rates, so nobody adds them up by hand.",
  },
  {
    title: "You see it the moment it arrives.",
    text: "The Requests count goes up and a pop-up tells you. Check the proof of payment, then approve, or reject with a reason the resident will read.",
  },
  {
    title: "The guard checks one number.",
    text: "An approved booking gets a reference number such as RB-0013. At the gate the guard types it and sees valid, not today, or not approved.",
  },
];

function SceneRequest() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Your request</p>
          <p className="display mt-1 text-2xl">Clubhouse</p>
          <p className="number text-sm text-ink-soft">Sat, Nov 21 · 1:00 PM to 5:00 PM</p>
        </div>
        <StatusBadge status="pending" />
      </div>
      <dl className="number flex flex-col gap-2 border-t border-line pt-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">4 hours at ₱500.00</dt>
          <dd className="font-medium">₱2,000.00</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">50 monobloc chairs</dt>
          <dd className="font-medium">₱250.00</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">Deposit</dt>
          <dd className="font-medium">₱1,000.00</dd>
        </div>
        <div className="mt-1 flex justify-between gap-3 border-t border-line pt-3 text-base">
          <dt className="font-semibold">To pay</dt>
          <dd className="font-semibold">₱3,250.00</dd>
        </div>
      </dl>
    </div>
  );
}

function SceneQueue() {
  const rows = [
    ["Dela Cruz", "Clubhouse, Sat 1:00 PM"],
    ["Reyes", "Pool, Sun 9:00 AM"],
    ["Santos", "Court, Sun 4:00 PM"],
  ];
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="display text-2xl">Requests</p>
        <span className="number rounded-full bg-brand px-2.5 py-0.5 text-sm font-semibold text-on-brand">3</span>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {rows.map(([name, what]) => (
          <li key={name} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{name}</span>
              <span className="number block truncate text-sm text-ink-soft">{what}</span>
            </span>
            <StatusBadge status="pending" />
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap gap-2">
        <span className="btn btn-primary btn-small pointer-events-none">Approve</span>
        <span className="btn btn-quiet btn-small pointer-events-none">Reject with a reason</span>
      </div>
    </div>
  );
}

function SceneGate() {
  return (
    <div className="rounded-2xl bg-approved-tint p-5">
      <div className="flex items-center gap-3 text-approved">
        <Icon name="check" className="size-9" />
        <p className="display text-3xl">Valid. Admit.</p>
      </div>
      <p className="mt-4 font-mono text-2xl font-semibold tracking-wider text-ink">RB-0013</p>
      <p className="number text-sm text-ink-soft">Clubhouse · 1:00 PM to 5:00 PM</p>
    </div>
  );
}

const scenes = [SceneRequest, SceneQueue, SceneGate];

const frame = "w-full max-w-md rounded-3xl border border-line bg-surface p-5 text-ink shadow-high sm:p-7";

function Pinned() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (value) =>
    setActive(Math.min(steps.length - 1, Math.floor(value * steps.length))),
  );
  const Scene = scenes[active];

  return (
    <div ref={ref} className="relative hidden h-[300vh] lg:block">
      <div className="sticky top-0 grid h-dvh grid-cols-[minmax(0,1fr)_28rem] items-center gap-16 pt-16">
        <ol className="flex flex-col gap-2">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className={`border-l-2 py-4 pl-6 transition-[opacity,border-color] duration-500 ${
                index === active ? "border-lime opacity-100" : "border-on-brand/20 opacity-40"
              }`}
            >
              <span className="number text-sm font-semibold text-lime">{String(index + 1).padStart(2, "0")}</span>
              <h3 className="display mt-1 text-4xl">{step.title}</h3>
              <p className="mt-3 max-w-md text-on-brand/75">{step.text}</p>
            </li>
          ))}
        </ol>
        <div aria-hidden="true">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              className={frame}
              initial={{ opacity: 0, y: 28, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
              exit={{ opacity: 0, y: -18, scale: 0.98, transition: { duration: 0.28, ease: "easeIn" } }}
            >
              <Scene />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Stacked() {
  return (
    <ol className="flex flex-col gap-4 lg:hidden">
      {steps.map((step, index) => {
        const Scene = scenes[index];
        return (
          <Reveal as="li" key={step.title} className="rounded-3xl bg-on-brand/[0.07] p-5 sm:p-7">
            <span className="number text-sm font-semibold text-lime">{String(index + 1).padStart(2, "0")}</span>
            <h3 className="display mt-1 text-[1.75rem]">{step.title}</h3>
            <p className="mt-2 text-on-brand/75">{step.text}</p>
            <div className={`${frame} mt-5 max-w-none`} aria-hidden="true">
              <Scene />
            </div>
          </Reveal>
        );
      })}
    </ol>
  );
}

export default function Story() {
  return (
    <>
      <Stacked />
      <Pinned />
    </>
  );
}
