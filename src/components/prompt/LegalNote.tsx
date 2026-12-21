import Link from "next/link";

export function LegalNote() {
  return (
    <p className="text-xs leading-relaxed text-muted">
      One-time payment via Stripe. Use the results on personal and client sites; the prompt text itself may not be
      shared or resold. See{" "}
      <Link href="/terms" className="underline underline-offset-2 hover:text-fg">
        license
      </Link>
      ,{" "}
      <Link href="/refunds" className="underline underline-offset-2 hover:text-fg">
        refunds
      </Link>{" "}
      and{" "}
      <Link href="/tokushoho" className="underline underline-offset-2 hover:text-fg">
        特定商取引法に基づく表記
      </Link>
      .
    </p>
  );
}
