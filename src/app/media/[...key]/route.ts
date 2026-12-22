import type { NextRequest } from "next/server";
import { mediaKeySchema } from "@/lib/admin-schema";
import { CHUNK_SIZE, readChunk, readManifest } from "@/lib/media-store";

/**
 * Serves uploaded media from Netlify Blobs (or ./.media locally).
 * Supports byte ranges so video can seek; a range response is at most one
 * 4 MiB chunk, which browsers handle by asking for the next range.
 * Files are immutable (every upload gets a new key), so they cache forever.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/media/[...key]">) {
  const { key: parts } = await ctx.params;
  const parsed = mediaKeySchema.safeParse(parts.join("/"));
  if (!parsed.success) return new Response("Not found", { status: 404 });
  const key = parsed.data;

  const manifest = await readManifest(key);
  if (!manifest?.complete) return new Response("Not found", { status: 404 });

  const headers = new Headers({
    "Content-Type": manifest.contentType,
    "Cache-Control": "public, max-age=31536000, immutable",
    "Accept-Ranges": "bytes",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });

  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    let start: number;
    let end: number;
    if (range[1]) {
      start = Number(range[1]);
      end = range[2] ? Math.min(Number(range[2]), manifest.size - 1) : manifest.size - 1;
    } else {
      // suffix range: the last N bytes
      start = Math.max(0, manifest.size - Number(range[2]));
      end = manifest.size - 1;
    }
    if (start >= manifest.size || start > end) {
      headers.set("Content-Range", `bytes */${manifest.size}`);
      return new Response(null, { status: 416, headers });
    }
    const index = Math.floor(start / CHUNK_SIZE);
    end = Math.min(end, (index + 1) * CHUNK_SIZE - 1);
    const chunk = await readChunk(key, index);
    if (!chunk) return new Response("Not found", { status: 404 });
    const offset = index * CHUNK_SIZE;
    const body = chunk.slice(start - offset, end - offset + 1);
    headers.set("Content-Range", `bytes ${start}-${end}/${manifest.size}`);
    headers.set("Content-Length", String(body.byteLength));
    return new Response(body, { status: 206, headers });
  }

  headers.set("Content-Length", String(manifest.size));
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (let i = 0; i < manifest.chunks; i++) {
          const chunk = await readChunk(key, i);
          if (!chunk) throw new Error("missing chunk");
          controller.enqueue(new Uint8Array(chunk));
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });
  return new Response(stream, { status: 200, headers });
}
