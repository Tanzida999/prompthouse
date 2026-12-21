import { Lock, LogIn } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getPromptAccess } from "@/lib/access";
import type { PublicPrompt } from "@/lib/catalog";
import { fakePromptFor } from "@/lib/fake-prompt";
import { formatPrice } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { BuyButtons } from "./BuyButtons";
import { LegalNote } from "./LegalNote";
import { UnlockedPrompt } from "./UnlockedPrompt";

/**
 * Per-user prompt box. Render inside <Suspense> (reads the session).
 * Real text is only rendered in the "unlocked" branch; every other branch
 * renders a FAKE placeholder generated from the public title.
 */
export async function PromptBox({ prompt }: { prompt: PublicPrompt }) {
  const access = await getPromptAccess(prompt);

  if (access.state === "unlocked") {
    return <UnlockedPrompt body={access.body} version={access.version} title={prompt.title} />;
  }

  const next = `/library/${prompt.slug}#prompt`;
  const isFree = access.state === "login-free";

  return (
    <div className="relative grid min-h-[26rem] place-items-center overflow-hidden rounded-lg border border-border bg-surface">
      <pre
        aria-hidden
        className="pointer-events-none absolute inset-0 select-none overflow-hidden whitespace-pre-wrap p-6 font-mono text-[0.8125rem] leading-relaxed text-fg/80 blur-[6px]"
      >
        {fakePromptFor(prompt.title)}
      </pre>
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-surface/40 via-surface/80 to-surface" />
      <div className="relative px-6 py-12">
        <div className="max-w-md text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-soft text-accent-text">
            <Lock aria-hidden className="size-5" />
          </span>
          {isFree ? (
            <>
              <h3 className="mt-4 font-display text-3xl">Free with a login</h3>
              <p className="mt-2 text-sm text-muted">
                Log in with your email (no password, no card) and this prompt unlocks instantly.
              </p>
              <div className="mt-6 flex justify-center">
                <Button href={`/login?next=${encodeURIComponent(next)}`} size="lg" iconLeft={<LogIn aria-hidden className="size-4" />}>
                  Log in free to unlock
                </Button>
              </div>
            </>
          ) : (
            <>
              <h3 className="mt-4 font-display text-3xl">This prompt is locked</h3>
              <p className="mt-2 text-sm text-muted">
                Buy it once, or get Lifetime for every prompt in the library — including future ones.
              </p>
              <div className="mt-6 flex justify-center">
                <BuyButtons
                  promptId={prompt.id}
                  slug={prompt.slug}
                  priceLabel={formatPrice(prompt.price_cents)}
                  lifetimeLabel={formatPrice(siteConfig.pricing.lifetime)}
                  loggedIn={access.state === "locked"}
                />
              </div>
              <div className="mt-4">
                <LegalNote />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function PromptBoxSkeleton() {
  return <div aria-hidden className="h-[26rem] animate-pulse rounded-lg border border-border bg-surface" />;
}
