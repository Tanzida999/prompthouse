import type { Metadata } from "next";
import { siteConfig } from "@/config/site";

/**
 * Per-page metadata with its own canonical + og:url, so no page inherits
 * the homepage's. `path` is relative; metadataBase makes it absolute.
 */
export function pageMetadata({
  title,
  description = siteConfig.description,
  path,
  noindex = false,
}: {
  title?: string;
  description?: string;
  path: string;
  noindex?: boolean;
}): Metadata {
  const fullTitle = title ? `${title} — ${siteConfig.name}` : `${siteConfig.name} — ${siteConfig.tagline}`;
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    // A page-level openGraph object replaces the inherited one entirely,
    // so the default share image (app/opengraph-image.tsx) is listed again.
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      title: fullTitle,
      description,
      url: path,
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${siteConfig.name} — ${siteConfig.tagline}` }],
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

export const absoluteUrl = (path: string) => new URL(path, siteConfig.url).toString();
