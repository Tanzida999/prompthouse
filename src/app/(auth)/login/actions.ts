"use server";

import { z } from "zod";
import { isDatabaseConfigured } from "@/lib/db";
import { sendLoginLink } from "@/lib/magic-link";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";
import { safeNext } from "@/lib/safe-redirect";

export type LoginState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; message: string; email?: string };

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ message: "Enter a valid email address." }).max(320)),
  next: z.string().max(512).optional(),
  // Honeypot: real users never see or fill this field.
  company: z.string().max(0).optional(),
});

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({
    email: formData.get("email") ?? "",
    next: formData.get("next") ?? undefined,
    company: formData.get("company") ?? "",
  });

  if (!parsed.success) {
    // Pretend success for bots that filled the honeypot.
    if (parsed.error.issues.some((i) => i.path[0] === "company")) {
      return { status: "sent", email: String(formData.get("email") ?? "") };
    }
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { email, next } = parsed.data;

  if (!isDatabaseConfigured()) {
    return { status: "error", email, message: "Login isn’t configured yet (no database connection)." };
  }

  const ip = await getClientIp();
  const [ipOk, emailOk] = await Promise.all([
    rateLimit(`login:ip:${ip}`, 10, 10 * 60),
    rateLimit(`login:email:${email}`, 3, 10 * 60),
  ]);
  if (!ipOk || !emailOk) {
    return { status: "error", email, message: "Too many attempts. Please wait a few minutes and try again." };
  }

  try {
    await sendLoginLink({ email, next: safeNext(next) });
  } catch (err) {
    console.error("[login] failed to send link", err);
    return { status: "error", email, message: "We couldn’t send the email. Please try again in a moment." };
  }

  return { status: "sent", email };
}
