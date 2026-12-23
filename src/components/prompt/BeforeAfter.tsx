import { PreviewVideo } from "@/components/library/PreviewVideo";
import type { PublicPrompt } from "@/lib/catalog";

export function PlainSiteMock() {
  // A deliberately generic "default AI website" stand-in when no before-video exists.
  return (
    <div aria-hidden className="absolute inset-0 bg-[#f4f4f5] p-[6%] text-[#3f3f46]">
      <div className="flex items-center justify-between">
        <div className="h-3 w-16 rounded bg-[#d4d4d8]" />
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-2 w-8 rounded bg-[#d4d4d8]" />
          ))}
        </div>
      </div>
      <div className="mx-auto mt-[12%] h-4 w-2/3 rounded bg-[#a1a1aa]" />
      <div className="mx-auto mt-3 h-2.5 w-1/2 rounded bg-[#d4d4d8]" />
      <div className="mx-auto mt-5 h-6 w-24 rounded bg-[#3b82f6]" />
      <div className="mt-[10%] grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 rounded bg-white shadow-sm" />
        ))}
      </div>
    </div>
  );
}

export function BeforeAfter({ prompt }: { prompt: PublicPrompt }) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <figure>
        <div className="relative aspect-video overflow-hidden rounded-lg border border-border">
          {prompt.before_video_url ? (
            <PreviewVideo poster={null} src={prompt.before_video_url} alt="" sizes="(min-width: 768px) 50vw, 100vw" mode="inview" className="absolute inset-0" />
          ) : (
            <PlainSiteMock />
          )}
        </div>
        <figcaption className="mt-3 flex items-center gap-2 text-sm text-muted">
          <span className="eyebrow">Before</span> A plain AI-generated site
        </figcaption>
      </figure>
      <figure>
        <PreviewVideo
          poster={prompt.thumbnail_url}
          src={prompt.after_video_url ?? prompt.preview_video_url}
          alt={`What “${prompt.title}” builds`}
          sizes="(min-width: 768px) 50vw, 100vw"
          mode="inview"
          priority
          className="aspect-video rounded-lg border border-border"
        />
        <figcaption className="mt-3 flex items-center gap-2 text-sm text-muted">
          <span className="eyebrow text-accent-text">After</span> Built with this prompt
        </figcaption>
      </figure>
    </div>
  );
}
