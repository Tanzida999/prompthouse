import "server-only";
import { headers } from "next/headers";

/**
 * Best-effort client IP, used only as a rate-limit key.
 * On Netlify only the edge-set `x-nf-client-connection-ip` is trusted: a
 * client can send its own X-Forwarded-For, so falling back to it there
 * would let anyone rotate "IPs" and dodge the per-IP limits.
 */
export async function getClientIp() {
  const h = await headers();
  const netlifyIp = h.get("x-nf-client-connection-ip");
  if (netlifyIp || process.env.NETLIFY === "true") return netlifyIp ?? "unknown";
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "unknown";
}
