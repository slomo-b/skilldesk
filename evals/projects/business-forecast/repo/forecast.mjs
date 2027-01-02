export function buildForecast({ arr, churn, expansion, newBookings }) {
  // BUG: ignores expansion/churn in NRR and returns the same number for every scenario
  const nrr = 1;
  return { commit: arr + newBookings, best: arr + newBookings, worst: arr + newBookings, nrr };
}
