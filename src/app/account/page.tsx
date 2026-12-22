import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, Infinity as InfinityIcon, LogOut, Shield } from "lucide-react";
import { siteConfig, type Currency } from "@/config/site";
import { home } from "@/content/home";
import { getProfile, requireUser } from "@/lib/auth";
import { formatDate, formatPrice } from "@/lib/format";
import { getPublishedPrompts } from "@/lib/prompts";
import { query } from "@/lib/db";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LifetimeButton } from "@/components/home/LifetimeButton";
import { EmailPreferences } from "./EmailPreferences";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="container-page pb-24 pt-14 lg:pt-20">
      <p className="eyebrow">Account</p>
      <Suspense fallback={<AccountSkeleton />}>
        <AccountContent />
      </Suspense>
    </div>
  );
}

function AccountSkeleton() {
  return (
    <div aria-hidden className="mt-6 grid gap-6">
      <div className="h-14 w-2/3 animate-pulse rounded-md bg-surface" />
      <div className="h-48 animate-pulse rounded-lg bg-surface" />
      <div className="h-48 animate-pulse rounded-lg bg-surface" />
    </div>
  );
}

const statusLabel = { paid: "Paid", refunded: "Refunded", pending: "Pending" } as Record<string, string>;

async function AccountContent() {
  const user = await requireUser("/account");
  const [profile, catalog, rows] = await Promise.all([
    getProfile(),
    getPublishedPrompts(),
    // Only this user's own purchases.
    query<{
      id: string; kind: string; amount_cents: number; currency: string; status: string; created_at: string;
      prompt_id: string | null; prompt_slug: string | null; prompt_title: string | null;
    }>(
      `select pu.id, pu.kind, pu.amount_cents, pu.currency, pu.status, pu.created_at,
              p.id as prompt_id, p.slug as prompt_slug, p.title as prompt_title
         from purchases pu left join prompts p on p.id = pu.prompt_id
        where pu.user_id = $1
        order by pu.created_at desc`,
      [user.id],
    ),
  ]);

  const history = rows.map((r) => ({
    ...r,
    prompt: r.prompt_id ? { id: r.prompt_id, slug: r.prompt_slug!, title: r.prompt_title! } : null,
  }));
  const lifetime = Boolean(profile?.has_lifetime);
  const ownedIds = new Set(history.filter((p) => p.status === "paid" && p.prompt).map((p) => p.prompt!.id));
  const mine = lifetime
    ? catalog
    : catalog.filter((p) => ownedIds.has(p.id) || p.tier === "free");

  return (
    <>
      <header className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-display-lg">Welcome back.</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-muted">
            <span className="break-all">{user.email}</span>
            <Badge variant={lifetime ? "accent" : "outline"}>{lifetime ? "Lifetime" : "Free plan"}</Badge>
            {profile?.is_admin ? <Badge variant="solid">Admin</Badge> : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {profile?.is_admin ? (
            <Button href="/admin" variant="ghost" iconLeft={<Shield aria-hidden className="size-4" />}>
              Admin
            </Button>
          ) : null}
          <form action="/auth/logout" method="post">
            <Button type="submit" variant="outline" iconLeft={<LogOut aria-hidden className="size-4" />}>
              Log out
            </Button>
          </form>
        </div>
      </header>

      {!lifetime ? (
        <section
          aria-labelledby="upgrade-heading"
          className="grain mt-12 overflow-hidden rounded-xl border border-accent/40 bg-[radial-gradient(90%_140%_at_100%_0%,var(--accent-soft),transparent_65%),var(--surface)] p-6 sm:p-8 lg:flex lg:items-center lg:justify-between lg:gap-10"
        >
          <div className="max-w-xl">
            <p className="eyebrow flex items-center gap-2">
              <InfinityIcon aria-hidden className="size-4" /> Upgrade
            </p>
            <h2 id="upgrade-heading" className="mt-3 font-display text-display-md">
              Every prompt, forever — {formatPrice(siteConfig.pricing.lifetime)} once.
            </h2>
            <p className="mt-3 text-muted">{home.pricing.plans.lifetime.description}</p>
          </div>
          <div className="mt-6 lg:mt-0 lg:w-64 lg:shrink-0">
            <LifetimeButton label="Upgrade to Lifetime" returnTo="/account" />
          </div>
        </section>
      ) : null}

      <section aria-labelledby="mine-heading" className="mt-16">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="mine-heading" className="font-display text-display-md">
            My prompts
          </h2>
          <span className="text-sm text-muted">{lifetime ? "Lifetime: all prompts unlocked" : `${mine.length} unlocked`}</span>
        </div>
        {mine.length ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/library/${p.slug}#prompt`}
                  className="focus-ring group flex items-center gap-4 rounded-lg border border-border bg-surface p-3 transition-colors hover:border-accent/50"
                >
                  <div className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-md bg-surface-2">
                    {p.thumbnail_url ? (
                      <Image src={p.thumbnail_url} alt="" fill sizes="96px" className="object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.title}</p>
                    <p className="mt-1 text-sm text-muted">
                      {p.tier === "free" ? "Free" : lifetime && !ownedIds.has(p.id) ? "Lifetime" : "Purchased"}
                    </p>
                  </div>
                  <ArrowUpRight aria-hidden className="size-4 shrink-0 text-muted transition-colors group-hover:text-accent-text" />
                  <span className="sr-only">Open prompt</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6 rounded-lg border border-dashed border-border p-8 text-center">
            <p className="text-muted">No prompts yet.</p>
            <Button href="/library" className="mt-4">
              Browse the library
            </Button>
          </div>
        )}
      </section>

      <section aria-labelledby="history-heading" className="mt-16">
        <h2 id="history-heading" className="font-display text-display-md">
          Purchase history
        </h2>
        {history.length ? (
          <ul className="mt-6 divide-y divide-border rounded-lg border border-border">
            {history.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4 sm:p-5">
                <div className="min-w-0">
                  <p className="font-medium">
                    {p.kind === "lifetime" ? "Lifetime access" : (p.prompt?.title ?? "Prompt (no longer listed)")}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    <time dateTime={p.created_at}>{formatDate(p.created_at)}</time>
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-sm">{formatPrice(p.amount_cents, p.currency as Currency)}</span>
                  <Badge variant={p.status === "paid" ? "outline" : "solid"}>{statusLabel[p.status] ?? p.status}</Badge>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-muted">No purchases yet. Receipts are also emailed to you.</p>
        )}
      </section>

      <section aria-labelledby="prefs-heading" className="mt-16 max-w-2xl">
        <h2 id="prefs-heading" className="font-display text-display-md">
          Email preferences
        </h2>
        <div className="mt-6 rounded-lg border border-border bg-surface p-6">
          <EmailPreferences marketing={Boolean(profile?.marketing_consent)} />
        </div>
      </section>
    </>
  );
}
