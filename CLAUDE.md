# PromptHouse — engineering guide

@AGENTS.md

PromptHouse sells AI prompts that generate immersive, animated websites.
Stack: Next.js 16 (App Router, TS, `src/`), Tailwind v4, framer-motion, Postgres on
Neon (`pg`), our own magic-link login (Resend + DB sessions), Netlify Blobs (media),
Stripe Checkout, Resend, zod, lucide-react. Deploy target: Netlify.

## Non-negotiable rules

1. **Prompt text never reaches the browser without access.** Only server code reads
   `prompt_contents`, and only through `get_prompt_body(slug, user_id)` (which checks
   access in the database), or directly in admin-only code. A locked prompt renders a blurred
   **fake** placeholder (`src/lib/fake-prompt.ts`), never the real text — not in HTML,
   not in RSC payloads, not in props, not in metadata/OG images.
2. **Only server code reaches the database** (decided 2026-12-22 when moving off
   Supabase: "server checks only", in place of Row Level Security). The connection
   (`DATABASE_URL`) and `SESSION_SECRET` are used only in server files: `src/lib/db.ts`
   (`import "server-only"`) and `src/lib/db-pool.ts` (for the proxy). Never import them
   from a client component or expose them via `NEXT_PUBLIC_*`. Every query is
   parameterized (`$1`), every access check happens in server code, and per-user
   queries always filter by the logged-in user's id.
3. **Validate all input with zod** (route handlers, server actions, search params).
   Verify the Stripe webhook signature against the raw body. Webhooks are idempotent
   (unique `stripe_session_id`, processed-event log).
4. **Server Components by default.** Add `"use client"` only for interactivity
   (state, effects, browser APIs, framer-motion).
5. **Mobile-first (375–1440px) and accessible:** keyboard reachable, visible focus,
   alt text, AA contrast (tokens in `globals.css` are pre-checked). All motion is
   disabled with `prefers-reduced-motion` (CSS rule + `MotionConfig reducedMotion="user"`
   + `useReducedMotion` in motion helpers + static hero fallback).
6. **Secrets only in `.env.local`** (never committed). `.env.example` lists every key
   with an empty value.
7. **After every milestone run `npm run build` and `npm run lint` and fix everything.**

## Next.js 16 specifics (read `node_modules/next/dist/docs/` when unsure)

- `cacheComponents` + `partialPrefetching` are ON.
  - Anything that reads `cookies()`/`headers()`/`searchParams` (e.g. the login
    session in `getUser()`) must render inside `<Suspense>`.
  - Public data is cached with `"use cache"` + `cacheLife(...)` + `cacheTag(...)`;
    admin mutations call `updateTag(...)`. Don't use `export const revalidate`.
  - `new Date()` / `Math.random()` in server render need `"use cache"` or a request boundary.
  - Never put user-specific data (or prompt bodies) inside a shared `"use cache"` scope.
- `middleware.ts` is now **`src/proxy.ts`** (exported `proxy` function).

## Conventions

- Design tokens: CSS variables in `src/app/globals.css`, mapped with `@theme inline`
  (`bg-bg`, `text-fg`, `text-muted`, `bg-accent`, `text-accent-text`, `border-border`…).
  Use `accent` for fills (white text on it) and `accent-text` for burgundy text.
- Fonts: Instrument Serif (`font-display`), Geist (`font-sans`), Geist Mono (`font-mono`).
- UI kit in `src/components/ui`; motion helpers in `src/components/motion/Reveal.tsx`.
  Everything is demoed on `/styleguide` — add new components there.
- Brand, prices and currency live in `src/config/site.ts`. Amounts are in the
  currency's smallest unit; format with `formatPrice()`.
- Homepage copy lives in `src/content/home.ts`; FAQ in `src/content/faq.ts`.
- Use `cn()` from `src/lib/cn.ts` to merge classes.
- Security headers + CSP live in `next.config.ts`. A new external origin (images,
  scripts, API calls from the browser) must be added there, or the browser blocks it.
- Modules that also run in the browser import zod from `@/lib/zod` (jitless, CSP-safe).
- Database: schema changes only as new files in `db/migrations`
  (`<timestamp>_<slug>.sql`). Production builds apply them (`scripts/db-migrate.ts
  --deploy`); applied ones are checksummed, so never edit one: add a new migration.
  Locally: `npm run db:migrate`. Row types: `src/lib/types/database.ts`.
  Don't add `@netlify/database` or a `netlify/database/` folder: Netlify would try to
  create its own database, which this team's plan doesn't include, and fail the build.
- Uploads: Netlify Blobs via `src/lib/media-store.ts` (4 MiB chunks), served at `/media/…`.
- Tests: `npm run test:db` (database rules, PGlite) and `npm run test:e2e` (Playwright,
  local Stripe/Resend stand-in in `e2e/mocks`). Add an e2e spec for every new user flow.
