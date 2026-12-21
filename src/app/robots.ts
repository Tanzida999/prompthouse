import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  // Only the production site should be indexed (not deploy previews / localhost).
  const isProduction = process.env.CONTEXT ? process.env.CONTEXT === "production" : siteConfig.url.startsWith("https://");
  if (!isProduction) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/account", "/api/", "/auth/", "/checkout/", "/login", "/styleguide"],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
