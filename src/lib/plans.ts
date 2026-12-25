export type PlanId = "free" | "starter" | "pro" | "team";

export interface PlanDef {
  id: PlanId;
  name: string;
  priceMonthly: number;
  priceLabel: string;
  tagline: string;
  routesPerMonth: number;
  maxApiKeys: number;
  /** Fixed workspace rate limit (requests/minute), shared by all keys and endpoints. */
  rateLimitPerMin: number;
  /** Fixed total API requests per month across all endpoints (routes + reads + search + feedback). */
  requestsPerMonth: number;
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
    rateLimitPerMin: 20,
    requestsPerMonth: 3000,
    support: "Community & docs",
    selfServe: true,
    ctaLabel: "Start free",
    features: [
      "1,000 skill routes per month",
      "3 API keys · 20 requests/min workspace · 3,000 API requests/month",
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
    requestsPerMonth: 15000,
    support: "Community & docs",
    selfServe: false,
    ctaLabel: "Request Starter",
    features: [
      "3,000 skill routes per month",
      "5 API keys · 120 requests/min workspace · 15,000 API requests/month",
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
    requestsPerMonth: 150000,
    support: "Priority e-mail support",
    selfServe: false,
    ctaLabel: "Request Pro",
    features: [
      "25,000 skill routes per month",
      "10 API keys · 600 requests/min workspace · 150,000 API requests/month",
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
    requestsPerMonth: 600000,
    support: "Priority e-mail support & onboarding",
    selfServe: false,
    ctaLabel: "Request Team",
    features: [
      "100,000 skill routes per month",
      "25 API keys · 1,500 requests/min workspace · 600,000 API requests/month",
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
