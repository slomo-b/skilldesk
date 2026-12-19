"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";

/** While a training run is active, refresh the server component every 3 seconds. */
export function TrainingAutoRefresh({ stage }: { stage?: string }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => router.refresh(), 3000);
    return () => window.clearInterval(id);
  }, [router]);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700">
      <LoaderCircle className="h-3.5 w-3.5 spin" />
      {stage ? `Training in progress · ${stage}` : "Training in progress…"}
    </span>
  );
}
