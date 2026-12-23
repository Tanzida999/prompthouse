import { ArrowRight } from "lucide-react";
import { cacheLife, cacheTag } from "next/cache";
import { home } from "@/content/home";
import { faq } from "@/content/faq";
import { getNewestPrompts } from "@/lib/prompts";
import { Button } from "@/components/ui/Button";
import { FadeUp, Stagger, StaggerItem } from "@/components/motion/Reveal";
import { formatPrice } from "@/lib/format";
import { BeforeAfterSlider } from "./BeforeAfterSlider";
import { FaqAccordion } from "./FaqAccordion";
import { FreeSignupForm } from "./FreeSignupForm";
import { PricingCards } from "./Pricing";
import { ScrollReel, type ReelItem } from "./ScrollReel";

function SectionHeader({ eyebrow, title, body, id }: { eyebrow: string; title: string; body?: string; id: string }) {
  return (
    <FadeUp className="max-w-2xl">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="mt-4 font-display text-display-lg">
        {title}
      </h2>
      {body ? <p className="mt-5 text-lg text-muted">{body}</p> : null}
    </FadeUp>
  );
}

export function Stats() {
  return (
    <section aria-label="PromptHouse in numbers" className="border-y border-border">
      <Stagger as="dl" className="container-page grid grid-cols-2 divide-border lg:grid-cols-4 lg:divide-x">
        {home.stats.map((s) => (
          <StaggerItem key={s.label} className="flex flex-col px-1 py-10 lg:px-8 lg:first:pl-0">
            <dt className="order-2 mt-2 text-sm text-muted">{s.label}</dt>
            <dd className="order-1 font-display text-5xl tracking-tight sm:text-6xl">{s.value}</dd>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}

export function BeforeAfterSection() {
  const c = home.beforeAfter;
  return (
    <section aria-labelledby="before-after-heading" className="container-page section-y">
      <SectionHeader id="before-after-heading" eyebrow={c.eyebrow} title={c.title} body={c.body} />
      <FadeUp className="mt-12">
        <BeforeAfterSlider
          before={{ src: "/home/before.svg", alt: c.beforeAlt, label: c.beforeLabel }}
          after={{ src: "/home/after.svg", alt: c.afterAlt, label: c.afterLabel }}
        />
      </FadeUp>
    </section>
  );
}

export async function Featured() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 60, expire: 86400 });
  cacheTag("prompts");
  const prompts = await getNewestPrompts(6);
  const c = home.featured;
  if (!prompts.length) return null;
  // Public catalog fields only: never prompt text.
  const items: ReelItem[] = prompts.map((p) => ({
    slug: p.slug,
    title: p.title,
    short_description: p.short_description,
    type: p.type,
    tier: p.tier,
    tone: p.tone,
    priceLabel: p.tier === "free" ? "Free with email" : formatPrice(p.price_cents),
  }));
  return (
    <section aria-labelledby="featured-heading" className="container-page pb-20 lg:pb-32">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHeader id="featured-heading" eyebrow={c.eyebrow} title={c.title} body={c.body} />
        <Button href={c.cta.href} variant="outline" iconRight={<ArrowRight aria-hidden className="size-4" />}>
          {c.cta.label}
        </Button>
      </div>
      <ScrollReel items={items} />
    </section>
  );
}

export function HowItWorks() {
  const c = home.howItWorks;
  return (
    <section aria-labelledby="how-heading" className="border-y border-border bg-surface/40">
      <div className="container-page section-y">
        <SectionHeader id="how-heading" eyebrow={c.eyebrow} title={c.title} />
        <Stagger as="ol" className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
          {c.steps.map((step, i) => (
            <StaggerItem as="li" key={step.title} className="relative border-t border-border-strong pt-8">
              <span aria-hidden className="font-display text-7xl leading-none text-accent-text">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-6 text-xl font-medium">{step.title}</h3>
              <p className="mt-3 leading-relaxed text-muted">{step.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

export function FreeSection() {
  const c = home.free;
  return (
    <section id="free" aria-labelledby="free-heading" className="container-page section-y">
      <div className="grain overflow-hidden rounded-xl border border-border bg-[radial-gradient(80%_120%_at_100%_0%,var(--accent-soft),transparent_60%),var(--surface)] p-6 sm:p-10 lg:grid lg:grid-cols-2 lg:gap-16 lg:p-16">
        <SectionHeader id="free-heading" eyebrow={c.eyebrow} title={c.title} body={c.body} />
        <FadeUp className="relative mt-10 lg:mt-0 lg:self-center">
          <FreeSignupForm source="home" />
        </FadeUp>
      </div>
    </section>
  );
}

export function PricingSection() {
  const c = home.pricing;
  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="container-page section-y pt-0">
      <SectionHeader id="pricing-heading" eyebrow={c.eyebrow} title={c.title} body={c.body} />
      <div className="mt-14">
        <PricingCards returnTo="/#pricing" />
      </div>
    </section>
  );
}

export function FaqSection() {
  return (
    <section aria-labelledby="faq-heading" className="container-page section-y pt-0 lg:grid lg:grid-cols-[1fr_1.6fr] lg:gap-16">
      <SectionHeader id="faq-heading" eyebrow="FAQ" title="Questions, answered." />
      <FadeUp className="mt-10 lg:mt-0">
        <FaqAccordion items={faq} />
      </FadeUp>
    </section>
  );
}

export function FinalCta() {
  const c = home.finalCta;
  return (
    <section aria-labelledby="final-heading" className="relative overflow-hidden border-t border-border">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_120%,var(--accent),transparent_70%)] opacity-60" />
      <div className="container-page relative section-y text-center">
        <FadeUp>
          <h2 id="final-heading" className="mx-auto max-w-4xl font-display text-display-xl">
            {c.title[0]} <em className="text-accent-text">{c.title[1]}</em>
          </h2>
          <p className="mx-auto mt-6 max-w-lg text-lg text-muted">{c.body}</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Button href={c.primaryCta.href} size="lg" iconRight={<ArrowRight aria-hidden className="size-4" />}>
              {c.primaryCta.label}
            </Button>
            <Button href={c.secondaryCta.href} size="lg" variant="outline">
              {c.secondaryCta.label}
            </Button>
          </div>
        </FadeUp>
      </div>
    </section>
  );
}
