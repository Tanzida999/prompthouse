import type { NextConfig } from "next";

// Uploaded thumbnails live in the public Supabase Storage bucket.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
const supabaseIsLocal = supabaseUrl ? ["127.0.0.1", "localhost"].includes(supabaseUrl.hostname) : false;

/**
 * Public site URL (login links, Stripe return URLs, canonicals). Set
 * NEXT_PUBLIC_SITE_URL for Production on Netlify; deploy previews and branch
 * deploys fall back to their own Netlify URL so their links stay on them.
 */
const netlifyUrl = process.env.CONTEXT === "production" ? process.env.URL : process.env.DEPLOY_PRIME_URL;
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || netlifyUrl || "";

const isDev = process.env.NODE_ENV !== "production";
const siteIsHttps = siteUrl.startsWith("https://");
const supabaseOrigin = supabaseUrl?.origin ?? "";

/**
 * Content Security Policy. Scripts can't use a per-request nonce here: that
 * would force every page to render dynamically and defeat Cache Components'
 * static shells. So inline scripts stay allowed, but everything else is
 * locked to our own origin (plus Supabase for uploads/media), no plugins, no
 * <base> hijacking, no framing, and forms may only post back to us.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabaseOrigin}`.trim(),
  `media-src 'self' blob: ${supabaseOrigin}`.trim(),
  "font-src 'self'",
  `connect-src 'self' ${supabaseOrigin}${isDev ? " ws: wss:" : ""}`.trim(),
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  ...(siteIsHttps ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(siteIsHttps ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  env: siteUrl ? { NEXT_PUBLIC_SITE_URL: siteUrl } : {},
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  images: {
    remotePatterns: supabaseUrl ? [new URL(`${supabaseUrl.origin}/storage/v1/object/public/prompt-media/**`)] : [],
    // Only for the local Supabase stack (127.0.0.1) during development.
    dangerouslyAllowLocalIP: supabaseIsLocal,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
