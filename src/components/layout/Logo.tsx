import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7", className)}>
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path
        d="M10 23V9h6.2c3.1 0 5.3 1.9 5.3 4.8S19.3 18.6 16.2 18.6H13.4V23"
        fill="none"
        stroke="var(--accent-fg)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.5" cy="22.5" r="1.8" fill="var(--accent-fg)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn("group inline-flex items-center gap-2.5 rounded-md", className)}
      aria-label={`${siteConfig.name} home`}
    >
      <LogoMark className="transition-transform duration-500 ease-out group-hover:rotate-[-8deg]" />
      <span className="font-display text-[1.65rem] leading-none tracking-tight">
        Prompt<span className="italic text-accent-text">House</span>
      </span>
    </Link>
  );
}
