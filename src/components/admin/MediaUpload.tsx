"use client";

import { useId, useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { createUploadUrl } from "@/app/admin/actions";
import { MEDIA_FIELDS, MEDIA_MAX_BYTES, type MediaField } from "@/lib/admin-schema";
import { cn } from "@/lib/cn";

type Status = { kind: "idle" } | { kind: "uploading"; pct: number } | { kind: "done" } | { kind: "error"; message: string };

/** PUTs the file to the signed Storage URL with XHR so we get upload progress events. */
function putWithProgress(url: string, file: File, onProgress: (pct: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", file);
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(body);
  });
}

export function MediaUpload({
  field,
  promptKey,
  defaultValue,
  error,
}: {
  field: MediaField;
  promptKey: string;
  defaultValue: string | null;
  error?: string;
}) {
  const { label, accept } = MEDIA_FIELDS[field];
  const isVideo = accept[0].startsWith("video/");
  const [value, setValue] = useState(defaultValue ?? "");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const fileRef = useRef<HTMLInputElement>(null);
  const id = useId();

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!(accept as readonly string[]).includes(file.type)) {
      setStatus({ kind: "error", message: `Use ${accept.map((t) => t.split("/")[1]).join(", ")}.` });
      return;
    }
    if (file.size > MEDIA_MAX_BYTES) {
      setStatus({ kind: "error", message: "Files can be at most 30 MB." });
      return;
    }
    setStatus({ kind: "uploading", pct: 0 });
    try {
      const res = await createUploadUrl({ field, promptKey, contentType: file.type, size: file.size });
      if ("error" in res) throw new Error(res.error);
      await putWithProgress(res.signedUrl, file, (pct) => setStatus({ kind: "uploading", pct }));
      setValue(res.publicUrl);
      setStatus({ kind: "done" });
    } catch (err) {
      const message = err instanceof Error && !/^HTTP|network/.test(err.message) ? err.message : "Upload failed. Please try again.";
      setStatus({ kind: "error", message });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const shownError = status.kind === "error" ? status.message : error;

  return (
    <div className="grid gap-2">
      <label htmlFor={`${id}-url`} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex gap-4">
        <div className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-md border border-border bg-surface-2">
          {value ? (
            isVideo ? (
              <video src={value} muted playsInline preload="metadata" className="size-full object-cover" aria-label={`${label} preview`} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- admin preview of an arbitrary just-uploaded file
              <img src={value} alt={`${label} preview`} className="size-full object-cover" />
            )
          ) : (
            <span className="absolute inset-0 grid place-items-center text-xs text-muted">None</span>
          )}
        </div>
        <div className="grid min-w-0 flex-1 content-start gap-2">
          <div className="flex gap-2">
            <input
              id={`${id}-url`}
              name={field}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="/seed/file.svg or upload"
              aria-invalid={shownError ? true : undefined}
              aria-describedby={`${id}-status`}
              className="block h-10 w-full min-w-0 rounded-md border border-border bg-surface px-3 font-mono text-xs text-fg focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-danger"
            />
            {value ? (
              <button
                type="button"
                onClick={() => setValue("")}
                className="focus-ring grid size-10 shrink-0 place-items-center rounded-md border border-border text-muted hover:text-fg"
              >
                <X aria-hidden className="size-4" />
                <span className="sr-only">Clear {label}</span>
              </button>
            ) : null}
          </div>
          <label
            className={cn(
              "inline-flex h-10 w-fit cursor-pointer items-center gap-2 rounded-full border border-border-strong px-4 text-sm hover:border-fg focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
              status.kind === "uploading" && "pointer-events-none opacity-60",
            )}
          >
            <Upload aria-hidden className="size-4" />
            {status.kind === "uploading" ? "Uploading…" : "Upload file"}
            <input
              ref={fileRef}
              type="file"
              accept={accept.join(",")}
              className="sr-only"
              disabled={status.kind === "uploading"}
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </label>
          {status.kind === "uploading" ? (
            <div
              role="progressbar"
              aria-label={`Uploading ${label}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={status.pct}
              className="h-1.5 overflow-hidden rounded-full bg-surface-2"
            >
              <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${status.pct}%` }} />
            </div>
          ) : null}
          <p id={`${id}-status`} aria-live="polite" className={cn("text-xs", shownError ? "text-danger" : "text-muted")}>
            {shownError ?? (status.kind === "uploading" ? `${status.pct}%` : status.kind === "done" ? "Uploaded — save to keep it." : `${accept.map((t) => t.split("/")[1]).join(", ")} · max 30 MB`)}
          </p>
        </div>
      </div>
    </div>
  );
}
