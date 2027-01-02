export const DESIGN_TOKENS = {
  primary: "#1f2937",
  accent: "#f97316",
  background: "#fafaf9",
  foreground: "#111827",
  font: "Manrope, sans-serif",
};

export function buildDeck(data) {
  const quarters = data.quarters ?? [];
  const revenue = data.revenue ?? [];
  const churn = data.churn ?? [];
  const lastRevenue = revenue[revenue.length - 1] ?? 0;
  const lastChurn = churn[churn.length - 1] ?? 0;
  return [
    { kind: "title", title: "Quarterly Business Review", subtitle: "Revenue and retention review", tokens: DESIGN_TOKENS },
    {
      kind: "chart",
      title: "Revenue trend",
      tokens: DESIGN_TOKENS,
      chart: { type: "line", data: { labels: quarters, datasets: [{ label: "Revenue", data: revenue }] } },
    },
    {
      kind: "metrics",
      title: "Key metrics",
      tokens: DESIGN_TOKENS,
      metrics: [
        { label: "Latest revenue", value: lastRevenue },
        { label: "Latest churn", value: `${lastChurn}%` },
      ],
    },
    { kind: "summary", title: "Next steps", tokens: DESIGN_TOKENS, content: "Priorities for the next quarter" },
  ];
}
