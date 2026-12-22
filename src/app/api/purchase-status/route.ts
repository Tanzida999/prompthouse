import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";

const schema = z.object({ session_id: z.string().regex(/^cs_[A-Za-z0-9_]{8,250}$/) });

/** Polled by /checkout/success until the webhook has saved the purchase. */
export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  const parsed = schema.safeParse({ session_id: request.nextUrl.searchParams.get("session_id") });
  if (!parsed.success) return NextResponse.json({ error: "Invalid session" }, { status: 400, headers });

  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401, headers });

  // Scoped to the logged-in user: nobody can read someone else's purchase.
  const data = await queryOne<{ kind: string; status: string; slug: string | null; title: string | null }>(
    `select pu.kind, pu.status, p.slug, p.title
       from purchases pu left join prompts p on p.id = pu.prompt_id
      where pu.stripe_session_id = $1 and pu.user_id = $2`,
    [parsed.data.session_id, user.id],
  );

  if (!data) return NextResponse.json({ status: "pending" }, { headers });
  return NextResponse.json(
    { status: data.status === "paid" ? "complete" : "refunded", kind: data.kind, slug: data.slug, title: data.title },
    { headers },
  );
}
