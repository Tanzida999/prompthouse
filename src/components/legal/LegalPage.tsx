import type { ReactNode } from "react";
import Link from "next/link";
import { legal, isPlaceholder } from "@/content/legal";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";

const pages = [
  { href: "/terms", label: "Terms & license" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refunds", label: "Refunds" },
  { href: "/tokushoho", label: "特定商取引法に基づく表記" },
];

/** Renders a business detail; unreplaced [PLACEHOLDERS] are highlighted. */
export function Ph({ children }: { children: string }) {
  return isPlaceholder(children) ? <mark>{children}</mark> : <>{children}</>;
}

export function LegalPage({
  title,
  intro,
  current,
  lang,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  current: string;
  lang?: string;
  children: ReactNode;
}) {
  return (
    <div className="container-page pb-24 pt-14 lg:pt-20">
      <div className="lg:grid lg:grid-cols-[14rem_1fr] lg:gap-16">
        <nav aria-label="Legal" className="mb-10 lg:sticky lg:top-24 lg:mb-0 lg:self-start">
          <p className="eyebrow mb-4">Legal</p>
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {pages.map((p) => (
              <li key={p.href}>
                <Link
                  href={p.href}
                  aria-current={p.href === current ? "page" : undefined}
                  className={cn(
                    "focus-ring inline-block rounded-full px-3 py-1.5 text-sm transition-colors lg:-ml-3",
                    p.href === current ? "bg-surface-2 text-fg" : "text-muted hover:text-fg",
                  )}
                >
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <article lang={lang}>
          <header className="max-w-3xl">
            <h1 className="font-display text-display-lg">{title}</h1>
            <p className="mt-4 text-sm text-muted">
              Last updated <time dateTime={legal.updated}>{formatDate(legal.updated)}</time>
            </p>
            {intro ? <div className="mt-6 text-lg text-muted">{intro}</div> : null}
          </header>
          <div className="prose-legal mt-4">{children}</div>
        </article>
      </div>
    </div>
  );
}
