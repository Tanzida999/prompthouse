import type { CSSProperties, ReactNode } from "react";

/**
 * "Footage" for the homepage scroll reel. Each scene is plain HTML/CSS driven by
 * one custom property, --p (0 → 1), which ScrollReel sets from the scroll
 * position. Nothing here re-renders while scrolling: the browser just
 * recomputes these calc() values, so it plays like scrubbing a video.
 * Sizes use cqw (the screen is a size container), so scenes scale to any width.
 * Purely decorative: every scene is aria-hidden by its parent.
 */

/** 0 before `a`, 1 after `b`, linear in between. */
const ramp = (a: number, b: number) => `clamp(0, calc((var(--p) - ${a}) / ${b - a}), 1)`;
/** 0 at both ends, 1 in the middle: for "explode then reassemble". */
const hump = "calc(var(--p) * (1 - var(--p)) * 4)";

type Scene = (props: { title: string }) => ReactNode;

function Words({ text, from, step, className, style }: { text: string; from: number; step: number; className?: string; style?: CSSProperties }) {
  return (
    <span className={className} style={style}>
      {text.split(" ").map((w, i) => {
        const r = ramp(from + i * step, from + i * step + 0.12);
        return (
          <span
            key={i}
            className="inline-block"
            style={{ opacity: r, transform: `translateY(calc((1 - ${r}) * 0.6em))`, marginRight: "0.25em" }}
          >
            {w}
          </span>
        );
      })}
    </span>
  );
}

function FakeNav({ dark = true }: { dark?: boolean }) {
  const c = dark ? "bg-white/25" : "bg-black/20";
  return (
    <div className="absolute inset-x-[5cqw] top-[4cqw] flex items-center justify-between">
      <span className={`h-[1.2cqw] w-[9cqw] rounded-full ${dark ? "bg-white/60" : "bg-black/60"}`} />
      <span className="flex gap-[1.6cqw]">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`h-[1cqw] w-[5cqw] rounded-full ${c}`} />
        ))}
      </span>
    </div>
  );
}

const Velvet: Scene = () => (
  <div className="absolute inset-0 overflow-hidden bg-[#12060a]">
    {[
      { c: "#9b2741", x: 10, y: 20, s: 55, dx: 28, dy: -6 },
      { c: "#e5899b", x: 55, y: 45, s: 40, dx: -22, dy: -14 },
      { c: "#4a0f1d", x: 30, y: 60, s: 60, dx: 14, dy: -24 },
    ].map((b, i) => (
      <span
        key={i}
        className="absolute rounded-full"
        style={{
          left: `${b.x}cqw`,
          top: `${b.y}%`,
          width: `${b.s}cqw`,
          height: `${b.s}cqw`,
          background: `radial-gradient(circle, ${b.c} 0%, transparent 65%)`,
          filter: "blur(3cqw)",
          transform: `translate(calc(var(--p) * ${b.dx}cqw), calc(var(--p) * ${b.dy}cqw)) scale(calc(1 + var(--p) * 0.5))`,
        }}
      />
    ))}
    <FakeNav />
    <div className="absolute inset-x-[6cqw] bottom-[9cqw] font-display leading-[0.95] text-[#f6e9ec]" style={{ fontSize: "8.5cqw" }}>
      <Words text="Scroll that feels" from={0.05} step={0.07} />
      <br />
      <Words text="like velvet." from={0.3} step={0.08} className="italic text-[#e5899b]" />
    </div>
  </div>
);

