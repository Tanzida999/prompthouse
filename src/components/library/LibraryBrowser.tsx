"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Search, X } from "lucide-react";
import {
  applyFilters,
  defaultFilters,
  filtersToSearch,
  parseFilters,
  type LibraryFilters,
  type PublicPrompt,
} from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { PromptCard } from "./PromptCard";

const groups = [
  {
    key: "type",
    label: "Type",
    options: [
      ["all", "All"],
      ["template", "Templates"],
      ["section", "Sections"],
      ["3d", "3D"],
      ["motion", "Motion"],
    ],
  },
  { key: "access", label: "Access", options: [["all", "All"], ["free", "Free"], ["premium", "Premium"]] },
  { key: "tone", label: "Tone", options: [["all", "All"], ["dark", "Dark"], ["light", "Light"]] },
] as const;

export function LibraryBrowser({ prompts }: { prompts: PublicPrompt[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const reduce = useReducedMotion();

  const [filters, setFilters] = useState<LibraryFilters>(() => parseFilters(searchParams));
  const [query, setQuery] = useState(filters.q);

  // Keep state in sync with back/forward navigation: react only when the URL
  // actually changes to something this component didn't write itself. (The
  // URL can lag a render behind our own updates; that must not reset state.)
  const urlKey = searchParams.toString();
  const [seenUrlKey, setSeenUrlKey] = useState(urlKey);
  const [writtenUrlKey, setWrittenUrlKey] = useState(urlKey);
  if (urlKey !== seenUrlKey) {
    setSeenUrlKey(urlKey);
    if (urlKey !== writtenUrlKey) {
      setWrittenUrlKey(urlKey);
      const next = parseFilters(searchParams);
      setFilters(next);
      setQuery(next.q);
    }
  }

  /**
   * Filter clicks push a history entry (Back undoes them); typing replaces.
   * Filtering is client-side, so the native History API is enough: Next.js
   * keeps useSearchParams in sync without a server round trip, and quick
   * successive updates can't race each other the way router navigations can.
   */
  const update = (patch: Partial<LibraryFilters>, mode: "push" | "replace" = "push") => {
    const next = { ...filters, ...patch };
    setFilters(next);
    const search = filtersToSearch(next);
    setWrittenUrlKey(search.slice(1));
    window.history[mode === "push" ? "pushState" : "replaceState"](null, "", `${pathname}${search}`);
  };

  // Debounce the search box into the URL.
  useEffect(() => {
    if (query.trim() === filters.q) return;
    const t = setTimeout(() => update({ q: query.trim().slice(0, 80) }, "replace"), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const results = useMemo(() => applyFilters(prompts, filters), [prompts, filters]);
  const active = filtersToSearch(filters) !== "";

  return (
    <div>
      <div className="flex flex-col gap-6 border-y border-border py-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap gap-x-8 gap-y-5">
          {groups.map((g) => (
            <fieldset key={g.key}>
              <legend className="eyebrow mb-2.5">{g.label}</legend>
              <div className="flex flex-wrap gap-1.5">
                {g.options.map(([value, label]) => {
                  const pressed = filters[g.key] === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => update({ [g.key]: value } as Partial<LibraryFilters>)}
                      className={cn(
                        "h-9 rounded-full border px-3.5 text-sm transition-colors",
                        pressed
                          ? "border-fg bg-fg text-bg"
                          : "border-border text-muted hover:border-border-strong hover:text-fg",
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="relative w-full lg:max-w-xs">
          <label htmlFor="library-search" className="sr-only">
            Search prompts
          </label>
          <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            id="library-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={80}
            placeholder="Search prompts, tags…"
            className="h-11 w-full rounded-full border border-border bg-surface pl-11 pr-4 text-sm placeholder:text-muted/80 focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
          />
        </div>
      </div>

      <div className="flex items-center justify-between py-6 text-sm text-muted">
        <p aria-live="polite">
          {results.length} {results.length === 1 ? "prompt" : "prompts"}
        </p>
        {active ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              update(defaultFilters);
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 hover:text-fg"
          >
            <X aria-hidden className="size-3.5" /> Clear filters
          </button>
        ) : null}
      </div>

      <h2 className="sr-only">Prompts</h2>
      {results.length === 0 ? (
        <div className="grid place-items-center rounded-lg border border-dashed border-border-strong px-6 py-20 text-center">
          <p className="font-display text-4xl">Nothing matches — yet.</p>
          <p className="mt-3 max-w-sm text-muted">
            {prompts.length === 0
              ? "The library is being stocked. Check back soon."
              : "Try a different type or tone, or clear the search."}
          </p>
          {active ? (
            <Button
              className="mt-6"
              variant="outline"
              onClick={() => {
                setQuery("");
                update(defaultFilters);
              }}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      ) : (
        <LayoutGroup>
          <motion.ul layout={!reduce} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {results.map((p, i) => (
                <motion.li
                  key={p.id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                >
                  <PromptCard prompt={p} priority={i < 3} />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        </LayoutGroup>
      )}
    </div>
  );
}

/** Static, filter-less version used while search params resolve (and for crawlers). */
export function LibraryGridStatic({ prompts }: { prompts: PublicPrompt[] }) {
  return (
    <ul className="mt-[7.5rem] grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {prompts.map((p, i) => (
        <li key={p.id}>
          <PromptCard prompt={p} priority={i < 3} />
        </li>
      ))}
    </ul>
  );
}
