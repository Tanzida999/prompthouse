import { ImageResponse } from "next/og";
import { getPromptBySlug } from "@/lib/prompts";
import { typeLabels } from "@/lib/catalog";

export const alt = "PromptHouse prompt";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Uses only PUBLIC catalog fields — never prompt text.
export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const prompt = await getPromptBySlug(slug);
  const title = prompt?.title ?? "PromptHouse";
  const label = prompt ? `${typeLabels[prompt.type]} · ${prompt.tier === "free" ? "Free" : "Premium"}` : "Prompt library";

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
        <div style={{ display: "flex", fontSize: 34, letterSpacing: -1 }}>
          Prompt<span style={{ color: "#e5899b", fontStyle: "italic" }}>House</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", fontSize: 26, color: "#e5899b", textTransform: "uppercase", letterSpacing: 4 }}>
            {label}
          </div>
          <div style={{ display: "flex", fontSize: 92, lineHeight: 1, letterSpacing: -3, maxWidth: 1000 }}>{title}</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#a39a95" }}>Prompts that build award-level websites.</div>
      </div>
    ),
    size,
  );
}
