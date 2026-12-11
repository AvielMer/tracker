// Price plans for a visit whose price depends on how long it has been since
// the last one (asked for as: "a barber — normally 50 ₪ once a month; if I
// go again sooner he has less work, so I pay less; if I wait longer my hair
// is longer, so I pay more"). The user wanted to try every way of working
// it out, so there are four plans and the sheet shows all of them side by
// side; the button's "plan" is only the one marked as yours.
//
// Pure (no DOM, no storage) so it can be tested in node.
//
// Config on an event (ask "price"):
//   "price": { "unit": "₪", "base": 50, "days": 30, "plan": "growth",
//              "fixed": 25, "min": 15, "max": 75,
//              "steps": [{ "from": 0, "price": 30 }, { "from": 10, "price": 40 }] }
// base = the normal price after the usual gap ("days"). Everything after
// "plan" is optional; missing values are worked out from base (below).

export const PLANS = ['growth', 'proportional', 'capped', 'steps'];

// Names and one-line explanations of the price plans (pricing.js).
// (English texts = translation keys, see i18n.js.)
export const PLAN_TEXT = {
  growth: ['Base + growth', 'A fixed part plus a part that grows with the days'],
  proportional: ['In step with the days', 'Grows in step with the days, small minimum'],
  capped: ['Cheaper early, never more', 'Like base + growth, but never above the normal price'],
  steps: ['Price steps', 'Your own price levels by days'],
};

const round = (v) => Math.round(v);

// Fills in the optional values. WHY derived from base: a new user types one
// price and one gap and every plan already gives sensible numbers.
export function priceSettings(p) {
  const base = p.base;
  const fixed = p.fixed ?? round(base / 2);
  return {
    unit: p.unit,
    base,
    days: p.days,
    plan: PLANS.includes(p.plan) ? p.plan : 'growth',
    fixed: Math.min(fixed, base),
    min: p.min ?? round(base * 0.3),
    max: Math.max(p.max ?? round(base * 1.5), base),
    steps: (p.steps?.length ? p.steps : [
      { from: 0, price: round(base * 0.6) },
      { from: round(p.days / 3), price: round(base * 0.8) },
      { from: round(p.days * 2 / 3), price: base },
      { from: round(p.days * 7 / 6), price: round(base * 1.2) },
    ]).slice().sort((a, b) => a.from - b.from),
  };
}

// The price of one plan for a visit `days` after the last one.
export function planPrice(p, plan, days) {
  const s = priceSettings(p);
  const share = Math.max(0, days) / s.days; // 1 = the usual gap
  switch (plan) {
    // A fixed part for the visit itself + a part that grows with the days,
    // up to a top limit.
    case 'growth': return round(Math.min(s.max, s.fixed + (s.base - s.fixed) * share));
    // The price grows in step with the days; only a small minimum.
    case 'proportional': return round(Math.max(s.min, s.base * share));
    // Like growth, but never more than the normal price.
    case 'capped': return round(Math.min(s.base, s.fixed + (s.base - s.fixed) * share));
    // Price levels: the last step whose "from" day has been reached.
    case 'steps': {
      let price = s.steps[0].price;
      for (const st of s.steps) if (days >= st.from) price = st.price;
      return price;
    }
    default: return s.base;
  }
}

// Whole calendar days between two "YYYY-MM-DD" dates (local days, so a
// visit late in the evening and one the next morning are 1 day apart).
export function daysBetween(fromDate, toDate) {
  const ms = (d) => { const [Y, M, D] = d.split('-').map(Number); return Date.UTC(Y, M - 1, D); };
  return Math.round((ms(toDate) - ms(fromDate)) / 86400000);
}

// "0: 30, 10: 40, 20: 50" ⇄ steps. Returns null if the text doesn't read.
export function parseSteps(text) {
  const parts = String(text || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  const steps = [];
  for (const part of parts) {
    const m = part.match(/^(\d+)\s*[:=→-]+\s*(\d+(?:[.,]\d+)?)$/);
    if (!m) return null;
    steps.push({ from: Number(m[1]), price: Number(m[2].replace(',', '.')) });
  }
  return steps.length ? steps.sort((a, b) => a.from - b.from) : null;
}
export const stepsToText = (steps) => (steps || []).map((s) => `${s.from}: ${s.price}`).join(', ');

// Checks a "price" object; returns an error text or null.
export function checkPrice(p) {
  const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const nonNeg = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!p || typeof p !== 'object' || typeof p.unit !== 'string' || !pos(p.base)
      || !(Number.isInteger(p.days) && p.days >= 1 && p.days <= 365)
      || ('plan' in p && !PLANS.includes(p.plan))
      || ('fixed' in p && !nonNeg(p.fixed)) || ('min' in p && !nonNeg(p.min)) || ('max' in p && !pos(p.max))
      || ('steps' in p && !(Array.isArray(p.steps) && p.steps.length && p.steps.length <= 20
        && p.steps.every((s) => s && Number.isInteger(s.from) && s.from >= 0 && nonNeg(s.price))
        && new Set(p.steps.map((s) => s.from)).size === p.steps.length))) {
    return `"price" must look like { "unit": "₪", "base": 50, "days": 30, "plan": "growth" } — plan: ${PLANS.join(' / ')}; optional "fixed", "min", "max", "steps": [{ "from": 0, "price": 30 }]`;
  }
  return null;
}
