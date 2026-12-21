import type { Metadata } from "next";
import { Suspense } from "react";
import { getPublishedPrompts } from "@/lib/prompts";
import { pageMetadata } from "@/lib/seo";
import { LibraryBrowser, LibraryGridStatic } from "@/components/library/LibraryBrowser";

export const metadata: Metadata = pageMetadata({
  title: "Prompt library",
  description:
    "Browse prompts for Claude Code and Cursor that build animated, award-level websites: templates, sections, 3D scenes and motion kits.",
  path: "/library",
});

export default async function LibraryPage() {
  const prompts = await getPublishedPrompts();
  return (
    <div className="container-page pb-24 pt-14 lg:pt-20">
      <header className="max-w-3xl pb-10">
        <p className="eyebrow">The library</p>
        <h1 className="mt-4 font-display text-display-xl">
          Every prompt, <em className="text-accent-text">tested</em> and ready to paste.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted">
          Full templates, single sections, 3D scenes and motion kits. Hover a card to see what it builds.
        </p>
      </header>
      {/* Filters read the URL (?type=&access=&tone=&q=), so they stream in on the client. */}
      <Suspense fallback={<LibraryGridStatic prompts={prompts} />}>
        <LibraryBrowser prompts={prompts} />
      </Suspense>
    </div>
  );
}
