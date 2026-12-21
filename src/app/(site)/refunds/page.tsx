import { legal } from "@/content/legal";
import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata = pageMetadata({
  title: "Refund policy",
  description: `PromptHouse prompts are revealed instantly, so sales are final — except duplicate charges or a prompt that doesn’t work as described, within ${legal.refundWindowDays} days.`,
  path: "/refunds",
});

export default function RefundsPage() {
  return (
    <LegalPage
      current="/refunds"
      title="Refund policy"
      intro={
        <p>
          Prompts are digital and revealed instantly, so <strong className="text-fg">all sales are final</strong> —
          with two exceptions.
        </p>
      }
    >
      <h2 id="exceptions">When we refund</h2>
      <ul>
        <li>
          <strong>Duplicate charge:</strong> you were charged twice for the same prompt or for Lifetime.
        </li>
        <li>
          <strong>Doesn’t work as described:</strong> the prompt doesn’t do what its page says when used with a
          supported tool (Claude Code or Cursor), and we can’t fix it for you.
        </li>
      </ul>
      <p>
        Contact us within <strong>{legal.refundWindowDays} days</strong> of purchase at{" "}
        <a href={`mailto:${legal.email}`}>{legal.email}</a> with the email you bought with and what went wrong. We
        usually reply within two business days.
      </p>

      <h2 id="how">How refunds work</h2>
      <ul>
        <li>Refunds go back to the original payment method through Stripe. Your bank may take 5–10 days to show it.</li>
        <li>
          <strong>Access is removed on refund:</strong> a refunded prompt is locked again, and a refunded Lifetime
          purchase ends Lifetime access. Under our license you must stop using the refunded prompt text.
        </li>
        <li>Websites you already built aren’t affected.</li>
      </ul>

      <h2 id="rights">Your statutory rights</h2>
      <p>
        This policy doesn’t limit any rights you have under consumer law where you live. For digital content that is
        delivered immediately, you agree at checkout that delivery starts right away, which (where the law allows)
        ends the right of withdrawal.
      </p>
    </LegalPage>
  );
}
