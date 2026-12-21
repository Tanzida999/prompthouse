"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

/** Starts Lifetime checkout; logged-out visitors are sent to login and back. */
export function LifetimeButton({ label, returnTo = "/pricing" }: { label: string; returnTo?: string }) {
  const { toast } = useToast();
  const [pending, setPending] = useState(false);
  const router = useRouter();

  return (
    <Button
      size="lg"
      className="w-full"
      loading={pending}
      iconLeft={pending ? undefined : <Sparkles aria-hidden className="size-4" />}
      onClick={async () => {
        setPending(true);
        try {
          const res = await fetch("/api/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ kind: "lifetime" }),
          });
          const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
          if (res.status === 401) {
            router.push(`/login?next=${encodeURIComponent(returnTo)}`);
            return;
          }
          if (res.ok && data.url) {
            window.location.assign(data.url);
            return;
          }
          toast(data.error ?? "Checkout isn’t available right now.", res.status === 409 ? "info" : "error");
        } catch {
          toast("Network error. Please try again.", "error");
        }
        setPending(false);
      }}
    >
      {label}
    </Button>
  );
}
