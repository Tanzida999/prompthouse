import { Body, Container, Head, Hr, Html, Preview, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";

export const emailColors = {
  bg: "#f6f2ec",
  card: "#ffffff",
  ink: "#16110f",
  muted: "#6b625d",
  accent: "#7a1e33",
  border: "#e0d8ce",
};

export function EmailLayout({ preview, children }: { preview: string; children: ReactNode }) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: emailColors.bg, margin: 0, padding: "32px 0", fontFamily: "Helvetica, Arial, sans-serif" }}>
        <Container style={{ maxWidth: 520, margin: "0 auto", padding: "0 16px" }}>
          <Text style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 26, color: emailColors.ink, margin: "0 0 20px" }}>
            Prompt<span style={{ color: emailColors.accent, fontStyle: "italic" }}>House</span>
          </Text>
          <Section style={{ backgroundColor: emailColors.card, border: `1px solid ${emailColors.border}`, borderRadius: 16, padding: "32px 28px" }}>
            {children}
          </Section>
          <Hr style={{ borderColor: emailColors.border, margin: "24px 0 12px" }} />
          <Text style={{ fontSize: 12, color: emailColors.muted, margin: 0 }}>
            PromptHouse · Prompts that build award-level websites.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export const emailText = {
  h1: { fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 28, lineHeight: "34px", color: emailColors.ink, margin: "0 0 12px", fontWeight: 400 },
  p: { fontSize: 15, lineHeight: "24px", color: emailColors.ink, margin: "0 0 16px" },
  small: { fontSize: 13, lineHeight: "20px", color: emailColors.muted, margin: "16px 0 0" },
  button: {
    backgroundColor: emailColors.accent,
    color: "#ffffff",
    borderRadius: 999,
    padding: "14px 24px",
    fontSize: 15,
    fontWeight: 600,
    textDecoration: "none",
    display: "inline-block",
  },
} as const;
