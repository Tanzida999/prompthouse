import Link from "next/link";
import { Plus } from "lucide-react";
import { typeLabels } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PublishToggle } from "@/components/admin/PublishToggle";

export const metadata = { title: "Admin · Prompts" };

export default async function AdminPromptsPage() {
  const supabase = await createClient();
  const [{ data: prompts }, { data: sales }] = await Promise.all([
    supabase
      .from("prompts")
      .select("id, slug, title, type, tier, price_cents, stripe_price_id, is_published, sort_order, updated_at")
      .order("sort_order")
      .order("created_at", { ascending: false }),
    supabase.from("purchases").select("prompt_id").eq("status", "paid").not("prompt_id", "is", null),
  ]);

  const salesCount = new Map<string, number>();
  for (const s of sales ?? []) if (s.prompt_id) salesCount.set(s.prompt_id, (salesCount.get(s.prompt_id) ?? 0) + 1);
  const list = prompts ?? [];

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
