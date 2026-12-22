import type { NextRequest } from "next/server";
import { getAdmin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { query } from "@/lib/db";
import { parseEmailFilter } from "../filters";

/** CSV download of the email list. Admins only (404 for everyone else). */
export async function GET(request: NextRequest) {
  if (!(await getAdmin())) return new Response("Not found", { status: 404 });
  const { consent } = parseEmailFilter(request.nextUrl.searchParams);

  let rows: { email: string; source: string; marketing_consent: boolean; created_at: string }[];
  try {
    rows = await query(
      `select email, source, marketing_consent, created_at from email_signups
        where ($1::boolean is false or marketing_consent)
        order by created_at asc`,
      [consent === "yes"],
    );
  } catch {
    return new Response("Export failed", { status: 500 });
  }

  const csv = toCsv([
    ["email", "source", "marketing_consent", "signed_up_at"],
    ...rows.map((r) => [r.email, r.source, r.marketing_consent, r.created_at]),
  ]);
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="prompthouse-emails${consent === "yes" ? "-optin" : ""}-${stamp}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
