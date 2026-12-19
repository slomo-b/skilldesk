import Link from "next/link";

import { cn } from "@/lib/cn";

export function LogoMark({ className, tone = "ink" }: { className?: string; tone?: "ink" | "light" }) {
  return (
    <span
      className={cn(
        "relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[0.55rem]",
        tone === "light" ? "bg-white text-ink" : "bg-ink text-white",
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]">
        <path d="M5 7.5h6c2 0 3.5 1.5 3.5 3.5v5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M14.5 10.2H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="5" cy="7.5" r="2.1" fill="currentColor" />
        <circle cx="14.5" cy="16.5" r="2.1" fill="currentColor" />
        <circle cx="19" cy="10.2" r="2" fill="#ea4c1d" />
      </svg>
    </span>
  );
}

export function Logo({
  href = "/",
  variant = "dark",
  compact = false,
  className,
}: {
  href?: string;
  variant?: "dark" | "light";
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)}>
      <LogoMark tone={variant === "light" ? "light" : "ink"} className={compact ? "h-7 w-7 rounded-[0.5rem]" : undefined} />
      <span
        className={cn(
          "text-[1.12rem] font-bold tracking-[-0.035em]",
          variant === "light" ? "text-white" : "text-ink",
        )}
      >
        SkillDesk
      </span>
    </Link>
  );
}
