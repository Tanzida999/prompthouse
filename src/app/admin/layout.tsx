import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Shield } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

/**
 * Three layers keep this area admin-only: the proxy returns a 404 for
 * non-admins, this layout calls requireAdmin() (→ notFound), and every
 * server action / route handler checks is_admin again. RLS backs all writes.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container-page pb-24 pt-10 lg:pt-14">
      <Suspense fallback={<div aria-hidden className="h-96 animate-pulse rounded-lg bg-surface" />}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </div>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  return (
    <>
      <div className="mb-10 flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm text-muted">
          <Shield aria-hidden className="size-4 text-accent-text" />
          Admin · <span className="break-all">{admin.email}</span>
        </p>
        <AdminNav />
      </div>
      {children}
    </>
  );
}
