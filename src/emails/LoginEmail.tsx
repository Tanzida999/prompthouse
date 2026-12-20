import { Button, Link, Text } from "@react-email/components";
import { EmailLayout, emailText } from "./EmailLayout";

export function LoginEmail({ url, intro }: { url: string; intro?: string }) {
  return (
    <EmailLayout preview="Your PromptHouse login link">
      <Text style={emailText.h1}>Log in to PromptHouse</Text>
      <Text style={emailText.p}>
        {intro ?? "Click the button below to log in. The link works once and expires in 1 hour."}
      </Text>
      <Button href={url} style={emailText.button}>
        Log in
      </Button>
      <Text style={emailText.small}>
        Or paste this link into your browser:
        <br />
        <Link href={url} style={{ color: "#7a1e33", wordBreak: "break-all" }}>
          {url}
        </Link>
      </Text>
      <Text style={emailText.small}>Didn’t ask for this? You can safely ignore this email.</Text>
    </EmailLayout>
  );
}

export default function Preview() {
  return <LoginEmail url="https://prompthouse.netlify.app/auth/callback?token_hash=preview&type=magiclink" />;
}
