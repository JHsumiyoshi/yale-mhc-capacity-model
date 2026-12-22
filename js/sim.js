/* =====================================================================
   Browser port of model.R (Yale MHC capacity simulation).
   Same logic, same inputs, same metrics. Only the random-number generator
   differs (R uses Mersenne Twister; this uses a seeded mulberry32), so single
   runs differ but averages over many semesters match R within Monte Carlo error.
   See validation.json for the side-by-side check.
   ===================================================================== */
(function (root) {
  "use strict";

  function defaultParams() {
    return {
      weeks: 15, runoff_weeks: 3, base_arrivals: 145,
      week_mult: [0.8, 0.8, 1, 1, 1, 1, 1.4, 1.4, 1.1, 1.1, 1.1, 1.1, 0.6, 1.4, 1.4],
      p_high: 0.10, p_std: 0.45, p_low: 0.45, p_borderline: 0.20,
      clinician_hours: 1000, intake_hours: 1,
      weeks_high: 9, weeks_std: 6, weeks_low_ind: 5, weeks_group: 5, duration_scale: 1,
      biweekly_stretch: 1.5, group_size: 6, group_accept: 0.6,
      init_booked_hours: 650, init_booked_span: 6,
      target_high: 1, target_other: 3
    };
  }

  function makePolicy(name, reserve, group_share, biweekly) {
    return { name: name, reserve: reserve || 0, group_share: group_share || 0, biweekly: !!biweekly };
  }

  // seeded uniform RNG
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rpois(lambda, rnd) {             // Knuth; fine for lambda < 700
    if (lambda <= 0) return 0;
    var L = Math.exp(-lambda), k = 0, p = 1;
    do { k++; p *= rnd(); } while (p > L);
    return k - 1;
  }
  function roundHalfEven(x) {               // R's round()
    var f = Math.floor(x), d = x - f;
    if (Math.abs(d - 0.5) < 1e-9) return (f % 2 === 0) ? f : f + 1;
    return Math.round(x);
  }

  // conservatism: null = perfect triage; 0..1 = share of borderline routed up
  function simulate(policy, conservatism, p, seed) {
    var rnd = mulberry32(seed * 7919 + 17);
    var W = p.weeks + p.runoff_weeks, H = p.clinician_hours;
    var gh = policy.group_share * H;
    var t, i, k;

    // arrivals
    var arrival = [];
    for (t = 1; t <= W; t++) {
      var lam = t <= p.weeks ? p.base_arrivals * p.week_mult[t - 1] : 0;
      var n = rpois(lam, rnd);
      for (k = 0; k < n; k++) arrival.push(t);
    }
    var N = arrival.length;
    var len = function (x) { return Math.max(1, roundHalfEven(x * p.duration_scale)); };
    var lenHigh = len(p.weeks_high), lenStd = len(p.weeks_std), lenLowInd = len(p.weeks_low_ind), lenGroup = len(p.weeks_group);
    var half = p.p_borderline / 2;

    var trueTier = new Array(N), tier = new Array(N), border = new Array(N), path = new Array(N);
    var indHours = new Float64Array(N), indLen = new Int32Array(N), prio = new Array(N);
    var sessPlanned = new Float64Array(N), sessFull = new Float64Array(N);
    var u = new Float64Array(N), up = new Float64Array(N), acc = new Float64Array(N);
    for (i = 0; i < N; i++) u[i] = rnd();
    for (i = 0; i < N; i++) up[i] = rnd();
    for (i = 0; i < N; i++) acc[i] = rnd();

    for (i = 0; i < N; i++) {
      var tt = u[i] < p.p_high ? "High" : (u[i] < p.p_high + p.p_std ? "Std" : "Low");
      var b = (u[i] >= p.p_high && u[i] < p.p_high + half) ||
              (u[i] >= p.p_high + p.p_std && u[i] < p.p_high + p.p_std + half);
      var tr = tt;
      if (conservatism !== null && b) tr = up[i] < conservatism ? "Std" : "Low";
      trueTier[i] = tt; border[i] = b; tier[i] = tr;
      path[i] = (tr === "Low" && gh > 0 && acc[i] < p.group_accept) ? "Group" : "Ind";
      var base = tr === "High" ? lenHigh : (tr === "Std" ? lenStd : lenLowInd);
      var weekly = (tr !== "Low") || !policy.biweekly;
      indHours[i] = weekly ? 1 : 0.5;
      indLen[i] = weekly ? base : Math.ceil(base * p.biweekly_stretch - 1e-9);
      sessPlanned[i] = path[i] === "Group" ? lenGroup : indHours[i] * indLen[i];
      sessFull[i] = path[i] === "Group" ? lenGroup : base;
      prio[i] = tr === "High";
    }

    var intakeWk = new Int32Array(N).fill(-1), startWk = new Int32Array(N).fill(-1);
    var ongoingCap = H * (1 - policy.reserve) - gh;
    var seats = Math.floor(gh * p.group_size);
    var actH = [], actE = [];
    for (k = 1; k <= p.init_booked_span; k++) { actH.push(p.init_booked_hours / p.init_booked_span); actE.push(k); }
    var grpE = [], util = [];
    var intakeQ = [], indQ = [], grpQ = [], ai = 0;

    for (t = 1; t <= W; t++) {
      var nh = [], ne = [];
      for (k = 0; k < actE.length; k++) if (actE[k] >= t) { nh.push(actH[k]); ne.push(actE[k]); }
      actH = nh; actE = ne;
      grpE = grpE.filter(function (e) { return e >= t; });
      while (ai < N && arrival[ai] === t) intakeQ.push(ai++);

      var booked = 0; for (k = 0; k < actH.length; k++) booked += actH[k];
      var used = booked + gh;

      // 1) individual starts
      indQ.sort(function (a, c) {
        if (prio[a] !== prio[c]) return prio[a] ? -1 : 1;
        if (intakeWk[a] !== intakeWk[c]) return intakeWk[a] - intakeWk[c];
        return arrival[a] - arrival[c];
      });
      var left = Math.min(H - used, ongoingCap - booked), s = 0;
      while (s < indQ.length) {
        var j = indQ[s];
        if (indHours[j] > left + 1e-9) break;
        s++; left -= indHours[j]; startWk[j] = t;
        actH.push(indHours[j]); actE.push(t + indLen[j] - 1); used += indHours[j];
      }
      if (s > 0) indQ = indQ.slice(s);

      // 2) group starts
      grpQ.sort(function (a, c) { return (intakeWk[a] - intakeWk[c]) || (arrival[a] - arrival[c]); });
      var ng = Math.min(grpQ.length, Math.max(seats - grpE.length, 0));
      for (k = 0; k < ng; k++) { startWk[grpQ[k]] = t; grpE.push(t + lenGroup - 1); }
      if (ng > 0) grpQ = grpQ.slice(ng);

      // 3) evaluations
      var cap = Math.floor((H - used) / p.intake_hours + 1e-9);
      var nInt = Math.min(intakeQ.length, Math.max(cap, 0));
      var done = intakeQ.slice(0, nInt); intakeQ = intakeQ.slice(nInt);
      for (k = 0; k < done.length; k++) {
        intakeWk[done[k]] = t;
        if (path[done[k]] === "Ind") indQ.push(done[k]); else grpQ.push(done[k]);
      }
      used += nInt * p.intake_hours;
      util.push(Math.min(used, H) / H);
    }
    return { N: N, arrival: arrival, trueTier: trueTier, tier: tier, border: border, path: path,
             intakeWk: intakeWk, startWk: startWk, sessPlanned: sessPlanned, sessFull: sessFull,
             util: util.slice(0, p.weeks), p: p };
  }

  function metrics(sim) {
    var p = sim.p, horizon = p.weeks + p.runoff_weeks;
    var n = 0, inT = 0, hiN = 0, hiIn = 0, waitSum = 0, eN = 0, eS = 0, lN = 0, lS = 0, intS = 0;
    var under = 0, over = 0, sP = 0, sF = 0;
    var wk = new Float64Array(p.weeks + 1), wkN = new Float64Array(p.weeks + 1);
    for (var i = 0; i < sim.N; i++) {
      var a = sim.arrival[i]; if (a > p.weeks) continue;
      n++;
      var st = sim.startWk[i], started = st >= 0;
      var w = started ? st - a : horizon + 1 - a;
      var target = sim.tier[i] === "High" ? p.target_high : p.target_other;
      var ok = started && (st - a) <= target;
      if (ok) inT++;
      if (sim.tier[i] === "High") { hiN++; if (ok) hiIn++; }
      waitSum += w; wk[a] += w; wkN[a]++;
      if (a <= 4) { eN++; eS += w; }
      if (a >= 12) { lN++; lS += w; }
      intS += sim.intakeWk[i] >= 0 ? sim.intakeWk[i] - a : horizon + 1 - a;
      if (sim.border[i] && sim.trueTier[i] === "Std" && sim.tier[i] === "Low") under++;
      if (sim.border[i] && sim.trueTier[i] === "Low" && sim.tier[i] === "Std") over++;
      sP += sim.sessPlanned[i]; sF += sim.sessFull[i];
    }
    var u = 0; for (var k = 0; k < sim.util.length; k++) u += sim.util[k];
    var byWeek = []; for (k = 1; k <= p.weeks; k++) byWeek.push(wkN[k] ? wk[k] / wkN[k] : NaN);
    return {
      students: n, pct_in_time: inT / n, pct_in_time_high: hiN ? hiIn / hiN : NaN,
      avg_wait: waitSum / n, avg_wait_early: eS / eN, avg_wait_late: lS / lN, avg_intake_wait: intS / n,
      undertreated: under, overtreated: over, pct_sessions_cut: 1 - sP / sF,
      utilization: u / sim.util.length, wait_by_week: byWeek
    };
  }

  function evaluatePolicy(policy, conservatism, reps, p) {
    var acc = null, wk = null;
    for (var r = 1; r <= reps; r++) {
      var m = metrics(simulate(policy, conservatism, p, r));
      if (!acc) { acc = {}; for (var key in m) if (key !== "wait_by_week") acc[key] = 0; wk = new Array(p.weeks).fill(0); }
      for (key in acc) acc[key] += m[key];
      for (var k = 0; k < p.weeks; k++) wk[k] += m.wait_by_week[k];
    }
    for (key in acc) acc[key] /= reps;
    acc.wait_by_week = wk.map(function (x) { return x / reps; });
    return acc;
  }

  var api = { defaultParams: defaultParams, makePolicy: makePolicy, simulate: simulate,
              metrics: metrics, evaluatePolicy: evaluatePolicy };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.MHCSim = api;
})(this);
