"use client";

import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { updateEmailPreferences, type PrefsState } from "./actions";

export function EmailPreferences({ marketing }: { marketing: boolean }) {
  const [state, action, pending] = useActionState<PrefsState, FormData>(updateEmailPreferences, { status: "idle" });
  const { toast } = useToast();

  useEffect(() => {
    if (state.status === "saved") toast("Preferences saved");
    if (state.status === "error") toast(state.message, "error");
  }, [state, toast]);

  const checked = state.status === "saved" ? state.marketing : marketing;

  return (
    <form action={action} className="grid gap-5">
      <Checkbox
        key={String(checked)}
        name="marketing"
        defaultChecked={checked}
        label="Email me about new prompts and occasional updates."
      />
      <p className="text-sm text-muted">
        Login links and receipts are always sent — they’re part of your account, not marketing.
      </p>
      <div>
        <Button type="submit" variant="outline" loading={pending}>
          Save preferences
        </Button>
      </div>
    </form>
  );
}
