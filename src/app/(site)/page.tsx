import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { siteConfig } from "@/config/site";

// Temporary homepage for milestone 1 — replaced by the full homepage in milestone 5.
export default function HomePage() {
  return (
    <section className="container-page grid min-h-[70vh] content-center py-24">
      <p className="eyebrow">Milestone 1 · design system</p>
      <h1 className="mt-6 max-w-5xl font-display text-display-2xl">
        Prompts that build <em className="text-accent-text">award-level</em> websites.
      </h1>
      <p className="mt-8 max-w-xl text-lg text-muted">{siteConfig.description}</p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Button href="/styleguide" size="lg" iconRight={<ArrowRight aria-hidden className="size-4" />}>
          View the styleguide
        </Button>
      </div>
    </section>
  );
}
