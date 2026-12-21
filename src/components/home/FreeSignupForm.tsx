"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Checkbox, Input } from "@/components/ui/Input";
import { home } from "@/content/home";

type State = { status: "idle" | "pending" | "sent" } | { status: "error"; message: string };

/** Email → saves signup → sends a magic link that unlocks the free prompt. */
export function FreeSignupForm({ source = "home", defaultEmail = "" }: { source?: string; defaultEmail?: string }) {
  const [state, setState] = useState<State>({ status: "idle" });
  const copy = home.free;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState({ status: "pending" });
    try {
      const res = await fetch("/api/free-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fd.get("email"),
          consent: fd.get("consent") === "on",
          company: fd.get("company") ?? "",
          source,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) setState({ status: "sent" });
      else setState({ status: "error", message: data.error ?? "Something went wrong. Please try again." });
    } catch {
      setState({ status: "error", message: "Network error. Please try again." });
    }
  }

  if (state.status === "sent") {
    return (
      <div role="status" className="flex items-start gap-4 rounded-lg border border-border bg-surface p-6">
        <MailCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-accent-text" />
        <p className="text-lg">{copy.success}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate={false}>
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <Input
          label="Email"
          hideLabel
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@studio.com"
          defaultValue={defaultEmail}
          wrapperClassName="flex-1"
          error={state.status === "error" ? state.message : undefined}
        />
        <Button
          type="submit"
          size="lg"
          className="h-12"
          loading={state.status === "pending"}
          iconRight={state.status === "pending" ? undefined : <ArrowRight aria-hidden className="size-4" />}
        >
          {copy.button}
        </Button>
      </div>
      {/* Unchecked by default: marketing consent must be opt-in */}
      <Checkbox name="consent" label={copy.consent} />
      <p className="text-xs text-muted">{copy.finePrint}</p>
    </form>
  );
}
