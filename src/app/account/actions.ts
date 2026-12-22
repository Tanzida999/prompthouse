"use server";

import { z } from "zod";
import { getUser } from "@/lib/auth";
import { transaction } from "@/lib/db";

export type PrefsState = { status: "idle" } | { status: "saved"; marketing: boolean } | { status: "error"; message: string };

const schema = z.object({ marketing: z.enum(["on"]).optional() });

/** Saves the marketing-email opt-in for the logged-in user (own row only). */
export async function updateEmailPreferences(_prev: PrefsState, formData: FormData): Promise<PrefsState> {
  const user = await getUser();
  if (!user) return { status: "error", message: "Your session expired. Please log in again." };

  const parsed = schema.safeParse({ marketing: formData.get("marketing") ?? undefined });
  if (!parsed.success) return { status: "error", message: "Invalid request." };
  const marketing = parsed.data.marketing === "on";

  try {
    await transaction(async (tx) => {
      await tx.query("update profiles set marketing_consent = $1 where id = $2", [marketing, user.id]);
      // Keep the newsletter list in sync so an opt-out is honoured everywhere.
      await tx.query("update email_signups set marketing_consent = $1 where email = $2", [
        marketing,
        user.email.toLowerCase(),
      ]);
    });
  } catch (err) {
    console.error("[account] prefs update failed", (err as Error).message);
    return { status: "error", message: "Couldn’t save your preferences. Please try again." };
  }

  return { status: "saved", marketing };
}
