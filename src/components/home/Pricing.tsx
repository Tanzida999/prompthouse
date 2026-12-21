import { Check } from "lucide-react";
import { siteConfig } from "@/config/site";
import { home } from "@/content/home";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LegalNote } from "@/components/prompt/LegalNote";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { LifetimeButton } from "./LifetimeButton";

export function PricingCards({ returnTo = "/pricing" }: { returnTo?: string }) {
  const { plans } = home.pricing;
  const cards = [
    { key: "free", plan: plans.free, price: formatPrice(0), note: "with email", cta: <Button href="/free" size="lg" variant="outline" className="w-full">{plans.free.cta}</Button> },
    { key: "single", plan: plans.single, price: formatPrice(siteConfig.pricing.singleDefault), note: "per prompt, one-time", cta: <Button href="/library" size="lg" variant="outline" className="w-full">{plans.single.cta}</Button> },
    { key: "lifetime", plan: plans.lifetime, price: formatPrice(siteConfig.pricing.lifetime), note: "one-time, forever", cta: <LifetimeButton label={plans.lifetime.cta} returnTo={returnTo} /> },
  ] as const;

  return (
    <>
      <Stagger as="ul" className="grid gap-5 lg:grid-cols-3 lg:items-stretch">
        {cards.map(({ key, plan, price, note, cta }) => {
          const featured = key === "lifetime";
          return (
            <StaggerItem as="li" key={key}>
              <div
                className={cn(
                  "relative flex h-full flex-col rounded-lg border p-6 sm:p-8",
                  featured
                    ? "border-accent bg-[linear-gradient(160deg,var(--accent-soft),transparent_60%)] shadow-[0_30px_80px_-40px_var(--accent)] lg:-my-4 lg:py-12"
                    : "border-border bg-surface",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-3xl">{plan.name}</h3>
                  {"badge" in plan ? <Badge variant="solid">{plan.badge}</Badge> : null}
                </div>
                <p className="mt-2 text-sm text-muted">{plan.description}</p>
                <p className="mt-8 flex items-baseline gap-2">
                  <span className="font-display text-6xl tracking-tight">{price}</span>
                  <span className="text-sm text-muted">{note}</span>
                </p>
                <ul className="mt-8 grid gap-3 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check aria-hidden className={cn("mt-0.5 size-4 shrink-0", featured ? "text-accent-text" : "text-muted")} />
                      {f}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-10">{cta}</div>
              </div>
            </StaggerItem>
          );
        })}
      </Stagger>
      <div className="mx-auto mt-10 max-w-xl text-center">
        <LegalNote />
      </div>
    </>
  );
}
