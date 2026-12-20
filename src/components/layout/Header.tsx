import { Logo } from "./Logo";
import { NavLinks } from "./NavLinks";
import { MobileMenu } from "./MobileMenu";
import { ThemeToggle } from "./ThemeToggle";
import { Button } from "@/components/ui/Button";

/**
 * Sticky, blurred site header. `accountSlot` is rendered by the root layout
 * (session-aware, streamed behind <Suspense>) so the header itself stays static.
 */
export function Header({ accountSlot }: { accountSlot?: React.ReactNode }) {
  const account = accountSlot ?? (
    <Button href="/login" variant="outline" size="sm">
      Log in
    </Button>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-header backdrop-blur-xl backdrop-saturate-150">
      <div className="container-page flex h-16 items-center justify-between gap-6">
        <Logo />
        <nav aria-label="Main" className="hidden md:block">
          <NavLinks className="flex items-center gap-1 text-sm text-muted" linkClassName="px-3.5 py-2" />
        </nav>
        <div className="flex items-center gap-1.5">
          <ThemeToggle className="hidden md:grid" />
          <div className="hidden md:block">{account}</div>
          <MobileMenu accountSlot={account} />
        </div>
      </div>
    </header>
  );
}
