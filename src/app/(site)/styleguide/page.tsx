import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { Badge, Button, Card, CardBody, Checkbox, Input, Select, Textarea } from "@/components/ui";
import { FadeUp, Stagger, StaggerItem } from "@/components/motion/Reveal";
import { LoadingDemo, ModalDemo, ToastDemo } from "@/components/styleguide/InteractiveDemos";

export const metadata: Metadata = {
  title: "Styleguide",
  robots: { index: false, follow: false },
  alternates: { canonical: "/styleguide" },
};

const colors = [
  ["bg", "Page background"],
  ["surface", "Cards, inputs"],
  ["surface-2", "Raised / hover"],
  ["fg", "Primary text"],
  ["muted", "Secondary text"],
  ["border", "Hairlines"],
  ["border-strong", "Emphasised borders"],
  ["accent", "Burgundy fills"],
  ["accent-hover", "Fill hover"],
  ["accent-text", "Burgundy as text"],
  ["accent-soft", "Tinted backgrounds"],
  ["success", "Positive"],
  ["danger", "Errors"],
] as const;

const typeScale = [
  ["text-display-2xl", "Hero headline"],
  ["text-display-xl", "Section opener"],
  ["text-display-lg", "Section title"],
  ["text-display-md", "Card / page title"],
] as const;

const bodyScale = ["text-xl", "text-lg", "text-base", "text-sm", "text-xs"] as const;
const spacing = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32] as const;
const radii = [
  ["rounded-xs", "0.25rem"],
  ["rounded-sm", "0.5rem"],
  ["rounded-md", "0.75rem"],
  ["rounded-lg", "1.25rem"],
  ["rounded-xl", "2rem"],
  ["rounded-full", "pill"],
] as const;

