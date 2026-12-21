import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { home } from "@/content/home";
import { faq } from "@/content/faq";
import { formatPrice } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { PricingCards } from "@/components/home/Pricing";
import { FaqAccordion } from "@/components/home/FaqAccordion";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = pageMetadata({
  title: "Pricing",
  description: `One prompt for ${formatPrice(siteConfig.pricing.singleDefault)}, or every prompt forever with Lifetime for ${formatPrice(siteConfig.pricing.lifetime)}. One-time payments, no subscription.`,
  path: "/pricing",
});

const pricingFaq = faq.filter((f) => /client|refund|update|pay|resell/i.test(f.q));

export default function PricingPage() {
  const c = home.pricing;
  return (
    <div className="container-page pb-24 pt-14 lg:pt-20">
      <header className="mx-auto max-w-3xl text-center">
        <p className="eyebrow">{c.eyebrow}</p>
        <h1 className="mt-4 font-display text-display-xl">{c.title}</h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-muted">{c.body}</p>
      </header>
      <section aria-labelledby="plans-heading" className="mt-14">
        <h2 id="plans-heading" className="sr-only">
          Plans
        </h2>
        <PricingCards returnTo="/pricing" />
      </section>
      <section aria-labelledby="pricing-faq" className="section-y pb-0 lg:grid lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <h2 id="pricing-faq" className="font-display text-display-md">Before you buy</h2>
          <p className="mt-4 text-muted">More answers on the FAQ page.</p>
          <Button href="/faq" variant="link" className="mt-2 px-0">
            Read the full FAQ
          </Button>
        </div>
        <div className="mt-8 lg:mt-0">
          <FaqAccordion items={pricingFaq} />
        </div>
      </section>
    </div>
  );
}
