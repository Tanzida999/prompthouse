// Hand-written to match supabase/migrations. Regenerate with:
//   npx supabase gen types typescript --project-id <id> > src/lib/types/database.ts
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

type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: Optional<ProfileRow, "full_name" | "is_admin" | "has_lifetime" | "stripe_customer_id" | "marketing_consent" | "created_at">;
        Update: Partial<ProfileRow>;
        Relationships: [];
      };
      prompts: {
        Row: PromptRow;
        Insert: Optional<
          PromptRow,
          | "id" | "short_description" | "long_description" | "tier" | "tone" | "tags" | "tools"
          | "price_cents" | "stripe_price_id" | "thumbnail_url" | "preview_video_url"
          | "before_video_url" | "after_video_url" | "live_demo_url" | "is_published"
          | "sort_order" | "created_at" | "updated_at"
        >;
        Update: Partial<PromptRow>;
        Relationships: [];
      };
      prompt_contents: {
        Row: PromptContentRow;
        Insert: Optional<PromptContentRow, "id" | "version" | "updated_at">;
        Update: Partial<PromptContentRow>;
        Relationships: [];
      };
      purchases: {
        Row: PurchaseRow;
        Insert: Optional<
          PurchaseRow,
          "id" | "prompt_id" | "stripe_session_id" | "stripe_payment_intent" | "amount_cents" | "currency" | "status" | "created_at"
        >;
        Update: Partial<PurchaseRow>;
        Relationships: [
          { foreignKeyName: "purchases_prompt_id_fkey"; columns: ["prompt_id"]; isOneToOne: false; referencedRelation: "prompts"; referencedColumns: ["id"] },
          { foreignKeyName: "purchases_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      email_signups: {
        Row: EmailSignupRow;
        Insert: Optional<EmailSignupRow, "id" | "source" | "marketing_consent" | "created_at">;
        Update: Partial<EmailSignupRow>;
        Relationships: [];
      };
      stripe_events: {
        Row: { id: string; type: string; processed_at: string };
        Insert: { id: string; type: string; processed_at?: string };
        Update: Partial<{ id: string; type: string; processed_at: string }>;
        Relationships: [];
      };
      rate_limits: {
        Row: { key: string; window_start: string; count: number };
        Insert: { key: string; window_start: string; count: number };
        Update: Partial<{ key: string; window_start: string; count: number }>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_prompt_body: { Args: { p_slug: string }; Returns: { body: string; version: number }[] };
      has_prompt_access: { Args: { p_prompt_id: string }; Returns: boolean };
      admin_save_prompt_body: { Args: { p_prompt_id: string; p_body: string }; Returns: number };
      check_rate_limit: { Args: { p_key: string; p_limit: number; p_window_seconds: number }; Returns: boolean };
      is_admin: { Args: Record<string, never>; Returns: boolean };
    };
    Enums: {
      prompt_type: PromptType;
      prompt_tier: PromptTier;
      prompt_tone: PromptTone;
      purchase_kind: PurchaseKind;
      purchase_status: PurchaseStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
