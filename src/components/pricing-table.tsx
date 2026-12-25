import Link from "next/link";
import { Check } from "lucide-react";

import { PLAN_LIST, contactMailto, formatLimit } from "@/lib/plans";

export function PricingTable({ showFootnote = true }: { showFootnote?: boolean }) {
  return (
    <div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PLAN_LIST.map((plan) => {
          const featured = plan.id === "free";
          return (
            <article
              key={plan.id}
              className={
                featured
                  ? "relative flex flex-col rounded-2xl bg-ink-950 p-6 text-white shadow-[0_24px_60px_-30px_rgba(20,22,25,0.6)] sm:p-7"
                  : "relative flex flex-col rounded-2xl border border-line bg-white p-6 sm:p-7"
              }
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className={`text-lg font-bold tracking-[-0.02em] ${featured ? "text-white" : "text-ink"}`}>{plan.name}</h3>
                <span
                  className={
                    featured
                      ? "rounded-md bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white"
                      : "rounded-md border border-line bg-paper px-2 py-0.5 text-xs font-medium text-muted"
                  }
                >
                  {plan.selfServe ? "Available now" : "On request"}
                </span>
              </div>
              <p className={`mt-2 min-h-[2.6rem] text-sm leading-relaxed ${featured ? "text-white/60" : "text-muted"}`}>{plan.tagline}</p>
              <div className="mt-5 flex items-baseline gap-1.5">
                <span className={`text-4xl font-bold tracking-[-0.04em] ${featured ? "text-white" : "text-ink"}`}>{plan.priceLabel}</span>
                <span className={`text-sm ${featured ? "text-white/65" : "text-muted"}`}>/ month</span>
              </div>
              <p className={`mt-1.5 text-xs ${featured ? "text-white/65" : "text-muted"}`}>excl. VAT · {formatLimit(plan.routesPerMonth)} routes / month</p>
              <ul className="mt-6 flex-1 space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className={`flex items-start gap-2.5 text-sm leading-relaxed ${featured ? "text-white/80" : "text-[#3d4249]"}`}>
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${featured ? "text-brand-400" : "text-brand-600"}`} />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-7">
                {plan.selfServe ? (
                  <Link href="/signup" className="btn btn-accent w-full">
                    {plan.ctaLabel}
                  </Link>
                ) : (
                  <a href={contactMailto(plan)} className={`btn w-full ${featured ? "btn-dark" : "btn-secondary"}`}>
                    {plan.ctaLabel}
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {showFootnote && (
        <p className="mt-4 text-xs leading-relaxed text-muted">
          Free activates instantly. Pro and Team are activated manually after a short email exchange; no card is charged on this site.
          Limits are enforced per workspace and reset on the first day of each UTC month.
        </p>
      )}
    </div>
  );
}
