import { siteConfig } from "@/config/site";
import { faq } from "@/content/faq";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { ShaderHero } from "@/components/home/ShaderHero";
import {
  BeforeAfterSection,
  FaqSection,
  Featured,
  FinalCta,
  FreeSection,
  HowItWorks,
  PricingSection,
  Stats,
} from "@/components/home/Sections";

export const metadata = pageMetadata({ path: "/" });

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": absoluteUrl("/#organization"),
      name: siteConfig.name,
      url: absoluteUrl("/"),
      logo: absoluteUrl("/icon.svg"),
      email: siteConfig.supportEmail,
    },
    {
      "@type": "WebSite",
      "@id": absoluteUrl("/#website"),
      name: siteConfig.name,
      description: siteConfig.description,
      url: absoluteUrl("/"),
      publisher: { "@id": absoluteUrl("/#organization") },
    },
    {
      // The homepage shows the full FAQ, so it can carry the FAQPage markup too.
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <JsonLd data={structuredData} />
      <ShaderHero />
      <Stats />
      <BeforeAfterSection />
      <Featured />
      <HowItWorks />
      <FreeSection />
      <PricingSection />
      <FaqSection />
      <FinalCta />
    </>
  );
}
