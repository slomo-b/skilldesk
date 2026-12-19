"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BrainCircuit, KeyRound, LayoutDashboard, LibraryBig, WandSparkles } from "lucide-react";

import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/console", label: "Übersicht", icon: LayoutDashboard },
  { href: "/console/playground", label: "Playground", icon: WandSparkles },
  { href: "/console/skills", label: "Bibliothek", icon: LibraryBig },
  { href: "/console/models", label: "Decision-Modell", icon: BrainCircuit },
  { href: "/console/keys", label: "API-Keys", icon: KeyRound },
  { href: "/console/activity", label: "Aktivität", icon: Activity },
];

export function ConsoleNav({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/console" ? pathname === "/console" : pathname === href || pathname.startsWith(`${href}/`));

  if (orientation === "horizontal") {
    return (
      <nav className="flex items-center gap-1.5 overflow-x-auto pb-1" aria-label="Hauptnavigation">
        {ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition-colors",
                active ? "bg-ink-950 text-white" : "bg-white text-muted ring-1 ring-line hover:text-ink",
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
    <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label="Hauptnavigation">
      <p className="mb-2 px-3 text-[0.65rem] font-bold uppercase tracking-[0.18em] text-white/35">Konsole</p>
      {ITEMS.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition-all",
              active ? "bg-white/12 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]" : "text-white/55 hover:bg-white/6 hover:text-white/90",
            )}
          >
            {active && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-400" />}
            <item.icon className={cn("h-[1.1rem] w-[1.1rem]", active ? "text-brand-300" : "text-white/40 group-hover:text-white/70")} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
