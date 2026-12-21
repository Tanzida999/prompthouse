/** FAQ copy — used on the homepage and /faq (and for FAQPage JSON-LD). */
export const faq = [
  {
    q: "Which tools do the prompts work with?",
    a: "They’re written and tested for Claude Code and Cursor. They also work in other AI coding tools that can create and edit files in a project, but those are the two we test against.",
  },
  {
    q: "Do I need to know how to code?",
    a: "No — the AI writes the code. It helps to be comfortable running a project locally (installing Node.js and running “npm run dev”), and each prompt explains its setup. Knowing some HTML/CSS makes it easier to customise the result.",
  },
  {
    q: "Can I use the result for client work?",
    a: "Yes. Websites you build with our prompts are yours to use on personal and client projects, commercial ones included. There’s no attribution required.",
  },
  {
    q: "Can I share or resell the prompts?",
    a: "No. Your license covers using the prompt to build sites. Sharing, publishing or reselling the prompt text itself (or minor edits of it) isn’t allowed. See the Terms for details.",
  },
  {
    q: "What’s your refund policy?",
    a: "Because prompts are revealed instantly, sales are final. We refund duplicate charges, and prompts that don’t work as described if you contact us within 14 days. Refunds remove access. See the Refunds page.",
  },
  {
    q: "Do I get updates?",
    a: "Yes. When we improve a prompt, the new version appears in your account automatically at no extra cost. Lifetime also includes every new prompt we release.",
  },
  {
    q: "How do payments work?",
    a: "Checkout is handled by Stripe — cards, Apple Pay and Google Pay where available. We never see or store your card details. Prices are one-time; there’s no subscription.",
  },
] as const;
