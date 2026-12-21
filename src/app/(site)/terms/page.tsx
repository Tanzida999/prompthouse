import Link from "next/link";
import { siteConfig } from "@/config/site";
import { legal } from "@/content/legal";
import { pageMetadata } from "@/lib/seo";
import { LegalPage, Ph } from "@/components/legal/LegalPage";

export const metadata = pageMetadata({
  title: "Terms & license",
  description: "The PromptHouse terms of service and prompt license: use the results on personal and client sites; don’t share or resell the prompt text.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <LegalPage
      current="/terms"
      title="Terms & license"
      intro={
        <p>
          The short version: <strong className="text-fg">build anything you like with our prompts</strong> — for
          yourself or for clients — but don’t share or resell the prompt text itself.
        </p>
      }
    >
      <h2 id="who">1. Who we are</h2>
      <p>
        {siteConfig.name} (“we”, “us”) is operated by <Ph>{legal.company}</Ph>. These terms apply when you use{" "}
        {siteConfig.url.replace(/^https?:\/\//, "")} or buy or download a prompt from us. By creating an account or
        making a purchase you agree to them.
      </p>

      <h2 id="license">2. Your license</h2>
      <p>When you unlock a prompt (by purchase, Lifetime, or as a free prompt) we grant you a personal, worldwide, non-exclusive, non-transferable license to:</p>
      <ul>
        <li>use the prompt with AI tools such as Claude Code or Cursor, as often as you like;</li>
        <li>
          build websites and other projects with it, and use, modify and publish <strong>the results</strong> — for
          yourself or for clients, including paid client work and commercial projects. No attribution is required;
        </li>
        <li>edit the prompt for your own use.</li>
      </ul>
      <h3>You may not</h3>
      <ul>
        <li>share, publish, sell, sublicense or give away the prompt text, in whole or in part, or lightly edited versions of it;</li>
        <li>include the prompt text in templates, prompt packs, courses, tools or products that you distribute to others;</li>
        <li>share your account or the content of your account with people outside it.</li>
      </ul>
      <p>
        One license is for one person. Agencies and teams: each person who uses the prompts needs their own access.
        Websites you deliver to clients are theirs to keep — the restriction is only on the prompt text.
      </p>

      <h2 id="accounts">3. Accounts</h2>
      <p>
        You log in with a one-time link sent to your email. Keep access to that inbox secure; you’re responsible for
        activity on your account. We may suspend accounts that break these terms, for example by sharing prompt text.
      </p>

      <h2 id="payments">4. Prices and payment</h2>
      <p>
        Prices are shown on each prompt page and on the <Link href="/pricing">pricing page</Link> in{" "}
        {siteConfig.currency.toUpperCase()}. All purchases are one-time payments — there are no subscriptions.
        Prices include any applicable taxes. Payments are processed by Stripe; we never see or store your card details.
        Lifetime gives access to every current and future prompt for as long as {siteConfig.name} operates.
      </p>

      <h2 id="refunds">5. Refunds</h2>
      <p>
        Prompts are digital and revealed instantly, so sales are final except in the cases described in our{" "}
        <Link href="/refunds">refund policy</Link>. A refund ends the license for the refunded prompt.
      </p>

      <h2 id="results">6. AI output and our prompts</h2>
      <p>
        AI tools don’t produce identical output every time. We test every prompt, but we can’t guarantee a specific
        result, and you’re responsible for reviewing, testing and securing the code and content you ship — including
        any images, fonts or third-party assets you add. Prompts are provided “as is”.
      </p>

      <h2 id="ip">7. Intellectual property</h2>
      <p>
        The prompts, site design, text and branding remain ours (or our licensors’). Except for the license above,
        no rights are transferred to you.
      </p>

      <h2 id="liability">8. Liability</h2>
      <p>
        To the extent permitted by law, we aren’t liable for indirect or consequential losses, and our total liability
        for any claim is limited to the amount you paid us in the 12 months before it. Nothing in these terms limits
        rights you have as a consumer that can’t be limited by contract.
      </p>

      <h2 id="changes">9. Changes and termination</h2>
      <p>
        We may update these terms; the date above shows the latest version, and material changes are emailed to
        account holders. If you break the license we may end it and close your account.
      </p>

      <h2 id="law">10. Governing law and contact</h2>
      <p>
        These terms are governed by the laws of <Ph>{legal.jurisdiction}</Ph>. Questions:{" "}
        <a href={`mailto:${legal.email}`}>{legal.email}</a>.
      </p>
    </LegalPage>
  );
}
