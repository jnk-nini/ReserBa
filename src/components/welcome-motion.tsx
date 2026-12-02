"use client";

import { animate, motion, useInView, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";

// The scroll-driven pieces of the marketing page (/welcome). Each one is tied
// to how far the visitor has scrolled, not to a timer. All of them hold still
// for a person who asked their device for less motion.

// A thin lime line at the top of the screen that fills as the page is read.
export function ScrollBar() {
  const { scrollYProgress } = useScroll();
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX: scrollYProgress }}
      className="no-print fixed inset-x-0 top-0 z-40 h-[3px] origin-left bg-lime"
    />
  );
}

// Moves its content up a little slower than the page, so the hero card seems
// to float, and fades it as the hero leaves the screen.
export function Float({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 700], [0, reduced ? 0 : -70]);
  const opacity = useTransform(scrollY, [250, 700], [1, reduced ? 1 : 0.35]);
  return (
    <motion.div style={{ y, opacity }} className={className}>
      {children}
    </motion.div>
  );
}

function Word({ word, progress, range }: { word: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  return (
    <>
      <motion.span style={{ opacity }}>{word}</motion.span>{" "}
    </>
  );
}

// A statement that lights up one word at a time as it is scrolled through.
export function ScrollWords({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.8", "end 0.45"] });
  const words = text.split(" ");
  if (reduced) {
    return <p className={className}>{text}</p>;
  }
  return (
    <p ref={ref} className={className} aria-label={text}>
      {words.map((word, index) => (
        <Word key={index} word={word} progress={scrollYProgress} range={[index / words.length, (index + 1) / words.length]} />
      ))}
    </p>
  );
}

// A number that counts up from zero the first time it is seen.
export function CountUp({ to, className }: { to: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduced = useReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!seen || reduced) return;
    const controls = animate(0, to, {
      duration: 1.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setValue(Math.round(latest)),
    });
    return () => controls.stop();
  }, [seen, reduced, to]);
  return (
    <span ref={ref} className={className}>
      {reduced ? to : value}
    </span>
  );
}
