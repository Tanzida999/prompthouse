"use client";

import { useActionState } from "react";
import { ArrowRight, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { sendMagicLink, type LoginState } from "./actions";

const initial: LoginState = { status: "idle" };

export function LoginForm({ next, linkError }: { next: string; linkError?: boolean }) {
  const [state, action, pending] = useActionState(sendMagicLink, initial);

  if (state.status === "sent") {
    return (
      <div role="status" className="rounded-lg border border-border bg-surface p-6 sm:p-8">
        <MailCheck aria-hidden className="size-8 text-accent-text" />
        <h2 className="mt-4 font-display text-4xl">Check your inbox</h2>
        <p className="mt-3 text-muted">
          We sent a login link to <strong className="text-fg">{state.email}</strong>. It works once and
          expires in an hour. You can close this tab.
        </p>
        <p className="mt-6 text-sm text-muted">
          Nothing there? Check spam, or{" "}
          <button type="button" className="text-accent-text underline underline-offset-4" onClick={() => location.reload()}>
            try again
          </button>
          .
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5" noValidate={false}>
      {linkError && state.status === "idle" ? (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          That login link is invalid or has expired. Request a new one below.
        </p>
      ) : null}
      <input type="hidden" name="next" value={next} />
      {/* Honeypot — hidden from people and assistive tech */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <Input
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        placeholder="you@studio.com"
        defaultValue={state.status === "error" ? state.email : undefined}
        error={state.status === "error" ? state.message : undefined}
      />
      <Button type="submit" size="lg" loading={pending} iconRight={!pending && <ArrowRight aria-hidden className="size-4" />}>
        {pending ? "Sending link…" : "Email me a login link"}
      </Button>
      <p className="text-sm text-muted">No password needed. New here? This creates your account.</p>
    </form>
  );
}
