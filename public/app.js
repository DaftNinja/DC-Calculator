"use strict";

const CURRENCIES = {
  GBP: { code: "GBP", symbol: "£", rateFromGbp: 1.0, locale: "en-GB", unitLabel: "M" },
  EUR: { code: "EUR", symbol: "€", rateFromGbp: 1.18, locale: "de-DE", unitLabel: "M" },
  INR: { code: "INR", symbol: "₹", rateFromGbp: 106.0, locale: "en-IN", unitLabel: "M" },
  JPY: { code: "JPY", symbol: "¥", rateFromGbp: 195.0, locale: "ja-JP", unitLabel: "M" }
};

function getActiveCurrency() {
  const el = typeof byId === "function" ? byId("currencySelect") : document.getElementById("currencySelect");
  const code = el && CURRENCIES[el.value] ? el.value : "GBP";
  return CURRENCIES[code];
}

function fxVal(gbpMillions) {
  const c = getActiveCurrency();
  return (Number(gbpMillions) || 0) * c.rateFromGbp;
}

function fmtCurM(gbpMillions, decimals) {
  const c = getActiveCurrency();
  const val = isFinite(gbpMillions) ? fxVal(gbpMillions) : 0;
  const d = typeof decimals === "number" ? decimals : (Math.abs(val) >= 1000 ? 0 : 1);
  const sign = val < 0 ? "-" : "";
  const absFormatted = Math.abs(val).toLocaleString(c.locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  return sign + c.symbol + absFormatted + c.unitLabel;
}

function fmtCurUnit(gbpVal, decimals, suffix) {
  const c = getActiveCurrency();
  const val = (Number(gbpVal) || 0) * c.rateFromGbp;
  const d = typeof decimals === "number" ? decimals : 2;
  const sign = val < 0 ? "-" : "";
  const formatted = Math.abs(val).toLocaleString(c.locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  return sign + c.symbol + formatted + (suffix || "");
}


const DEFAULTS = {
  grdMw: 2.5,
  halls: 4,
  costPerMw: 14.67,
  rentPerMw: 112.5,
  lockNoi: false,
  targetNoi: 12.0,
  landWeeks: 26,
  landPct: 20,
  shellWeeks: 40,
  shellPct: 45,
  ofciWeeks: 38,
  ofciPct: 35,
  ltc: 0,
  debtRate: 0.0,
  rfsAccelWeeks: 8,
  perTranche: 2,
  trancheMonths: 3,
  viewYears: 5,
  holdYears: 20,
  hurdle: 8,
  residualOn: false,
  residualCap: 5.5
};

let phaseBudgets = {
  land: DEFAULTS.landPct,
  shell: DEFAULTS.shellPct,
  ofci: DEFAULTS.ofciPct
};

function byId(id) {
  return document.getElementById(id);
}

function setText(id, text) {
  const el = byId(id);
  if (el) el.textContent = text;
}

function rebalanceBudgets(changed) {
  const landEl = byId("landPct");
  const shellEl = byId("shellPct");
  const ofciEl = byId("ofciPct");
  if (!landEl || !shellEl || !ofciEl) return;

  let land = +landEl.value || 0;
  let shell = +shellEl.value || 0;
  let ofci = +ofciEl.value || 0;

  if (changed === "land") {
    land = Math.max(0, Math.min(100, land));
    const rem = 100 - land;
    const prevRem = phaseBudgets.shell + phaseBudgets.ofci;
    if (prevRem <= 0) {
      shell = Math.round(rem * 0.56);
      ofci = rem - shell;
    } else {
      shell = Math.round((phaseBudgets.shell / prevRem) * rem);
      ofci = rem - shell;
    }
  } else if (changed === "shell") {
    land = Math.max(0, Math.min(100, land));
    shell = Math.max(0, Math.min(100 - land, shell));
    ofci = 100 - land - shell;
  } else if (changed === "ofci") {
    land = Math.max(0, Math.min(100, land));
    ofci = Math.max(0, Math.min(100 - land, ofci));
    shell = 100 - land - ofci;
  }

  phaseBudgets = { land: land, shell: shell, ofci: ofci };
  landEl.value = land;
  shellEl.value = shell;
  ofciEl.value = ofci;
}

function computeTimedIRR(timedCfs) {
  const valid = timedCfs.filter(function(pair) { return isFinite(pair[1]) && Math.abs(pair[1]) > 1e-9; });
  if (valid.length < 2) return NaN;
  const hasNeg = valid.some(function(pair) { return pair[1] < 0; });
  const hasPos = valid.some(function(pair) { return pair[1] > 0; });
  if (!hasNeg || !hasPos) return NaN;

  function npvAt(r) {
    return valid.reduce(function(acc, pair) { return acc + pair[1] / Math.pow(1 + r, pair[0]); }, 0);
  }
  let lo = -0.5;
  let hi = 3.0;
  if (npvAt(lo) < 0 || npvAt(hi) > 0) return NaN;

  for (let i = 0; i < 120; i++) {
    const mid = (lo + hi) / 2;
    if (npvAt(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function cumulative(cf) {
  const out = [];
  let run = 0;
  for (let i = 0; i < cf.length; i++) {
    run += cf[i];
    out.push(+run.toFixed(2));
  }
  return out;
}

function isNarrow() {
  return typeof window !== "undefined" && window.innerWidth <= 640;
}

// Legend and tick sizes for the cash flow chart, re-applied when the screen size changes
function applyCashChartSizing(chart) {
  const narrow = isNarrow();
  const o = chart.options;
  o.plugins.legend.position = narrow ? "bottom" : "top";
  o.plugins.legend.labels.boxWidth = narrow ? 10 : 14;
  o.plugins.legend.labels.font = { size: narrow ? 10 : 12 };
  o.scales.x.ticks.font = { size: narrow ? 10 : 12 };
  o.scales.y.ticks.font = { size: narrow ? 10 : 12 };
  o.scales.y.ticks.maxTicksLimit = narrow ? 6 : 11;
}

function applyBridgeSizing(chart) {
  const narrow = isNarrow();
  chart.options.scales.x.ticks.font = { size: narrow ? 9 : 12 };
  chart.options.scales.x.ticks.maxRotation = narrow ? 50 : 0;
  chart.options.scales.x.ticks.minRotation = narrow ? 50 : 0;
  chart.options.scales.y.ticks.font = { size: narrow ? 10 : 12 };
  chart.$labelFont = narrow ? "bold 9px sans-serif" : "bold 11px sans-serif";
}

// Dashed vertical line at each RFS tranche, labelled with the running total of
// halls and MW live. Labels that would overlap drop to the next row.
const rfsMarksPlugin = {
  id: "rfsMarks",
  afterDatasetsDraw(chart) {
    const marks = chart.$rfsMarks || [];
    const area = chart.chartArea;
    const x = chart.scales && chart.scales.x;
    if (!marks.length || !area || !x) return;
    const narrow = isNarrow();
    const ctx = chart.ctx;
    const rowH = narrow ? 15 : 18;
    const rowEnds = [];
    ctx.save();
    ctx.font = (narrow ? "600 9px " : "600 11px ") + "Inter, system-ui, sans-serif";
    const visible = marks
      .map(function(m) { return Object.assign({ px: x.getPixelForValue(m.month) }, m); })
      .filter(function(m) { return isFinite(m.px) && m.px >= area.left - 1 && m.px <= area.right + 1; });
    // Lines first, so no dash runs across a label
    visible.forEach(function(m) {
      ctx.strokeStyle = m.color;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(m.px, area.top);
      ctx.lineTo(m.px, area.bottom);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    visible.forEach(function(m) {
      const w = ctx.measureText(m.label).width + 10;
      const lx = Math.min(Math.max(m.px - w / 2, area.left), area.right - w);
      let row = 0;
      while (rowEnds[row] !== undefined && rowEnds[row] > lx - 4) row++;
      rowEnds[row] = lx + w;
      const ly = area.top + 4 + row * rowH;
      ctx.fillStyle = "rgba(2, 37, 57, 0.92)";
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(lx, ly, w, rowH - 3, 6); else ctx.rect(lx, ly, w, rowH - 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#d1fae5";
      ctx.textBaseline = "middle";
      ctx.fillText(m.label, lx + 5, ly + (rowH - 3) / 2 + 0.5);
    });
    ctx.restore();
  }
};

let cashChart = null;
let irrBridgeChart = null;

function initChart() {
  const canvas = byId("cashChart") || document.querySelector("canvas");
  if (!canvas || typeof Chart === "undefined") return;
  if (!canvas.parentElement || canvas.parentElement.clientHeight === 0) {
    canvas.style.height = "300px";
  }
  if (cashChart && typeof cashChart.destroy === "function") {
    cashChart.destroy();
  }
  const ctx = canvas.getContext("2d");
  cashChart = new Chart(ctx, {
    type: "line",
    plugins: [rfsMarksPlugin],
    data: {
      labels: [],
      datasets: [
        { label: "Baseline (All Halls at Last RFS)", data: [], borderColor: "#38bdf8", backgroundColor: "rgba(56,189,248,0.12)", tension: 0, borderWidth: 2.5 },
        { label: "Phased RFS", data: [], borderColor: "#34d399", tension: 0, borderWidth: 2.5 },
        { label: "Phased + Earlier RFS", data: [], borderColor: "#fbbf24", tension: 0, borderWidth: 2.5 },
        { label: "12-Mo Grid Delay", data: [], borderColor: "#f87171", tension: 0, borderWidth: 2.5, borderDash: [6, 4] }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      elements: { point: { radius: 0, hoverRadius: 4, hitRadius: 8 } },
      onResize: function(chart) { applyCashChartSizing(chart); },
      plugins: {
        legend: { labels: { color: "#cbd5e1", boxWidth: 14 } },
        tooltip: {
          callbacks: {
            title: function(items) {
              const m = items && items.length ? items[0].dataIndex : 0;
              return "Month " + m + " (Yr " + (m / 12).toFixed(2) + ")";
            },
            label: function(ctx) {
              const c = getActiveCurrency();
              const y = ctx.parsed && ctx.parsed.y;
              if (y === null || y === undefined) return ctx.dataset.label;
              const d = Math.abs(y) >= 1000 ? 0 : 1;
              const sign = y < 0 ? "-" : "";
              return ctx.dataset.label + ": " + sign + c.symbol + Math.abs(y).toLocaleString(c.locale, { minimumFractionDigits: d, maximumFractionDigits: d }) + c.unitLabel;
            }
          }
        }
      },
      scales: {
        x: {
          ticks: {
            color: "#c3cedd",
            autoSkip: false,
            maxRotation: 0,
            callback: function(v, i) { return i % 12 === 0 ? "Yr " + i / 12 : ""; }
          },
          grid: {
            color: function(ctx) { return ctx.index % 12 === 0 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0)"; }
          }
        },
        y: {
          ticks: {
            color: "#c3cedd",
            callback: function(v) { const c = getActiveCurrency(); return c.symbol + Number(v).toLocaleString(c.locale, { maximumFractionDigits: 0 }) + c.unitLabel; }
          },
          grid: { color: "rgba(255,255,255,0.10)" }
        }
      }
    }
  });
}

function sizeChartsForScreen() {
  if (cashChart) { applyCashChartSizing(cashChart); cashChart.update("none"); }
  if (irrBridgeChart) { applyBridgeSizing(irrBridgeChart); irrBridgeChart.update("none"); }
}

function numVal(id, fallback) {
  const el = byId(id);
  return el ? +el.value : fallback;
}

// ---------------------------------------------------------------------------
// Operate-and-hold model (DCA-Calc): monthly equity cash flows, no sale.
// Capex is spent evenly within each phase by its budget share; debt funds the
// LTC share of each draw and charges interest monthly during the build; from the
// final RFS the loan amortises (level monthly payments) to zero by the end of
// the hold. Halls go live in tranches (p.perTranche halls every p.trancheMonths
// months from the first RFS) and earn 100% of their rent from their RFS date.
// Phased: each tranche earns from its own RFS. Not phased (baseline): every
// hall is switched on together at the last tranche date. OFCI spend follows the
// tranches in both cases: each tranche's share of the OFCI budget (by hall
// count) is spent evenly over the OFCI weeks before the date it is ready, so
// the baseline carries the cost of finished halls that sit empty.
// Only if switched on, a residual (book) value is counted in the last month.
// ---------------------------------------------------------------------------
function holdScenario(p, o) {
  const ofciW = Math.max(4, p.ofciW - (o.accelWeeks || 0));
  const landEnd = p.landW / 52;
  const shellStart = landEnd + (o.gridDelayWeeks || 0) / 52;
  const shellEnd = shellStart + p.shellW / 52;
  const firstRfs = shellEnd + ofciW / 52;
  const n = Math.max(1, Math.round(p.halls));
  const per = Math.max(1, Math.min(n, Math.round(p.perTranche)));
  const tranches = Math.ceil(n / per);
  const gapYrs = Math.max(0, p.trancheMonths) / 12;
  const ofciEnd = firstRfs + (tranches - 1) * gapYrs;   // last RFS
  const phases = [
    { s: 0, e: landEnd, capex: p.totalCapex * p.landR },
    { s: shellStart, e: shellEnd, capex: p.totalCapex * p.shellR }
  ];
  for (let k = 0; k < tranches; k++) {
    const hallsInTranche = Math.min(per, n - k * per);
    const ready = firstRfs + k * gapYrs;
    phases.push({ s: ready - ofciW / 52, e: ready, capex: p.totalCapex * p.ofciR * (hallsInTranche / n) });
  }
  const rfs = [];
  for (let k = 0; k < n; k++) rfs.push(o.phased ? firstRfs + Math.floor(k / per) * gapYrs : ofciEnd);

  function leasedShare(t) {
    let live = 0;
    for (let k = 0; k < n; k++) if (t >= rfs[k] - 1e-9) live += 1;
    return live / n;
  }

  const years = Math.max(1, Math.round(p.holdYears));
  const steps = years * 12;
  const dt = 1 / 12;
  const annual = new Array(years).fill(0);
  const flows = [];
  const cumMonthly = [0];
  let drawn = 0;
  let payment = null;
  const mRate = p.debtRate / 12;
  let cum = 0;
  let payback = null;
  for (let i = 0; i < steps; i++) {
    const t0 = i * dt;
    const t1 = t0 + dt;
    let spend = 0;
    phases.forEach(function(ph) {
      const len = ph.e - ph.s;
      if (len <= 0) {
        if (ph.s >= t0 && ph.s < t1) spend += ph.capex;
        return;
      }
      const ov = Math.max(0, Math.min(t1, ph.e) - Math.max(t0, ph.s));
      spend += ph.capex * (ov / len);
    });
    let debtService = drawn * mRate;               // interest only while building
    if (t0 >= ofciEnd - 1e-9 && drawn > 1e-9) {
      if (payment === null) {
        const left = steps - i;
        payment = mRate > 0 ? (drawn * mRate) / (1 - Math.pow(1 + mRate, -left)) : drawn / left;
      }
      const principal = Math.min(drawn, payment - drawn * mRate);
      debtService = drawn * mRate + principal;
      drawn -= principal;
    }
    drawn += spend * p.ltc;
    const noi = p.stabNoi * leasedShare((t0 + t1) / 2) * dt;
    let cf = -spend * (1 - p.ltc) - debtService + noi;
    if (i === steps - 1) {
      const residual = p.residualOn && p.residualCap > 0 ? (p.stabNoi * leasedShare(t1)) / p.residualCap : 0;
      cf += residual - drawn;                     // any balance left (hold ends during build) is cleared
      drawn = 0;
    }
    flows.push([t1, cf]);
    annual[Math.floor(i / 12)] += cf;
    const prev = cum;
    cum += cf;
    cumMonthly.push(cum);
    if (cum >= 0 && prev < 0) payback = t1;     // last time cumulative cash turns positive
    if (cum < 0) payback = null;
  }
  const rfsSchedule = [];
  if (o.phased) {
    for (let k = 0; k < tranches; k++) rfsSchedule.push({ t: firstRfs + k * gapYrs, halls: Math.min(n, (k + 1) * per) });
  } else {
    rfsSchedule.push({ t: ofciEnd, halls: n });
  }
  return { irr: computeTimedIRR(flows) * 100, annual: annual, cumMonthly: cumMonthly, payback: payback, firstRfs: firstRfs, finalRfs: ofciEnd, tranches: tranches, rfsSchedule: rfsSchedule };
}

function initIrrBridgeChart() {
  const canvas = byId("irrBridgeChart");
  if (!canvas || typeof Chart === "undefined") return;
  if (irrBridgeChart && typeof irrBridgeChart.destroy === "function") irrBridgeChart.destroy();

  const hurdlePlugin = {
    id: "bridgeHurdle",
    afterDatasetsDraw(chart) {
      const { ctx, chartArea, scales } = chart;
      if (!chartArea || !scales.y) return;
      const hurdle = isFinite(chart.$hurdle) ? chart.$hurdle : 8;
      const y = scales.y.getPixelForValue(hurdle);
      if (!isFinite(y) || y < chartArea.top || y > chartArea.bottom) return;
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ef4444";
      ctx.beginPath();
      ctx.moveTo(chartArea.left, y);
      ctx.lineTo(chartArea.right, y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (isNarrow()) { ctx.restore(); return; }
      ctx.fillStyle = "#fca5a5";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(hurdle.toFixed(1) + "% hurdle", chartArea.right - 4, y - 5);
      ctx.restore();
    }
  };

  const labelPlugin = {
    id: "bridgeLabels",
    afterDatasetsDraw(chart) {
      const meta = chart.getDatasetMeta(0);
      const info = chart.$bridgeInfo || [];
      const ctx = chart.ctx;
      ctx.save();
      ctx.font = chart.$labelFont || "bold 11px sans-serif";
      ctx.textAlign = "center";
      meta.data.forEach(function(bar, idx) {
        const it = info[idx];
        if (!it || !bar) return;
        const props = bar.getProps(["x", "y", "base"], true);
        const top = Math.min(props.y, props.base);
        ctx.fillStyle = it.color;
        ctx.fillText(it.text, props.x, top - 6);
      });
      ctx.restore();
    }
  };

  irrBridgeChart = new Chart(canvas.getContext("2d"), {
    type: "bar",
    data: {
      labels: ["Baseline", "+ Phased RFS", "+ Earlier RFS", "Upside case", "Grid delay"],
      datasets: [{ label: "Hold IRR", data: [], backgroundColor: [], borderRadius: 4, borderSkipped: false, maxBarThickness: 64 }]
    },
    plugins: [hurdlePlugin, labelPlugin],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 18 } },
      onResize: function(chart) { applyBridgeSizing(chart); },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function(ctx) {
              const it = (ctx.chart.$bridgeInfo || [])[ctx.dataIndex];
              return it ? it.tooltip : "";
            }
          }
        }
      },
      scales: {
        x: { ticks: { color: "#c3cedd" }, grid: { display: false } },
        y: {
          ticks: { color: "#c3cedd", callback: function(v) { return v + "%"; } },
          grid: { color: "rgba(255,255,255,0.10)" }
        }
      }
    }
  });
}

function updateIrrBridge(r) {
  const base = r.base, phased = r.phased, early = r.early, upside = r.early, delay = r.delay;
  const hurdle = r.hurdle;
  if (!irrBridgeChart) initIrrBridgeChart();
  if (!irrBridgeChart) return;

  function fin(v) { return isFinite(v) ? v : null; }
  function pct(v) { return isFinite(v) ? v.toFixed(1) + "%" : "N/A"; }
  function bps(d) { return (d >= 0 ? "+" : "") + Math.round(d * 100).toLocaleString("en-GB") + " bps"; }
  function payback(res) { return res.payback === null ? " · no payback within hold" : " · payback yr " + res.payback.toFixed(1); }

  const steps = [base.irr, phased.irr, early.irr];
  const data = [];
  const colors = [];
  const info = [];

  data.push(fin(base.irr) === null ? null : [Math.min(0, base.irr), base.irr]);
  colors.push("#38bdf8");
  info.push({ text: pct(base.irr), color: "#e2e8f0", tooltip: "All halls switched on at the last RFS date: " + pct(base.irr) + payback(base) });

  const stepNotes = [
    r.perTranche + " halls go live every " + r.trancheMonths + " months",
    "OFCI to first RFS shortened by " + r.savedWeeks + " wks, so every tranche goes live sooner"
  ];
  const stepRes = [phased, early];
  for (let k = 1; k <= 2; k++) {
    const a = steps[k - 1];
    const b = steps[k];
    if (!isFinite(a) || !isFinite(b)) {
      data.push(null); colors.push("#64748b"); info.push(null);
      continue;
    }
    const d = b - a;
    data.push([Math.min(a, b), Math.max(a, b)]);
    colors.push(d >= 0 ? "rgba(52,211,153,0.75)" : "rgba(248,113,113,0.75)");
    info.push({ text: bps(d), color: d >= 0 ? "#6ee7b7" : "#fca5a5", tooltip: stepNotes[k - 1] + ": " + bps(d) + " → " + pct(b) + payback(stepRes[k - 1]) });
  }

  data.push(fin(upside.irr) === null ? null : [Math.min(0, upside.irr), upside.irr]);
  colors.push("#34d399");
  info.push({ text: pct(upside.irr), color: "#6ee7b7", tooltip: "Upside case (all levers): " + pct(upside.irr) + payback(upside) });

  data.push(fin(delay.irr) === null ? null : [Math.min(0, delay.irr), delay.irr]);
  colors.push("rgba(248,113,113,0.8)");
  info.push({ text: pct(delay.irr), color: "#fca5a5", tooltip: "Baseline with 12-month grid delay before Shell & Core: " + pct(delay.irr) + payback(delay) });

  irrBridgeChart.data.datasets[0].data = data;
  irrBridgeChart.data.datasets[0].backgroundColor = colors;
  irrBridgeChart.$bridgeInfo = info;
  irrBridgeChart.$hurdle = hurdle;
  const vals = [base.irr, phased.irr, early.irr, delay.irr].filter(isFinite);
  const hi = vals.length ? Math.max.apply(null, vals.concat([hurdle])) : hurdle + 4;
  const lo = vals.length ? Math.min.apply(null, vals.concat([0])) : 0;
  const stepSize = hi > 20 ? 5 : 2;
  irrBridgeChart.options.scales.y.max = Math.ceil((hi + stepSize) / stepSize) * stepSize;
  irrBridgeChart.options.scales.y.min = Math.floor(lo / stepSize) * stepSize;
  irrBridgeChart.update("none");

  setText("msIrrBase", pct(base.irr));
  const msBase = byId("msIrrBase");
  if (msBase) msBase.className = isFinite(base.irr) && base.irr >= hurdle ? "pos" : "neg";
  setText("msIrrUpside", pct(upside.irr));
  const msUp = byId("msIrrUpside");
  if (msUp) msUp.className = isFinite(upside.irr) && upside.irr >= hurdle ? "pos" : "neg";

  const uplift = isFinite(base.irr) && isFinite(upside.irr) ? " (" + bps(upside.irr - base.irr) + ")" : "";
  setText("irrBridgeNote", hurdle.toFixed(1) + "% hurdle · " + r.holdYears + "-yr hold · Baseline " + pct(base.irr) + " → Upside " + pct(upside.irr) + uplift);
}

function update() {
  const activeCur = getActiveCurrency();
  document.querySelectorAll("[data-gbp-template]").forEach(function(el) {
    const tpl = el.getAttribute("data-gbp-template");
    if (!tpl) return;
    el.textContent = tpl
      .replace(/£462M/g, activeCur.symbol + Math.round(462 * activeCur.rateFromGbp).toLocaleString(activeCur.locale) + "M")
      .replace(/£/g, activeCur.symbol);
  });

  const grdMw = numVal("grdMw", DEFAULTS.grdMw);
  const halls = numVal("halls", DEFAULTS.halls);
  const costPerMw = numVal("costPerMw", DEFAULTS.costPerMw);
  const ltcPct = numVal("ltc", DEFAULTS.ltc);
  const debtRatePct = numVal("debtRate", DEFAULTS.debtRate);

  const landWeeks = numVal("landWeeks", DEFAULTS.landWeeks);
  const shellWeeks = numVal("shellWeeks", DEFAULTS.shellWeeks);
  const ofciWeeks = numVal("ofciWeeks", DEFAULTS.ofciWeeks);

  const landRatio = phaseBudgets.land / 100;
  const shellRatio = phaseBudgets.shell / 100;
  const ofciRatio = phaseBudgets.ofci / 100;

  const totalMw = halls * grdMw;
  const totalCapex = totalMw * costPerMw;
  const totalDebt = totalCapex * (ltcPct / 100);
  const totalEquity = totalCapex - totalDebt;
  const debtRate = debtRatePct / 100;

  // Stabilized NOI can either be derived from Capacity x Rent (Auto) or locked to a target £M/yr
  // (when locked, implied Net Rent per kW/mo is back-solved so MW, Rent, and NOI stay consistent).
  const lockEl = byId("lockNoi");
  const rentEl = byId("rentPerMw");
  const targetEl = byId("targetNoi");
  const isNoiLocked = !!(lockEl && lockEl.checked);

  let rentPerMw = rentEl ? +rentEl.value : DEFAULTS.rentPerMw;
  let stabilizedNoi;

  const targetWrap = byId("targetNoiWrap");
  const modeComment = byId("noiModeComment");
  if (targetWrap) targetWrap.style.display = isNoiLocked ? "block" : "none";

  if (isNoiLocked) {
    stabilizedNoi = targetEl ? +targetEl.value : DEFAULTS.targetNoi;
    rentPerMw = totalMw > 0 ? stabilizedNoi / (totalMw * 0.012) : 0;
    if (rentEl) rentEl.disabled = true;
    setText("valTargetNoi", fmtCurM(stabilizedNoi, 1) + "/yr");
    if (modeComment) {
      modeComment.textContent = "Target NOI locked at " + fmtCurM(stabilizedNoi, 1) + "/yr; implied Net Rent is back-solved to " + fmtCurUnit(rentPerMw, 2, "/kW/mo") + ".";
    }
  } else {
    if (rentEl) rentEl.disabled = false;
    stabilizedNoi = totalMw * rentPerMw * 0.012;
    if (targetEl) {
      const minVal = +targetEl.min || 5;
      const maxVal = +targetEl.max || 250;
      const clampedNoi = Math.max(minVal, Math.min(maxVal, +stabilizedNoi.toFixed(1)));
      targetEl.value = clampedNoi;
      setText("valTargetNoi", fmtCurM(stabilizedNoi, 1) + "/yr");
    }
    if (modeComment) {
      modeComment.textContent = "Auto mode: Stabilized NOI is calculated from Capacity (MW) × Rent (" + activeCur.symbol + "/kW/mo) × 0.012.";
    }
  }

  setText("valGrdMw", grdMw.toFixed(1) + " MW");
  setText("labelHalls", "GRD Data Halls (" + grdMw.toFixed(1) + " MW each)");
  setText("pageTitle", grdMw.toFixed(1) + " MW GRD Data Centre · Operate & Hold IRR Explorer");
  setText("pageSubtitle", "Build, lease up and keep operating " + grdMw.toFixed(1) + " MW GRD halls. No sale: returns come from operating cash over the hold.");
  setText("valHalls", halls + " halls (" + totalMw.toFixed(1) + " MW)");
  setText("valCostPerMw", fmtCurUnit(costPerMw, 2, "M/MW"));
  setText("valRentPerMw", fmtCurUnit(rentPerMw, 2, "/kW/mo"));

  setText("valLandWeeks", landWeeks + " wks");
  setText("valLandPct", phaseBudgets.land + "% (" + fmtCurM(totalCapex * landRatio, 1) + ")");
  setText("valShellWeeks", shellWeeks + " wks");
  setText("valShellPct", phaseBudgets.shell + "% (" + fmtCurM(totalCapex * shellRatio, 1) + ")");
  setText("valOfciWeeks", ofciWeeks + " wks");
  setText("valOfciPct", phaseBudgets.ofci + "% (" + fmtCurM(totalCapex * ofciRatio, 1) + ")");

  setText("valLtc", ltcPct + "%");
  setText("valDebtRate", debtRatePct.toFixed(2) + "%");

  const totalWeeks = landWeeks + shellWeeks + ofciWeeks;
  const buildYears = totalWeeks / 52;

  // Hold settings
  const holdYears = numVal("holdYears", DEFAULTS.holdYears);
  const hurdle = numVal("hurdle", DEFAULTS.hurdle);
  const residualEl = byId("residualOn");
  const residualOn = !!(residualEl && residualEl.checked);
  const residualCapPct = numVal("residualCap", DEFAULTS.residualCap);
  const residualWrap = byId("residualWrap");
  if (residualWrap) residualWrap.style.display = residualOn ? "block" : "none";
  setText("valHoldYears", holdYears + " yrs");
  setText("valHurdle", hurdle.toFixed(1) + "%");
  setText("valResidualCap", residualCapPct.toFixed(2) + "%");
  setText("residualNote", residualOn
    ? "On: at the end of the hold the facility is valued at stabilised NOI ÷ cap rate. This is a book value, not a sale."
    : "Off: the facility is worth nothing at the end of the hold. Any debt is paid down from rent between final RFS and the end of the hold.");

  // Bridge levers
  const accel = numVal("rfsAccelWeeks", DEFAULTS.rfsAccelWeeks);
  const savedWeeks = Math.min(accel, Math.max(0, ofciWeeks - 4));
  setText("valRfsAccel", savedWeeks + " wks" + (savedWeeks < accel ? " (max)" : ""));

  // RFS tranches
  const perEl = byId("perTranche");
  if (perEl) {
    perEl.max = String(Math.max(1, halls));
    if (+perEl.value > halls) perEl.value = String(halls);
  }
  const perTranche = Math.max(1, Math.min(halls, numVal("perTranche", DEFAULTS.perTranche)));
  const trancheMonths = numVal("trancheMonths", DEFAULTS.trancheMonths);
  const trancheCount = Math.ceil(halls / perTranche);
  const firstRfsWeeks = totalWeeks;
  const lastRfsWeeks = Math.round(totalWeeks + (trancheCount - 1) * trancheMonths * 52 / 12);
  setText("valPerTranche", perTranche + (perTranche === 1 ? " hall" : " halls"));
  setText("valTrancheMonths", trancheMonths + " mos");
  setText("rfsPlanNote", trancheCount + (trancheCount === 1 ? " tranche" : " tranches") + ": first RFS week " + firstRfsWeeks + ", last RFS week " + lastRfsWeeks + ". Each hall earns 100% of its rent from its RFS date.");

  const p = {
    totalCapex: totalCapex, ltc: ltcPct / 100, debtRate: debtRate,
    landW: landWeeks, shellW: shellWeeks, ofciW: ofciWeeks,
    landR: landRatio, shellR: shellRatio, ofciR: ofciRatio,
    halls: halls, stabNoi: stabilizedNoi,
    perTranche: perTranche, trancheMonths: trancheMonths,
    holdYears: holdYears, residualOn: residualOn, residualCap: residualCapPct / 100
  };
  const base = holdScenario(p, { phased: false, accelWeeks: 0 });
  const phased = holdScenario(p, { phased: true, accelWeeks: 0 });
  const early = holdScenario(p, { phased: true, accelWeeks: accel });
  const delay = holdScenario(p, { phased: false, accelWeeks: 0, gridDelayWeeks: 52 });

  function pct(v) { return isFinite(v) ? v.toFixed(1) + "%" : "N/A"; }
  const yieldOnCost = totalCapex > 0 ? (stabilizedNoi / totalCapex) * 100 : NaN;

  setText("headerSummary", halls + " Halls · " + totalMw.toFixed(1) + " MW · " + fmtCurM(totalCapex) + " Capex");
  setText("kpiCapex", fmtCurM(totalCapex));
  setText("msCapex", fmtCurM(totalCapex, 0));
  setText("msWeeks", lastRfsWeeks + " wks");
  setText("kpiYoc", "Yield on cost: " + (isFinite(yieldOnCost) ? yieldOnCost.toFixed(2) + "%" : "N/A"));
  setText("kpiWeeks", lastRfsWeeks + " wks");
  setText("kpiYears", "First RFS wk " + firstRfsWeeks + " · " + trancheCount + (trancheCount === 1 ? " tranche" : " tranches"));
  setText("kpiExit", fmtCurM(stabilizedNoi, 1) + "/yr");
  setText("kpiNoi", (isNoiLocked ? "Locked target" : "Auto: capacity × rent") + " · " + fmtCurUnit(rentPerMw, 2, "/kW/mo"));

  setText("kpiIrrPreLeased", base.payback === null ? "Not in hold" : "Yr " + base.payback.toFixed(1));
  setText("kpiExitTiming", "Baseline: cumulative equity cash back to zero");
  setText("kpiIrrBaseLabel", "Baseline Hold IRR (" + holdYears + " yrs)");
  setText("kpiIrrBase", pct(base.irr));
  const kBase = byId("kpiIrrBase");
  if (kBase) kBase.className = "kpi-value " + (isFinite(base.irr) && base.irr >= hurdle ? "pos" : "neg");
  setText("kpiIrrPhased", "Phased + earlier RFS: " + pct(early.irr));
  setText("kpiIrrDelay", pct(delay.irr));
  const dragBps = isFinite(base.irr) && isFinite(delay.irr) ? Math.round((delay.irr - base.irr) * 100) : 0;
  setText("kpiIrrSpread", "Delay drag: " + (dragBps >= 0 ? "+" : "") + dragBps + " bps");

  updateIrrBridge({
    base: base, phased: phased, early: early, delay: delay,
    hurdle: hurdle, holdYears: holdYears, savedWeeks: savedWeeks,
    perTranche: perTranche, trancheMonths: trancheMonths
  });

  // Cash chart: monthly cumulative equity cash over the chosen window
  const viewYears = Math.min(numVal("viewYears", DEFAULTS.viewYears), holdYears);
  setText("valViewYears", viewYears + " yrs");
  setText("cashChartTitle", "Cumulative Levered Equity Cash Flow (" + activeCur.symbol + "M), first " + viewYears + " of " + holdYears + " years");
  if (cashChart && cashChart.data && Array.isArray(cashChart.data.datasets)) {
    const months = viewYears * 12;
    cashChart.data.labels = Array.from({ length: months + 1 }, function(_, i) { return "M" + i; });
    const series = [base, phased, early, delay];
    const mwFmt = function(v) { return (+v.toFixed(1)).toLocaleString("en-GB", { maximumFractionDigits: 1 }); };
    cashChart.$rfsMarks = phased.rfsSchedule.map(function(m) {
      return {
        month: m.t * 12,
        color: "#34d399",
        label: m.halls + (m.halls === 1 ? " hall · " : " halls · ") + mwFmt(m.halls * grdMw) + " MW"
      };
    });
    cashChart.data.datasets.forEach(function(d, i) {
      if (!series[i]) return;
      d.data = series[i].cumMonthly.slice(0, months + 1).map(function(x) { return +fxVal(x).toFixed(2); });
    });
    cashChart.update("none");
  }

  // Ledger: first six years individually, the rest of the hold summed, then the total
  const shown = Math.min(6, holdYears);
  const head = byId("ledgerHead");
  if (head) {
    let cols = "<th>Scenario</th>";
    for (let i = 0; i < shown; i++) cols += "<th>Yr " + i + "</th>";
    if (holdYears > shown) cols += "<th>Yr " + shown + "–" + (holdYears - 1) + "</th>";
    cols += "<th>Total</th><th>Hold IRR</th>";
    head.innerHTML = cols;
  }

  const tbody = byId("ledgerBody");
  if (tbody) {
    const rows = [
      { name: "Baseline (all halls at last RFS)", res: base },
      { name: "Phased RFS", res: phased },
      { name: "Phased + earlier RFS", res: early },
      { name: "12-mo grid delay", res: delay }
    ];
    tbody.innerHTML = rows.map(function(r) {
      const a = r.res.annual;
      const vals = a.slice(0, shown);
      if (a.length > shown) vals.push(a.slice(shown).reduce(function(x, y) { return x + y; }, 0));
      vals.push(a.reduce(function(x, y) { return x + y; }, 0));
      const cells = vals.map(function(v) {
        let color = "#94a3b8";
        let bg = "transparent";
        if (v < -0.05) {
          color = "#fca5a5";
          bg = "rgba(248,113,113,0.12)";
        } else if (v > 0.05) {
          color = "#6ee7b7";
          bg = "rgba(52,211,153,0.12)";
        }
        return '<td style="color:' + color + ';background:' + bg + ';font-variant-numeric:tabular-nums;">' + fmtCurM(v) + '</td>';
      }).join("");
      const irr = r.res.irr;
      const hasIrr = isFinite(irr);
      let irrColor = "#cbd5e1";
      let irrBg = "rgba(148,163,184,0.14)";
      if (hasIrr && irr >= hurdle) {
        irrColor = "#6ee7b7";
        irrBg = "rgba(52,211,153,0.18)";
      } else if (hasIrr && irr >= hurdle - 1) {
        irrColor = "#fde68a";
        irrBg = "rgba(251,191,36,0.18)";
      } else if (hasIrr) {
        irrColor = "#fca5a5";
        irrBg = "rgba(248,113,113,0.18)";
      }
      const irrBadge = '<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-weight:700;color:' + irrColor + ';background:' + irrBg + ';">' + pct(irr) + '</span>';
      return '<tr><td style="color:#f1f5f9;"><strong>' + r.name + '</strong></td>' + cells + '<td>' + irrBadge + '</td></tr>';
    }).join("");
  }
}

function resetDefaults() {
  phaseBudgets = {
    land: DEFAULTS.landPct,
    shell: DEFAULTS.shellPct,
    ofci: DEFAULTS.ofciPct
  };

  Object.keys(DEFAULTS).forEach(function(k) {
    const el = byId(k);
    if (!el) return;
    if (el.type === "checkbox") el.checked = Boolean(DEFAULTS[k]);
    else el.value = DEFAULTS[k];
  });

  update();
}

function bindControls() {
  const currencyEl = byId("currencySelect");
  if (currencyEl) {
    currencyEl.addEventListener("change", update);
  }

  [
    "grdMw", "halls", "costPerMw", "rentPerMw", "lockNoi", "targetNoi",
    "landWeeks", "shellWeeks", "ofciWeeks", "ltc", "debtRate",
    "rfsAccelWeeks", "perTranche", "trancheMonths", "viewYears", "holdYears", "hurdle", "residualOn", "residualCap"
  ].forEach(function(id) {
    const el = byId(id);
    if (!el) return;
    el.addEventListener("input", update);
    el.addEventListener("change", update);
  });

  const landPctEl = byId("landPct");
  if (landPctEl) {
    landPctEl.addEventListener("input", function() { rebalanceBudgets("land"); update(); });
    landPctEl.addEventListener("change", function() { rebalanceBudgets("land"); update(); });
  }

  const shellPctEl = byId("shellPct");
  if (shellPctEl) {
    shellPctEl.addEventListener("input", function() { rebalanceBudgets("shell"); update(); });
    shellPctEl.addEventListener("change", function() { rebalanceBudgets("shell"); update(); });
  }

  const ofciPctEl = byId("ofciPct");
  if (ofciPctEl) {
    ofciPctEl.addEventListener("input", function() { rebalanceBudgets("ofci"); update(); });
    ofciPctEl.addEventListener("change", function() { rebalanceBudgets("ofci"); update(); });
  }

  const resetBtn = byId("resetBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", resetDefaults);
  }
}

// ---------------------------------------------------------------------------
// Animated Vanta waves behind the glass panels. Falls back to the plain navy
// background if three.js/Vanta failed to load or WebGL is unavailable, and
// holds the waves still when the user has asked for reduced motion.
// ---------------------------------------------------------------------------
let wavesEffect = null;
function startWaves() {
  const el = byId("vanta-bg");
  if (!el || !window.VANTA || !window.VANTA.WAVES || !window.THREE) return;
  const mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  const still = !!(mq && mq.matches);
  if (wavesEffect) { wavesEffect.destroy(); wavesEffect = null; }
  try {
    wavesEffect = window.VANTA.WAVES({
      el: el,
      THREE: window.THREE,
      mouseControls: !still,
      touchControls: !still,
      gyroControls: false,
      minHeight: 200.0,
      minWidth: 200.0,
      scale: 1.0,
      scaleMobile: 1.0,
      color: 0x022539,
      waveHeight: 28.0,
      waveSpeed: still ? 0 : 0.2,
      zoom: 0.85
    });
  } catch (e) {
    wavesEffect = null; // no WebGL: keep the solid background
  }
  if (mq && !startWaves.listening) {
    startWaves.listening = true;
    const restart = function() { startWaves(); };
    if (mq.addEventListener) mq.addEventListener("change", restart);
    else if (mq.addListener) mq.addListener(restart);
  }
}

document.addEventListener("DOMContentLoaded", function() {
  initChart();
  initIrrBridgeChart();
  sizeChartsForScreen();
  startWaves();
  bindControls();
  update();
});
