"use client";

import { motion, MotionConfig } from "motion/react";

// Lets a block of the first page ease into view the first time it is scrolled
// to: a rise of 40 pixels with a fade over 0.9 seconds, once, easing out so it
// settles gently. (A 16 pixel, 0.6 second rise read as the block popping in.)
// A person who asked their device for less motion gets a fade with no movement.

export function Motion({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export default function Reveal({
  children,
  delay = 0,
  className,
  as = "div",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "li";
}) {
  const Tag = as === "li" ? motion.li : motion.div;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 40, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
  );
}
