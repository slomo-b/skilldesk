export function buildForecast({ arr, churn, expansion, newBookings }) {
  const nrr = 1 + expansion - churn;
  const base = arr * nrr + newBookings;
  const commit = Math.round(base * 100) / 100;
  const best = Math.round((arr * (1 + expansion * 1.1) - arr * churn * 0.8 + newBookings * 1.2) * 100) / 100;
  const worst = Math.round((arr * (1 + expansion * 0.5) - arr * churn * 1.2 + newBookings * 0.5) * 100) / 100;
  return { commit, best, worst, nrr: Math.round(nrr * 100) / 100 };
}
