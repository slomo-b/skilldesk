import Link from "next/link";
import { cn } from "@/lib/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[0.7rem] bg-gradient-to-br from-brand-500 via-brand-600 to-violet-600 text-white shadow-[0_8px_20px_-8px_rgba(192,38,211,0.8)]",
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
        <path d="M5 7.2h6.2c2.1 0 3.8 1.7 3.8 3.8v5.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M14.2 10.2H19" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="5" cy="7.2" r="2.1" fill="currentColor" />
        <circle cx="15" cy="16.8" r="2.1" fill="currentColor" />
        <circle cx="19" cy="10.2" r="1.8" fill="currentColor" />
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
      <LogoMark className={compact ? "h-8 w-8 rounded-[0.65rem]" : undefined} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "text-[1.06rem] font-extrabold tracking-[-0.03em]",
            variant === "light" ? "text-white" : "text-ink",
          )}
        >
          Skill<span className={variant === "light" ? "text-brand-300" : "text-brand-600"}>Desk</span>
        </span>
        {!compact && (
          <span
            className={cn(
              "mt-1 text-[0.58rem] font-bold uppercase tracking-[0.19em]",
              variant === "light" ? "text-white/40" : "text-muted/70",
            )}
          >
            Skill Routing API
          </span>
        )}
      </span>
    </Link>
  );
}
