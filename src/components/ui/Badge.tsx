import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "neutral" | "accent" | "outline" | "success" | "solid";

const variants: Record<Variant, string> = {
  neutral: "bg-surface-2 text-fg",
  accent: "bg-accent-soft text-accent-text",
  outline: "border border-border-strong text-muted",
  success: "bg-success/15 text-success",
  solid: "bg-accent text-accent-fg",
};

export function Badge({
  variant = "neutral",
  className,
  ...props
}: ComponentProps<"span"> & { variant?: Variant }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2.5 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.08em]",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
