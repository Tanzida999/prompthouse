import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { sendLoginLink } from "@/lib/magic-link";
import { getFreePrompt, getFreePromptPath } from "@/lib/prompts";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";
import { isSameOrigin } from "@/lib/same-origin";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_BODY_BYTES = 2_000;

const bodySchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ message: "Enter a valid email address." }).max(320)),
  // Marketing consent is opt-in: anything but an explicit `true` is "no".
  consent: z.boolean().optional().default(false),
  // Honeypot — validated separately below so bots get a fake success.
  company: z.string().max(200).optional().default(""),
  source: z
    .string()
    .regex(/^[a-z0-9-]{1,40}$/)
    .optional()
    .default("unknown"),
});

const json = (status: number, body: Record<string, unknown>) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Free prompt for an email: saves the signup, then emails a one-time login
 * link (welcome template) that lands on the free prompt, which any
 * logged-in user can read. Same response whether or not the email is new,
 * so the endpoint can't be used to check who has an account.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return json(403, { error: "Invalid request origin." });

  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_BODY_BYTES) return json(413, { error: "Request too large." });
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json(400, { error: "Invalid request." });
  }

  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) {
    const emailIssue = parsed.error.issues.find((i) => i.path[0] === "email");
    return json(400, { error: emailIssue ? "Enter a valid email address." : "Invalid request." });
  }
  const { email, consent, company, source } = parsed.data;

  // Bots fill every field. Pretend it worked and do nothing.
  if (company.trim() !== "") return json(200, { ok: true });

  if (!isSupabaseConfigured()) return json(503, { error: "Signups aren’t configured yet." });

  const ip = await getClientIp();
  const [ipOk, emailOk] = await Promise.all([
    rateLimit(`free:ip:${ip}`, 10, 10 * 60),
    rateLimit(`free:email:${email}`, 3, 60 * 60),
  ]);
  if (!ipOk || !emailOk) {
    return json(429, { error: "Too many attempts. Please wait a few minutes and try again." });
  }

  const admin = createAdminClient();

  // Save the signup. Consent is only ever upgraded here, never silently revoked
  // (people unsubscribe from their account page or email footer).
  const signup = consent
    ? admin.from("email_signups").upsert({ email, source, marketing_consent: true }, { onConflict: "email" })
    : admin.from("email_signups").upsert({ email, source, marketing_consent: false }, { onConflict: "email", ignoreDuplicates: true });
  const { error: signupError } = await signup;
  if (signupError) {
    console.error("[free-signup] save failed", signupError.message);
    return json(500, { error: "Something went wrong. Please try again." });
  }

  try {
    const [free, next] = await Promise.all([getFreePrompt(), getFreePromptPath()]);
    const { userId } = await sendLoginLink({ email, next, template: "welcome", promptTitle: free?.title });
    if (consent && userId) {
      await admin.from("profiles").update({ marketing_consent: true }).eq("id", userId);
    }
  } catch (err) {
    console.error("[free-signup] failed to send link", err);
    return json(502, { error: "We couldn’t send the email. Please try again in a moment." });
  }

  return json(200, { ok: true });
}
