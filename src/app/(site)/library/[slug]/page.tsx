import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink, Wrench } from "lucide-react";
import { getPromptBySlug, getPublishedPrompts, getRelatedPrompts } from "@/lib/prompts";
import { formatPrice } from "@/lib/format";
import { siteConfig, ZERO_DECIMAL_CURRENCIES } from "@/config/site";
import { absoluteUrl } from "@/lib/seo";
import type { PublicPrompt } from "@/lib/catalog";
import { JsonLd } from "@/components/seo/JsonLd";
import { PromptBadges } from "@/components/library/PromptBadges";
import { PromptCard } from "@/components/library/PromptCard";
import { BeforeAfter } from "@/components/prompt/BeforeAfter";
import { PromptPlayer } from "@/components/prompt/PromptPlayer";
import { PromptBox, PromptBoxSkeleton } from "@/components/prompt/PromptBox";
import { HeaderCta, HeaderCtaSkeleton } from "@/components/prompt/HeaderCta";
import { Button } from "@/components/ui/Button";
import { FadeUp } from "@/components/motion/Reveal";

// Seed slugs keep the build valid before the database is connected.
const FALLBACK_SLUGS = ["velvet-scroll-hero"];

export async function generateStaticParams() {
  const prompts = await getPublishedPrompts();
  const slugs = prompts.length ? prompts.map((p) => p.slug) : FALLBACK_SLUGS;
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/library/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const prompt = await getPromptBySlug(slug);
  if (!prompt) return { title: "Prompt not found", robots: { index: false } };
  return {
    title: `${prompt.title} — AI website prompt`,
    description: prompt.short_description,
    alternates: { canonical: `/library/${prompt.slug}` },
    openGraph: {
      type: "website",
      title: prompt.title,
      description: prompt.short_description,
      url: `/library/${prompt.slug}`,
    },
  };
}

export default async function PromptPage({ params }: PageProps<"/library/[slug]">) {
  const { slug } = await params;
  const prompt = await getPromptBySlug(slug);
  if (!prompt) notFound();
  const related = await getRelatedPrompts(prompt);

  return (
    <article className="pb-24">
      <JsonLd data={productJsonLd(prompt)} />
      <header className="container-page pt-10 lg:pt-14">
        <Link href="/library" className="inline-flex items-center gap-1.5 rounded-full text-sm text-muted hover:text-fg">
          <ArrowLeft aria-hidden className="size-4" /> Library
        </Link>
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <div>
            <PromptBadges prompt={prompt} />
            <h1 className="mt-5 font-display text-display-xl">{prompt.title}</h1>
            <p className="mt-6 max-w-2xl text-lg text-muted">{prompt.short_description}</p>
          </div>
          <div className="flex flex-col gap-5 lg:items-end">
            <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div>
                <dt className="eyebrow">Price</dt>
                <dd className="mt-1 font-display text-3xl">
                  {prompt.tier === "free" ? "Free" : formatPrice(prompt.price_cents)}
                </dd>
              </div>
              <div>
                <dt className="eyebrow">Works with</dt>
                <dd className="mt-2 flex flex-wrap gap-1.5">
                  {prompt.tools.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs">
                      <Wrench aria-hidden className="size-3 text-muted" /> {t}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-3">
              <Suspense fallback={<HeaderCtaSkeleton />}>
                <HeaderCta prompt={prompt} />
              </Suspense>
              {prompt.live_demo_url ? (
                <Button
                  href={prompt.live_demo_url}
                  variant="outline"
                  target="_blank"
                  rel="noopener noreferrer"
                  iconRight={<ExternalLink aria-hidden className="size-4" />}
                >
                  Open live demo<span className="sr-only"> (opens in a new tab)</span>
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <section aria-label="Before and after" className="container-page mt-12 lg:mt-16">
        <PromptPlayer
          slug={prompt.slug}
          title={prompt.title}
          beforeVideoUrl={prompt.before_video_url}
          afterVideoUrl={prompt.after_video_url}
        >
          <BeforeAfter prompt={prompt} />
        </PromptPlayer>
      </section>

      <div className="container-page mt-16 grid gap-12 lg:mt-24 lg:grid-cols-[1fr_1.4fr]">
        <section aria-labelledby="about-heading">
          <h2 id="about-heading" className="eyebrow">
            What it builds
          </h2>
          <div className="mt-5 grid gap-4 text-[1.0625rem] leading-relaxed text-fg/90">
            {prompt.long_description.split(/\n{2,}/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
          {prompt.tags.length ? (
            <ul className="mt-8 flex flex-wrap gap-2" aria-label="Tags">
              {prompt.tags.map((t) => (
                <li key={t}>
                  <Link
                    href={`/library?q=${encodeURIComponent(t)}`}
                    className="rounded-full bg-surface-2 px-3 py-1 font-mono text-xs text-muted hover:text-fg"
                  >
                    #{t}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section id="prompt" aria-labelledby="prompt-heading">
          <h2 id="prompt-heading" className="eyebrow mb-5">
            The prompt
          </h2>
          <Suspense fallback={<PromptBoxSkeleton />}>
            <PromptBox prompt={prompt} />
          </Suspense>
        </section>
      </div>

      {related.length ? (
        <section aria-labelledby="related-heading" className="container-page mt-24">
          <FadeUp>
            <h2 id="related-heading" className="font-display text-display-md">
              More like this
            </h2>
          </FadeUp>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <li key={p.id}>
                <PromptCard prompt={p} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}

/** Product + breadcrumbs. Public catalog fields only — never prompt text. No ratings (we don't collect reviews). */
function productJsonLd(prompt: PublicPrompt) {
  const url = absoluteUrl(`/library/${prompt.slug}`);
  const amount = prompt.tier === "free" ? 0 : prompt.price_cents;
  const price = ZERO_DECIMAL_CURRENCIES.has(siteConfig.currency) ? amount : amount / 100;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        name: prompt.title,
        description: prompt.short_description,
        url,
        ...(prompt.thumbnail_url ? { image: absoluteUrl(prompt.thumbnail_url) } : {}),
        brand: { "@type": "Brand", name: siteConfig.name },
        category: "AI website prompt",
        offers: {
          "@type": "Offer",
          url,
          price: price.toFixed(ZERO_DECIMAL_CURRENCIES.has(siteConfig.currency) ? 0 : 2),
          priceCurrency: siteConfig.currency.toUpperCase(),
          availability: "https://schema.org/InStock",
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Library", item: absoluteUrl("/library") },
          { "@type": "ListItem", position: 2, name: prompt.title, item: url },
        ],
      },
    ],
  };
}
