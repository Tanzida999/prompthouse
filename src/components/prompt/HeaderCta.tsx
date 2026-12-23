import { ArrowDown, Check } from "lucide-react";
import { getPromptAccess } from "@/lib/access";
import type { PublicPrompt } from "@/lib/catalog";
import { Button } from "@/components/ui/Button";

/**
 * The button next to the price. Per-visitor, so render inside <Suspense>.
 * Uses only the access state, never the prompt text.
 */
export async function HeaderCta({ prompt }: { prompt: PublicPrompt }) {
  const { state } = await getPromptAccess(prompt);

  if (state === "unlocked") {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 text-sm text-muted">
          <Check aria-hidden className="size-4 text-success" /> In your library
        </span>
        <Button href="#prompt" iconRight={<ArrowDown aria-hidden className="size-4" />}>
          Go to your prompt
        </Button>
      </div>
    );
  }

  return <Button href="#prompt">{prompt.tier === "free" ? "Get the prompt" : "Unlock the prompt"}</Button>;
}

export function HeaderCtaSkeleton() {
  return <div aria-hidden className="h-11 w-44 animate-pulse rounded-full bg-surface-2" />;
}
