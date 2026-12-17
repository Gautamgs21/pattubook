// Usage Score, 300-900. Change the numbers here to tune it.
const RULES = { start: 750, min: 300, max: 900, monthlyReward: 30, rupeesPerPoint: 10, highShare: 0.5, sharePenalty: 20, maxDrop: 60 };

function monthDelta(cats) {
  const total = Object.values(cats).reduce((s, v) => s + v, 0);
  if (!total) return 0;                                   // no spending: score unchanged
  const snack = (cats.Tea || 0) + (cats.Snacks || 0);
  const d = RULES.monthlyReward - Math.floor(snack / RULES.rupeesPerPoint) - (snack / total > RULES.highShare ? RULES.sharePenalty : 0);
  return Math.max(-RULES.maxDrop, d);
}
const clamp = (n) => Math.min(RULES.max, Math.max(RULES.min, n));
module.exports = { RULES, monthDelta, clamp };
