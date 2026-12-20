import { UserRound } from "lucide-react";
import { getUser } from "@/lib/auth";
import { Button } from "@/components/ui/Button";

/** Session-aware header button. Render inside <Suspense>. */
export async function AccountSlot() {
  const user = await getUser();
  if (!user) {
    return (
      <Button href="/login" variant="outline" size="sm">
        Log in
      </Button>
    );
  }
  return (
    <Button href="/account" variant="outline" size="sm" iconLeft={<UserRound aria-hidden className="size-4" />}>
      Account
    </Button>
  );
}

export function AccountSlotFallback() {
  return <span aria-hidden className="inline-block h-9 w-[5.5rem] animate-pulse rounded-full bg-surface-2" />;
}
