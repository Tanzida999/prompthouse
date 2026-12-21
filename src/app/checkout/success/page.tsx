import type { Metadata } from "next";
import { Suspense } from "react";
import { SuccessPoller } from "./SuccessPoller";

export const metadata: Metadata = { title: "Payment received", robots: { index: false, follow: false } };

export default function CheckoutSuccessPage() {
  return (
    <section className="container-page grid min-h-[65vh] content-center py-20">
      <Suspense fallback={<div className="h-48 animate-pulse rounded-lg bg-surface" />}>
        <SuccessPoller />
      </Suspense>
    </section>
  );
}
