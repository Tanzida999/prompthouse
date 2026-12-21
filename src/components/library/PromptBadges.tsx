import { Moon, Sun } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { tierLabels, toneLabels, typeLabels, type PublicPrompt } from "@/lib/catalog";

export function PromptBadges({ prompt, className }: { prompt: Pick<PublicPrompt, "type" | "tier" | "tone">; className?: string }) {
  return (
    <div className={className ?? "flex flex-wrap gap-1.5"}>
      <Badge>{typeLabels[prompt.type]}</Badge>
      <Badge variant={prompt.tier === "free" ? "success" : "accent"}>{tierLabels[prompt.tier]}</Badge>
      <Badge variant="outline">
        {prompt.tone === "dark" ? <Moon aria-hidden className="size-3" /> : <Sun aria-hidden className="size-3" />}
        {toneLabels[prompt.tone]}
      </Badge>
    </div>
  );
}
