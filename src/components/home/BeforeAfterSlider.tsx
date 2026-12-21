"use client";

import Image from "next/image";
import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { MoveHorizontal } from "lucide-react";

type Props = {
  before: { src: string; alt: string; label: string };
  after: { src: string; alt: string; label: string };
};

/**
 * Drag (mouse/touch) or use the keyboard (arrows, Home/End, PageUp/PageDown)
 * to compare two images. The handle is an ARIA slider.
 */
export function BeforeAfterSlider({ before, after }: Props) {
  const [pos, setPos] = useState(40);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const setFromX = useCallback((clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setFromX(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) setFromX(e.clientX);
  };
  const onPointerUp = () => {
    dragging.current = false;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2, PageDown: -10, PageUp: 10 }[e.key];
    if (step !== undefined) setPos((p) => Math.min(100, Math.max(0, p + step)));
    else if (e.key === "Home") setPos(0);
    else if (e.key === "End") setPos(100);
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={box}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="relative aspect-[16/10] w-full cursor-ew-resize touch-pan-y select-none overflow-hidden rounded-lg border border-border bg-surface"
    >
      <Image src={before.src} alt={before.alt} fill sizes="(min-width: 1280px) 1200px, 100vw" className="object-cover" draggable={false} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
        <Image src={after.src} alt={after.alt} fill sizes="(min-width: 1280px) 1200px, 100vw" className="object-cover" draggable={false} />
      </div>

      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-white backdrop-blur sm:left-4 sm:top-4">
        {before.label}
      </span>
      <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-accent px-3 py-1 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-accent-fg sm:right-4 sm:top-4">
        {after.label}
      </span>

      <div className="pointer-events-none absolute inset-y-0 w-px bg-white/90 shadow-[0_0_0_1px_rgb(0_0_0/0.15)]" style={{ left: `${pos}%` }}>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`Comparison: ${before.label} vs ${after.label}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pos)}
          aria-valuetext={`${Math.round(100 - pos)}% ${after.label}`}
          onKeyDown={onKeyDown}
          className="pointer-events-auto absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[#16110f] shadow-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <MoveHorizontal aria-hidden className="size-5" />
        </div>
      </div>
    </div>
  );
}
