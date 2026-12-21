"use server";

import { z } from "zod";
import { getUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type PrefsState = { status: "idle" } | { status: "saved"; marketing: boolean } | { status: "error"; message: string };

const schema = z.object({ marketing: z.enum(["on"]).optional() });

/** Saves the marketing-email opt-in for the logged-in user (RLS: own row only). */
export async function updateEmailPreferences(_prev: PrefsState, formData: FormData): Promise<PrefsState> {
  const user = await getUser();
  if (!user) return { status: "error", message: "Your session expired. Please log in again." };

  const parsed = schema.safeParse({ marketing: formData.get("marketing") ?? undefined });
  if (!parsed.success) return { status: "error", message: "Invalid request." };
  const marketing = parsed.data.marketing === "on";

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ marketing_consent: marketing }).eq("id", user.id);
  if (error) {
    console.error("[account] prefs update failed", error.message);
    return { status: "error", message: "Couldn’t save your preferences. Please try again." };
  }

  // Keep the newsletter list in sync so an opt-out is honoured everywhere.
  if (user.email) {
    const { error: listError } = await createAdminClient()
      .from("email_signups")
      .update({ marketing_consent: marketing })
      .eq("email", user.email.toLowerCase());
    if (listError) console.error("[account] email list sync failed", listError.message);
  }

  return { status: "saved", marketing };
}
