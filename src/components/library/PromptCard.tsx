import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatPrice } from "@/lib/format";
import type { PublicPrompt } from "@/lib/catalog";
import { PromptBadges } from "./PromptBadges";
import { PreviewVideo } from "./PreviewVideo";

export function PromptCard({ prompt, priority }: { prompt: PublicPrompt; priority?: boolean }) {
  return (
    <article
      data-card
      className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface transition-[border-color,box-shadow] duration-300 hover:border-border-strong hover:shadow-[0_24px_70px_-35px_rgb(0_0_0/0.7)] focus-within:border-border-strong"
    >
      <PreviewVideo
        poster={prompt.thumbnail_url}
        src={prompt.preview_video_url}
        alt=""
        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        priority={priority}
        className="aspect-[4/3]"
      />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <PromptBadges prompt={prompt} />
        <h3 className="mt-4 font-display text-3xl leading-tight">
          <Link href={`/library/${prompt.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {prompt.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{prompt.short_description}</p>
        <div className="mt-auto flex items-center justify-between pt-6 text-sm">
          <span className="font-medium">
            {prompt.tier === "free" ? "Free with email" : formatPrice(prompt.price_cents)}
          </span>
          <span
            aria-hidden
            className="grid size-9 place-items-center rounded-full border border-border text-muted transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-accent-fg"
          >
            <ArrowUpRight className="size-4" />
          </span>
        </div>
      </div>
      {/* Keyboard focus ring for the stretched link */}
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-lg ring-ring group-has-[a:focus-visible]:ring-2" />
    </article>
  );
}