const Monolith: Scene = () => (
  <div className="absolute inset-0 overflow-hidden bg-[#0a0a0a] text-[#f2f0ec]">
    <FakeNav />
    <div
      className="absolute top-[12cqw] whitespace-nowrap font-display leading-none"
      style={{ fontSize: "20cqw", transform: "translateX(calc(6cqw - var(--p) * 60cqw))" }}
    >
      MONOLITH — STUDIO
    </div>
    <div className="absolute inset-x-[6cqw] bottom-0 top-[36cqw] grid grid-cols-3 gap-[2cqw]">
      {[0.4, 1, 0.65].map((speed, i) => (
        <span
          key={i}
          className={i === 1 ? "rounded-t-[1cqw] bg-[#9b2741]" : "rounded-t-[1cqw] bg-gradient-to-b from-[#2a2627] to-[#141213]"}
          style={{ transform: `translateY(calc((1 - var(--p)) * ${speed * 30}cqw))` }}
        />
      ))}
    </div>
    {/* Curtain page transition at the end of the clip. */}
    <div
      className="absolute inset-0 bg-[#9b2741]"
      style={{ transform: `translateY(calc(100% - ${ramp(0.72, 1)} * 200%))` }}
    />
  </div>
);

const Orbit: Scene = () => (
  <div className="absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_50%_55%,#2a0d15,#0b0a0b_70%)]">
    <svg viewBox="0 0 100 62.5" className="absolute inset-0 size-full" aria-hidden>
      <g style={{ transformOrigin: "50px 33px", transform: "rotate(calc(-14deg + var(--p) * 200deg))" }}>
        <ellipse cx="50" cy="33" rx="34" ry="11" fill="none" stroke="#e5899b" strokeOpacity="0.45" strokeWidth="0.25" />
        <circle cx="84" cy="33" r="1.3" fill="#fff" />
        <circle cx="16" cy="33" r="0.8" fill="#e5899b" />
      </g>
    </svg>
    {/* Sphere halves split apart mid-clip and come back together. */}
    {[
      { clip: "inset(0 0 50% 0)", dy: -9 },
      { clip: "inset(50% 0 0 0)", dy: 9 },
    ].map((h, i) => (
      <span
        key={i}
        className="absolute left-1/2 top-[53%] size-[26cqw] rounded-full bg-[radial-gradient(circle_at_35%_30%,#f3a3b4,#9b2741_45%,#3a0f1a_80%)]"
        style={{ clipPath: h.clip, transform: `translate(-50%, -50%) translateY(calc(${hump} * ${h.dy}cqw))` }}
      />
    ))}
    {[
      [-24, -12],
      [22, -14],
      [-20, 13],
      [25, 11],
    ].map(([dx, dy], i) => (
      <span
        key={i}
        className="absolute left-1/2 top-[53%] size-[3cqw] rounded-[0.6cqw] border border-[#e5899b]/60 bg-[#1e1b1c]"
        style={{
          opacity: hump,
          transform: `translate(-50%, -50%) translate(calc(${hump} * ${dx}cqw), calc(${hump} * ${dy}cqw)) rotate(calc(var(--p) * ${90 + i * 40}deg))`,
        }}
      />
    ))}
    <span className="absolute bottom-[4cqw] left-[5cqw] font-mono text-[#a39a95]" style={{ fontSize: "1.6cqw" }}>
      ORBIT / EXPLODED VIEW
    </span>
  </div>
);

const Kinetic: Scene = () => (
  <div className="absolute inset-0 flex flex-col justify-center gap-[1cqw] overflow-hidden bg-[#f3eee8] text-[#16110f]">
    {["MOTION MOTION MOTION", "kinetic kinetic kinetic", "TYPE TYPE TYPE TYPE", "marquee marquee marquee"].map((t, i) => {
      const dir = i % 2 ? 1 : -1;
      return (
        <div
          key={i}
          className={`whitespace-nowrap font-display leading-[0.9] ${i % 2 ? "italic text-[#9b2741]" : ""}`}
          style={{
            fontSize: "12cqw",
            transform: `translateX(calc(${dir > 0 ? -60 : 0}cqw + var(--p) * ${dir * 50}cqw)) skewX(calc(${hump} * ${dir * -12}deg))`,
          }}
        >
          {t}
        </div>
      );
    })}
  </div>
);

