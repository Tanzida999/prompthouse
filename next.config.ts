import type { NextConfig } from "next";

// Uploaded thumbnails live in the public Supabase Storage bucket.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
const supabaseIsLocal = supabaseUrl ? ["127.0.0.1", "localhost"].includes(supabaseUrl.hostname) : false;

const nextConfig: NextConfig = {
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
