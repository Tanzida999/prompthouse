import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mediaKeySchema } from "@/lib/admin-schema";
import { getAdmin } from "@/lib/auth";
import { chunkLength, readManifest, writeChunk } from "@/lib/media-store";
import { isSameOrigin } from "@/lib/same-origin";

const paramsSchema = z.object({
  key: mediaKeySchema,
  part: z.coerce.number().int().min(0).max(100),
});

const json = (status: number, body: Record<string, unknown>) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Receives one chunk of an upload started with startUpload() (admins only). */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return json(403, { error: "Invalid request origin." });
  if (!(await getAdmin())) return json(404, { error: "Not found." });

  const parsed = paramsSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return json(400, { error: "Invalid request." });
  const { key, part } = parsed.data;

  const manifest = await readManifest(key);
  if (!manifest || manifest.complete || part >= manifest.chunks) return json(409, { error: "Upload not open." });

  const expected = chunkLength(manifest.size, part);
  const declared = Number(request.headers.get("content-length") ?? expected);
  if (declared !== expected) return json(400, { error: "Unexpected chunk size." });

  const data = await request.arrayBuffer();
  if (data.byteLength !== expected) return json(400, { error: "Unexpected chunk size." });

  try {
    await writeChunk(key, part, data);
  } catch (err) {
    console.error("[media] chunk save failed", err);
    return json(500, { error: "Couldn’t save the file. Please try again." });
  }
  return json(200, { ok: true });
}
