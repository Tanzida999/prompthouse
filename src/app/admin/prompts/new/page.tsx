import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PromptForm } from "@/components/admin/PromptForm";

export const metadata = { title: "Admin · New prompt" };

export default function NewPromptPage() {
  return (
    <>
      <Link href="/admin" className="focus-ring inline-flex items-center gap-2 rounded-sm text-sm text-muted hover:text-fg">
        <ArrowLeft aria-hidden className="size-4" /> All prompts
      </Link>
      <h1 className="mt-4 font-display text-display-lg">New prompt</h1>
      <p className="mt-2 text-muted">Starts as a draft. Tick “Published” when it’s ready.</p>
      <div className="mt-10">
        <PromptForm prompt={null} body="" version={null} />
      </div>
    </>
  );
}
