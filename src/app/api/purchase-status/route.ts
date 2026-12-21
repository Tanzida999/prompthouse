import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ session_id: z.string().regex(/^cs_[A-Za-z0-9_]{8,250}$/) });

/** Polled by /checkout/success until the webhook has saved the purchase. */
export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  const parsed = schema.safeParse({ session_id: request.nextUrl.searchParams.get("session_id") });
  if (!parsed.success) return NextResponse.json({ error: "Invalid session" }, { status: 400, headers });

  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401, headers });

  // RLS: users can only ever read their own purchases.
  const supabase = await createClient();
  const { data } = await supabase
    .from("purchases")
    .select("kind, status, prompts(slug, title)")
    .eq("stripe_session_id", parsed.data.session_id)
    .maybeSingle();

  if (!data) return NextResponse.json({ status: "pending" }, { headers });
  const prompt = Array.isArray(data.prompts) ? data.prompts[0] : data.prompts;
  return NextResponse.json(
    { status: data.status === "paid" ? "complete" : "refunded", kind: data.kind, slug: prompt?.slug ?? null, title: prompt?.title ?? null },
    { headers },
  );
}
