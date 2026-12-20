import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <section className="container-page grid min-h-[60vh] content-center py-24">
      <p className="eyebrow">404</p>
      <h1 className="mt-4 font-display text-display-xl">This page didn’t render.</h1>
      <p className="mt-6 max-w-md text-muted">The link may be old, or the prompt was unpublished.</p>
      <div className="mt-8">
        <Button href="/library">Browse the library</Button>
      </div>
    </section>
  );
}
