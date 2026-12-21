"use client";

import { useOptimistic, useTransition } from "react";
import { setPublished } from "@/app/admin/actions";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";

export function PublishToggle({ id, title, published }: { id: string; title: string; published: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(published);
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={optimistic}
      aria-label={`Published: ${title}`}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const next = !optimistic;
          setOptimistic(next);
          const res = await setPublished({ id, published: next });
          if (res.status !== "ok") toast(res.message, "error");
          else toast(next ? `“${title}” is live` : `“${title}” is hidden`, "info");
        })
      }
      className={cn(
        "focus-ring relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors disabled:opacity-60",
        optimistic ? "border-accent bg-accent" : "border-border-strong bg-surface-2",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "inline-block size-4 rounded-full bg-white shadow transition-transform motion-reduce:transition-none",
          optimistic ? "translate-x-6" : "translate-x-1",
        )}
      />
    </button>
  );
}
