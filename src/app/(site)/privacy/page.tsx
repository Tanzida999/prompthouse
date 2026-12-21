import Link from "next/link";
import { siteConfig } from "@/config/site";
import { legal } from "@/content/legal";
import { pageMetadata } from "@/lib/seo";
import { LegalPage, Ph } from "@/components/legal/LegalPage";

export const metadata = pageMetadata({
  title: "Privacy policy",
  description: "What PromptHouse collects (very little), why, who processes it, and how to access or delete your data.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <LegalPage
      current="/privacy"
      title="Privacy policy"
      intro={
        <p>
          We collect as little as we can: your email, what you bought, and whether you want our newsletter. No ads, no
          tracking pixels, no analytics cookies.
        </p>
      }
    >
      <h2 id="controller">1. Who is responsible</h2>
      <p>
        <Ph>{legal.company}</Ph>, <Ph>{legal.address}</Ph>, operates {siteConfig.name} and is responsible for your
        personal data. Contact: <a href={`mailto:${legal.email}`}>{legal.email}</a>.
      </p>

      <h2 id="data">2. What we collect and why</h2>
      <ul>
        <li>
          <strong>Account:</strong> your email address, to log you in with one-time links, show your purchases and
          send receipts. (Contract)
        </li>
        <li>
          <strong>Free prompt signup:</strong> your email, where you signed up (e.g. homepage) and when, and whether
          you ticked the newsletter box. (Contract; newsletter only with your consent)
        </li>
        <li>
          <strong>Purchases:</strong> what you bought, the amount, currency, date and status, plus Stripe’s customer
          and session IDs. Card details go directly to Stripe — we never see them. (Contract; legal obligations such
          as tax records)
        </li>
        <li>
          <strong>Abuse protection:</strong> a one-way hash of your IP address and email to limit repeated login and
          signup attempts. These counters are deleted automatically, normally within a day. (Legitimate interest)
        </li>
        <li>
          <strong>Server logs:</strong> our host keeps standard request logs (IP address, browser, time) for security
          and debugging, for a limited period. (Legitimate interest)
        </li>
      </ul>

      <h2 id="marketing">3. Marketing emails</h2>
      <p>
        We only send product news if you opted in (the box is never pre-ticked). Turn it off anytime in{" "}
        <Link href="/account">your account</Link> or reply to any newsletter. Login links and receipts are
        transactional and are always sent.
      </p>

      <h2 id="cookies">4. Cookies and local storage</h2>
      <ul>
        <li>
          <strong>Login session cookies</strong> (set by Supabase Auth) keep you logged in. They’re strictly necessary
          and only set when you log in.
        </li>
        <li>
          <strong>Theme preference</strong> (<code>ph-theme</code> in your browser’s local storage) remembers light or
          dark mode. It never leaves your device.
        </li>
      </ul>
      <p>That’s all — no analytics, advertising or third-party tracking cookies.</p>

      <h2 id="processors">5. Who processes your data</h2>
      <p>We use these providers, each under a data processing agreement:</p>
      <ul>
        <li><strong>Supabase</strong> — database, login and file storage</li>
        <li><strong>Stripe</strong> — payments (Stripe is also an independent controller for payment data)</li>
        <li><strong>Resend</strong> — sending emails</li>
        <li><strong>Netlify</strong> — hosting the website</li>
      </ul>
      <p>
        Some of them process data outside your country (for example in the United States). Where required, transfers
        are covered by safeguards such as the EU Standard Contractual Clauses.
      </p>

      <h2 id="retention">6. How long we keep it</h2>
      <p>
        Account data is kept while your account exists. If you delete your account we remove your personal data,
        except purchase records we must keep for accounting and tax purposes (usually <Ph>[7]</Ph> years).
        Newsletter signups are kept until you unsubscribe or ask us to delete them.
      </p>

      <h2 id="rights">7. Your rights</h2>
      <p>
        Depending on where you live, you can ask to access, correct, export or delete your data, object to or restrict
        processing, and withdraw consent at any time. Email{" "}
        <a href={`mailto:${legal.email}`}>{legal.email}</a> and we’ll respond within 30 days. You can also complain to
        your local data protection authority.
      </p>

      <h2 id="children">8. Children</h2>
      <p>{siteConfig.name} is not intended for children under 16, and we don’t knowingly collect their data.</p>

      <h2 id="changes">9. Changes</h2>
      <p>We’ll update the date above when this policy changes and email account holders about material changes.</p>
    </LegalPage>
  );
}
