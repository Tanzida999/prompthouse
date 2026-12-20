/**
 * Single source of truth for brand, pricing and currency.
 * Prices are in the currency's smallest unit (cents for USD, yen for JPY).
 */
export const siteConfig = {
  name: "PromptHouse",
  tagline: "Prompts that build award-level websites.",
  description:
    "A library of tested prompts for Claude Code and Cursor that generate immersive, animated websites — scroll-driven heroes, 3D scenes and motion, ready to ship.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  locale: "en",
  /** Change to "jpy" (and update the amounts below) to sell in yen. */
  currency: "usd" as Currency,
  pricing: {
    singleDefault: 2900,
    lifetime: 14900,
  },
  supportEmail: "support@example.com",
  nav: [
    { href: "/library", label: "Library" },
    { href: "/free", label: "Free prompts" },
    { href: "/pricing", label: "Pricing" },
    { href: "/faq", label: "FAQ" },
  ],
  footer: [
    {
      title: "Product",
      links: [
        { href: "/library", label: "Library" },
        { href: "/free", label: "Free prompts" },
        { href: "/pricing", label: "Pricing" },
        { href: "/faq", label: "FAQ" },
      ],
    },
    {
      title: "Account",
      links: [
        { href: "/login", label: "Log in" },
        { href: "/account", label: "My prompts" },
      ],
    },
    {
      title: "Legal",
      links: [
        { href: "/terms", label: "Terms & license" },
        { href: "/privacy", label: "Privacy" },
        { href: "/refunds", label: "Refunds" },
        { href: "/tokushoho", label: "特定商取引法に基づく表記" },
      ],
    },
  ],
} as const;

export type Currency = "usd" | "jpy";

export const ZERO_DECIMAL_CURRENCIES: ReadonlySet<Currency> = new Set(["jpy"]);
