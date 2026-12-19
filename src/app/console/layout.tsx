import Link from "next/link";
import { LogOut, ShieldCheck } from "lucide-react";

import { logoutAction } from "@/app/auth-actions";
import { ConsoleNav } from "@/components/console-nav";
import { Logo } from "@/components/logo";
import { formatLimit } from "@/lib/plans";
import { requireWorkspace, getWorkspaceUsage } from "@/lib/workspaces";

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
  const { user, workspace } = await requireWorkspace();
  const usage = await getWorkspaceUsage(workspace.id);

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col overflow-y-auto border-r border-line bg-white px-5 py-6 lg:flex">
        <Logo href="/console" />
        <div className="mt-5 rounded-xl border border-line bg-paper/60 px-3.5 py-3">
          <p className="truncate text-sm font-bold text-ink" title={workspace.name}>
            {workspace.name}
          </p>
          <div className="mt-1 flex items-center justify-between gap-2 text-[0.7rem] text-muted">
            <span>{usage.planName} plan</span>
            <span className="tabular-nums">
              {formatLimit(usage.routesUsed)} / {formatLimit(usage.routeLimit)}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-2">
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(2, usage.usagePercent)}%` }} />
          </div>
          <p className="mt-1.5 text-[0.66rem] text-muted">Routes this month · resets {usage.resetsAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</p>
        </div>

        <ConsoleNav />

        <div className="mt-6 rounded-xl border border-line bg-paper/60 p-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink text-xs font-bold text-white">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{user.name}</p>
              <p className="truncate text-[0.7rem] text-muted">{user.email}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-md border border-line bg-white px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted">
              <ShieldCheck className="h-3 w-3" /> {user.role === "admin" ? "Platform admin" : "Member"}
            </span>
            <form action={logoutAction}>
              <button type="submit" className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-muted transition-colors hover:bg-paper-2 hover:text-ink">
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </form>
          </div>
        </div>
        <p className="mt-4 px-1 text-center text-[0.65rem] text-muted/70">SkillDesk · running on motherhost</p>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-line bg-paper/92 px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <Logo href="/console" compact />
            <div className="flex items-center gap-2">
              <span className="badge badge-neutral">{usage.planName}</span>
              <Link href="/" className="btn btn-ghost btn-sm">
                Website
              </Link>
              <form action={logoutAction}>
                <button type="submit" className="btn btn-secondary btn-sm" aria-label="Sign out">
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
