"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CreditCard } from "lucide-react";
import { createStripePrice } from "@/app/admin/actions";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

export function StripePriceButton({ id, disabledReason }: { id: string; disabledReason?: string }) {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();
  const router = useRouter();

  return (
    <div className="grid gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        loading={pending}
        disabled={Boolean(disabledReason)}
        iconLeft={pending ? undefined : <CreditCard aria-hidden className="size-4" />}
        onClick={() =>
          startTransition(async () => {
            const res = await createStripePrice({ id });
            toast(res.message, res.status === "ok" ? "success" : "error");
            if (res.status === "ok") router.refresh();
          })
        }
      >
        Create Stripe price
      </Button>
      {disabledReason ? <p className="text-xs text-muted">{disabledReason}</p> : null}
    </div>
  );
}