function Section({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-border py-14">
      <h2 id={id} className="eyebrow mb-8">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function StyleguidePage() {
  return (
    <div className="container-page pb-24 pt-16">
      <header className="pb-14">
        <p className="eyebrow">Design system</p>
        <h1 className="mt-4 font-display text-display-xl">Styleguide</h1>
        <p className="mt-6 max-w-2xl text-lg text-muted">
          Every token and component used on PromptHouse. Toggle the theme in the header to check both
          palettes. All colour pairs used for text meet WCAG AA.
        </p>
      </header>

      <Section title="Colour tokens" id="sg-colors">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {colors.map(([token, use]) => (
            <li key={token}>
              <div
                className="h-20 rounded-md border border-border"
                style={{ background: `var(--${token})` }}
              />
              <p className="mt-2 font-mono text-xs">--{token}</p>
              <p className="text-xs text-muted">{use}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Typography" id="sg-type">
        <div className="grid gap-2 text-sm text-muted md:grid-cols-3">
          <p>
            <span className="font-display text-3xl text-fg">Instrument Serif</span>
            <br />
            Display — headlines and big numbers.
          </p>
          <p>
            <span className="text-3xl text-fg">Geist Sans</span>
            <br />
            Body and UI.
          </p>
          <p>
            <span className="font-mono text-3xl text-fg">Geist Mono</span>
            <br />
            Prompts, labels, eyebrows.
          </p>
        </div>
        <div className="mt-12 grid gap-8">
          {typeScale.map(([cls, use]) => (
            <div key={cls} className="grid gap-2 md:grid-cols-[12rem_1fr] md:items-baseline">
              <p className="font-mono text-xs text-muted">
                {cls}
                <br />
                {use}
              </p>
              <p className={`font-display ${cls}`}>
                Motion <em className="text-accent-text">first</em>
              </p>
            </div>
          ))}
          {bodyScale.map((cls) => (
            <div key={cls} className="grid gap-2 md:grid-cols-[12rem_1fr] md:items-baseline">
              <p className="font-mono text-xs text-muted">{cls}</p>
              <p className={cls}>Paste one prompt, get a site that moves like it was hand-built.</p>
            </div>
          ))}
          <div className="grid gap-2 md:grid-cols-[12rem_1fr] md:items-baseline">
            <p className="font-mono text-xs text-muted">.eyebrow</p>
            <p className="eyebrow">Section label</p>
          </div>
        </div>
      </Section>

      <Section title="Spacing & radius" id="sg-space">
        <div className="grid gap-12 lg:grid-cols-2">
          <ul className="grid gap-3">
            {spacing.map((s) => (
              <li key={s} className="flex items-center gap-4">
                <span className="w-14 font-mono text-xs text-muted">{s * 4}px</span>
                <span className="h-3 rounded-full bg-accent" style={{ width: `${s * 4}px` }} />
              </li>
            ))}
          </ul>
          <ul className="grid grid-cols-3 gap-4">
            {radii.map(([cls, v]) => (
              <li key={cls} className="text-center">
                <div className={`mx-auto size-20 border border-border-strong bg-surface-2 ${cls}`} />
                <p className="mt-2 font-mono text-xs">{cls}</p>
                <p className="text-xs text-muted">{v}</p>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section title="Buttons" id="sg-buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button iconRight={<ArrowRight aria-hidden className="size-4" />}>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="link">Link button</Button>
          <Button disabled>Disabled</Button>
          <LoadingDemo />
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
          <Button href="/library" variant="outline">
            As a link
          </Button>
        </div>
      </Section>

      <Section title="Inputs" id="sg-inputs">
        <div className="grid max-w-xl gap-6">
          <Input label="Email" type="email" placeholder="you@studio.com" hint="We’ll send a one-time login link." />
          <Input label="With error" defaultValue="not-an-email" error="Enter a valid email address." />
          <Textarea label="Prompt body" className="font-mono text-sm" defaultValue="Build a scroll-driven hero…" />
          <Select label="Type" defaultValue="section">
            <option value="template">Template</option>
            <option value="section">Section</option>
            <option value="3d">3D</option>
          </Select>
          <Checkbox label="Send me new prompts and occasional updates. Unsubscribe anytime." />
        </div>
      </Section>

      <Section title="Badges" id="sg-badges">
        <div className="flex flex-wrap gap-2">
          <Badge>Template</Badge>
          <Badge variant="accent">Premium</Badge>
          <Badge variant="success">Free</Badge>
          <Badge variant="outline">Dark</Badge>
          <Badge variant="solid">Lifetime</Badge>
          <Badge variant="neutral">
            <Lock aria-hidden className="size-3" /> Locked
          </Badge>
        </div>
      </Section>

      <Section title="Cards" id="sg-cards">
        <div className="grid gap-5 md:grid-cols-3">
          {["Liquid Glass Hero", "Orbit Product Scene", "Kinetic Type Section"].map((t, i) => (
            <Card key={t} interactive>
              <div
                className="aspect-[4/3]"
                style={{
                  background: `radial-gradient(120% 90% at ${20 + i * 30}% 10%, var(--accent) 0%, transparent 60%), var(--surface-2)`,
                }}
              />
              <CardBody>
                <div className="flex gap-2">
                  <Badge>Section</Badge>
                  <Badge variant={i === 0 ? "success" : "accent"}>{i === 0 ? "Free" : "Premium"}</Badge>
                </div>
                <h3 className="mt-4 font-display text-3xl">{t}</h3>
                <p className="mt-2 text-sm text-muted">A short description of what the prompt builds.</p>
              </CardBody>
            </Card>
          ))}
        </div>
      </Section>

      <Section title="Modal & toast" id="sg-overlays">
        <div className="flex flex-wrap gap-3">
          <ModalDemo />
          <ToastDemo />
        </div>
      </Section>

      <Section title="Motion helpers" id="sg-motion">
        <p className="mb-6 max-w-2xl text-sm text-muted">
          <code className="font-mono">FadeUp</code> and <code className="font-mono">Stagger</code> /{" "}
          <code className="font-mono">StaggerItem</code> reveal once on scroll. With “reduce motion” on, they
          render static.
        </p>
        <FadeUp className="mb-6 rounded-md border border-border bg-surface p-6">FadeUp block</FadeUp>
        <Stagger className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <StaggerItem key={n} className="grid h-24 place-items-center rounded-md bg-surface-2 font-display text-4xl">
              {n}
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
    </div>
  );
}
