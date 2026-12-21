"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

type Status =
  | { state: "checking" }
  | { state: "complete"; kind: string; slug: string | null; title: string | null }
  | { state: "slow" }
  | { state: "login" }
  | { state: "invalid" };

const INTERVAL_MS = 1500;
const MAX_ATTEMPTS = 40; // ~60s

export function SuccessPoller() {
  const sessionId = useSearchParams().get("session_id") ?? "";
  const valid = /^cs_[A-Za-z0-9_]{8,250}$/.test(sessionId);
  const [status, setStatus] = useState<Status>(valid ? { state: "checking" } : { state: "invalid" });

  useEffect(() => {
    if (!valid) return;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;

    const poll = async () => {
      attempts++;
      try {
        const res = await fetch(`/api/purchase-status?session_id=${encodeURIComponent(sessionId)}`, { cache: "no-store" });
        if (res.status === 401) return !cancelled && setStatus({ state: "login" });
        const data = (await res.json()) as { status: string; kind?: string; slug?: string | null; title?: string | null };
        if (data.status === "complete") {
          return !cancelled && setStatus({ state: "complete", kind: data.kind ?? "single", slug: data.slug ?? null, title: data.title ?? null });
        }
      } catch {
        /* network blip: keep polling */
      }
      if (cancelled) return;
      if (attempts >= MAX_ATTEMPTS) setStatus({ state: "slow" });
      else timer = setTimeout(poll, INTERVAL_MS);
    };
    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sessionId, valid]);

  if (status.state === "checking") {
    return (
      <div role="status" className="flex flex-col items-start gap-4">
        <Loader2 aria-hidden className="size-8 animate-spin text-accent-text" />
        <h1 className="font-display text-display-lg">Confirming your payment…</h1>
        <p className="text-muted">This usually takes a few seconds. Please keep this tab open.</p>
      </div>
    );
  }

  if (status.state === "complete") {
    const lifetime = status.kind === "lifetime";
    const href = lifetime || !status.slug ? "/library" : `/library/${status.slug}#prompt`;
    return (
      <div role="status" className="flex flex-col items-start gap-4">
        <CheckCircle2 aria-hidden className="size-9 text-success" />
        <h1 className="font-display text-display-lg">
          {lifetime ? "Lifetime unlocked." : <>“{status.title}” is yours.</>}
        </h1>
        <p className="max-w-lg text-muted">
          {lifetime
            ? "Every prompt in the library is now unlocked — including everything we release later."
            : "Your prompt is unlocked. Copy it into Claude Code or Cursor and start building."}{" "}
          A receipt is on its way to your inbox.
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          {/* Full navigation so the prompt page re-renders with fresh access */}
          <Button href={href} size="lg" prefetch={false}>
            {lifetime ? "Browse the library" : "Open my prompt"}
          </Button>
          <Button href="/account" size="lg" variant="outline" prefetch={false}>
            My account
          </Button>
        </div>
      </div>
    );
  }

  if (status.state === "login") {
    return (
      <div className="flex flex-col items-start gap-4">
        <h1 className="font-display text-display-lg">Payment received.</h1>
        <p className="text-muted">Log in with the email you used at checkout to open your prompt.</p>
        <Button href={`/login?next=${encodeURIComponent(`/checkout/success?session_id=${sessionId}`)}`} size="lg">
          Log in
        </Button>
      </div>
    );
  }

  if (status.state === "slow") {
    return (
      <div className="flex flex-col items-start gap-4">
        <Clock aria-hidden className="size-8 text-accent-text" />
        <h1 className="font-display text-display-lg">Almost there.</h1>
        <p className="max-w-lg text-muted">
          Your payment went through, but confirmation is taking longer than usual. Your purchase will appear in your
          account within a few minutes — and you’ll get a receipt by email.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button href="/account" size="lg" prefetch={false}>
            Go to my account
          </Button>
          <Button size="lg" variant="outline" onClick={() => location.reload()}>
            Check again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="font-display text-display-lg">Nothing to confirm here.</h1>
      <p className="text-muted">This link is missing a checkout reference.</p>
      <Button href="/library" size="lg">
        Browse the library
      </Button>
    </div>
  );
}
