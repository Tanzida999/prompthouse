"use client";

import { useState } from "react";
import { ShoppingBag, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

type Props = {
  promptId: string;
  slug: string;
  priceLabel: string;
  lifetimeLabel: string;
  loggedIn: boolean;
};

/** Buy single / Lifetime. Logged-out visitors are sent to login first, then back here. */
export function BuyButtons({ promptId, slug, priceLabel, lifetimeLabel, loggedIn }: Props) {
  const { toast } = useToast();
  const [pending, setPending] = useState<"single" | "lifetime" | null>(null);
  const back = `/library/${slug}#prompt`;

  async function checkout(kind: "single" | "lifetime") {
    setPending(kind);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kind === "single" ? { kind, promptId } : { kind }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (res.ok && data.url) {
        window.location.assign(data.url);
        return;
      }
      toast(data.error ?? "Checkout isn’t available right now. Please try again.", "error");
    } catch {
      toast("Network error. Please try again.", "error");
    }
    setPending(null);
  }

  if (!loggedIn) {
    const login = `/login?next=${encodeURIComponent(back)}`;
    return (
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button href={login} size="lg" iconLeft={<ShoppingBag aria-hidden className="size-4" />}>
          Buy this prompt · {priceLabel}
        </Button>
        <Button href={login} size="lg" variant="outline" iconLeft={<Sparkles aria-hidden className="size-4" />}>
          Get Lifetime · {lifetimeLabel}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Button
        size="lg"
        loading={pending === "single"}
        disabled={pending !== null}
        onClick={() => checkout("single")}
        iconLeft={pending === "single" ? undefined : <ShoppingBag aria-hidden className="size-4" />}
      >
        Buy this prompt · {priceLabel}
      </Button>
      <Button
        size="lg"
        variant="outline"
        loading={pending === "lifetime"}
        disabled={pending !== null}
        onClick={() => checkout("lifetime")}
        iconLeft={pending === "lifetime" ? undefined : <Sparkles aria-hidden className="size-4" />}
      >
        Get Lifetime · {lifetimeLabel}
      </Button>
    </div>
  );
}
