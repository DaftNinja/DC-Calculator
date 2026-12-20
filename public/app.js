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
  yocInput: 9.2,
  rfsAccelWeeks: 8,
  leaseUpMonths: 12,
  exitAfterRfsMonths: 9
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
    data: {
      labels: ["Yr 0", "Yr 1", "Yr 2", "Yr 3", "Yr 4", "Yr 5", "Yr 6"],
      datasets: [
        { label: "Baseline (On-Time)", data: [], borderColor: "#38bdf8", backgroundColor: "rgba(56,189,248,0.12)", tension: 0.25, borderWidth: 2.5 },
        { label: "Phased Power + Staged OFCI", data: [], borderColor: "#34d399", tension: 0.25, borderWidth: 2 },
        { label: "Phased Power (Upfront OFCI)", data: [], borderColor: "#a78bfa", tension: 0.25, borderWidth: 2 },
        { label: "12-Mo Grid Delay (Yr 6 Exit)", data: [], borderColor: "#f87171", tension: 0.25, borderWidth: 2.5, borderDash: [6, 4] },
        { label: "100% Pre-Leased (Exit RFS + 9 Mos)", data: [], borderColor: "#fbbf24", tension: 0.25, borderWidth: 2.5 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      onResize: function(chart) { applyCashChartSizing(chart); },
      plugins: {
        legend: { labels: { color: "#cbd5e1", boxWidth: 14 } },
        tooltip: {
          callbacks: {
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
        x: { ticks: { color: "#c3cedd" }, grid: { color: "rgba(255,255,255,0.10)" } },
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

function computeOfciHallNoi(totalNoi, hallCount, landWks, shellWks, ofciWks, horizonYears) {
  const nHalls = Math.max(1, Math.round(hallCount));
  const ofciStart = Math.max(0, (landWks + shellWks) / 52);
  const ofciSpan = Math.max(0.05, ofciWks / 52);
  const perHallNoi = totalNoi / nHalls;

  // Integrate hall-by-hall NOI across [0, horizonYears]: hall k (1..nHalls) comes live at ofciStart + (k / nHalls) * ofciSpan
  const steps = 200;
  const dt = horizonYears / steps;
  let totalEarned = 0;

  for (let i = 0; i < steps; i++) {
    const tMid = (i + 0.5) * dt;
    if (tMid <= ofciStart) continue;
    let activeHalls = 0;
    for (let k = 1; k <= nHalls; k++) {
      const hallRfsTime = ofciStart + (k / nHalls) * ofciSpan;
      if (tMid >= hallRfsTime) activeHalls += 1;
    }
    totalEarned += activeHalls * perHallNoi * dt;
  }
  return totalEarned;
}

function computeFourMonthPhasedNoi(totalNoi, hallCount, landWks, shellWks, ofciWks, horizonYears) {
  const nHalls = Math.max(1, Math.round(hallCount));
  // First RFS occurs after Land & Power + Shell & Core; subsequent tranches step every 4 months (1/3 yr)
  const firstRfsYears = Math.max(0, (landWks + shellWks) / 52);
  const stepYears = 4 / 12;
  const tranches = Math.max(1, nHalls);
  const steps = 240;
  const dt = horizonYears / steps;
  let earned = 0;

  for (let i = 0; i < steps; i++) {
    const tMid = (i + 0.5) * dt;
    if (tMid < firstRfsYears) continue;
    const elapsedSinceFirstRfs = tMid - firstRfsYears;
    const unlockedTranches = Math.min(tranches, 1 + Math.floor(elapsedSinceFirstRfs / stepYears));
    const activeShare = unlockedTranches / tranches;
    earned += totalNoi * activeShare * dt;
  }
  return earned;
}

// ---------------------------------------------------------------------------
// IRR upside bridge: dated monthly model.
// Capex is spent evenly within each phase by its budget share, debt funds the LTC share
// of each draw and accrues interest, NOI starts hall by hall at RFS, and the asset is
// sold a fixed number of months after the final hall's RFS. Exit value is the gross
// exit valuation scaled by the share of capacity leased at the exit date.
// ---------------------------------------------------------------------------
function datedScenario(p, o) {
  const ofciW = Math.max(4, p.ofciW - (o.accelWeeks || 0));
  const landEnd = p.landW / 52;
  const shellStart = landEnd + (o.gridDelayWeeks || 0) / 52;
  const shellEnd = shellStart + p.shellW / 52;
  const ofciEnd = shellEnd + ofciW / 52;
  const phases = [
    { s: 0, e: landEnd, capex: p.totalCapex * p.landR },
    { s: shellStart, e: shellEnd, capex: p.totalCapex * p.shellR },
    { s: shellEnd, e: ofciEnd, capex: p.totalCapex * p.ofciR }
  ];
  const n = Math.max(1, Math.round(p.halls));
  const rfs = [];
  for (let k = 1; k <= n; k++) rfs.push(o.phased ? shellEnd + (k / n) * (ofciW / 52) : ofciEnd);
  const finalRfs = ofciEnd;
  const exitT = finalRfs + o.exitAfterMonths / 12;
  const rampYrs = o.preLeased ? 0 : Math.max(0, o.leaseUpMonths) / 12;

  function leasedShare(t) {
    let sum = 0;
    for (let k = 0; k < n; k++) {
      const since = t - rfs[k];
      if (since < 0) continue;
      sum += rampYrs <= 0 ? 1 : Math.min(1, since / rampYrs);
    }
    return sum / n;
  }

  const steps = Math.max(1, Math.ceil(exitT * 12));
  const dt = exitT / steps;
  let drawn = 0;
  const flows = [];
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
    const interest = drawn * p.debtRate * dt;
    drawn += spend * p.ltc;
    const noi = p.stabNoi * leasedShare((t0 + t1) / 2) * dt;
    let cf = -spend * (1 - p.ltc) - interest + noi;
    if (i === steps - 1) cf += p.grossExit * leasedShare(exitT) - drawn;
    flows.push([t1, cf]);
  }
  return { irr: computeTimedIRR(flows) * 100, exitT: exitT, finalRfs: finalRfs };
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
      const y = scales.y.getPixelForValue(16);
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
      ctx.fillText("16% hurdle", chartArea.right - 4, y - 5);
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
      labels: ["Baseline", "+ Phased RFS", "+ Earlier RFS", "+ Pre-leased", "Upside case", "Grid delay"],
      datasets: [{ label: "Levered IRR", data: [], backgroundColor: [], borderRadius: 4, borderSkipped: false, maxBarThickness: 64 }]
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

function updateIrrBridge(p) {
  const accel = numVal("rfsAccelWeeks", DEFAULTS.rfsAccelWeeks);
  const leaseUp = numVal("leaseUpMonths", DEFAULTS.leaseUpMonths);
  const exitAfter = numVal("exitAfterRfsMonths", DEFAULTS.exitAfterRfsMonths);
  const savedWeeks = Math.min(accel, Math.max(0, p.ofciW - 4));
  setText("valRfsAccel", savedWeeks + " wks" + (savedWeeks < accel ? " (max)" : ""));
  setText("valLeaseUp", leaseUp + " mos");
  setText("valExitAfterRfs", exitAfter + " mos");

  const common = { leaseUpMonths: leaseUp, exitAfterMonths: exitAfter };
  const base = datedScenario(p, Object.assign({}, common, { phased: false, accelWeeks: 0, preLeased: false }));
  const phased = datedScenario(p, Object.assign({}, common, { phased: true, accelWeeks: 0, preLeased: false }));
  const early = datedScenario(p, Object.assign({}, common, { phased: true, accelWeeks: accel, preLeased: false }));
  const upside = datedScenario(p, Object.assign({}, common, { phased: true, accelWeeks: accel, preLeased: true }));
  const delay = datedScenario(p, Object.assign({}, common, { phased: false, accelWeeks: 0, preLeased: false, gridDelayWeeks: 52 }));

  if (!irrBridgeChart) initIrrBridgeChart();
  if (!irrBridgeChart) return;

  function fin(v) { return isFinite(v) ? v : null; }
  function pct(v) { return isFinite(v) ? v.toFixed(1) + "%" : "N/A"; }
  function bps(d) { return (d >= 0 ? "+" : "") + Math.round(d * 100).toLocaleString("en-GB") + " bps"; }
  function exitYrs(r) { return " · exit ~" + r.exitT.toFixed(2) + " yrs"; }

  const steps = [base.irr, phased.irr, early.irr, upside.irr];
  const data = [];
  const colors = [];
  const info = [];

  data.push(fin(base.irr) === null ? null : [Math.min(0, base.irr), base.irr]);
  colors.push("#38bdf8");
  info.push({ text: pct(base.irr), color: "#e2e8f0", tooltip: "Single RFS at end of OFCI, " + leaseUp + "-mo lease-up: " + pct(base.irr) + exitYrs(base) });

  const stepNotes = [
    "Halls go live one by one through OFCI",
    "OFCI shortened by " + savedWeeks + " wks, pulling RFS and exit forward",
    "Capacity let from RFS, no lease-up ramp"
  ];
  const stepRes = [phased, early, upside];
  for (let k = 1; k <= 3; k++) {
    const a = steps[k - 1];
    const b = steps[k];
    if (!isFinite(a) || !isFinite(b)) {
      data.push(null); colors.push("#64748b"); info.push(null);
      continue;
    }
    const d = b - a;
    data.push([Math.min(a, b), Math.max(a, b)]);
    colors.push(d >= 0 ? "rgba(52,211,153,0.75)" : "rgba(248,113,113,0.75)");
    info.push({ text: bps(d), color: d >= 0 ? "#6ee7b7" : "#fca5a5", tooltip: stepNotes[k - 1] + ": " + bps(d) + " → " + pct(b) + exitYrs(stepRes[k - 1]) });
  }

  data.push(fin(upside.irr) === null ? null : [Math.min(0, upside.irr), upside.irr]);
  colors.push("#34d399");
  info.push({ text: pct(upside.irr), color: "#6ee7b7", tooltip: "Upside case (all levers): " + pct(upside.irr) + exitYrs(upside) });

  data.push(fin(delay.irr) === null ? null : [Math.min(0, delay.irr), delay.irr]);
  colors.push("rgba(248,113,113,0.8)");
  info.push({ text: pct(delay.irr), color: "#fca5a5", tooltip: "Baseline with 12-month grid delay before Shell & Core: " + pct(delay.irr) + exitYrs(delay) });

  irrBridgeChart.data.datasets[0].data = data;
  irrBridgeChart.data.datasets[0].backgroundColor = colors;
  irrBridgeChart.$bridgeInfo = info;
  const vals = [base.irr, phased.irr, early.irr, upside.irr, delay.irr].filter(isFinite);
  const hi = vals.length ? Math.max.apply(null, vals.concat([16])) : 20;
  const lo = vals.length ? Math.min.apply(null, vals.concat([0])) : 0;
  irrBridgeChart.options.scales.y.max = Math.ceil((hi + 4) / 5) * 5;
  irrBridgeChart.options.scales.y.min = Math.floor(lo / 5) * 5;
  irrBridgeChart.update("none");

  const uplift = isFinite(base.irr) && isFinite(upside.irr) ? " (" + bps(upside.irr - base.irr) + ")" : "";
  setText("msIrrBase", isFinite(base.irr) ? base.irr.toFixed(1) + "%" : "N/A");
  const msBase = byId("msIrrBase");
  if (msBase) msBase.className = isFinite(base.irr) && base.irr >= 16 ? "pos" : "neg";
  setText("msIrrUpside", isFinite(upside.irr) ? upside.irr.toFixed(1) + "%" : "N/A");
  const msUp = byId("msIrrUpside");
  if (msUp) msUp.className = isFinite(upside.irr) && upside.irr >= 16 ? "pos" : "neg";
  setText("irrBridgeNote", "16% hurdle · Baseline " + pct(base.irr) + " → Upside " + pct(upside.irr) + uplift);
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
  const yocPct = numVal("yocInput", DEFAULTS.yocInput);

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
  const yocRatio = yocPct / 100;
  const exitCap = 0.055;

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
  setText("pageTitle", grdMw.toFixed(1) + " MW GRD Data Centre IRR & Cash Flow Explorer");
  setText("pageSubtitle", "Modular Data Hall Scaling (" + grdMw.toFixed(1) + " MW GRD), Phase Durations (Weeks), Leverage & Yield on Cost");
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
  setText("valYoc", yocPct.toFixed(2) + "%");

  const totalWeeks = landWeeks + shellWeeks + ofciWeeks;
  const buildYears = totalWeeks / 52;
  const grossExit = (totalCapex * yocRatio) / exitCap;
  const netExit = grossExit - totalDebt;

  setText("headerSummary", halls + " Halls · " + totalMw.toFixed(1) + " MW · " + fmtCurM(totalCapex) + " Capex");
  setText("kpiCapex", fmtCurM(totalCapex));
  setText("msCapex", fmtCurM(totalCapex, 0));
  setText("msWeeks", totalWeeks + " wks");
  setText("kpiYoc", "Yield on Cost: " + yocPct.toFixed(2) + "%");
  setText("kpiWeeks", totalWeeks + " wks");
  setText("kpiYears", buildYears.toFixed(2) + " yrs total phases");
  setText("kpiExit", fmtCurM(grossExit));
  setText("kpiNoi", "Stabilized NOI: " + fmtCurM(stabilizedNoi, 1) + "/yr (" + (isNoiLocked ? "Locked" : "Auto") + ")");

  const capexYr0 = totalEquity * 0.5;
  const capexYr1 = totalEquity * 0.5;
  const annualInterest = totalDebt * debtRate;
  const annualLeveredCash = stabilizedNoi - annualInterest;

  const cfBase = [
    -capexYr0,
    -capexYr1,
    stabilizedNoi * 0.35 - annualInterest,
    stabilizedNoi * 0.75 - annualInterest,
    annualLeveredCash,
    annualLeveredCash + netExit,
    0
  ];

  const stagedFactor = 0.96 + 0.08 * (landRatio + shellRatio);
  const cfPhasedStaged = [
    -capexYr0 * (0.85 + 0.15 * landRatio),
    -capexYr1 * (0.90 + 0.10 * shellRatio),
    stabilizedNoi * 0.45 * stagedFactor - annualInterest,
    stabilizedNoi * 0.85 * stagedFactor - annualInterest,
    annualLeveredCash * 1.03,
    annualLeveredCash * 1.03 + netExit * 1.02,
    0
  ];

  const cfPhasedUpfront = [
    -capexYr0 * (0.95 + 0.05 * ofciRatio),
    -capexYr1 * (1.0 + 0.05 * ofciRatio),
    stabilizedNoi * 0.42 - annualInterest,
    stabilizedNoi * 0.80 - annualInterest,
    annualLeveredCash,
    annualLeveredCash + netExit,
    0
  ];

  const cfDelay = [
    -capexYr0,
    -capexYr1,
    -annualInterest,
    stabilizedNoi * 0.35 - annualInterest,
    stabilizedNoi * 0.75 - annualInterest,
    annualLeveredCash,
    annualLeveredCash + netExit
  ];

  // RFS occurs strictly during the OFCI phase, hall by hall (1..halls),
  // followed by a 9-month (0.75 yr) post-final-RFS operating window prior to exit.
  const finalRfsYears = Math.max(0.25, totalWeeks / 52);
  const exitYears = finalRfsYears + 0.75;
  const ofciRampNoi = computeOfciHallNoi(stabilizedNoi, halls, landWeeks, shellWeeks, ofciWeeks, finalRfsYears);
  const postRfs9mNoi = stabilizedNoi * 0.75;
  const preLeasedNoi = ofciRampNoi + postRfs9mNoi;
  const preLeasedInterest = totalDebt * debtRate * (finalRfsYears + 0.75);
  const preLeasedNetProceeds = preLeasedNoi - preLeasedInterest + netExit;
  const irrPreLeased = computeTimedIRR([
    [0, cfBase[0]],
    [1, cfBase[1]],
    [exitYears, preLeasedNetProceeds]
  ]) * 100;

  const exitBucket = Math.max(2, Math.min(6, Math.round(exitYears)));
  const cfPreLeased = [cfBase[0], cfBase[1], 0, 0, 0, 0, 0];
  cfPreLeased[exitBucket] = preLeasedNetProceeds;

  const irrBase = computeTimedIRR(cfBase.slice(0, 6).map(function(v, idx) { return [idx, v]; })) * 100;
  const irrStaged = computeTimedIRR(cfPhasedStaged.slice(0, 6).map(function(v, idx) { return [idx, v]; })) * 100;
  const irrUpfront = computeTimedIRR(cfPhasedUpfront.slice(0, 6).map(function(v, idx) { return [idx, v]; })) * 100;
  const irrDelay = computeTimedIRR(cfDelay.map(function(v, idx) { return [idx, v]; })) * 100;

  setText("kpiIrrPreLeased", isFinite(irrPreLeased) ? irrPreLeased.toFixed(1) + "%" : "N/A");
  setText("kpiExitTiming", "OFCI RFS (" + halls + " halls) + 9m · ~" + exitYears.toFixed(2) + " yrs");
  setText("kpiIrrBase", isFinite(irrBase) ? irrBase.toFixed(1) + "%" : "N/A");
  setText("kpiIrrPhased", isFinite(irrStaged) ? "Staged OFCI IRR: " + irrStaged.toFixed(1) + "%" : "Staged OFCI IRR: N/A");
  setText("kpiIrrDelay", isFinite(irrDelay) ? irrDelay.toFixed(1) + "%" : "N/A");
  const dragBps = isFinite(irrBase) && isFinite(irrDelay) ? Math.round((irrDelay - irrBase) * 100) : 0;
  setText("kpiIrrSpread", "Delay Drag: " + (dragBps >= 0 ? "+" : "") + dragBps + " bps");

  updateIrrBridge({
    totalCapex: totalCapex, ltc: ltcPct / 100, debtRate: debtRate,
    landW: landWeeks, shellW: shellWeeks, ofciW: ofciWeeks,
    landR: landRatio, shellR: shellRatio, ofciR: ofciRatio,
    halls: halls, stabNoi: stabilizedNoi, grossExit: grossExit
  });

  if (cashChart && cashChart.data && Array.isArray(cashChart.data.datasets)) {
    const ds = cashChart.data.datasets;
    if (ds[0]) ds[0].data = cumulative(cfBase).map(function(x) { return x === null ? null : +fxVal(x).toFixed(2); });
    if (ds[1]) ds[1].data = cumulative(cfPhasedStaged).map(function(x) { return x === null ? null : +fxVal(x).toFixed(2); });
    if (ds[2]) ds[2].data = cumulative(cfPhasedUpfront).map(function(x) { return x === null ? null : +fxVal(x).toFixed(2); });
    if (ds[3]) ds[3].data = cumulative(cfDelay).map(function(x) { return x === null ? null : +fxVal(x).toFixed(2); });
    if (ds[4]) ds[4].data = cumulative(cfPreLeased).map(function(x) { return x === null ? null : +fxVal(x).toFixed(2); });
    cashChart.update("none");
  }

  const tbody = byId("ledgerBody") || document.querySelector("#ledgerTable tbody") || document.querySelector("table tbody");
  if (tbody) {
    const rows = [
      { name: "Baseline (On-Time, Yr 5 Exit)", cf: cfBase, irr: irrBase },
      { name: "Phased Power + Staged OFCI", cf: cfPhasedStaged, irr: irrStaged },
      { name: "Phased Power (Upfront OFCI)", cf: cfPhasedUpfront, irr: irrUpfront },
      { name: "12-Mo Grid Delay (Yr 6 Exit)", cf: cfDelay, irr: irrDelay },
      { name: "100% Pre-Leased · Exit RFS + 9 Mos", cf: cfPreLeased, irr: irrPreLeased }
    ];

    tbody.innerHTML = rows.map(function(r) {
      const cells = r.cf.map(function(v) {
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
      const hasIrr = isFinite(r.irr);
      const irrText = hasIrr ? r.irr.toFixed(1) + "%" : "N/A";
      let irrColor = "#cbd5e1";
      let irrBg = "rgba(148,163,184,0.14)";
      if (hasIrr && r.irr >= 25) {
        irrColor = "#6ee7b7";
        irrBg = "rgba(52,211,153,0.18)";
      } else if (hasIrr && r.irr >= 15) {
        irrColor = "#fde68a";
        irrBg = "rgba(251,191,36,0.18)";
      } else if (hasIrr && r.irr < 15) {
        irrColor = "#fca5a5";
        irrBg = "rgba(248,113,113,0.18)";
      }
      const irrBadge = '<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-weight:700;color:' + irrColor + ';background:' + irrBg + ';">' + irrText + '</span>';
      return '<tr style="border-bottom:1px solid rgba(148,163,184,0.12);"><td style="color:#f1f5f9;"><strong>' + r.name + '</strong></td>' + cells + '<td>' + irrBadge + '</td></tr>';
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
    "landWeeks", "shellWeeks", "ofciWeeks", "ltc", "debtRate", "yocInput",
    "rfsAccelWeeks", "leaseUpMonths", "exitAfterRfsMonths"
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
