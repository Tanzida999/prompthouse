import { Button, Link, Text } from "@react-email/components";
import { EmailLayout, emailText } from "./EmailLayout";

/** Sent after a free-prompt signup: welcome + a one-time login link that unlocks it. */
export function WelcomeEmail({ url, promptTitle }: { url: string; promptTitle?: string }) {
  return (
    <EmailLayout preview="Your free PromptHouse prompt is ready">
      <Text style={emailText.h1}>Welcome to PromptHouse.</Text>
      <Text style={emailText.p}>
        Thanks for signing up. Your free prompt{promptTitle ? ` — ${promptTitle} —` : ""} is waiting. Click the
        button to log in and unlock it; the link works once and expires in 1 hour.
      </Text>
      <Button href={url} style={emailText.button}>
        Unlock my free prompt
      </Button>
      <Text style={emailText.p}>
        <br />
        How to use it: open Claude Code or Cursor in an empty project, paste the whole prompt, and let it build.
        Then tweak the copy, colours and images to make it yours.
      </Text>
      <Text style={emailText.small}>
        Or paste this link into your browser:
        <br />
        <Link href={url} style={{ color: "#7a1e33", wordBreak: "break-all" }}>
          {url}
        </Link>
      </Text>
      <Text style={emailText.small}>Didn’t sign up? You can safely ignore this email — no account is active until you click.</Text>
    </EmailLayout>
  );
}

export default function Preview() {
  return (
    <WelcomeEmail
      url="https://prompthouse.netlify.app/auth/callback?token_hash=preview&type=magiclink"
      promptTitle="Velvet Scroll Hero"
    />
  );
}
