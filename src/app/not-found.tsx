import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowRight, Search } from "lucide-react";
import { getPublishedPrompts } from "@/lib/prompts";
import { PromptCard } from "@/components/library/PromptCard";
import { Button } from "@/components/ui/Button";

// Next adds <meta name="robots" content="noindex"> to not-found responses itself.
export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="container-page pb-24 pt-16 lg:pt-24">
      <div className="max-w-2xl">
        <p className="eyebrow">404</p>
        <h1 className="mt-4 font-display text-display-xl">
          This page didn’t <em className="text-accent-text">render.</em>
        </h1>
        <p className="mt-6 max-w-md text-lg text-muted">
          The link may be old, or the prompt was unpublished. Search the library
          or start with one of these.
        </p>
        <form
          action="/library"
          method="get"
          role="search"
          className="mt-8 flex max-w-md gap-2"
        >
          <label htmlFor="nf-q" className="sr-only">
            Search prompts
          </label>
          <div className="relative flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              id="nf-q"
              name="q"
              type="search"
              maxLength={80}
              placeholder="Search prompts…"
              className="h-12 w-full rounded-full border border-border bg-surface pl-11 pr-4 text-fg placeholder:text-muted/80 focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>
          <Button type="submit" size="lg" className="h-12">
            Search
          </Button>
        </form>
      </div>

      {/* Its own boundary: the not-found UI is prerendered as part of every route. */}
      <Suspense fallback={null}>
        <PopularPrompts />
      </Suspense>
    </div>
  );
}

/** "Popular" = the curated order from the admin (sort_order); public catalog data, cached. */
async function PopularPrompts() {
  const popular = (await getPublishedPrompts()).slice(0, 3);
  if (!popular.length) return null;
  return (
    <section aria-labelledby="popular-heading" className="mt-20">
      <div className="flex items-end justify-between gap-4">
        <h2 id="popular-heading" className="font-display text-display-md">
          Popular prompts
        </h2>
        <Button
          href="/library"
          variant="link"
          iconRight={<ArrowRight aria-hidden className="size-4" />}
        >
          All prompts
        </Button>
      </div>
      <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {popular.map((p) => (
          <li key={p.id}>
            <PromptCard prompt={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
