"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { NavLinks } from "./NavLinks";
import { ThemeToggle } from "./ThemeToggle";

/** Full-screen menu for < md screens, built on <dialog> for a native focus trap. */
export function MobileMenu({ accountSlot }: { accountSlot?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      {/* Close when the route changes (e.g. after tapping a link). */}
      <Suspense fallback={null}>
        <OnRouteChange onChange={() => setOpen(false)} />
      </Suspense>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        aria-haspopup="dialog"
        className="grid size-10 place-items-center rounded-full text-fg hover:bg-surface-2 md:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </button>
      <dialog
        ref={ref}
        aria-label="Menu"
        onClose={() => setOpen(false)}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-bg p-0 text-fg backdrop:bg-transparent md:hidden"
      >
        <div className="container-page flex h-16 items-center justify-between">
          <span className="font-display text-2xl">Menu</span>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="grid size-10 place-items-center rounded-full hover:bg-surface-2"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
        </div>
        <nav aria-label="Mobile" className="container-page pt-8">
          <NavLinks
            className="grid gap-1"
            linkClassName="block py-2 font-display text-5xl text-muted"
            onNavigate={() => setOpen(false)}
          />
          <div className="mt-10 border-t border-border pt-6">{accountSlot}</div>
        </nav>
      </dialog>
    </>
  );
}

/** Calls onChange whenever the pathname changes (URL data, so it lives in its own Suspense). */
function OnRouteChange({ onChange }: { onChange: () => void }) {
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    onChange();
  }
  return null;
}
