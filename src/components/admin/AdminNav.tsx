"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const items = [
  { href: "/admin", label: "Prompts", match: (p: string) => p === "/admin" || p.startsWith("/admin/prompts") },
  { href: "/admin/sales", label: "Sales", match: (p: string) => p.startsWith("/admin/sales") },
  { href: "/admin/emails", label: "Emails", match: (p: string) => p.startsWith("/admin/emails") },
];

export function AdminNav() {
  return (
    <Suspense fallback={<AdminNavList pathname={null} />}>
      <ActiveAdminNav />
    </Suspense>
  );
}

function ActiveAdminNav() {
  return <AdminNavList pathname={usePathname()} />;
}

function AdminNavList({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Admin" className="-mx-1 flex gap-1 overflow-x-auto">
      {items.map((item) => {
        const active = pathname !== null && item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "focus-ring rounded-full px-4 py-2 text-sm transition-colors",
              active ? "bg-fg text-bg" : "text-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
