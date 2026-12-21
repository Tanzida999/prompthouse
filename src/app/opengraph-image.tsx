import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const alt = `${siteConfig.name} — ${siteConfig.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Default share image for every page without its own (prompt pages have one). */
export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          color: "#f3eee8",
          background:
            "radial-gradient(90% 120% at 85% 0%, #9b2741 0%, rgba(155,39,65,0) 60%), radial-gradient(60% 80% at 0% 100%, #3b0a16 0%, rgba(59,10,22,0) 70%), #0b0a0b",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 38, letterSpacing: -1 }}>
          <div style={{ display: "flex", width: 56, height: 56, borderRadius: 16, background: "#9b2741", alignItems: "center", justifyContent: "center", fontSize: 34, color: "#fff" }}>
            P.
          </div>
          <div style={{ display: "flex" }}>
            Prompt<span style={{ color: "#e5899b", fontStyle: "italic" }}>House</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", fontSize: 104, lineHeight: 0.95, letterSpacing: -4, maxWidth: 1000 }}>
            Prompts that build award-level websites.
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "#a39a95" }}>
            Tested prompts for Claude Code & Cursor — scroll-driven, animated, ready to ship.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
