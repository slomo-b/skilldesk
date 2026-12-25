export type PlanId = "free" | "starter" | "pro" | "team";

export interface PlanDef {
  id: PlanId;
  name: string;
  priceMonthly: number;
  priceLabel: string;
  tagline: string;
  routesPerMonth: number;
  maxApiKeys: number;
  /** Fixed per-key rate limit (requests/minute) for this plan; not user configurable. */
  rateLimitPerMin: number;
  support: string;
  selfServe: boolean;
  ctaLabel: string;
  features: string[];
}

export const PLANS: Record<PlanId, PlanDef> = {
  free: {
    id: "free",
    name: "Free",
    priceMonthly: 0,
    priceLabel: "CHF 0",
    tagline: "For side projects and first agents.",
    routesPerMonth: 1000,
    maxApiKeys: 3,
    rateLimitPerMin: 60,
    support: "Community & docs",
    selfServe: true,
    ctaLabel: "Start free",
    features: [
      "1,000 skill routes per month",
      "3 API keys · 60 requests/min per key",
      "Full catalog with 900+ reviewed skills",
      "Task-type and field filters",
      "Structured outcome feedback",
      "Playground and routing history",
    ],
  },
  starter: {
    id: "starter",
    name: "Starter",
    priceMonthly: 4,
    priceLabel: "CHF 4",
    tagline: "For side projects and solo agents that need more than a demo.",
    routesPerMonth: 3000,
    maxApiKeys: 5,
    rateLimitPerMin: 120,
    support: "Community & docs",
    selfServe: false,
    ctaLabel: "Request Starter",
    features: [
      "3,000 skill routes per month",
      "5 API keys · 120 requests/min per key",
      "Full catalog with 900+ reviewed skills",
      "Task-type and field filters",
      "Structured outcome feedback",
      "Playground and routing history",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceMonthly: 29,
    priceLabel: "CHF 29",
    tagline: "For production agents and small teams.",
    routesPerMonth: 25000,
    maxApiKeys: 10,
    rateLimitPerMin: 600,
    support: "Priority e-mail support",
    selfServe: false,
    ctaLabel: "Request Pro",
    features: [
      "25,000 skill routes per month",
      "10 API keys · 600 requests/min per key",
      "Everything in Free",
      "Priority e-mail support",
      "Plan activation within one business day",
    ],
  },
  team: {
    id: "team",
    name: "Team",
    priceMonthly: 99,
    priceLabel: "CHF 99",
    tagline: "For high-volume platforms and agencies.",
    routesPerMonth: 100000,
    maxApiKeys: 25,
    rateLimitPerMin: 1500,
    support: "Priority e-mail support & onboarding",
    selfServe: false,
    ctaLabel: "Request Team",
    features: [
      "100,000 skill routes per month",
      "25 API keys · 1,500 requests/min per key",
      "Everything in Pro",
      "Onboarding call for your agent setup",
    ],
  },
};

export const PLAN_LIST: PlanDef[] = [PLANS.free, PLANS.starter, PLANS.pro, PLANS.team];

export function getPlan(planId: string | null | undefined): PlanDef {
  if (planId === "starter" || planId === "pro" || planId === "team") return PLANS[planId];
  return PLANS.free;
}

export function formatLimit(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function contactMailto(plan: PlanDef): string {
  const subject = encodeURIComponent(`SkillDesk ${plan.name} plan`);
  const body = encodeURIComponent(`Hello SkillDesk team,\n\nI would like to activate the ${plan.name} plan (${plan.priceLabel}/month, ${plan.routesPerMonth.toLocaleString("en-US")} routes).\n\nWorkspace:\nExpected monthly routes:\nAgent / use case:\n\nThanks!`);
  return `mailto:contact@mo-freelancer.ch?subject=${subject}&body=${body}`;
}
