import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowRight, Unlock } from "lucide-react";
import { z } from "zod";
import { home } from "@/content/home";
import { getUser } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo";
import { getFreePrompt, getFreePromptPath } from "@/lib/prompts";
import { PromptCard } from "@/components/library/PromptCard";
import { FreeSignupForm } from "@/components/home/FreeSignupForm";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = pageMetadata({
  title: "Get a free prompt",
  description: "Get a premium-quality PromptHouse prompt free. Enter your email and we’ll send you a login link that unlocks it.",
  path: "/free",
});

const emailParam = z.email().max(320).catch("");

export default function FreePage({ searchParams }: PageProps<"/free">) {
  const c = home.free;
  return (
    <div className="container-page pb-24 pt-14 lg:pt-20">
      <div className="grid gap-14 lg:grid-cols-[1.15fr_1fr] lg:items-start lg:gap-20">
        <div>
          <p className="eyebrow">{c.eyebrow}</p>
          <h1 className="mt-4 font-display text-display-xl">
            One prompt, <em className="text-accent-text">on us.</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted">{c.body}</p>
          <ol className="mt-8 grid gap-3 text-muted">
            {["Enter your email.", "Click the login link we send you.", "Copy the prompt and paste it into Claude Code or Cursor."].map(
              (step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="font-mono text-sm text-accent-text">0{i + 1}</span>
                  <span>{step}</span>
                </li>
              ),
            )}
          </ol>
          <div className="mt-10 rounded-lg border border-border bg-surface p-6 sm:p-8">
            <Suspense fallback={<div className="h-36 animate-pulse rounded-md bg-surface-2" />}>
              <FreeGate searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
        <FreePromptPreview />
      </div>
    </div>
  );
}

/** Public catalog data (cached), so it can stay in the static shell. */
async function FreePromptPreview() {
  const free = await getFreePrompt();
  if (!free) return null;
  return (
    <div className="mx-auto w-full max-w-md lg:sticky lg:top-24">
      <h2 className="eyebrow mb-4">What you’ll get</h2>
      <PromptCard prompt={free} priority />
    </div>
  );
}

/** Logged-in visitors already have the free prompt; everyone else gets the form. */
async function FreeGate({ searchParams }: { searchParams: PageProps<"/free">["searchParams"] }) {
  const [user, sp, path] = await Promise.all([getUser(), searchParams, getFreePromptPath()]);
  if (user) {
    return (
      <div role="status" className="flex flex-col items-start gap-4">
        <p className="flex items-center gap-3 text-lg">
          <Unlock aria-hidden className="size-5 text-accent-text" />
          You’re logged in — your free prompt is unlocked.
        </p>
        <Button href={path} iconRight={<ArrowRight aria-hidden className="size-4" />}>
          Open my free prompt
        </Button>
      </div>
    );
  }
  const email = emailParam.parse(typeof sp.email === "string" ? sp.email.trim().toLowerCase() : "");
  return <FreeSignupForm source="free-page" defaultEmail={email} />;
}
