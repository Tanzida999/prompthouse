"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/cn";

type Props = {
  poster: string | null;
  src?: string | null;
  alt: string;
  sizes: string;
  priority?: boolean;
  /** "hover": play while hovered (touch devices: while in view). "inview": play while visible. */
  mode?: "hover" | "inview";
  className?: string;
};

/**
 * Poster image + muted looping preview video. The video file isn't
 * requested until the first hover / scroll into view, so grids stay light.
 * Never plays with prefers-reduced-motion.
 */
export function PreviewVideo({ poster, src, alt, sizes, priority, mode = "hover", className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const [active, setActive] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!src || reduce) return;
    const el = ref.current;
    if (!el) return;
    const touch = window.matchMedia("(hover: none)").matches;
    const useView = mode === "inview" || touch;

    if (useView) {
      const io = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { threshold: 0.6 });
      io.observe(el);
      return () => io.disconnect();
    }
    const card = (el.closest("[data-card]") as HTMLElement | null) ?? el;
    const on = () => setActive(true);
    const off = () => setActive(false);
    card.addEventListener("pointerenter", on);
    card.addEventListener("pointerleave", off);
    card.addEventListener("focusin", on);
    card.addEventListener("focusout", off);
    return () => {
      card.removeEventListener("pointerenter", on);
      card.removeEventListener("pointerleave", off);
      card.removeEventListener("focusin", on);
      card.removeEventListener("focusout", off);
    };
  }, [src, reduce, mode]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (active) v.play().catch(() => {});
    else v.pause();
  }, [active, loaded]);

  const [wantVideo, setWantVideo] = useState(false);
  if (active && !wantVideo) setWantVideo(true);

  return (
    <div ref={ref} className={cn("relative overflow-hidden bg-surface-2", className)}>
      {poster ? (
        <Image
          src={poster}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_90%_at_30%_10%,var(--accent),transparent_60%)]" />
      )}
      {src && wantVideo ? (
        <video
          ref={videoRef}
          src={src}
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden
          tabIndex={-1}
          onLoadedData={() => setLoaded(true)}
          className={cn(
            "absolute inset-0 size-full object-cover transition-opacity duration-500",
            loaded && active ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}
    </div>
  );
}
