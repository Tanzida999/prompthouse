import type { Metadata } from "next";
import { faq } from "@/content/faq";
import { siteConfig } from "@/config/site";
import { pageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { FaqAccordion } from "@/components/home/FaqAccordion";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = pageMetadata({
  title: "FAQ",
  description: "Which tools work, whether you need to code, licensing for client work, refunds, updates and payment.",
  path: "/faq",
});

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

export default function FaqPage() {
  return (
    <div className="container-page pb-24 pt-14 lg:pt-20">
      <JsonLd data={faqJsonLd} />
      <div className="lg:grid lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <header>
          <p className="eyebrow">FAQ</p>
          <h1 className="mt-4 font-display text-display-xl">Questions, answered.</h1>
          <p className="mt-6 max-w-md text-lg text-muted">
            Can’t find what you need? Email{" "}
            <a href={`mailto:${siteConfig.supportEmail}`} className="focus-ring rounded-sm text-accent-text underline underline-offset-4">
              {siteConfig.supportEmail}
            </a>
            .
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="/library">Browse the library</Button>
            <Button href="/pricing" variant="outline">
              See pricing
            </Button>
          </div>
        </header>
        <div className="mt-12 lg:mt-0">
          <FaqAccordion items={faq} headingLevel={2} />
        </div>
      </div>
    </div>
  );
}
