import Link from "next/link";
import { cacheLife } from "next/cache";
import { ArrowRight } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Logo } from "./Logo";

async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border bg-bg">
      <div className="container-page grid gap-12 py-16 lg:grid-cols-[1.4fr_2fr] lg:gap-20 lg:py-20">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-muted">{siteConfig.tagline}</p>

          {/* Newsletter: hands off to the free-prompt flow (consent is asked there). */}
          <form action="/free" method="get" className="mt-8">
            <label htmlFor="footer-email" className="text-sm font-medium">
              Get a free prompt + new drops
            </label>
            <div className="mt-3 flex rounded-full border border-border bg-surface p-1 focus-within:border-ring">
              <input
                id="footer-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@studio.com"
                className="min-w-0 flex-1 bg-transparent px-4 text-sm placeholder:text-muted/80 focus:outline-none"
              />
              <button
                type="submit"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-fg transition-colors hover:bg-accent-hover"
                aria-label="Continue"
              >
                <ArrowRight aria-hidden className="size-4" />
              </button>
            </div>
          </form>
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          {siteConfig.footer.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="eyebrow">{col.title}</h2>
              <ul className="mt-4 grid gap-3 text-sm">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-muted transition-colors hover:text-fg">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <CopyrightYear /> {siteConfig.name}. All rights reserved.
          </p>
          <p>Prompts are licensed, not sold. Results are yours to ship.</p>
        </div>
      </div>
    </footer>
  );
}
