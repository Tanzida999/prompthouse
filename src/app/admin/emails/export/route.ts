import type { NextRequest } from "next/server";
import { getAdmin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { createClient } from "@/lib/supabase/server";
import { parseEmailFilter } from "../filters";

/** CSV download of the email list. Admins only (404 for everyone else). */
export async function GET(request: NextRequest) {
  if (!(await getAdmin())) return new Response("Not found", { status: 404 });
  const { consent } = parseEmailFilter(request.nextUrl.searchParams);

  const supabase = await createClient();
  const rows: { email: string; source: string; marketing_consent: boolean; created_at: string }[] = [];
  // Page through in chunks so large lists aren't cut off at the API row limit.
  for (let from = 0; ; from += 1000) {
    let q = supabase
      .from("email_signups")
      .select("email, source, marketing_consent, created_at")
      .order("created_at", { ascending: true })
      .range(from, from + 999);
    if (consent === "yes") q = q.eq("marketing_consent", true);
    const { data, error } = await q;
    if (error) return new Response("Export failed", { status: 500 });
    rows.push(...data);
    if (data.length < 1000) break;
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
