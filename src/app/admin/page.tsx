import Link from "next/link";
import { Plus } from "lucide-react";
import { typeLabels } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { query } from "@/lib/db";
import type { PromptTier, PromptType } from "@/lib/types/database";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PublishToggle } from "@/components/admin/PublishToggle";

export const metadata = { title: "Admin · Prompts" };

export default async function AdminPromptsPage() {
  const [list, sales] = await Promise.all([
    query<{
      id: string; slug: string; title: string; type: PromptType; tier: PromptTier; price_cents: number;
      stripe_price_id: string | null; is_published: boolean; sort_order: number; updated_at: string;
    }>(
      `select id, slug, title, type, tier, price_cents, stripe_price_id, is_published, sort_order, updated_at
         from prompts order by sort_order, created_at desc`,
    ),
    query<{ prompt_id: string; n: number }>(
      "select prompt_id, count(*)::int as n from purchases where status = 'paid' and prompt_id is not null group by prompt_id",
    ),
  ]);

  const salesCount = new Map(sales.map((s) => [s.prompt_id, s.n]));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-display-lg">Prompts</h1>
          <p className="mt-2 text-muted">
            {list.length} total · {list.filter((p) => p.is_published).length} published
          </p>
        </div>
        <Button href="/admin/prompts/new" iconLeft={<Plus aria-hidden className="size-4" />}>
          New prompt
        </Button>
      </div>

      <div className="mt-8 overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <caption className="sr-only">All prompts</caption>
          <thead className="border-b border-border bg-surface text-xs uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Prompt</th>
              <th scope="col" className="px-4 py-3 font-medium">Type</th>
              <th scope="col" className="px-4 py-3 font-medium">Price</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Sales</th>
              <th scope="col" className="px-4 py-3 font-medium">Stripe</th>
              <th scope="col" className="px-4 py-3 font-medium">Published</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {list.map((p) => (
              <tr key={p.id} className="hover:bg-surface/60">
                <td className="px-4 py-3">
                  <Link href={`/admin/prompts/${p.id}`} className="focus-ring rounded-sm font-medium hover:text-accent-text">
                    {p.title}
                  </Link>
                  <div className="font-mono text-xs text-muted">/{p.slug}</div>
                </td>
                <td className="px-4 py-3">{typeLabels[p.type]}</td>
                <td className="px-4 py-3">
                  {p.tier === "free" ? <Badge variant="accent">Free</Badge> : formatPrice(p.price_cents)}
                </td>
                <td className="px-4 py-3 text-right font-mono">{salesCount.get(p.id) ?? 0}</td>
                <td className="px-4 py-3 text-xs">
                  {p.tier === "free" ? (
                    <span className="text-muted">n/a</span>
                  ) : p.stripe_price_id ? (
                    <span className="font-mono" title={p.stripe_price_id}>✓ price</span>
                  ) : (
                    <span className="text-muted">inline</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <PublishToggle id={p.id} title={p.title} published={p.is_published} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 ? <p className="p-8 text-center text-muted">No prompts yet.</p> : null}
      </div>
      <p className="mt-4 text-xs text-muted">
        “inline” = checkout uses this prompt’s price without a saved Stripe price. Open a prompt to create one.
      </p>
    </>
  );
}
