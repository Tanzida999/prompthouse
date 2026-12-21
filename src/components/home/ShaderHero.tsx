"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowDown, ArrowRight, Gift } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { home } from "@/content/home";

// The WebGL code is loaded only in the browser, after the page is interactive.
const HeroCanvas = dynamic(() => import("./HeroCanvas").then((m) => m.HeroCanvas), { ssr: false });

export function ShaderHero() {
  const target = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const { scrollYProgress } = useScroll({ target, offset: ["start start", "end start"] });

  const y = useTransform(scrollYProgress, [0, 0.5], [0, -90]);
  const opacity = useTransform(scrollYProgress, [0, 0.12, 0.38], [1, 1, 0]);
  const scale = useTransform(scrollYProgress, [0, 0.5], [1, 0.95]);
  const { hero } = home;

  return (
    <section ref={target} aria-labelledby="hero-heading" className="relative -mt-px h-[150svh] motion-reduce:h-auto">
      <div className="sticky top-16 h-[calc(100svh-4rem)] min-h-[34rem] overflow-hidden">
        {/* Static fallback — always rendered underneath; this is what reduced-motion users see. */}
        <div
          aria-hidden
          className="absolute inset-0 bg-bg max-sm:opacity-80 bg-[radial-gradient(55%_60%_at_80%_25%,var(--accent)_0%,transparent_70%),radial-gradient(45%_55%_at_55%_80%,var(--accent-soft)_0%,transparent_70%),radial-gradient(30%_35%_at_92%_60%,color-mix(in_oklab,var(--accent-text)_45%,transparent)_0%,transparent_70%)]"
        />
        {!reduce && !failed ? (
          <HeroCanvas progress={scrollYProgress} onReady={() => {}} onFail={() => setFailed(true)} />
        ) : null}
        {/* Scrim keeps the text at AA contrast over any part of the gradient */}
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_right,var(--bg)_0%,color-mix(in_oklab,var(--bg)_70%,transparent)_45%,transparent_75%)] opacity-80" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg to-transparent" />
        {/* Phones: text spans the full width, so add a bottom-up scrim behind the whole text block */}
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,var(--bg)_30%,color-mix(in_oklab,var(--bg)_72%,transparent)_62%,transparent_88%)] sm:hidden" />

        <motion.div
          style={reduce ? undefined : { y, opacity, scale }}
          className="container-page relative flex h-full origin-bottom-left flex-col justify-end pb-[12svh] sm:pb-[14svh]"
        >
          <p className="eyebrow hero-fade" style={{ animationDelay: "0ms" }}>
            {hero.eyebrow}
          </p>
          <h1 id="hero-heading" className="mt-6 max-w-[14ch] font-display text-display-2xl sm:max-w-none">
            {hero.headline.map((line, i) => (
              <span key={line} className="block overflow-hidden pb-[0.06em]">
                <span className="hero-rise block" style={{ animationDelay: `${80 + i * 90}ms` }}>
                  {i === 1 ? <em className="text-accent-text">{line}</em> : line}
                </span>
              </span>
            ))}
          </h1>
          <p className="hero-fade mt-8 max-w-xl text-lg leading-relaxed text-muted sm:text-xl" style={{ animationDelay: "360ms" }}>
            {hero.subline}
          </p>
          <div className="hero-fade mt-10 flex flex-wrap gap-3" style={{ animationDelay: "440ms" }}>
            <Button href={hero.primaryCta.href} size="lg" iconRight={<ArrowRight aria-hidden className="size-4" />}>
              {hero.primaryCta.label}
            </Button>
            <Button href={hero.secondaryCta.href} size="lg" variant="outline" iconLeft={<Gift aria-hidden className="size-4" />}>
              {hero.secondaryCta.label}
            </Button>
          </div>
        </motion.div>

        <div aria-hidden className="absolute bottom-6 right-5 hidden items-center gap-2 text-xs text-muted sm:right-8 sm:flex">
          <span className="eyebrow">{hero.scrollHint}</span>
          <ArrowDown className="size-3.5 animate-bounce" />
        </div>
      </div>
    </section>
  );
}
