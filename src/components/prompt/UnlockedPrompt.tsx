"use client";

import { useState } from "react";
import { Check, Copy, Unlock } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { Badge } from "@/components/ui/Badge";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers/contexts without the async clipboard API
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export function UnlockedPrompt({ body, version, title }: { body: string; version: number; title: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2 text-sm">
          <Unlock aria-hidden className="size-4 text-success" />
          <span className="font-medium">Unlocked</span>
          <Badge variant="outline">v{version}</Badge>
        </div>
        <button
          type="button"
          onClick={async () => {
            const ok = await copyText(body);
            if (ok) {
              setCopied(true);
              toast(`“${title}” copied — paste it into Claude Code or Cursor.`);
              setTimeout(() => setCopied(false), 2000);
            } else {
              toast("Couldn’t copy automatically. Select the text and copy it manually.", "error");
            }
          }}
          className="inline-flex h-9 items-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-accent-fg transition-colors hover:bg-accent-hover"
        >
          {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
          {copied ? "Copied" : "Copy prompt"}
        </button>
      </div>
      <pre
        tabIndex={0}
        aria-label={`Prompt text for ${title}`}
        className="max-h-[36rem] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[0.8125rem] leading-relaxed text-fg/90 sm:p-6"
      >
        {body}
      </pre>
    </div>
  );
}
