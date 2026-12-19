"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BrainCircuit,
  KeyRound,
  LayoutDashboard,
  LibraryBig,
  MessageSquareText,
  Settings,
  WandSparkles,
} from "lucide-react";

import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/console", label: "Overview", icon: LayoutDashboard },
  { href: "/console/playground", label: "Playground", icon: WandSparkles },
  { href: "/console/skills", label: "Library", icon: LibraryBig },
  { href: "/console/intel", label: "Feedback intel", icon: MessageSquareText },
  { href: "/console/models", label: "Decision model", icon: BrainCircuit },
  { href: "/console/keys", label: "API keys", icon: KeyRound },
  { href: "/console/activity", label: "Activity", icon: Activity },
  { href: "/console/settings", label: "Settings", icon: Settings },
];

export function ConsoleNav({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/console" ? pathname === "/console" : pathname === href || pathname.startsWith(`${href}/`));

  if (orientation === "horizontal") {
    return (
      <nav className="flex items-center gap-1.5 overflow-x-auto pb-1" aria-label="Console navigation">
        {ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                active ? "bg-ink text-white" : "bg-white text-muted ring-1 ring-line hover:text-ink",
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="mt-7 flex flex-1 flex-col gap-0.5" aria-label="Console navigation">
      <p className="mb-2 px-3 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted/70">Workspace</p>
      {ITEMS.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors",
              active ? "bg-ink text-white" : "text-muted hover:bg-paper hover:text-ink",
            )}
          >
            <item.icon className={cn("h-[1.05rem] w-[1.05rem]", active ? "text-brand-300" : "text-muted/70 group-hover:text-ink")} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
