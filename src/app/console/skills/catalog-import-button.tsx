"use client";

import { useActionState } from "react";
import { CheckCircle2, LoaderCircle, RefreshCw, TriangleAlert } from "lucide-react";

import { importCatalogAction, type CatalogImportState } from "./actions";
import { cn } from "@/lib/cn";

const initialState: CatalogImportState = {};

export function CatalogImportButton({
  label = "Katalog aktualisieren",
  className,
  showResult = true,
}: {
  label?: string;
  className?: string;
  showResult?: boolean;
}) {
  const [state, action, pending] = useActionState(importCatalogAction, initialState);
  return (
    <div className={cn("flex flex-col items-start gap-2", className)}>
      <form action={action}>
        <button type="submit" disabled={pending} className="btn btn-secondary">
          {pending ? <LoaderCircle className="h-4 w-4 spin" /> : <RefreshCw className="h-4 w-4" />}
          {pending ? "Lade Katalog …" : label}
        </button>
      </form>
      {showResult && state.message && (
        <p className="flex max-w-md items-start gap-1.5 text-xs font-semibold leading-relaxed text-mint-600">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.message}
        </p>
      )}
      {showResult && state.error && (
        <p className="flex max-w-md items-start gap-1.5 text-xs font-semibold leading-relaxed text-rose-ink">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
        </p>
      )}
    </div>
  );
}
