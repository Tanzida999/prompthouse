import Link from "next/link";
import { Download } from "lucide-react";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { parseEmailFilter } from "./filters";

export const metadata = { title: "Admin · Emails" };

export default async function AdminEmailsPage({ searchParams }: PageProps<"/admin/emails">) {
  const { consent } = parseEmailFilter(await searchParams);
  const supabase = await createClient();
  let query = supabase
    .from("email_signups")
    .select("id, email, source, marketing_consent, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(500);
  if (consent === "yes") query = query.eq("marketing_consent", true);
  const [{ data, count }, { count: total }, { count: optedIn }] = await Promise.all([
    query,
    supabase.from("email_signups").select("id", { count: "exact", head: true }),
    supabase.from("email_signups").select("id", { count: "exact", head: true }).eq("marketing_consent", true),
  ]);
  const rows = data ?? [];
  const tab = (value: "all" | "yes", label: string) => (
    <Link
      href={value === "all" ? "/admin/emails" : "/admin/emails?consent=yes"}
      aria-current={consent === value ? "page" : undefined}
      className={cn(
        "focus-ring rounded-full border px-4 py-1.5 text-sm",
        consent === value ? "border-fg bg-fg text-bg" : "border-border text-muted hover:text-fg",
      )}
    >
      {label}
    </Link>
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-display-lg">Email list</h1>
          <p className="mt-2 text-muted">
            {total ?? 0} signups · {optedIn ?? 0} opted in to marketing
          </p>
        </div>
        <a
          href={`/admin/emails/export${consent === "yes" ? "?consent=yes" : ""}`}
          download
          className={buttonClasses({ variant: "outline" })}
        >
          <Download aria-hidden className="size-4" />
          Export CSV
        </a>
      </div>
      <div className="mt-6 flex gap-2">
        {tab("all", "All signups")}
        {tab("yes", "Marketing opt-in only")}
      </div>
      <p className="mt-3 text-xs text-muted">Only email people who opted in. Everyone else signed up just for the free prompt.</p>

      {rows.length ? (
        <div className="mt-6 overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <caption className="sr-only">Email signups{(count ?? 0) > rows.length ? ` (newest ${rows.length})` : ""}</caption>
            <thead className="border-b border-border bg-surface text-xs uppercase tracking-wider text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Email</th>
                <th scope="col" className="px-4 py-3 font-medium">Source</th>
                <th scope="col" className="px-4 py-3 font-medium">Marketing</th>
                <th scope="col" className="px-4 py-3 font-medium">Signed up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="max-w-[18rem] truncate px-4 py-3">{r.email}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{r.source}</td>
                  <td className="px-4 py-3">
                    {r.marketing_consent ? <Badge variant="accent">Opted in</Badge> : <span className="text-muted">—</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">
                    <time dateTime={r.created_at}>{formatDate(r.created_at)}</time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {(count ?? 0) > rows.length ? (
            <p className="border-t border-border p-3 text-center text-xs text-muted">Showing the newest {rows.length}. Export for the full list.</p>
          ) : null}
        </div>
      ) : (
        <p className="mt-8 text-muted">No signups yet.</p>
      )}
    </>
  );
}
