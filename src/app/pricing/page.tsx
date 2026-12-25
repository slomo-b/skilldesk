import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { PricingTable } from "@/components/pricing-table";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { formatNumber } from "@/lib/format";
import { PLAN_LIST } from "@/lib/plans";
import { getPublicStats } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Pricing",
  description: "Free, Starter, Pro and Team plans for SkillDesk skill routing. Start with 1,000 routes per month free.",
};

const FAQ = [
  {
    question: "What counts as a route?",
    answer:
      "Every successful POST /api/v1/route call from the API, CLI or playground counts once against your workspace's monthly quota. Feedback calls, searches, skill reads and model status checks are free.",
  },
  {
    question: "When does the monthly quota reset?",
    answer:
      "Quotas reset at 00:00 UTC on the first day of each month. Usage and remaining routes are shown in the console sidebar and on the settings page.",
  },
  {
    question: "How do Starter, Pro and Team activation work?",
    answer:
      "Free is activated instantly. Starter, Pro and Team are activated manually after a short email exchange — no card is charged on this website and no payment provider is integrated yet. We raise your workspace limits once the plan is confirmed.",
  },
  {
    question: "Can I choose per-key rate limits?",
    answer:
      "No. Rate limits are fixed by the workspace plan and shared across all keys and endpoints: Free 20, Starter 120, Pro 600 and Team 1,500 requests per minute. Each plan also has a total monthly API request budget — Free 3,000 (including 1,000 routes), Starter 15,000, Pro 150,000 and Team 600,000 — so capacity and pricing stay predictable and fair.",
  },
  {
    question: "What happens when I reach my limit?",
    answer:
      "Further route calls return HTTP 429 with code monthly_quota_exceeded, and further API requests after the total request budget return 429 monthly_request_quota_exceeded, both with the reset timestamp. Your usage and remaining budget are shown in the console.",
  },
  {
    question: "Can I use my own models or keys?",
    answer:
      "SkillDesk does not call an external LLM for routing, so there are no per-route model fees and your task text is never sent to a third-party model provider. The decision model runs on SkillDesk&apos;s servers.",
  },
  {
    question: "What license applies to skills?",
    answer:
      "Each skill remains under its upstream repository license. SkillDesk mirrors the SKILL.md text with pinned commit attribution and never re-licenses upstream content.",
  },
];

export default async function PricingPage() {
  const stats = await getPublicStats();

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader active="pricing" />
      <main>
        <section className="border-b border-line">
          <div className="mx-auto w-full max-w-[1240px] px-5 py-14 sm:px-8 sm:py-20">
            <div className="max-w-3xl">
              <p className="text-sm font-medium text-brand-600">Pricing</p>
              <h1 className="mt-4 text-balance text-4xl font-bold leading-[1.03] tracking-[-0.04em] text-ink sm:text-5xl">
                Start free. Upgrade when your agents depend on it.
              </h1>
              <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-muted">
                Every plan includes the full library of {formatNumber(stats.skills)} reviewed skills, task-type and field filters,
                structured outcome feedback, the playground and routing history. Limits apply per workspace.
              </p>
            </div>
            <div className="mt-10">
              <PricingTable />
            </div>
          </div>
        </section>

        <section className="border-b border-line bg-white">
          <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-sm font-medium text-brand-600">Comparison</p>
              <h2 className="mt-3 text-balance text-3xl font-bold leading-[1.06] tracking-[-0.035em] text-ink sm:text-4xl">
                Same router, same feedback loop, more volume.
              </h2>
              <p className="mt-4 max-w-[48ch] text-sm leading-relaxed text-muted">
                Plans differ in monthly routes, active API keys, fixed per-key rate limits and support. Features are never paywalled behind higher tiers.
              </p>
            </div>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-paper/60 text-[0.7rem] font-bold uppercase tracking-[0.1em] text-muted">
                    <th className="px-4 py-3 font-bold">Included</th>
                    {PLAN_LIST.map((plan) => (
                      <th key={plan.id} className="px-4 py-3 text-right font-bold">{plan.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {([
                    ["Routes per month", (plan) => formatNumber(plan.routesPerMonth)],
                    ["Active API keys", (plan) => String(plan.maxApiKeys)],
                    ["Rate limit (per workspace, shared by keys)", (plan) => `${formatNumber(plan.rateLimitPerMin)}/min`],
                    ["Total API requests / month", (plan) => formatNumber(plan.requestsPerMonth)],
                    ["Full skill library", () => "Yes"],
                    ["Task-type & field filters", () => "Yes"],
                    ["Outcome feedback & intel", () => "Yes"],
                    ["Playground & activity log", () => "Yes"],
                    ["Support", (plan) => plan.support.replace("Community & docs", "Docs").replace("Priority e-mail support & onboarding", "Priority + onboarding").replace("Priority e-mail support", "Priority email")],
                  ] as Array<[string, (plan: (typeof PLAN_LIST)[number]) => string]>).map(([label, value]) => (
                    <tr key={label} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3 font-medium text-ink">{label}</td>
                      {PLAN_LIST.map((plan) => (
                        <td key={plan.id} className="px-4 py-3 text-right text-muted">{value(plan)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="border-b border-line bg-paper">
          <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-sm font-medium text-brand-600">FAQ</p>
              <h2 className="mt-3 text-balance text-3xl font-bold leading-[1.06] tracking-[-0.035em] text-ink sm:text-4xl">
                Questions before you send your first task.
              </h2>
              <p className="mt-4 max-w-[46ch] text-sm leading-relaxed text-muted">
                Something not covered?{" "}
                <a href="mailto:contact@mo-freelancer.ch" className="font-semibold text-ink underline decoration-line-strong underline-offset-4 hover:text-brand-600">
                  contact@mo-freelancer.ch
                </a>
              </p>
            </div>
            <div className="divide-y divide-line rounded-xl border border-line bg-white">
              {FAQ.map((item) => (
                <details key={item.question} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-ink">
                    {item.question}
                    <span className="text-brand-600 transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2.5 max-w-[68ch] text-sm leading-relaxed text-muted">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-ink-950 text-white">
          <div className="mx-auto flex w-full max-w-[1240px] flex-col items-start justify-between gap-8 px-5 py-14 sm:px-8 sm:py-16 lg:flex-row lg:items-end">
            <div>
              <p className="text-sm font-medium text-brand-400">Ready when you are</p>
              <h2 className="mt-3 max-w-2xl text-balance text-3xl font-bold leading-[1.05] tracking-[-0.035em] sm:text-4xl">
                Try the router with 1,000 free routes this month.
              </h2>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link href="/signup" className="btn btn-accent px-5 py-3">
                Create free workspace <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/docs" className="btn btn-dark px-5 py-3">
                Read the docs
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