const Paper: Scene = () => (
  <div className="absolute inset-0 overflow-hidden bg-[#f2ece3] text-[#16110f]">
    <FakeNav dark={false} />
    <div className="absolute left-[6cqw] top-[14cqw] font-display leading-[0.95]" style={{ fontSize: "8cqw" }}>
      <Words text="Paper" from={0} step={0.1} />
      <br />
      <Words text="Atelier" from={0.12} step={0.1} className="italic text-[#7a1e33]" />
    </div>
    <div className="absolute left-[6cqw] top-[38cqw] grid w-[28cqw] gap-[1.4cqw]">
      {[1, 0.85, 0.92, 0.6].map((w, i) => (
        <span key={i} className="h-[0.8cqw] rounded-full bg-[#16110f]/25" style={{ width: `calc(${ramp(0.2 + i * 0.08, 0.45 + i * 0.08)} * ${w * 100}%)` }} />
      ))}
    </div>
    <div
      className="absolute right-[6cqw] top-[12cqw] h-[44cqw] w-[38cqw] bg-[linear-gradient(160deg,#d8c3b3,#9b2741_70%,#4a0f1d)]"
      style={{
        clipPath: `inset(calc((1 - ${ramp(0.1, 0.55)}) * 100%) 0 0 0)`,
        transform: "translateY(calc((0.5 - var(--p)) * 6cqw))",
      }}
    />
    <span className="absolute bottom-[4cqw] left-[6cqw] font-mono tracking-widest text-[#6b625d]" style={{ fontSize: "1.4cqw", opacity: ramp(0.5, 0.7) }}>
      ISSUE Nº 04
    </span>
  </div>
);

const Depth: Scene = () => (
  <div className="absolute inset-0 overflow-hidden bg-[#111013]">
    {[
      { x: 8, y: 20, w: 22, h: 28, d: 0.3, c: "#2a2627" },
      { x: 62, y: 10, w: 26, h: 34, d: 0.5, c: "#3a0f1a" },
      { x: 34, y: 36, w: 30, h: 36, d: 1, c: "#9b2741" },
      { x: 12, y: 62, w: 18, h: 22, d: 0.75, c: "#e5899b" },
      { x: 70, y: 56, w: 20, h: 26, d: 1.3, c: "#4a0f1d" },
      { x: 48, y: 4, w: 12, h: 16, d: 1.6, c: "#463e40" },
    ].map((c, i) => (
      <span
        key={i}
        className="absolute rounded-[1cqw] shadow-[0_2cqw_5cqw_rgb(0_0_0/0.5)]"
        style={{
          left: `${c.x}cqw`,
          top: `${c.y}%`,
          width: `${c.w}cqw`,
          height: `${c.h}cqw`,
          background: c.c,
          transform: `translateY(calc((0.5 - var(--p)) * ${c.d * 40}cqw)) scale(calc(0.85 + ${c.d} * 0.15))`,
        }}
      />
    ))}
  </div>
);

/** Fallback for prompts added later without a hand-made scene. */
const Generic: Scene = ({ title }) => (
  <div className="absolute inset-0 overflow-hidden bg-[#0b0a0b]">
    <span
      className="absolute -left-[10cqw] top-[10%] size-[70cqw] rounded-full bg-[radial-gradient(circle,#9b2741,transparent_65%)]"
      style={{ filter: "blur(3cqw)", transform: "translateX(calc(var(--p) * 40cqw)) scale(calc(0.8 + var(--p) * 0.5))" }}
    />
    <FakeNav />
    <div className="absolute inset-x-[6cqw] bottom-[9cqw] font-display leading-[0.95] text-[#f3eee8]" style={{ fontSize: "8cqw" }}>
      <Words text={title} from={0.08} step={0.08} />
    </div>
  </div>
);

const scenes: Record<string, Scene> = {
  "velvet-scroll-hero": Velvet,
  "monolith-studio": Monolith,
  "orbit-product-scene": Orbit,
  "kinetic-type-marquee": Kinetic,
  "paper-atelier": Paper,
  "depth-parallax-gallery": Depth,
};

export function ReelScene({ slug, title }: { slug: string; title: string }) {
  const S = scenes[slug] ?? Generic;
  return <S title={title} />;
}
