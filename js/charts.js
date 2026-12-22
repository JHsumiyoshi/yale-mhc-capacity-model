/* Small SVG chart helpers (no libraries). Line charts with a hover crosshair and tooltip. */
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, attrs) {
    var t = el("text", Object.assign({ x: x, y: y }, attrs || {}), parent);
    t.textContent = s; return t;
  }
  function tooltip(host) {
    var tip = host.querySelector(".tip");
    if (!tip) { tip = document.createElement("div"); tip.className = "tip"; host.appendChild(tip); }
    return tip;
  }

  /* opts: { xLabels:[], series:[{name,color,values,dash}], yMin, yMax, yStep, yFmt, xTitle, yTitle,
             bands:[{from,to,label}], refLine:{y,label}, gapAfter: index (draw a separator after this x),
             pointOnly: [seriesIndex... treat first x as standalone point], height, fontScale } */
  function line(host, opts) {
    host.innerHTML = "";
    host.classList.add("chart");
    var W = host.clientWidth || 800, H = opts.height || Math.max(260, Math.round(W * 0.5));
    var fs = opts.fontScale || 1;
    var m = { l: 56 * fs, r: (opts.rightLabels ? 190 : 18) * fs, t: 18 * fs, b: 50 * fs };
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: "100%", height: H, role: "img" }, host);
    if (opts.ariaLabel) svg.setAttribute("aria-label", opts.ariaLabel);
    var n = opts.xLabels.length, pw = W - m.l - m.r, ph = H - m.t - m.b;
    var xs = function (i) {
      if (opts.gapAfter === undefined) return m.l + (n === 1 ? pw / 2 : i * pw / (n - 1));
      var slots = n + 0.6, pos = i <= opts.gapAfter ? i : i + 0.6;
      return m.l + pos * pw / (slots - 1);
    };
    var ys = function (v) { return m.t + ph - (v - opts.yMin) / (opts.yMax - opts.yMin) * ph; };
    var g = el("g", {}, svg);
    (opts.bands || []).forEach(function (b) {
      var x0 = xs(b.from) - pw / (n - 1) / 2, x1 = xs(b.to) + pw / (n - 1) / 2;
      el("rect", { x: x0, y: m.t, width: x1 - x0, height: ph, fill: b.light ? "#f4f2ec" : "#ece9e1" }, g);
      txt(g, (x0 + x1) / 2, m.t + 14 * fs + (b.dy || 0), b.label, { "text-anchor": "middle", "font-size": 11 * fs, fill: "#7a766d" });
    });
    for (var v = opts.yMin; v <= opts.yMax + 1e-9; v += opts.yStep) {
      el("line", { x1: m.l, x2: W - m.r, y1: ys(v), y2: ys(v), stroke: "#e4e1d9", "stroke-width": 1 }, g);
      txt(g, m.l - 8, ys(v) + 4 * fs, opts.yFmt ? opts.yFmt(v) : v, { "text-anchor": "end", "font-size": 12 * fs, fill: "#6b675f" });
    }
    if (opts.gapAfter !== undefined) {
      var gx = (xs(opts.gapAfter) + xs(opts.gapAfter + 1)) / 2;
      el("line", { x1: gx, x2: gx, y1: m.t, y2: m.t + ph, stroke: "#cfcabe", "stroke-dasharray": "3 4" }, g);
    }
    opts.xLabels.forEach(function (lab, i) {
      txt(g, xs(i), m.t + ph + 20 * fs, lab, { "text-anchor": "middle", "font-size": 12 * fs, fill: "#6b675f" });
    });
    if (opts.xTitle) txt(g, m.l + pw / 2, H - 8 * fs, opts.xTitle, { "text-anchor": "middle", "font-size": 12.5 * fs, fill: "#4a4740" });
    if (opts.yTitle) { var yt = txt(g, 0, 0, opts.yTitle, { "text-anchor": "middle", "font-size": 12.5 * fs, fill: "#4a4740" });
      yt.setAttribute("transform", "translate(" + 14 * fs + "," + (m.t + ph / 2) + ") rotate(-90)"); }
    if (opts.refLine) {
      el("line", { x1: m.l, x2: W - m.r, y1: ys(opts.refLine.y), y2: ys(opts.refLine.y), stroke: "#9a958a", "stroke-dasharray": "6 5", "stroke-width": 1.3 }, g);
      if (opts.refLine.left) txt(g, (opts.gapAfter !== undefined ? xs(opts.gapAfter + 1) : m.l) + 4, ys(opts.refLine.y) + 15 * fs, opts.refLine.label, { "font-size": 11 * fs, fill: "#7a766d" });
      else txt(g, W - m.r - 4, ys(opts.refLine.y) - 6, opts.refLine.label, { "text-anchor": "end", "font-size": 11 * fs, fill: "#7a766d" });
    }
    var start = opts.gapAfter !== undefined ? opts.gapAfter + 1 : 0;
    opts.series.forEach(function (s) {
      var d = "";
      for (var i = start; i < n; i++) if (s.values[i] !== null && !isNaN(s.values[i])) d += (d ? "L" : "M") + xs(i) + "," + ys(s.values[i]);
      el("path", { d: d, fill: "none", stroke: s.color, "stroke-width": 2.6 * fs, "stroke-linejoin": "round", "stroke-dasharray": s.dash || "" }, g);
      for (i = 0; i < n; i++) if (s.values[i] !== null && !isNaN(s.values[i])) {
        var standalone = opts.gapAfter !== undefined && i <= opts.gapAfter;
        if (standalone) el("rect", { x: xs(i) - 6 * fs, y: ys(s.values[i]) - 6 * fs, width: 12 * fs, height: 12 * fs,
          transform: "rotate(45 " + xs(i) + " " + ys(s.values[i]) + ")", fill: s.color, stroke: "#fff", "stroke-width": 1.5 }, g);
        else el("circle", { cx: xs(i), cy: ys(s.values[i]), r: 3.6 * fs, fill: s.color, stroke: "#fff", "stroke-width": 1.5 }, g);
      }
    });
    if (opts.rightLabels) {     // direct labels at line ends, nudged apart
      var ends = opts.series.map(function (s) { return { s: s, y: ys(s.values[n - 1]) }; }).sort(function (a, b) { return a.y - b.y; });
      for (var k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 16 * fs) ends[k].y = ends[k - 1].y + 16 * fs;
      ends.forEach(function (e) {
        el("rect", { x: W - m.r + 10, y: e.y - 5 * fs, width: 10 * fs, height: 10 * fs, rx: 2, fill: e.s.color }, g);
        txt(g, W - m.r + 10 + 15 * fs, e.y + 4 * fs, e.s.name, { "font-size": 12 * fs, fill: "#3a3833" });
      });
    }
    // hover layer
    var cross = el("line", { y1: m.t, y2: m.t + ph, stroke: "#8a857a", "stroke-width": 1, opacity: 0 }, svg);
    var tip = tooltip(host);
    var hit = el("rect", { x: m.l - 10, y: m.t, width: pw + 20, height: ph, fill: "transparent" }, svg);
    hit.addEventListener("mousemove", function (ev) {
      var r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * W / r.width, best = 0, bd = 1e9;
      for (var i = 0; i < n; i++) { var dd = Math.abs(xs(i) - x); if (dd < bd) { bd = dd; best = i; } }
      cross.setAttribute("x1", xs(best)); cross.setAttribute("x2", xs(best)); cross.setAttribute("opacity", 1);
      var rows = opts.series.map(function (s) {
        var val = s.values[best]; return '<div><i style="background:' + s.color + '"></i>' + s.name + ": <b>" +
          (val === null || isNaN(val) ? "n/a" : (opts.tipFmt ? opts.tipFmt(val) : val.toFixed(2))) + "</b></div>";
      }).join("");
      tip.innerHTML = '<div class="tip-h">' + (opts.tipTitle ? opts.tipTitle(best) : opts.xLabels[best]) + "</div>" + rows;
      tip.style.opacity = 1;
      var px = xs(best) * r.width / W, left = px + 14;
      if (left + 240 > r.width) left = px - 254;
      tip.style.left = left + "px"; tip.style.top = (m.t * r.height / H + 4) + "px";
    });
    hit.addEventListener("mouseleave", function () { cross.setAttribute("opacity", 0); tip.style.opacity = 0; });
    return svg;
  }

  root.Charts = { line: line };
})(this);
