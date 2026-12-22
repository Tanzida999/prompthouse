// Row types matching netlify/database/migrations. Keep in sync by hand.
export type PromptType = "template" | "section" | "3d" | "motion";
export type PromptTier = "free" | "premium";
export type PromptTone = "dark" | "light";
export type PurchaseKind = "single" | "lifetime" | "free";
export type PurchaseStatus = "paid" | "refunded";

type Timestamps = { created_at: string; updated_at: string };

export type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  is_admin: boolean;
  has_lifetime: boolean;
  stripe_customer_id: string | null;
  marketing_consent: boolean;
  created_at: string;
};

export type PromptRow = Timestamps & {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  long_description: string;
  type: PromptType;
  tier: PromptTier;
  tone: PromptTone;
  tags: string[];
  tools: string[];
  price_cents: number;
  stripe_price_id: string | null;
  thumbnail_url: string | null;
  preview_video_url: string | null;
  before_video_url: string | null;
  after_video_url: string | null;
  live_demo_url: string | null;
  is_published: boolean;
  sort_order: number;
};

export type PromptContentRow = {
  id: string;
  prompt_id: string;
  body: string;
  version: number;
  updated_at: string;
};

export type PurchaseRow = {
  id: string;
  user_id: string;
  prompt_id: string | null;
  kind: PurchaseKind;
  stripe_session_id: string | null;
  stripe_payment_intent: string | null;
  amount_cents: number;
  currency: string;
  status: PurchaseStatus;
  created_at: string;
};

export type EmailSignupRow = {
  id: string;
  email: string;
  source: string;
  marketing_consent: boolean;
  created_at: string;
};
