"use client";

import { useEffect, useRef, type RefObject } from "react";

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Scroll-scrubbing for a tall element with a sticky child: calls onProgress with
 * how far the page has scrolled through `ref` (0 at its top, 1 when its bottom
 * reaches the viewport bottom). The value eases toward the scroll position each
 * frame, so playback glides like a video instead of jumping with the wheel.
 * Runs only while scrolling (no idle animation loop). Off when `enabled` is false.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, onProgress: (t: number) => void, enabled: boolean) {
  const cb = useRef(onProgress);
  useEffect(() => {
    cb.current = onProgress;
  });

  useEffect(() => {
    const root = ref.current;
    if (!enabled || !root) return;
    let target = 0;
    let shown = 0;
    let raf = 0;

    const measure = () => {
      const r = root.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      target = span > 0 ? clamp01(-r.top / span) : 0;
    };
    const frame = () => {
      shown += (target - shown) * 0.16;
      if (Math.abs(target - shown) < 0.0004) shown = target;
      cb.current(shown);
      raf = shown === target ? 0 : requestAnimationFrame(frame);
    };
    const kick = () => {
      measure();
      if (!raf) raf = requestAnimationFrame(frame);
    };

    measure();
    shown = target;
    cb.current(shown);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      cancelAnimationFrame(raf);
    };
  }, [ref, enabled]);
}

/** Scrolls the page so that `ref` is `t` (0–1) of the way through. */
export function scrollToProgress(el: HTMLElement | null, t: number) {
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: top + (el.offsetHeight - window.innerHeight) * t });
}

export const timecode = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
