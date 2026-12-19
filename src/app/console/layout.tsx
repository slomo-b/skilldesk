import Link from "next/link";
import { LogOut, ShieldCheck } from "lucide-react";

import { logoutAction } from "@/app/auth-actions";
import { ConsoleNav } from "@/components/console-nav";
import { Logo } from "@/components/logo";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="relative sticky top-0 hidden h-screen flex-col overflow-hidden bg-ink-950 px-5 py-6 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0">
          <div className="orb -right-24 -top-24 h-72 w-72 bg-brand-600/30" />
          <div className="orb -bottom-28 -left-24 h-72 w-72 bg-violet-600/25" />
        </div>
        <div className="relative z-10 flex flex-1 flex-col">
          <Logo href="/console" variant="light" />
          <ConsoleNav />
          <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-violet-500 text-xs font-extrabold text-white">
                {initials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{user.name}</p>
                <p className="truncate text-[0.7rem] text-white/45">{user.email}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-white/55">
                <ShieldCheck className="h-3 w-3" /> {user.role === "admin" ? "Admin" : "Member"}
              </span>
              <form action={logoutAction}>
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-white/55 transition-colors hover:bg-white/10 hover:text-white">
                  <LogOut className="h-3.5 w-3.5" /> Logout
                </button>
              </form>
            </div>
          </div>
          <p className="mt-4 px-1 text-center text-[0.65rem] leading-relaxed text-white/25">
            Läuft auf motherhost · v1.0.0
          </p>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-line bg-paper/85 px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <Logo href="/console" compact />
            <div className="flex items-center gap-2">
              <Link href="/" className="btn btn-ghost btn-sm">
                Startseite
              </Link>
              <form action={logoutAction}>
                <button type="submit" className="btn btn-secondary btn-sm" aria-label="Logout">
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          </div>
          <div className="mt-3">
            <ConsoleNav orientation="horizontal" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</main>
      </div>
    </div>
  );
}
