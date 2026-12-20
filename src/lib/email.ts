import "server-only";
import type { ReactElement } from "react";
import { Resend } from "resend";
import { hasServerEnv, serverEnv } from "@/lib/server-env";

type SendArgs = {
  to: string;
  subject: string;
  react: ReactElement;
  /** Printed to the server console in development when Resend isn't configured. */
  devHint?: string;
};

/**
 * Sends a transactional email with Resend. In development without a
 * RESEND_API_KEY the email is logged instead (handy for local testing).
 */
export async function sendEmail({ to, subject, react, devHint }: SendArgs) {
  if (!hasServerEnv("RESEND_API_KEY")) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("RESEND_API_KEY is not set");
    }
    console.info(`\n[email:dev] To: ${to}\n[email:dev] Subject: ${subject}\n[email:dev] ${devHint ?? ""}\n`);
    return { id: "dev" };
  }
  const resend = new Resend(serverEnv("RESEND_API_KEY"));
  const { data, error } = await resend.emails.send({
    from: serverEnv("EMAIL_FROM"),
    to,
    subject,
    react,
  });
  if (error) throw new Error(`Resend error: ${error.message}`);
  return { id: data?.id ?? "" };
}
