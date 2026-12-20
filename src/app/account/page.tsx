import type { Metadata } from "next";
import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { getProfile, requireUser } from "@/lib/auth";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

// Milestone 2: minimal account page to verify login. Full version in milestone 6.
export default function AccountPage() {
  return (
    <section className="container-page py-16 lg:py-24">
      <p className="eyebrow">Account</p>
      <Suspense fallback={<div className="mt-6 h-40 animate-pulse rounded-lg bg-surface" />}>
        <AccountContent />
      </Suspense>
    </section>
  );
}

async function AccountContent() {
  const user = await requireUser("/account");
  const profile = await getProfile();
  return (
    <>
      <h1 className="mt-4 font-display text-display-lg">Welcome back.</h1>
      <div className="mt-6 flex flex-wrap items-center gap-3 text-muted">
        <span>{user.email}</span>
        <Badge variant={profile?.has_lifetime ? "solid" : "outline"}>
          {profile?.has_lifetime ? "Lifetime" : "Free plan"}
        </Badge>
        {profile?.is_admin ? <Badge variant="accent">Admin</Badge> : null}
      </div>
      <form action="/auth/logout" method="post" className="mt-10">
        <Button type="submit" variant="outline" iconLeft={<LogOut aria-hidden className="size-4" />}>
          Log out
        </Button>
      </form>
    </>
  );
}
