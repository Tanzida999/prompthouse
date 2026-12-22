import { siteConfig, type Currency } from "@/config/site";
import { formatDate, formatPrice } from "@/lib/format";
import { query } from "@/lib/db";
import { Badge } from "@/components/ui/Badge";

export const metadata = { title: "Admin · Sales" };

const DAY = 24 * 60 * 60 * 1000;
/** Request-time only (this page renders per request, after reading cookies). */
const isWithinDays = (iso: string, days: number) => Date.now() - new Date(iso).getTime() < days * DAY;

export default async function AdminSalesPage() {
  // Fine for a catalogue-sized shop; move the aggregates into SQL if this
  // ever grows past a few thousand rows.
  const data = await query<{
    id: string; kind: string; amount_cents: number; currency: string; status: string; created_at: string;
    prompt_title: string | null; buyer_email: string | null;
  }>(
    `select pu.id, pu.kind, pu.amount_cents, pu.currency, pu.status, pu.created_at,
            p.title as prompt_title, u.email as buyer_email
       from purchases pu
       left join prompts p on p.id = pu.prompt_id
       left join profiles u on u.id = pu.user_id
      order by pu.created_at desc`,
  );
  const rows = data
    .filter((r) => r.kind !== "free")
    .map((r) => ({ ...r, prompt: r.prompt_title ? { title: r.prompt_title } : null, buyer: r.buyer_email ? { email: r.buyer_email } : null }));

  const sum = (list: typeof rows) => list.reduce((n, r) => n + r.amount_cents, 0);
  const paid = rows.filter((r) => r.status === "paid");
  const refunded = rows.filter((r) => r.status === "refunded");
  const last30 = paid.filter((r) => isWithinDays(r.created_at, 30));
  const otherCurrencies = [...new Set(rows.map((r) => r.currency))].filter((c) => c !== siteConfig.currency);

  const byPrompt = new Map<string, { count: number; total: number }>();
  for (const r of paid) {
    const key = r.kind === "lifetime" ? "Lifetime" : (r.prompt?.title ?? "Unknown prompt");
    const v = byPrompt.get(key) ?? { count: 0, total: 0 };
    byPrompt.set(key, { count: v.count + 1, total: v.total + r.amount_cents });
  }
  const top = [...byPrompt.entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 8);

  const stats = [
    { label: "Net revenue", value: formatPrice(sum(paid)) },
    { label: "Last 30 days", value: formatPrice(sum(last30)) },
    { label: "Orders", value: String(paid.length) },
    { label: "Lifetime", value: String(paid.filter((r) => r.kind === "lifetime").length) },
    { label: "Refunded", value: `${refunded.length} · ${formatPrice(sum(refunded))}` },
  ];

  return (
    <>
      <h1 className="font-display text-display-lg">Sales</h1>
      <p className="mt-2 text-muted">
        Amounts in {siteConfig.currency.toUpperCase()}, before Stripe fees. Stripe’s dashboard is the source of truth for payouts.
      </p>
      {otherCurrencies.length ? (
        <p role="note" className="mt-4 text-sm text-danger">
          Some orders are in {otherCurrencies.join(", ").toUpperCase()}; totals above only add {siteConfig.currency.toUpperCase()} correctly.
        </p>
      ) : null}

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="flex min-w-0 flex-col gap-1 bg-bg p-4 sm:p-5">
            <dt className="text-xs uppercase tracking-wider text-muted">{s.label}</dt>
            <dd className="break-words font-display text-2xl sm:text-3xl">{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_1.6fr]">
        <section aria-labelledby="top-heading" className="min-w-0">
          <h2 id="top-heading" className="font-display text-display-md">Top sellers</h2>
          {top.length ? (
            <ol className="mt-6 divide-y divide-border rounded-lg border border-border">
              {top.map(([name, v]) => (
                <li key={name} className="flex items-center justify-between gap-4 p-4 text-sm">
                  <span className="min-w-0 truncate font-medium">{name}</span>
                  <span className="shrink-0 font-mono text-muted">
                    {v.count} × · {formatPrice(v.total)}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-6 text-muted">No sales yet.</p>
          )}
        </section>

        <section aria-labelledby="recent-heading" className="min-w-0">
          <h2 id="recent-heading" className="font-display text-display-md">Recent orders</h2>
          {rows.length ? (
            <div className="mt-6 overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <caption className="sr-only">Most recent 50 orders</caption>
                <thead className="border-b border-border bg-surface text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Date</th>
                    <th scope="col" className="px-4 py-3 font-medium">Buyer</th>
                    <th scope="col" className="px-4 py-3 font-medium">Item</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">Amount</th>
                    <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.slice(0, 50).map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-muted">
                        <time dateTime={r.created_at}>{formatDate(r.created_at)}</time>
                      </td>
                      <td className="max-w-[14rem] truncate px-4 py-3">{r.buyer?.email ?? "—"}</td>
                      <td className="px-4 py-3">{r.kind === "lifetime" ? "Lifetime" : (r.prompt?.title ?? "Unknown prompt")}</td>
                      <td className="px-4 py-3 text-right font-mono">{formatPrice(r.amount_cents, r.currency as Currency)}</td>
                      <td className="px-4 py-3">
                        <Badge variant={r.status === "paid" ? "outline" : "solid"}>{r.status === "paid" ? "Paid" : "Refunded"}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-6 text-muted">No orders yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
