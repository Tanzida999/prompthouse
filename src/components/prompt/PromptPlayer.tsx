"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { Play } from "lucide-react";
import { ReelScene } from "@/components/home/reel-scenes";
import { scrollToProgress, timecode, useScrollProgress } from "@/components/motion/useScrollProgress";
import { cn } from "@/lib/cn";
import { PlainSiteMock } from "./BeforeAfter";

/** Timeline, as fractions of the scroll: hold on "before", wipe, then play "after". */
const WIPE_START = 0.1;
const WIPE_END = 0.28;
const TOTAL_SECONDS = 12;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

type Props = {
  slug: string;
  title: string;
  beforeVideoUrl: string | null;
  /** An uploaded recording of the finished site: scrubbed frame by frame if present. */
  afterVideoUrl: string | null;
  /** Shown instead when the visitor prefers reduced motion (the static before/after). */
  children: ReactNode;
};

/**
 * Prompt page player: pins while you scroll. First the plain "before" site,
 * then a wipe reveals what the prompt builds, which plays forward or backward
 * with the scroll like scrubbing a video. Uses the uploaded "after" video when
 * there is one, else the drawn scene. Public catalog fields only.
 */
export function PromptPlayer({ slug, title, beforeVideoUrl, afterVideoUrl, children }: Props) {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const beforeRef = useRef<HTMLDivElement>(null);
  const edgeRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [after, setAfter] = useState(false);

  useScrollProgress(
    rootRef,
    (t) => {
      const wipe = clamp01((t - WIPE_START) / (WIPE_END - WIPE_START));
      const p = clamp01((t - WIPE_END) / (1 - WIPE_END));
      sceneRef.current?.style.setProperty("--p", p.toFixed(4));
      if (beforeRef.current) beforeRef.current.style.clipPath = `inset(0 0 0 ${(wipe * 100).toFixed(2)}%)`;
      if (edgeRef.current) {
        edgeRef.current.style.left = `${(wipe * 100).toFixed(2)}%`;
        edgeRef.current.style.opacity = wipe > 0 && wipe < 1 ? "1" : "0";
      }
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${t})`;
      if (timeRef.current) timeRef.current.textContent = timecode(t * TOTAL_SECONDS);
      const v = videoRef.current;
      if (v && v.duration) {
        const at = p * (v.duration - 0.05);
        if (Math.abs(v.currentTime - at) > 1 / 30) v.currentTime = at;
      }
      setAfter(wipe >= 0.5);
    },
    !reduce,
  );

  if (reduce) return <>{children}</>;

  return (
    <div ref={rootRef} className="relative" style={{ height: "calc(220svh + 100svh)" }}>
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] flex-col justify-center gap-4 py-4">
        <p className="flex items-center gap-2 text-sm text-muted" aria-live="polite">
          {after ? (
            <>
              <span className="eyebrow text-accent-text">After</span> Built with this prompt
            </>
          ) : (
            <>
              <span className="eyebrow">Before</span> A plain AI-generated site
            </>
          )}
        </p>

        <div
          role="img"
          aria-label={`A plain AI-generated site turning into what “${title}” builds, playing as you scroll`}
          className="relative mx-auto aspect-[4/3] max-h-[62svh] w-full overflow-hidden rounded-lg border border-border bg-surface shadow-[0_30px_80px_-30px_rgb(155_39_65/0.45)] [container-type:inline-size] sm:aspect-[16/10] lg:max-h-[68svh]"
        >
          <div ref={sceneRef} className="absolute inset-0" style={{ "--p": 0 } as CSSProperties}>
            {afterVideoUrl ? (
              <video
                ref={videoRef}
                src={afterVideoUrl}
                muted
                playsInline
                preload="auto"
                className="absolute inset-0 size-full object-cover"
              />
            ) : (
              <ReelScene slug={slug} title={title} />
            )}
          </div>
          <div ref={beforeRef} className="absolute inset-0">
            {beforeVideoUrl ? (
              <video src={beforeVideoUrl} muted playsInline autoPlay loop className="absolute inset-0 size-full object-cover" />
            ) : (
              <PlainSiteMock />
            )}
          </div>
          <span ref={edgeRef} aria-hidden className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-accent-text opacity-0 shadow-[0_0_24px_4px_rgb(229_137_155/0.6)]" />
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-fg">
            <Play className="size-4 translate-x-px fill-current" />
          </span>
          <span className="w-20 shrink-0 font-mono text-xs tabular-nums text-muted">
            <span ref={timeRef}>0:00</span> / {timecode(TOTAL_SECONDS)}
          </span>
          <div className="relative flex-1">
            <span className="relative block h-1 overflow-hidden rounded-full bg-border-strong">
              <span ref={fillRef} className="absolute inset-0 origin-left bg-accent-text" style={{ transform: "scaleX(0)" }} />
            </span>
            <div className="mt-1 flex text-xs">
              <button
                type="button"
                onClick={() => scrollToProgress(rootRef.current, 0)}
                className={cn("min-w-16 rounded-sm py-2 pr-3 text-left focus-visible:outline-2 focus-visible:outline-ring", after ? "text-muted hover:text-fg" : "text-fg")}
                style={{ width: `${((WIPE_START + WIPE_END) / 2) * 100}%` }}
                aria-current={after ? undefined : "step"}
              >
                Before
              </button>
              <button
                type="button"
                onClick={() => scrollToProgress(rootRef.current, WIPE_END + 0.02)}
                className={cn("rounded-sm py-2 text-left focus-visible:outline-2 focus-visible:outline-ring", after ? "text-fg" : "text-muted hover:text-fg")}
                aria-current={after ? "step" : undefined}
              >
                After
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
