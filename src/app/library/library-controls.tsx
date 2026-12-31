"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Search, X } from "lucide-react";

interface HiddenParam {
  name: string;
  value: string;
}

export function LibrarySearchForm({
  q,
  hidden,
  clearHref,
}: {
  q: string;
  hidden: HiddenParam[];
  clearHref: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <form action="/library" method="get" role="search" className="relative mt-7">
      {hidden.map((param) => (
        <input key={param.name} type="hidden" name={param.name} value={param.value} />
      ))}
      <label htmlFor="library-q" className="sr-only">
        Search skills
      </label>
      <div className="flex flex-col gap-2 rounded-2xl border border-line-strong bg-white p-2 shadow-[0_18px_50px_-32px_rgba(20,22,25,0.45)] transition-[border-color,box-shadow] focus-within:border-ink focus-within:shadow-[0_18px_50px_-28px_rgba(20,22,25,0.55)] sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[1.05rem] w-[1.05rem] -translate-y-1/2 text-muted" />
          <input
            ref={inputRef}
            id="library-q"
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Describe the work, a tool or a problem — e.g. “Godot enemy chasing” or “zero downtime Postgres”"
            autoComplete="off"
            spellCheck={false}
            className="h-12 w-full rounded-xl border-0 bg-transparent pl-11 pr-20 text-[0.98rem] text-ink placeholder:text-muted/70 focus:outline-none"
          />
          {q && (
            <Link
              href={clearHref}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-paper-2 hover:text-ink sm:right-10"
            >
              <X className="h-4 w-4" />
            </Link>
          )}
          <span className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 items-center sm:inline-flex">
            <kbd className="rounded-md border border-line bg-paper px-1.5 py-0.5 font-mono text-[0.65rem] font-semibold text-muted">
              /
            </kbd>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className="btn btn-primary h-12 flex-1 px-6 sm:flex-none">
            Search
          </button>
        </div>
      </div>
    </form>
  );
}

export function LibrarySortSelect({
  value,
  options,
}: {
  value: string;
  options: Array<{ value: string; label: string; href: string }>;
}) {
  const router = useRouter();
  return (
    <label className="inline-flex items-center gap-2 text-xs text-muted">
      <span className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.12em]">Sort</span>
      <span className="relative">
        <select
          value={value}
          onChange={(event) => {
            const next = options.find((option) => option.value === event.target.value);
            if (next) router.push(next.href, { scroll: false });
          }}
          className="appearance-none rounded-lg border border-line-strong bg-white py-1.5 pl-2.5 pr-7 text-xs font-semibold text-ink transition-colors hover:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
      </span>
    </label>
  );
}
