import { Button, Section, Text } from "@react-email/components";
import { EmailLayout, emailColors, emailText } from "./EmailLayout";

type Props = {
  itemName: string;
  amount: string;
  date: string;
  orderId: string;
  openUrl: string;
  isLifetime: boolean;
};

export function ReceiptEmail({ itemName, amount, date, orderId, openUrl, isLifetime }: Props) {
  return (
    <EmailLayout preview={`Receipt for ${itemName}`}>
      <Text style={emailText.h1}>Thanks — it’s yours.</Text>
      <Text style={emailText.p}>
        {isLifetime
          ? "Lifetime access is active. Every prompt in the library is unlocked, including future releases."
          : `“${itemName}” is unlocked in your account. Copy it into Claude Code or Cursor and start building.`}
      </Text>
      <Section style={{ border: `1px solid ${emailColors.border}`, borderRadius: 12, padding: "16px 20px", margin: "8px 0 24px" }}>
        <Text style={{ ...emailText.p, margin: 0 }}>
          <strong>{itemName}</strong>
        </Text>
        <Text style={{ ...emailText.small, margin: "6px 0 0" }}>
          {date} · {amount}
          <br />
          Order {orderId}
        </Text>
      </Section>
      <Button href={openUrl} style={emailText.button}>
        {isLifetime ? "Browse the library" : "Open my prompt"}
      </Button>
      <Text style={emailText.small}>
        License: use the results on personal and client websites. Please don’t share or resell the prompt text.
        Stripe also emails a payment receipt for your records.
      </Text>
    </EmailLayout>
  );
}

export default function Preview() {
  return (
    <ReceiptEmail
      itemName="Monolith Studio"
      amount="$29.00"
      date="Dec 21, 2026"
      orderId="cs_test_123"
      openUrl="https://prompthouse.netlify.app/library/monolith-studio"
      isLifetime={false}
    />
  );
}
