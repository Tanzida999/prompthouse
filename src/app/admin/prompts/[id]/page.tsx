import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { z } from "zod";
import { formatPrice } from "@/lib/format";
import { hasServerEnv } from "@/lib/server-env";
import { queryOne } from "@/lib/db";
import type { PromptRow } from "@/lib/types/database";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PromptForm } from "@/components/admin/PromptForm";
import { StripePriceButton } from "@/components/admin/StripePriceButton";

export const metadata = { title: "Admin · Edit prompt" };

export default async function EditPromptPage({ params, searchParams }: PageProps<"/admin/prompts/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const parsedId = z.uuid().safeParse(id);
  if (!parsedId.success) notFound();

  const prompt = await queryOne<Omit<PromptRow, "created_at" | "updated_at">>(
    `select id, slug, title, short_description, long_description, type, tier, tone, tags, tools, price_cents,
            stripe_price_id, thumbnail_url, preview_video_url, before_video_url, after_video_url, live_demo_url,
            is_published, sort_order
       from prompts where id = $1`,
    [parsedId.data],
  );
  if (!prompt) notFound();

  // Admin-only page (requireAdmin in the layout); the prompt text is read
  // directly here so drafts can be edited before they are published.
  const [body, salesRow] = await Promise.all([
    queryOne<{ body: string; version: number }>("select body, version from prompt_contents where prompt_id = $1", [
      prompt.id,
    ]),
    queryOne<{ n: number }>("select count(*)::int as n from purchases where prompt_id = $1 and status = 'paid'", [
      prompt.id,
    ]),
  ]);
  const sales = salesRow?.n ?? 0;

  const stripeReason =
    prompt.tier !== "premium"
      ? "Free prompts don’t need a Stripe price."
      : !hasServerEnv("STRIPE_SECRET_KEY")
        ? "Set STRIPE_SECRET_KEY to enable."
        : undefined;

  return (
    <>
      <Link href="/admin" className="focus-ring inline-flex items-center gap-2 rounded-sm text-sm text-muted hover:text-fg">
        <ArrowLeft aria-hidden className="size-4" /> All prompts
      </Link>
      {sp.created ? (
        <p role="status" className="mt-6 rounded-md border border-border bg-surface px-4 py-3 text-sm">
          Prompt created. Keep editing, or publish it when it’s ready.
        </p>
      ) : null}

      <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-display-lg">{prompt.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge variant={prompt.is_published ? "accent" : "outline"}>{prompt.is_published ? "Published" : "Draft"}</Badge>
            <span>{sales ?? 0} sales</span>
            <span aria-hidden>·</span>
            <span>{prompt.tier === "free" ? "Free" : formatPrice(prompt.price_cents)}</span>
            {prompt.stripe_price_id ? (
              <>
                <span aria-hidden>·</span>
                <span className="font-mono text-xs">{prompt.stripe_price_id}</span>
              </>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          {prompt.is_published ? (
            <Button href={`/library/${prompt.slug}`} variant="ghost" size="sm" iconRight={<ExternalLink aria-hidden className="size-4" />}>
              View
            </Button>
          ) : null}
          <StripePriceButton id={prompt.id} disabledReason={stripeReason} />
        </div>
      </div>

      <div className="mt-10">
        <PromptForm prompt={prompt} body={body?.body ?? ""} version={body?.version ?? null} />
      </div>
    </>
  );
}
