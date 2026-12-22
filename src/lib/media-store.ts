import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { getStore } from "@netlify/blobs";

/**
 * Storage for uploaded media (thumbnails, videos).
 * - Production builds: a site-wide Netlify Blobs store ("prompt-media").
 * - `next dev`, or MEDIA_STORE=local (the e2e tests): files under ./.media
 *   (gitignored). Production never falls back to local disk silently.
 *
 * Netlify functions accept request bodies up to ~6 MB, so files are
 * uploaded and stored in 4 MiB chunks, plus a small JSON manifest.
 */
export const CHUNK_SIZE = 4 * 1024 * 1024;

export type MediaManifest = {
  contentType: string;
  size: number;
  chunks: number;
  complete: boolean;
  createdAt: string;
};

const onNetlify = () => process.env.NODE_ENV === "production" && process.env.MEDIA_STORE !== "local";
const LOCAL_ROOT = resolve(process.cwd(), ".media");

function localPath(key: string) {
  const path = resolve(LOCAL_ROOT, key);
  if (!path.startsWith(LOCAL_ROOT + "/")) throw new Error("invalid media key");
  return path;
}

const store = () => getStore("prompt-media", { consistency: "strong" });

async function putBytes(key: string, data: ArrayBuffer) {
  if (onNetlify()) {
    await store().set(key, data);
    return;
  }
  const path = localPath(key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, Buffer.from(data));
}

async function getBytes(key: string): Promise<ArrayBuffer | null> {
  if (onNetlify()) return store().get(key, { type: "arrayBuffer" });
  try {
    const buf = await readFile(localPath(key));
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  } catch {
    return null;
  }
}

const manifestKey = (key: string) => join(key, "manifest.json");
const chunkKey = (key: string, index: number) => join(key, `chunk-${index}`);

export async function writeManifest(key: string, manifest: MediaManifest) {
  await putBytes(manifestKey(key), new TextEncoder().encode(JSON.stringify(manifest)).buffer as ArrayBuffer);
}

export async function readManifest(key: string): Promise<MediaManifest | null> {
  const bytes = await getBytes(manifestKey(key));
  if (!bytes) return null;
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as MediaManifest;
  } catch {
    return null;
  }
}

export const writeChunk = (key: string, index: number, data: ArrayBuffer) => putBytes(chunkKey(key, index), data);
export const readChunk = (key: string, index: number) => getBytes(chunkKey(key, index));

/** Expected byte length of chunk `index` for a file of `size` bytes. */
export function chunkLength(size: number, index: number) {
  return Math.min(CHUNK_SIZE, size - index * CHUNK_SIZE);
}
