/**
 * All homepage copy lives here. Edit freely — components only read from this file.
 * Prices come from src/config/site.ts so they stay in sync with checkout.
 */
export const home = {
  hero: {
    eyebrow: "Prompt library for Claude Code & Cursor",
    headline: ["Prompts that build", "award-level", "websites."], // middle line is accented
    subline:
      "Paste one prompt into your AI coding tool and get a scroll-driven, animated, genuinely premium site — not another template that looks like every other AI build.",
    primaryCta: { label: "Browse the library", href: "/library" },
    secondaryCta: { label: "Get a free prompt", href: "#free" },
    scrollHint: "Scroll",
  },

  // Keep these honest — they're product facts, not vanity metrics. Update as the library grows.
  stats: [
    { value: "6+", label: "Tested prompts, more every month" },
    { value: "60fps", label: "Motion target on mid-range phones" },
    { value: "375–1440", label: "Pixel range every build is checked at" },
    { value: "1", label: "Paste from prompt to animated site" },
  ],

  beforeAfter: {
    eyebrow: "Before / after",
    title: "Same tool. Very different result.",
    body: "Drag the handle. On the left, what an AI tool builds from a one-line request. On the right, what it builds from a PromptHouse prompt.",
    beforeLabel: "Plain AI build",
    afterLabel: "With PromptHouse",
    beforeAlt: "A generic website: white background, centered heading, blue button and three plain cards.",
    afterAlt: "A premium dark website: oversized serif headline, burgundy light, layered project cards.",
  },

  featured: {
    eyebrow: "Scroll to play",
    title: "Watch each prompt build itself.",
    body: "Every prompt plays as you scroll, forward and back, like scrubbing a video. Use the chapters to jump.",
    cta: { label: "See all prompts", href: "/library" },
  },

  howItWorks: {
    eyebrow: "How it works",
    title: "Three steps. No design degree.",
    steps: [
      {
        title: "Pick a prompt",
        body: "Browse full templates, single sections, 3D scenes and motion kits. Every card shows what it builds.",
      },
      {
        title: "Paste it into Claude Code or Cursor",
        body: "Copy the prompt into your AI coding tool, in a new project or an existing one. It explains exactly what to build and how.",
      },
      {
        title: "Get an animated site",
        body: "Scroll-driven heroes, smooth transitions and 3D — responsive, accessible and with reduced-motion fallbacks built in.",
      },
    ],
  },

  free: {
    eyebrow: "Free prompt",
    title: "Start with one on us.",
    body: "Get our Velvet Scroll Hero prompt — a WebGL gradient hero that reacts to scroll — free. Enter your email and we’ll send you a login link that unlocks it.",
    consent: "Send me new prompts and occasional updates. Unsubscribe anytime.",
    button: "Send my free prompt",
    success: "Check your inbox — your login link is on its way.",
    finePrint: "No card needed. We never share your email.",
  },

  pricing: {
    eyebrow: "Pricing",
    title: "Pay once. Keep it forever.",
    body: "No subscriptions. Every purchase is a one-time payment and includes future updates to that prompt.",
    plans: {
      free: {
        name: "Free",
        description: "Try the quality before you buy.",
        features: ["One free prompt", "Login with email only", "Updates included"],
        cta: "Get the free prompt",
      },
      single: {
        name: "Single prompt",
        description: "Just the one you need.",
        features: ["One premium prompt", "Use on personal & client sites", "Free updates to that prompt"],
        cta: "Browse prompts",
      },
      lifetime: {
        name: "Lifetime",
        badge: "Best value",
        description: "Every prompt we have — and every prompt we’ll ever make.",
        features: [
          "All current prompts",
          "All future prompts",
          "Use on personal & client sites",
          "Priority on new requests",
        ],
        cta: "Get Lifetime",
      },
    },
  },

  finalCta: {
    title: ["Your next site deserves", "better than default."],
    body: "Pick a prompt, paste it, and ship something people remember.",
    primaryCta: { label: "Browse the library", href: "/library" },
    secondaryCta: { label: "See pricing", href: "#pricing" },
  },
} as const;
