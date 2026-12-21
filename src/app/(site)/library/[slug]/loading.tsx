/**
 * Route-level Suspense boundary. The page reads `params`, so the shell for
 * not-yet-generated slugs must stop here. Without it, revalidating that shell
 * (after an admin `updateTag("prompts")`) fails with a prerender bailout.
 */
export default function Loading() {
  return (
    <div className="container-page pb-24 pt-10 lg:pt-14" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading prompt…</span>
      <div aria-hidden className="animate-pulse">
        <div className="h-4 w-20 rounded-full bg-border" />
        <div className="mt-8 h-12 w-3/4 max-w-xl rounded-lg bg-border" />
        <div className="mt-4 h-5 w-full max-w-md rounded bg-border" />
        <div className="mt-10 aspect-[16/9] w-full rounded-2xl bg-border" />
      </div>
    </div>
  );
}
