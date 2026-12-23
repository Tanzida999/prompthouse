"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowRight, Play } from "lucide-react";
import { PromptBadges } from "@/components/library/PromptBadges";
import type { PublicPrompt } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { ReelScene } from "./reel-scenes";

export type ReelItem = Pick<PublicPrompt, "slug" | "title" | "short_description" | "type" | "tier" | "tone"> & {
  priceLabel: string;
};

/** Seconds of "footage" each prompt stands for in the timecode. */
const CLIP_SECONDS = 8;
/** How much page scroll each prompt gets, in viewport heights. */
const SCROLL_PER_CLIP = 0.9;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const timecode = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * Homepage showreel: the screen pins while you scroll, and each prompt's scene
 * plays forward or backward with the scroll position, like scrubbing a video.
 * Scroll position → one number per scene (--p), eased a little each frame so it
 * glides like playback. With reduced motion: a plain list of still frames.
 */
export function ScrollReel({ items }: { items: ReelItem[] }) {
  const reduce = useReducedMotion();
  const n = items.length;
  const rootRef = useRef<HTMLDivElement>(null);
  const sceneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const timeRef = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const root = rootRef.current;
    if (!root) return;
    let target = 0;
    let shown = 0;
    let raf = 0;
    let last = -1;

    const apply = (t: number) => {
      const x = t * n;
      const i = Math.min(n - 1, Math.floor(x));
      const p = t >= 1 ? 1 : x - i;
      sceneRefs.current.forEach((el, k) => el?.style.setProperty("--p", k < i ? "1" : k > i ? "0" : p.toFixed(4)));
      fillRefs.current.forEach((el, k) => el && (el.style.transform = `scaleX(${k < i ? 1 : k > i ? 0 : p})`));
      if (timeRef.current) timeRef.current.textContent = timecode(t * n * CLIP_SECONDS);
      if (i !== last) {
        last = i;
        setActive(i);
      }
    };
    const measure = () => {
      const r = root.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      target = span > 0 ? clamp01(-r.top / span) : 0;
    };
    const frame = () => {
      shown += (target - shown) * 0.16;
      if (Math.abs(target - shown) < 0.0004) shown = target;
      apply(shown);
      raf = shown === target ? 0 : requestAnimationFrame(frame);
    };
    const kick = () => {
      measure();
      if (!raf) raf = requestAnimationFrame(frame);
    };

    measure();
    shown = target;
    apply(shown);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      cancelAnimationFrame(raf);
    };
  }, [reduce, n]);

  /** Chapter buttons jump to the start of that prompt's clip. */
  const jumpTo = (k: number) => {
    const root = rootRef.current;
    if (!root) return;
    const top = root.getBoundingClientRect().top + window.scrollY;
    const span = root.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + span * ((k + 0.04) / n) });
  };

  if (!n) return null;

  if (reduce) {
    return (
      <ol className="mt-12 grid gap-10 md:grid-cols-2">
        {items.map((item) => (
          <li key={item.slug}>
            <div aria-hidden className="relative aspect-[16/10] overflow-hidden rounded-lg border border-border [container-type:inline-size]" style={{ "--p": 0.6 } as CSSProperties}>
              <ReelScene slug={item.slug} title={item.title} />
            </div>
            <ReelText item={item} className="mt-5" />
          </li>
        ))}
      </ol>
    );
  }

  const item = items[active];
  return (
    <div ref={rootRef} className="relative mt-10" style={{ height: `calc(${n * SCROLL_PER_CLIP * 100}svh + 100svh)` }}>
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] flex-col justify-center gap-5 py-4 lg:gap-6">
        <div className="grid min-h-0 items-center gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
          <div
            aria-hidden
            className="relative mx-auto aspect-[4/3] max-h-[52svh] w-full overflow-hidden rounded-lg border border-border bg-surface shadow-[0_30px_80px_-30px_rgb(155_39_65/0.45)] [container-type:inline-size] sm:aspect-[16/10] lg:max-h-[66svh]"
          >
            {items.map((it, k) => (
              <div
                key={it.slug}
                ref={(el) => {
                  sceneRefs.current[k] = el;
                }}
                className={cn("absolute inset-0 transition-opacity duration-500", k === active ? "opacity-100" : "opacity-0")}
                style={{ "--p": 0 } as CSSProperties}
              >
                <ReelScene slug={it.slug} title={it.title} />
              </div>
            ))}
          </div>
          <ReelText key={item.slug} item={item} index={active} total={n} className="reel-text-in" />
        </div>

        {/* Player bar: timecode + one segment (chapter) per prompt. */}
        <div className="flex items-center gap-3 sm:gap-4">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-fg">
            <Play className="size-4 translate-x-px fill-current" />
          </span>
          <span className="w-20 shrink-0 font-mono text-xs tabular-nums text-muted">
            <span ref={timeRef}>0:00</span> / {timecode(n * CLIP_SECONDS)}
          </span>
          <ol className="flex flex-1 gap-1.5" aria-label="Chapters">
            {items.map((it, k) => (
              <li key={it.slug} className="flex-1">
                <button
                  type="button"
                  onClick={() => jumpTo(k)}
                  aria-current={k === active ? "step" : undefined}
                  className="group block w-full rounded-sm py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="relative block h-1 overflow-hidden rounded-full bg-border-strong">
                    <span
                      ref={(el) => {
                        fillRefs.current[k] = el;
                      }}
                      className="absolute inset-0 origin-left bg-accent-text"
                      style={{ transform: "scaleX(0)" }}
                    />
                  </span>
                  <span
                    className={cn(
                      "mt-2 hidden truncate text-xs md:block",
                      k === active ? "text-fg" : "text-muted group-hover:text-fg",
                    )}
                  >
                    {it.title}
                  </span>
                  <span className="sr-only md:hidden">{it.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function ReelText({ item, index, total, className }: { item: ReelItem; index?: number; total?: number; className?: string }) {
  return (
    <div className={className}>
      {index !== undefined && total ? (
        <p className="eyebrow">
          {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </p>
      ) : null}
      <PromptBadges prompt={item} className="mt-3 flex flex-wrap gap-1.5" />
      <h3 className="mt-3 font-display text-3xl leading-tight lg:text-4xl">{item.title}</h3>
      <p className="mt-2 line-clamp-3 min-h-[4.875em] text-sm leading-relaxed text-muted lg:min-h-0 lg:text-base">{item.short_description}</p>
      <div className="mt-4 flex items-center gap-4">
        <Link
          href={`/library/${item.slug}`}
          aria-label={`View prompt: ${item.title}`}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-[0.9375rem] font-medium text-accent-fg hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
        >
          View prompt
          <ArrowRight aria-hidden className="size-4" />
        </Link>
        <span className="text-sm">{item.priceLabel}</span>
      </div>
    </div>
  );
}
