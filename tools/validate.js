// Validates the browser simulation (js/sim.js) against the R model's saved outputs.
const S = require("../js/sim.js"), fs = require("fs");
const ex = JSON.parse(fs.readFileSync("data/example_results.json")), rec = JSON.parse(fs.readFileSync("data/recommended_policy.json"))[0];
const sens = JSON.parse(fs.readFileSync("data/sensitivity_fixed_policies.json"));
const pol = {
  "Baseline (status quo proxy)": S.makePolicy("Baseline (status quo proxy)", 0, 0, false),
  "Stepped care": S.makePolicy("Stepped care", 0, 0.053, false),
  "Safeguarded (v1 recommendation)": S.makePolicy("Safeguarded (v1 recommendation)", 0.15, 0.053, true),
  "Recommended (grid search)": S.makePolicy("Recommended (grid search)", rec.reserve, rec.group_share, rec.biweekly),
  "Recommended": S.makePolicy("Recommended", rec.reserve, rec.group_share, rec.biweekly)
};
const cOf = s => s === "Perfect triage" ? null : Number(s.split("%")[0]) / 100;
const out = [];
for (const r of ex) {
  const m = S.evaluatePolicy(pol[r.policy], cOf(r.triage), 200, S.defaultParams());
  out.push({ case: "Base demand", policy: r.policy, triage: r.triage,
    r_in_time: r.access_pct_seen_in_time, js_in_time: +(100 * m.pct_in_time).toFixed(1),
    r_high: r.access_pct_high_need_within_1wk, js_high: +(100 * m.pct_in_time_high).toFixed(1),
    r_wait_late: r.access_wait_weeks_late, js_wait_late: +m.avg_wait_late.toFixed(2),
    r_util: r.utilization_pct, js_util: +(100 * m.utilization).toFixed(1) });
}
for (const r of sens.filter(s => (s.level === 1.2 || s.level === 1.1 || s.level === 1.25) && s.policy !== "Stepped care")) {
  const p = S.defaultParams();
  if (r.factor === "Weekly arrivals") p.base_arrivals = Math.round(145 * r.level); else p.duration_scale = r.level;
  const m = S.evaluatePolicy(pol[r.policy], cOf(r.scenario), 200, p);
  out.push({ case: `${r.factor} x${r.level}`, policy: r.policy, triage: r.scenario,
    r_in_time: +(100 * r.pct_in_time).toFixed(1), js_in_time: +(100 * m.pct_in_time).toFixed(1),
    r_high: +(100 * r.pct_in_time_high).toFixed(1), js_high: +(100 * m.pct_in_time_high).toFixed(1),
    r_wait_late: +r.avg_wait_late.toFixed(2), js_wait_late: +m.avg_wait_late.toFixed(2), r_util: null, js_util: null });
}
fs.writeFileSync("data/validation.json", JSON.stringify(out));
let maxIn = 0, maxHi = 0;
for (const o of out) { maxIn = Math.max(maxIn, Math.abs(o.r_in_time - o.js_in_time)); maxHi = Math.max(maxHi, Math.abs(o.r_high - o.js_high)); }
console.table(out.map(o => ({ case: o.case, policy: o.policy.slice(0, 18), triage: o.triage, R_in: o.r_in_time, JS_in: o.js_in_time, R_hi: o.r_high, JS_hi: o.js_high, R_late: o.r_wait_late, JS_late: o.js_wait_late })));
console.log("max |diff| in-time:", maxIn.toFixed(2), " high-need:", maxHi.toFixed(2));
