"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import type { ReactNode } from "react";

const EASE = [0.16, 1, 0.3, 1] as const;

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: EASE, delay },
  }),
};

type Tag = "div" | "section" | "li" | "ul" | "ol" | "dl" | "article" | "header";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: Tag;
};

/** Fades and lifts its children into view once, when scrolled into the viewport. */
export function FadeUp({ children, className, delay = 0, as = "div" }: RevealProps) {
  const reduce = useReducedMotion();
  if (reduce) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }
  const M = motion[as];
  return (
    <M
      data-reveal
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      variants={fadeUp}
      custom={delay}
    >
      {children}
    </M>
  );
}

/** Parent for a staggered group; wrap each child in <StaggerItem>. */
export function Stagger({
  children,
  className,
  as = "div",
  stagger = 0.08,
}: RevealProps & { stagger?: number }) {
  const reduce = useReducedMotion();
  if (reduce) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }
  const M = motion[as];
  return (
    <M
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: stagger } } }}
    >
      {children}
    </M>
  );
}

export function StaggerItem({ children, className, as = "div" }: RevealProps) {
  const reduce = useReducedMotion();
  if (reduce) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }
  const M = motion[as];
  return (
    <M data-reveal className={className} variants={fadeUp}>
      {children}
    </M>
  );
}
