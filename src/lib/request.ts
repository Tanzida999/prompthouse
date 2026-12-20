import "server-only";
import { headers } from "next/headers";

/** Best-effort client IP (Netlify, then standard proxy headers). */
export async function getClientIp() {
  const h = await headers();
  return (
    h.get("x-nf-client-connection-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "unknown"
  );
}
