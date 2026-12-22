/* Yale MHC capacity model: presentation + explore. Data: R model outputs (data/*.js). Live runs: js/sim.js. */
(function () {
  "use strict";
  var D = window.MHC_DATA, G = window.MHC_GRID, S = window.MHCSim;
  var $ = function (s) { return document.querySelector(s); };
  var pct = function (x, d) { return (100 * x).toFixed(d === undefined ? 1 : d) + "%"; };
  var GUARD = 0.90, REPS = 200;

  var REC = D.recommended;
  var POL = [
    { key: "base", name: "Baseline (status quo proxy)", short: "Baseline (proxy)", color: "#8c8c8c", reserve: 0, group: 0, bw: false },
    { key: "step", name: "Stepped care", short: "Stepped care", color: "#257de0", reserve: 0, group: 0.053, bw: false },
    { key: "safe", name: "Safeguarded (v1 recommendation)", short: "Safeguarded (v1)", color: "#f47230", reserve: 0.15, group: 0.053, bw: true },
    { key: "rec", name: "Recommended (grid search)", short: "Recommended", color: "#00b894", reserve: REC.reserve, group: REC.group_share, bw: !!REC.biweekly }
  ];
  var SENS_NAME = { "Recommended (grid search)": "Recommended" };
  function levers(r, g, bw) {
    var parts = [];
    if (r > 0) parts.push(+(100 * r).toFixed(1) + "% reserve");
    if (g > 0) parts.push(+(100 * g).toFixed(1) + "% group");
    if (bw) parts.push("biweekly (low need)");
    return parts.length ? parts.join(" + ") : "no change (all individual, weekly)";
  }
  var triLabel = function (c) { return c === null ? "Perfect triage" : Math.round(100 * c) + "% routed up"; };
  var near = function (a, b) { return Math.abs(a - b) < 1e-6; };

  /* ===================== PRESENTATION ===================== */
  var slides = Array.prototype.slice.call(document.querySelectorAll(".slide")), cur = 0, rendered = {};
  var dots = $("#dots");
  slides.forEach(function (s, i) { var d = document.createElement("span"); d.title = "Section " + (i + 1); d.onclick = function () { go(i); }; dots.appendChild(d); });
  function fit() {
    var w = $(".stage-wrap"), st = $("#stage");
    var k = Math.min((w.clientWidth - 24) / 1280, (w.clientHeight - 16) / 720);
    st.style.transform = "scale(" + Math.max(k, 0.3) + ")";
  }
  function go(i) {
    cur = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach(function (s, j) { s.classList.toggle("on", j === cur); });
    Array.prototype.forEach.call(dots.children, function (d, j) { d.classList.toggle("on", j === cur); });
    $("#prev").disabled = cur === 0; $("#next").disabled = cur === slides.length - 1;
    if (!rendered[cur]) { rendered[cur] = true; (renderers[cur] || function () {})(); }
  }
  $("#prev").onclick = function () { go(cur - 1); };
  $("#next").onclick = function () { go(cur + 1); };
  document.addEventListener("keydown", function (e) {
    if ($("#present").style.display === "none") return;
    if (e.key === "ArrowRight" || e.key === "PageDown") go(cur + 1);
    if (e.key === "ArrowLeft" || e.key === "PageUp") go(cur - 1);
  });
  window.addEventListener("resize", fit);

  var BANDS = [{ from: 6, to: 7, label: "Midterms" }, { from: 12, to: 12, label: "Break", light: true, dy: 16 }, { from: 13, to: 14, label: "Finals" }];
  var WEEKS = Array.from({ length: 15 }, function (_, i) { return String(i + 1); });
  function waitsOf(name) { return D.waits.filter(function (w) { return w.policy === name; }).sort(function (a, b) { return a.week - b.week; }).map(function (w) { return w.wait_weeks; }); }
  function ex(name, tri) { return D.example.filter(function (r) { return r.policy === name && r.triage === tri; })[0]; }
  function tc(name, c) { return D.triage.filter(function (r) { return r.policy === name && (c === null ? r.conservatism === null : r.conservatism !== null && near(r.conservatism, c)); })[0]; }

  var renderers = [
    function s1() {
      // commitment strip
      var host = $("#s1-strip"), W = 600, cw = W / 15, svg = '<svg viewBox="0 0 ' + W + ' 64" width="100%" height="64">';
      for (var i = 0; i < 15; i++) {
        svg += '<rect x="' + (i * cw + 1) + '" y="6" width="' + (cw - 2) + '" height="26" rx="4" fill="#ece9e1"/>';
        svg += '<text x="' + (i * cw + cw / 2) + '" y="48" text-anchor="middle" font-size="11" fill="#7a766d">' + (i + 1) + "</text>";
      }
      svg += '<rect x="' + (2 * cw + 1) + '" y="6" width="' + (6 * cw - 2) + '" height="26" rx="4" fill="#5a6f94"/>';
      svg += '<text x="' + (5 * cw) + '" y="24" text-anchor="middle" font-size="12.5" fill="#fff">Admitted wk 3 → booked through wk 8</text>';
      svg += '<text x="0" y="62" font-size="10.5" fill="#9a958a">week of semester</text></svg>';
      host.innerHTML = svg;
      var b = waitsOf(POL[0].name);
      Charts.line($("#s1-chart"), { xLabels: WEEKS, series: [{ name: POL[0].short, color: POL[0].color, values: b }], yMin: 0, yMax: 2.5, yStep: 0.5,
        yFmt: function (v) { return v.toFixed(1); }, bands: BANDS, height: 262, xTitle: "Week the student asks for help", yTitle: "Weeks to first session",
        tipTitle: function (i) { return "Asks in week " + (i + 1); } });
      var e = ex(POL[0].name, "Perfect triage");
      $("#s1-take").innerHTML = "Under the baseline, a student asking in week 15 waits <b>" + b[14].toFixed(1) + " weeks</b> for a first session vs. <b>" + b[0].toFixed(1) +
        "</b> in week 1, and <b>" + (100 - e.access_pct_high_need_within_1wk).toFixed(0) + "%</b> of high-need students miss the 1-week target.";
    },
    function s2() {},
    function s3() {
      Charts.line($("#s3-chart"), { xLabels: WEEKS, series: POL.map(function (p) { return { name: p.short, color: p.color, values: waitsOf(p.name) }; }),
        yMin: 0, yMax: 2.5, yStep: 0.5, yFmt: function (v) { return v.toFixed(1); }, bands: BANDS, height: 380, rightLabels: false,
        xTitle: "Week the student asks for help", yTitle: "Weeks to first session", tipTitle: function (i) { return "Asks in week " + (i + 1); } });
      var leg = '<div class="legend">' + POL.map(function (p) { return '<span><i style="background:' + p.color + '"></i>' + p.short + "</span>"; }).join("") + "</div>";
      $("#s3-chart").insertAdjacentHTML("afterbegin", leg);
      s3table(null);
      $("#s3-take").innerHTML = "R's grid search picks the simplest policy that works: <b>" + pct(REC.group_share, 0) + " of clinician hours for group therapy</b> (about " +
        Math.round(REC.group_share * 1000) + " hours, " + Math.round(REC.group_share * 1000 * 6) + " group seats a week)" + (REC.reserve > 0 ? ", " + pct(REC.reserve) + " reserve" : ", no reserve") + (REC.biweekly ? ", biweekly for low need." : ", weekly sessions.");
    },
    function s4() {
      var labels = ["Perfect", "0%", "25%", "50%", "75%", "100%"], cs = [null, 0, 0.25, 0.5, 0.75, 1];
      $("#s4-legend").innerHTML = POL.map(function (p) { return '<span><i style="background:' + p.color + '"></i>' + p.short + "</span>"; }).join("");
      var ser = function (f) { return POL.map(function (p) { return { name: p.short, color: p.color, values: cs.map(function (c) { return 100 * tc(p.name, c)[f]; }) }; }); };
      var common = { xLabels: labels, gapAfter: 0, height: 330, xTitle: "Share of borderline students routed up", tipFmt: function (v) { return v.toFixed(1) + "%"; },
        yFmt: function (v) { return v + "%"; }, tipTitle: function (i) { return i === 0 ? "Perfect triage" : labels[i] + " routed up"; } };
      Charts.line($("#s4-a"), Object.assign({ series: ser("pct_in_time"), yMin: 90, yMax: 100, yStep: 2 }, common));
      Charts.line($("#s4-b"), Object.assign({ series: ser("pct_in_time_high"), yMin: 50, yMax: 100, yStep: 10, refLine: { y: 90, label: "90% guardrail", left: true } }, common));
      var r = function (k) { return ex(POL[k].name, "100% routed up").access_pct_high_need_within_1wk.toFixed(1); }, e5 = ex(POL[3].name, "50% routed up");
      var h = { undertreated: e5.approp_undertreated_borderline, overtreated: e5.approp_overtreated_borderline };
      $("#s4-take").innerHTML = "With every unclear case routed up, high-need access falls to <b>" + r(1) + "%</b> (stepped care), <b>" + r(3) + "%</b> (recommended) and <b>" + r(2) +
        "%</b> (safeguarded), all above the guardrail. Routing half up matches perfect-triage access but misroutes care: about <b>" + Math.round(h.undertreated) +
        "</b> students under-treated and <b>" + Math.round(h.overtreated) + "</b> over-treated per semester.";
    },
    function s5() {
      var rows = [["Weekly arrivals", 0.8], ["Weekly arrivals", 0.9], ["Weekly arrivals", 1], ["Weekly arrivals", 1.1], ["Weekly arrivals", 1.2], ["Course length", 0.75], ["Course length", 1.25]];
      var best = function (f, l, sc) { return D.sens_best.filter(function (b) { return b.factor === f && near(b.level, l) && b.scenario === sc; })[0]; };
      var fx = function (f, l, sc, pol) { return D.sens_fixed.filter(function (b) { return b.factor === f && near(b.level, l) && b.scenario === sc && b.policy === pol; })[0]; };
      var cell = function (b) { var lv = levers(b.reserve, b.group_share, b.biweekly); if (lv.indexOf("no change") === 0) lv = "no change";
        var t = '<span class="chip lever">' + lv + "</span>";
        if (b.pct_in_time < 0.9) t += ' <span class="no">only ' + pct(b.pct_in_time) + " seen in time</span>"; return t; };
      var ck = function (f) { return f ? (f.meets_guardrail ? '<span class="ok">✓' : '<span class="no">✗') + (100 * f.pct_in_time_high).toFixed(0) + "</span>" : ""; };
      var h = "<tr><th>Setting</th><th>Best policy, perfect triage</th><th>Best policy, all unclear routed up</th><th>Recommended: high need ≤1 wk<br>perfect / routed up</th><th>Safeguarded (v1)<br>perfect / routed up</th></tr>";
      rows.forEach(function (rw) {
        var f = rw[0], l = rw[1], bp = best(f, l, "Perfect triage"), bc = best(f, l, "100% routed up");
        var lab = f === "Weekly arrivals" ? (l === 1 ? "<b>Base: 145 arrivals/week</b>" : Math.round(l * 100) + "% arrivals (" + bp.arrivals_per_week + "/week)") : (l < 1 ? "Courses 25% shorter" : "Courses 25% longer");
        h += '<tr class="' + (f === "Weekly arrivals" && l === 1 ? "hl" : "") + '"><td>' + lab + "</td><td>" + cell(bp) + "</td><td>" + cell(bc) + "</td><td>" +
          ck(fx(f, l, "Perfect triage", "Recommended")) + " / " + ck(fx(f, l, "100% routed up", "Recommended")) + "</td><td>" +
          ck(fx(f, l, "Perfect triage", POL[2].name)) + " / " + ck(fx(f, l, "100% routed up", POL[2].name)) + "</td></tr>";
      });
      $("#s5-table").innerHTML = h; $("#s5-table").classList.add("compact");
      var r11 = fx("Weekly arrivals", 1.1, "Perfect triage", "Recommended"), b12 = best("Weekly arrivals", 1.2, "100% routed up");
      $("#s5-take").innerHTML = "The lean base policy breaks at +10% demand (" + pct(r11.pct_in_time_high) + " of high-need students within a week). Reserving 17.5–20% of hours for evaluations restores the guardrail. At +20% with conservative triage, the best split keeps high-need access only by letting overall on-time access fall to <b>" + pct(b12.pct_in_time) + "</b>.";
    },
    function s6() {
      var e = ex(POL[3].name, "Perfect triage"), eu = ex(POL[3].name, "100% routed up");
      var b11 = D.sens_best.filter(function (b) { return b.factor === "Weekly arrivals" && near(b.level, 1.1); });
      var b12 = D.sens_best.filter(function (b) { return b.factor === "Weekly arrivals" && near(b.level, 1.2) && b.scenario === "100% routed up"; })[0];
      $("#s6-cards").innerHTML =
        '<div class="card c1"><h3>Normal demand</h3><div class="when">Around the 2021 level (~145 requests a week)</div><div class="do">Give about <b>' + Math.round(REC.group_share * 100) + "% of clinician hours</b> (~" + Math.round(REC.group_share * 1000) +
        " hours a week) to group therapy for low-need students. Keep weekly sessions; no reserve needed.</div><div class=\"res\">" + e.access_pct_seen_in_time + "% seen within target; " + e.access_pct_high_need_within_1wk +
        "% of high-need students within a week (" + eu.access_pct_high_need_within_1wk + "% if every unclear case is routed up).</div></div>" +
        '<div class="card c2"><h3>Rising demand</h3><div class="when">+10% requests, or courses 25% longer</div><div class="do">Protect <b>17.5–20% of hours for initial evaluations</b> so high-need students are identified and started quickly. Consider biweekly sessions for low-need individual cases.</div><div class="res">Biweekly is a clinical choice: about half of its gain comes from delivering fewer sessions, not just rescheduling.</div></div>' +
        '<div class="card c3"><h3>Demand surge</h3><div class="when">+20% requests</div><div class="do"><b>Re-allocation is no longer enough.</b> Add capacity: clinicians, contracted or community providers.</div><div class="res">With conservative triage, the best split holds the high-need guardrail only with ' + pct(b12.pct_in_time) + " of all students seen in time.</div></div>";
    }
  ];

  function s3table(live) {
    var h = "<tr><th>Policy</th><th class=num>% seen in time</th><th class=num>High need ≤1 wk</th><th class=num>Wait, late sem. (wks)</th><th class=num>Clinician use</th></tr>";
    POL.forEach(function (p) {
      var e = ex(p.name, "Perfect triage"), L = live && live[p.key];
      var lv = function (v, f) { return L ? '<span class="live">live ' + f(v) + "</span>" : ""; };
      h += '<tr class="' + (p.key === "rec" ? "hl" : "") + '"><td><span class="sw" style="background:' + p.color + '"></span><b>' + p.short + '</b><div class="hint" style="margin-left:19px">' + levers(p.reserve, p.group, p.bw) + "</div></td>" +
        '<td class="num">' + e.access_pct_seen_in_time.toFixed(1) + "%" + lv(L && L.pct_in_time, function (v) { return pct(v); }) + "</td>" +
        '<td class="num"><span class="' + (e.access_pct_high_need_within_1wk >= 90 ? "ok" : "no") + '">' + (e.access_pct_high_need_within_1wk >= 90 ? "✓ " : "✗ ") + e.access_pct_high_need_within_1wk.toFixed(1) + "%</span>" + lv(L && L.pct_in_time_high, function (v) { return pct(v); }) + "</td>" +
        '<td class="num">' + e.access_wait_weeks_late.toFixed(2) + lv(L && L.avg_wait_late, function (v) { return v.toFixed(2); }) + "</td>" +
        '<td class="num">' + e.utilization_pct.toFixed(1) + "%" + lv(L && L.utilization, function (v) { return pct(v); }) + "</td></tr>";
    });
    $("#s3-table").innerHTML = h;
  }
  $("#s3-run").onclick = function () {
    var btn = this; btn.disabled = true; $("#s3-status").textContent = "Running 4 policies × 200 semesters in your browser…";
    setTimeout(function () {
      var t0 = performance.now(), p = S.defaultParams(), live = {};
      POL.forEach(function (q) { live[q.key] = S.evaluatePolicy(S.makePolicy(q.name, q.reserve, q.group, q.bw), null, REPS, p); });
      s3table(live);
      $("#s3-status").textContent = "Done in " + ((performance.now() - t0) / 1000).toFixed(1) + " s. Top number: R model. Blue: live browser run (different random draws).";
      btn.disabled = false;
    }, 30);
  };

  /* ===================== EXPLORE ===================== */
  var st = { arr: 145, dur: 1, tri: "perfect", cons: 1, res: REC.reserve, grp: REC.group_share, bw: !!REC.biweekly, stretch: 1.5 };
  var PRESETS = [
    { label: "Base demand", set: { arr: 145, dur: 1, tri: "perfect" } },
    { label: "+10% demand", set: { arr: 160, dur: 1, tri: "perfect" } },
    { label: "+20% demand", set: { arr: 174, dur: 1, tri: "perfect" } },
    { label: "Longer courses (+25%)", set: { arr: 145, dur: 1.25, tri: "perfect" } },
    { label: "Conservative triage", set: { arr: 145, dur: 1, tri: "imperfect", cons: 1 } }
  ];
  PRESETS.forEach(function (ps) {
    var b = document.createElement("button"); b.textContent = ps.label;
    b.onclick = function () { Object.assign(st, ps.set); sync(); run(); }; $("#presets").appendChild(b); ps.btn = b;
  });
  POL.forEach(function (p) {
    var b = document.createElement("button"); b.textContent = p.short;
    b.onclick = function () { st.res = p.reserve; st.grp = p.group; st.bw = p.bw; st.stretch = 1.5; sync(); run(); }; $("#pols").appendChild(b); p.btn = b;
  });
  function bind(id, key, parse) { $(id).addEventListener("input", function () { st[key] = parse(this.value); sync(); schedule(); }); }
  bind("#i-arr", "arr", Number); bind("#i-dur", "dur", Number); bind("#i-cons", "cons", Number); bind("#i-res", "res", Number); bind("#i-grp", "grp", Number);
  function seg(id, fn) { Array.prototype.forEach.call($(id).children, function (b) { b.onclick = function () { fn(b.dataset.v); sync(); run(); }; }); }
  seg("#i-tri", function (v) { st.tri = v; }); seg("#i-bw", function (v) { st.bw = v === "1"; }); seg("#i-bwm", function (v) { st.stretch = Number(v); });

  function conservatism() { return st.tri === "perfect" ? null : st.cons; }
  function params() { var p = S.defaultParams(); p.base_arrivals = st.arr; p.duration_scale = st.dur; p.biweekly_stretch = st.stretch; return p; }

  // R's best policy for the current scenario, if precomputed
  function rBest() {
    var c = conservatism();
    if (st.arr === 145 && near(st.dur, 1)) {
      var b = D.best_by_triage.filter(function (x) { return c === null ? x.conservatism === null : x.conservatism !== null && near(x.conservatism, c); })[0];
      if (b) return { b: b, src: "R grid search, base demand, " + triLabel(c) };
    }
    var f = null, l = null;
    if (near(st.dur, 1) && [116, 130, 160, 174].indexOf(st.arr) >= 0) { f = "Weekly arrivals"; l = { 116: 0.8, 130: 0.9, 160: 1.1, 174: 1.2 }[st.arr]; }
    if (st.arr === 145 && (near(st.dur, 0.75) || near(st.dur, 1.25))) { f = "Course length"; l = st.dur; }
    if (f && (c === null || near(c, 1))) {
      var s = D.sens_best.filter(function (x) { return x.factor === f && near(x.level, l) && x.scenario === triLabel(c); })[0];
      if (s) return { b: s, src: "R sensitivity grid, " + f.toLowerCase() + " ×" + l + ", " + triLabel(c) };
    }
    return null;
  }
  $("#loadbest").onclick = function () { var r = rBest(); if (!r) return; st.res = r.b.reserve; st.grp = r.b.group_share; st.bw = !!r.b.biweekly; st.stretch = 1.5; sync(); run(); };

  // R result for a policy under the current scenario, if precomputed
  function rLookup(res, grp, bw, name) {
    var c = conservatism(), base = st.arr === 145 && near(st.dur, 1);
    if (bw && st.stretch !== 1.5) return null;
    if (base && name) {
      var e = ex(name, triLabel(c));
      if (e) return { in_time: e.access_pct_seen_in_time / 100, high: e.access_pct_high_need_within_1wk / 100, late: e.access_wait_weeks_late, util: e.utilization_pct / 100, src: "R example run (200 semesters)" };
      var t = tc(name, c);
      if (t) return { in_time: t.pct_in_time, high: t.pct_in_time_high, src: "R triage run (100 semesters)" };
    }
    if (base) {
      var C = G.cols, ix = function (k) { return C.indexOf(k); };
      var row = G.rows.filter(function (r) {
        return (c === null ? r[ix("conservatism")] === null : r[ix("conservatism")] !== null && near(r[ix("conservatism")], c)) &&
          near(r[ix("reserve")], res) && near(r[ix("group_share")], grp) && r[ix("biweekly")] === (bw ? 1 : 0);
      })[0];
      if (row) return { in_time: row[ix("pct_in_time")], high: row[ix("pct_in_time_high")], late: row[ix("avg_wait_late")], util: row[ix("utilization")], src: "R policy grid (100 semesters)" };
    }
    if (name) {
      var f = null, l = null;
      if (near(st.dur, 1) && [116, 130, 160, 174].indexOf(st.arr) >= 0) { f = "Weekly arrivals"; l = { 116: 0.8, 130: 0.9, 160: 1.1, 174: 1.2 }[st.arr]; }
      if (st.arr === 145 && (near(st.dur, 0.75) || near(st.dur, 1.25))) { f = "Course length"; l = st.dur; }
      if (f && (c === null || near(c, 1))) {
        var nm = SENS_NAME[name] || name;
        var s = D.sens_fixed.filter(function (x) { return x.factor === f && near(x.level, l) && x.scenario === triLabel(c) && x.policy === nm; })[0];
        if (s) return { in_time: s.pct_in_time, high: s.pct_in_time_high, late: s.avg_wait_late, src: "R sensitivity run (50 semesters)" };
      }
    }
    return null;
  }
  function matchName() {
    var m = POL.filter(function (p) { return near(p.reserve, st.res) && near(p.group, st.grp) && p.bw === st.bw; })[0];
    return m ? m.name : null;
  }

  function sync() {
    $("#i-arr").value = st.arr; $("#v-arr").textContent = st.arr + "/week (" + Math.round(100 * st.arr / 145) + "% of base)";
    $("#i-dur").value = st.dur; $("#v-dur").textContent = Math.round(st.dur * 100) + "% of base";
    $("#i-cons").value = st.cons; $("#v-cons").textContent = Math.round(st.cons * 100) + "%";
    $("#i-res").value = st.res; $("#v-res").textContent = +(st.res * 100).toFixed(1) + "% of hours";
    $("#i-grp").value = st.grp; $("#v-grp").textContent = +(st.grp * 100).toFixed(1) + "% (" + Math.round(st.grp * 1000) + " h, " + Math.floor(st.grp * 1000 * 6) + " seats)";
    $("#row-cons").style.display = st.tri === "perfect" ? "none" : "";
    $("#row-bwmode").style.display = st.bw ? "" : "none";
    Array.prototype.forEach.call($("#i-tri").children, function (b) { b.classList.toggle("on", b.dataset.v === st.tri); });
    Array.prototype.forEach.call($("#i-bw").children, function (b) { b.classList.toggle("on", (b.dataset.v === "1") === st.bw); });
    Array.prototype.forEach.call($("#i-bwm").children, function (b) { b.classList.toggle("on", Number(b.dataset.v) === st.stretch); });
    PRESETS.forEach(function (ps) { var s = ps.set; ps.btn.classList.toggle("on", s.arr === st.arr && near(s.dur, st.dur) && s.tri === st.tri && (s.tri === "perfect" || near(s.cons, st.cons))); });
    var mn = matchName(); POL.forEach(function (p) { p.btn.classList.toggle("on", p.name === mn); });
    var rb = rBest(); $("#loadbest").disabled = !rb;
    $("#loadbest-hint").textContent = rb ? "Available: " + rb.src + " → " + levers(rb.b.reserve, rb.b.group_share, rb.b.biweekly) + "." : "Not precomputed for this scenario. R best policies exist for the presets, base demand at any triage level in 25% steps, and arrivals 116/130/160/174 under perfect or fully conservative triage.";
    $("#scen-desc").innerHTML = "Scenario: <b>" + st.arr + " arrivals/week</b>, course length <b>" + Math.round(st.dur * 100) + "%</b>, <b>" + triLabel(conservatism()) + "</b>. Policy: <b>" + levers(st.res, st.grp, st.bw) +
      "</b>" + (st.bw ? " (" + (st.stretch === 2 ? "same sessions" : "fewer sessions") + ")" : "") + ". Changes are measured against the baseline proxy under the same scenario.";
  }

  var timer = null;
  function schedule() { clearTimeout(timer); timer = setTimeout(run, 250); }
  function run() {
    $("#runstatus").textContent = "running…";
    setTimeout(function () {
      var t0 = performance.now(), p = params(), c = conservatism();
      var mine = S.evaluatePolicy(S.makePolicy("Your policy", st.res, st.grp, st.bw), c, REPS, p);
      var res = POL.map(function (q) { return { q: q, m: S.evaluatePolicy(S.makePolicy(q.name, q.reserve, q.group, q.bw), c, REPS, p) }; });
      draw(mine, res);
      $("#runstatus").textContent = "live · " + REPS + " semesters per policy · " + ((performance.now() - t0) / 1000).toFixed(1) + " s";
    }, 20);
  }
  function delta(v, b, unit, better) {
    var d = v - b, s = unit === "pts" ? (100 * d).toFixed(1) + " pts" : d.toFixed(2) + " wks";
    if (Math.abs(d) < (unit === "pts" ? 0.0005 : 0.005)) return '<span class="flat">same as baseline</span>';
    var good = better === "up" ? d > 0 : d < 0;
    return '<span class="' + (good ? "up" : "down") + '">' + (d > 0 ? "+" : "") + s + " vs. baseline</span>";
  }
  function draw(m, res) {
    var b = res[0].m;
    $("#kpis").innerHTML =
      '<div class="kpi"><div class="lab">A · Seen within target</div><div class="val">' + pct(m.pct_in_time) + '</div><div class="delta">' + delta(m.pct_in_time, b.pct_in_time, "pts", "up") + "</div></div>" +
      '<div class="kpi"><div class="lab">A · High-need students within 1 week</div><div class="val">' + pct(m.pct_in_time_high) + ' <span class="badge ' + (m.pct_in_time_high >= GUARD ? "pass" : "fail") + '">' + (m.pct_in_time_high >= GUARD ? "meets 90% guardrail" : "below 90% guardrail") + '</span></div><div class="delta">' + delta(m.pct_in_time_high, b.pct_in_time_high, "pts", "up") + "</div></div>" +
      '<div class="kpi"><div class="lab">A · Wait for first session, late semester</div><div class="val">' + m.avg_wait_late.toFixed(2) + ' wks</div><div class="delta">' + delta(m.avg_wait_late, b.avg_wait_late, "wks", "down") + "</div></div>" +
      '<div class="kpi"><div class="lab">Clinician hours in use</div><div class="val">' + pct(m.utilization) + '</div><div class="delta"><span class="flat">baseline ' + pct(b.utilization) + "</span></div></div>";
    $("#kpis2").innerHTML =
      '<div class="kpi small"><div class="lab">B · Under-treated (borderline, plan below need) / semester</div><div class="val">' + Math.round(m.undertreated) + "</div></div>" +
      '<div class="kpi small"><div class="lab">B · Over-treated (borderline, plan above need) / semester</div><div class="val">' + Math.round(m.overtreated) + "</div></div>" +
      '<div class="kpi small"><div class="lab">B · Sessions cut by biweekly scheduling</div><div class="val">' + pct(m.pct_sessions_cut) + "</div></div>" +
      '<div class="kpi small"><div class="lab">C · Treatment effectiveness</div><div class="val" style="font-size:16px;color:var(--muted)">Not modeled</div></div>';
    Charts.line($("#ex-chart"), { xLabels: WEEKS, series: [{ name: "Baseline (proxy)", color: "#8c8c8c", values: b.wait_by_week }, { name: "Your policy", color: "#2f4b7c", values: m.wait_by_week }],
      yMin: 0, yMax: Math.max(2.5, Math.ceil(2 * Math.max.apply(null, b.wait_by_week.concat(m.wait_by_week))) / 2), yStep: 0.5, yFmt: function (v) { return v.toFixed(1); },
      bands: BANDS, height: 300, xTitle: "Week the student asks for help", yTitle: "Weeks to first session", tipTitle: function (i) { return "Asks in week " + (i + 1); } });
    $("#ex-chart").insertAdjacentHTML("afterbegin", '<div class="legend"><span><i style="background:#8c8c8c"></i>Baseline (proxy)</span><span><i style="background:#2f4b7c"></i>Your policy</span></div>');
    // comparison table
    var rows = [{ name: "Your policy", short: "Your policy", color: "#2f4b7c", reserve: st.res, group: st.grp, bw: st.bw, m: m, rn: matchName() }]
      .concat(res.map(function (r) { return { name: r.q.name, short: r.q.short, color: r.q.color, reserve: r.q.reserve, group: r.q.group, bw: r.q.bw, m: r.m, rn: r.q.name }; }));
    var h = "<tr><th>Policy</th><th class=num>Seen in time</th><th class=num>High need ≤1 wk</th><th class=num>Late wait (wks)</th><th class=num>Use</th><th class=num>Under / over-treated</th><th>R result (seen · high need)</th></tr>";
    rows.forEach(function (r) {
      var R = rLookup(r.reserve, r.group, r.bw, r.rn), mm = r.m;
      h += "<tr><td><span class=sw style='background:" + r.color + "'></span><b>" + r.short + "</b><div class=hint style='margin-left:19px'>" + levers(r.reserve, r.group, r.bw) + "</div></td>" +
        "<td class=num>" + pct(mm.pct_in_time) + "</td><td class=num><span class='" + (mm.pct_in_time_high >= GUARD ? "ok" : "no") + "'>" + (mm.pct_in_time_high >= GUARD ? "✓ " : "✗ ") + pct(mm.pct_in_time_high) + "</span></td>" +
        "<td class=num>" + mm.avg_wait_late.toFixed(2) + "</td><td class=num>" + pct(mm.utilization, 0) + "</td><td class=num>" + Math.round(mm.undertreated) + " / " + Math.round(mm.overtreated) + "</td>" +
        "<td>" + (R ? '<span class="badge r">R</span> ' + pct(R.in_time) + " · " + pct(R.high) + ' <span class="hint">' + R.src + "</span>" : '<span class="badge na">live only</span>') + "</td></tr>";
    });
    $("#cmp").innerHTML = h;
    // R cross-check
    var R = rLookup(st.res, st.grp, st.bw, matchName());
    $("#rcheck-lead").textContent = R ? "The R model has a saved result for this exact scenario and policy. Differences come only from different random draws." :
      "This combination was not precomputed in R. The numbers above come from the browser port of the R model, which matches R within about 2 points where both exist (see Validation).";
    $("#rcheck").innerHTML = R ? '<table class="t"><tr><th></th><th class=num>Seen in time</th><th class=num>High need ≤1 wk</th><th class=num>Late wait</th></tr>' +
      "<tr><td><span class='badge r'>R</span> " + R.src + "</td><td class=num>" + pct(R.in_time) + "</td><td class=num>" + pct(R.high) + "</td><td class=num>" + (R.late !== undefined ? R.late.toFixed(2) : "–") + "</td></tr>" +
      "<tr><td><span class='badge na'>Live</span> browser, " + REPS + " semesters</td><td class=num>" + pct(m.pct_in_time) + "</td><td class=num>" + pct(m.pct_in_time_high) + "</td><td class=num>" + m.avg_wait_late.toFixed(2) + "</td></tr></table>" : "";
  }

  // assumptions & sources
  var TYPE = {
    "weeks": ["Verified data", "verified"], "target_high / target_other": ["Verified data + team choice", "verified"],
    "clinician_hours": ["Calibration proxy", "proxy"], "base_arrivals": ["Calibration proxy", "proxy"],
    "weeks_high / weeks_std / weeks_low_ind / weeks_group": ["Calibration proxy", "proxy"], "group_size": ["Assumption (proposal range)", "assump"]
  };
  var linkify = function (s) { return String(s || "").replace(/\((https?:\/\/[^)\s]+)\)/g, '(<a href="$1" target="_blank" rel="noopener">link</a>)'); };
  var ph = "<tr><th>Input</th><th>Value</th><th>Type</th><th>Source</th><th>How it is used</th></tr>";
  D.params.forEach(function (r) {
    var t = TYPE[r.input] || ["Assumption", "assump"];
    ph += "<tr><td><b>" + r.input + "</b></td><td>" + r.value + " <span class=hint>" + (r.unit || "") + "</span></td><td class=src-type><span class='badge st-" + t[1] + "'>" + t[0] + "</span></td><td>" + linkify(r.source) + "</td><td>" + linkify(r["how it is used"]) + "</td></tr>";
  });
  $("#params").innerHTML = ph;

  // validation
  var V = D.validation, agree = 0, maxIn = 0, maxHi = 0;
  V.forEach(function (v) { if ((v.r_high >= 90) === (v.js_high >= 90)) agree++; maxIn = Math.max(maxIn, Math.abs(v.r_in_time - v.js_in_time)); maxHi = Math.max(maxHi, Math.abs(v.r_high - v.js_high)); });
  $("#val-lead").innerHTML = "The browser simulation reimplements model.R line by line; only the random-number generator differs. Across <b>" + V.length + "</b> scenario–policy pairs (base demand plus +10%, +20% and longer courses), the largest gap is <b>" +
    maxIn.toFixed(1) + " points</b> for students seen in time and <b>" + maxHi.toFixed(1) + " points</b> for high-need access, within Monte Carlo error. The guardrail verdict (above or below 90%) agrees in <b>" + agree + " of " + V.length + "</b> cases.";
  var vh = "<tr><th>Case</th><th>Policy</th><th>Triage</th><th class=num>Seen in time R / JS</th><th class=num>High need R / JS</th><th class=num>Late wait R / JS</th></tr>";
  V.forEach(function (v) { vh += "<tr><td>" + v.case + "</td><td>" + v.policy + "</td><td>" + v.triage + "</td><td class=num>" + v.r_in_time + " / " + v.js_in_time + "</td><td class=num>" + v.r_high + " / " + v.js_high + "</td><td class=num>" + v.r_wait_late + " / " + v.js_wait_late + "</td></tr>"; });
  $("#val").innerHTML = vh;

  /* ===================== MODES ===================== */
  var exploreStarted = false;
  function mode(m) {
    $("#present").style.display = m === "present" ? "flex" : "none";
    $("#explore").style.display = m === "explore" ? "block" : "none";
    $("#m-present").classList.toggle("on", m === "present"); $("#m-explore").classList.toggle("on", m === "explore");
    if (m === "present") { fit(); } else if (!exploreStarted) { exploreStarted = true; sync(); run(); }
    history.replaceState(null, "", m === "explore" ? "#explore" : "#present");
  }
  $("#m-present").onclick = function () { mode("present"); };
  $("#m-explore").onclick = function () { mode("explore"); };
  mode(location.hash === "#explore" ? "explore" : "present");
  go(0);
})();
