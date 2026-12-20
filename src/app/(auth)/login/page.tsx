import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-redirect";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to PromptHouse with a one-time email link.",
  alternates: { canonical: "/login" },
  robots: { index: false },
};

const searchSchema = z.object({
  next: z.string().optional(),
  error: z.string().optional(),
});

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <section className="container-page grid min-h-[70vh] items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
      <div>
        <p className="eyebrow">Account</p>
        <h1 className="mt-4 font-display text-display-lg">
          Log in with <em className="text-accent-text">one click</em>.
        </h1>
        <p className="mt-6 max-w-md text-lg text-muted">
          Enter your email and we’ll send you a secure link. Your purchases and free prompts are waiting on the
          other side.
        </p>
      </div>
      <div className="w-full max-w-md lg:justify-self-end">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-surface" />}>
          <LoginFormGate searchParams={props.searchParams} />
        </Suspense>
      </div>
    </section>
  );
}

async function LoginFormGate({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const parsed = searchSchema.safeParse(await searchParams);
  const next = safeNext(parsed.success ? parsed.data.next : undefined);
  const user = await getUser();
  if (user) redirect(next);
  return <LoginForm next={next} linkError={parsed.success && parsed.data.error === "link"} />;
}
