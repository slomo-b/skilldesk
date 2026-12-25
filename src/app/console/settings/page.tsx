import Link from "next/link";
import { ArrowUpRight, Building2, CreditCard, Gauge, KeyRound, Mail, UserRound } from "lucide-react";

import { WorkspaceNameForm } from "./workspace-form";
import { formatDateTime, formatNumber } from "@/lib/format";
import { getPlan, contactMailto, PLAN_LIST } from "@/lib/plans";
import { getWorkspaceUsage, requireWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, workspace, membershipRole } = await requireWorkspace();
  const usage = await getWorkspaceUsage(workspace.id);
  const currentPlan = getPlan(workspace.plan);
  const currentPlanIndex = PLAN_LIST.findIndex((plan) => plan.id === currentPlan.id);
  const nextPlan = currentPlanIndex >= 0 ? PLAN_LIST[currentPlanIndex + 1] : undefined;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Account</p>
        <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Settings</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Workspace details, plan limits and account information. Usage resets on the first day of each UTC month.
        </p>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-5">
          <div className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Building2 className="h-4 w-4 text-brand-600" /> Workspace
            </h2>
            <div className="mt-4">
              <WorkspaceNameForm name={workspace.name} />
            </div>
            <dl className="mt-5 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Slug</dt>
                <dd className="mt-0.5 font-mono text-xs font-semibold text-ink">{workspace.slug}</dd>
              </div>
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Your role</dt>
                <dd className="mt-0.5 text-xs font-semibold capitalize text-ink">{membershipRole}</dd>
              </div>
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Created</dt>
                <dd className="mt-0.5 text-xs font-semibold text-ink">{formatDateTime(workspace.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Type</dt>
                <dd className="mt-0.5 text-xs font-semibold text-ink">{workspace.isPlatform ? "Platform workspace" : "Customer workspace"}</dd>
              </div>
            </dl>
          </div>

          <div className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Gauge className="h-4 w-4 text-brand-600" /> Usage this month
            </h2>
            <div className="mt-5 flex items-end justify-between gap-3">
              <div>
                <p className="text-3xl font-bold tracking-[-0.04em]">{formatNumber(usage.routesUsed)}</p>
                <p className="mt-1 text-xs text-muted">of {formatNumber(usage.routeLimit)} routes on the {usage.planName} plan</p>
              </div>
              <p className="font-mono text-sm font-bold text-brand-700">{usage.usagePercent}%</p>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-paper-2">
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(2, usage.usagePercent)}%` }} />
            </div>
            <dl className="mt-5 grid gap-3 border-t border-line pt-4 text-xs sm:grid-cols-3">
              <div>
                <dt className="font-bold uppercase tracking-wider text-muted">Remaining</dt>
                <dd className="mt-1 text-sm font-bold text-ink">{formatNumber(usage.routesRemaining)}</dd>
              </div>
              <div>
                <dt className="font-bold uppercase tracking-wider text-muted">Resets</dt>
                <dd className="mt-1 text-sm font-bold text-ink">{usage.resetsAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</dd>
              </div>
              <div>
                <dt className="font-bold uppercase tracking-wider text-muted">API keys</dt>
                <dd className="mt-1 text-sm font-bold text-ink">
                  {usage.apiKeysActive} / {usage.apiKeysLimit}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
              <Link href="/console/keys" className="btn btn-secondary btn-sm">
                <KeyRound className="h-3.5 w-3.5" /> Manage API keys
              </Link>
              <Link href="/pricing" className="btn btn-secondary btn-sm">
                Compare plans <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <CreditCard className="h-4 w-4 text-brand-600" /> Plan
            </h2>
            <p className="mt-3 text-2xl font-bold tracking-[-0.03em]">{currentPlan.name}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{currentPlan.tagline}</p>
            <ul className="mt-4 space-y-2 text-sm text-[#3d4249]">
              {currentPlan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" /> {feature}
                </li>
              ))}
            </ul>
            {nextPlan ? (
              <a href={contactMailto(nextPlan)} className="btn btn-primary mt-5 w-full">
                <Mail className="h-4 w-4" /> Request {nextPlan.name} — {nextPlan.priceLabel}/month
              </a>
            ) : (
              <p className="mt-5 rounded-lg border border-line bg-paper/50 px-3 py-2.5 text-xs leading-relaxed text-muted">
                You are on our highest self-serve tier. Contact us if you need custom volume.
              </p>
            )}
          </div>

          <div className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <UserRound className="h-4 w-4 text-brand-600" /> Account
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Name</dt>
                <dd className="mt-0.5 font-semibold text-ink">{user.name}</dd>
              </div>
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Email</dt>
                <dd className="mt-0.5 font-semibold text-ink">{user.email}</dd>
              </div>
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Role</dt>
                <dd className="mt-0.5 font-semibold text-ink">{user.role === "admin" ? "Platform admin" : "Member"}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
