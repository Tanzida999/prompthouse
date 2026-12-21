"use client";

import { startTransition, useActionState, useEffect, useState, type FormEvent } from "react";
import { Save } from "lucide-react";
import { savePrompt, type SaveState } from "@/app/admin/actions";
import { BODY_MAX, MEDIA_FIELDS, toMajor, type MediaField } from "@/lib/admin-schema";
import { siteConfig, ZERO_DECIMAL_CURRENCIES } from "@/config/site";
import type { PromptRow } from "@/lib/types/database";
import { Button } from "@/components/ui/Button";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { MediaUpload } from "./MediaUpload";

export type EditablePrompt = Omit<PromptRow, "created_at" | "updated_at">;

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

export function PromptForm({ prompt, body, version }: { prompt: EditablePrompt | null; body: string; version: number | null }) {
  const [state, formAction, pending] = useActionState<SaveState, FormData>(savePrompt, { status: "idle" });
  const { toast } = useToast();
  const [title, setTitle] = useState(prompt?.title ?? "");
  const [slug, setSlug] = useState(prompt?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(prompt));
  const [text, setText] = useState(body);
  const [tier, setTier] = useState(prompt?.tier ?? "premium");

  useEffect(() => {
    if (state.status === "saved") toast(state.message);
    if (state.status === "error") toast(state.message, "error");
  }, [state, toast]);

  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const err = (k: string) => errors[k]?.[0];
  const currentVersion = state.status === "saved" ? state.version : version;
  const zeroDecimal = ZERO_DECIMAL_CURRENCIES.has(siteConfig.currency);

  // Submit manually so React doesn't reset the (uncontrolled) fields after the action.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-10" noValidate>
      <input type="hidden" name="id" value={prompt?.id ?? ""} />

      <fieldset className="grid gap-6">
        <legend className="eyebrow mb-4">Details</legend>
        <div className="grid gap-6 sm:grid-cols-2">
          <Input
            label="Title"
            name="title"
            required
            maxLength={120}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            error={err("title")}
          />
          <Input
            label="Slug"
            name="slug"
            required
            maxLength={80}
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            hint={`URL: /library/${slug || "…"}`}
            error={err("slug")}
            className="font-mono text-sm"
          />
        </div>
        <Input
          label="Short description"
          name="short_description"
          maxLength={280}
          defaultValue={prompt?.short_description ?? ""}
          hint="Shown on cards (max 280 characters)."
          error={err("short_description")}
        />
        <Textarea
          label="Long description"
          name="long_description"
          rows={6}
          maxLength={10000}
          defaultValue={prompt?.long_description ?? ""}
          hint="Shown on the prompt page. Blank lines start new paragraphs."
          error={err("long_description")}
        />
        <div className="grid gap-6 sm:grid-cols-3">
          <Select label="Type" name="type" defaultValue={prompt?.type ?? "template"} error={err("type")}>
            <option value="template">Template</option>
            <option value="section">Section</option>
            <option value="3d">3D</option>
            <option value="motion">Motion</option>
          </Select>
          <Select label="Access" name="tier" value={tier} onChange={(e) => setTier(e.target.value as typeof tier)} error={err("tier")}>
            <option value="premium">Premium (paid)</option>
            <option value="free">Free (email login)</option>
          </Select>
          <Select label="Tone" name="tone" defaultValue={prompt?.tone ?? "dark"} error={err("tone")}>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </Select>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <Input label="Tags" name="tags" defaultValue={prompt?.tags.join(", ") ?? ""} hint="Comma-separated, up to 12." error={err("tags")} />
          <Input
            label="Tools"
            name="tools"
            defaultValue={prompt?.tools.join(", ") ?? "Claude Code, Cursor"}
            hint="Comma-separated, up to 8."
            error={err("tools")}
          />
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          <Input
            label={`Price (${siteConfig.currency.toUpperCase()})`}
            name="price"
            type="number"
            inputMode="decimal"
            min={0}
            step={zeroDecimal ? 1 : 0.01}
            defaultValue={toMajor(prompt?.price_cents ?? siteConfig.pricing.singleDefault)}
            hint={tier === "free" ? "Ignored for free prompts." : "One-time price for this prompt."}
            error={err("price")}
          />
          <Input
            label="Sort order"
            name="sort_order"
            type="number"
            step={1}
            defaultValue={prompt?.sort_order ?? 0}
            hint="Lower shows first in the library."
            error={err("sort_order")}
          />
          <Input
            label="Live demo URL"
            name="live_demo_url"
            type="url"
            defaultValue={prompt?.live_demo_url ?? ""}
            placeholder="https://"
            error={err("live_demo_url")}
          />
        </div>
      </fieldset>

      <fieldset className="grid gap-6">
        <legend className="eyebrow mb-4">Media</legend>
        <div className="grid gap-8 lg:grid-cols-2">
          {(Object.keys(MEDIA_FIELDS) as MediaField[]).map((f) => (
            <MediaUpload key={f} field={f} promptKey={prompt?.id ?? "new"} defaultValue={prompt?.[f] ?? null} error={err(f)} />
          ))}
        </div>
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="eyebrow mb-4">
          Prompt text {currentVersion ? <span className="text-muted">· version {currentVersion}</span> : null}
        </legend>
        <Textarea
          label="Prompt body (secret — only buyers see this)"
          name="body"
          required
          rows={22}
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="font-mono text-[0.8125rem] leading-relaxed"
          hint={`${text.length.toLocaleString("en-US")} / ${BODY_MAX.toLocaleString("en-US")} characters · ${text ? text.split("\n").length : 0} lines. Saving changed text bumps the version.`}
          error={err("body")}
        />
      </fieldset>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-4 border-t border-border bg-bg/90 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-lg sm:border sm:px-6">
        <Checkbox name="is_published" defaultChecked={prompt?.is_published ?? false} label="Published (visible in the library)" />
        <Button type="submit" loading={pending} iconLeft={pending ? undefined : <Save aria-hidden className="size-4" />}>
          {prompt ? "Save changes" : "Create prompt"}
        </Button>
      </div>
    </form>
  );
}
