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

export default function HomePage() {
  return (
    <>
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
