"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";

type Props = { className?: string; linkClassName?: string; onNavigate?: () => void };

/**
 * The pathname is URL data: reading it outside <Suspense> would force every
 * dynamic route to render at request time. The static list (no active link)
 * is the fallback, so the header stays in the prerendered shell.
 */
export function NavLinks(props: Props) {
  return (
    <Suspense fallback={<NavList {...props} pathname={null} />}>
      <ActiveNavList {...props} />
    </Suspense>
  );
}

function ActiveNavList(props: Props) {
  return <NavList {...props} pathname={usePathname()} />;
}

function NavList({ className, linkClassName, onNavigate, pathname }: Props & { pathname: string | null }) {
  return (
    <ul className={className}>
      {siteConfig.nav.map((item) => {
        const active = pathname !== null && (pathname === item.href || pathname.startsWith(`${item.href}/`));
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn("rounded-full transition-colors hover:text-fg aria-[current=page]:text-fg", linkClassName)}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
