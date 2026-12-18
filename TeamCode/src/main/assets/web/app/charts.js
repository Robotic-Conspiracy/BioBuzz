// Canvas 2D charts: multi-series time chart, sparkline, small bar meter line.
import { el } from "./ui.js";

const COLORS = ["#6e79ff", "#3ddc84", "#f5c451", "#ff5c5c", "#5ab8ff", "#c084fc", "#fb923c"];

export function exposeColors() {
  return COLORS;
}

/**
 * Rolling multi-series line chart. `series` is [{key, label, color?}]. Data rows are plain objects
 * with a numeric `t` plus the keys. Redraws are driven by the caller via setData().
 */
export class LineChart {
  constructor(container, { series, height = 160, min = null, max = null, unit = "", showLegend = true } = {}) {
    this.series = series.map((s, i) => ({ color: COLORS[i % COLORS.length], ...s }));
    this.height = height;
    this.fixedMin = min;
    this.fixedMax = max;
    this.unit = unit;
    this.data = [];
    this.windowMs = 60000;
    this.hoverX = null;
    this.wrap = el("div", { class: "chart-wrap" });
    this.wrap.style.height = `${height}px`;
    this.canvas = el("canvas");
    this.tip = el("div", { class: "chart-tooltip hidden" });
    this.wrap.append(this.canvas, this.tip);
    container.append(this.wrap);
    if (showLegend) {
      const legend = el("div", { class: "legend mt-8" });
      for (const s of this.series) {
        legend.append(el("span", { class: "legend-item" },
          el("span", { class: "legend-swatch", style: `background:${s.color}` }), s.label));
      }
      container.append(legend);
    }
    this.canvas.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.hoverX = e.clientX - rect.left;
      this.draw();
    });
    this.canvas.addEventListener("pointerleave", () => { this.hoverX = null; this.tip.classList.add("hidden"); this.draw(); });
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(this.wrap);
  }

  setData(rows) {
    this.data = rows || [];
    this.draw();
  }

  setWindow(ms) {
    this.windowMs = ms;
    this.draw();
  }

  destroy() {
    this.observer.disconnect();
  }

  draw() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(100, rect.width || this.wrap.clientWidth || 300);
    const h = this.height;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const ctx = this.canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const padL = 40, padR = 10, padT = 8, padB = 18;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const rows = this.data;
    let min = this.fixedMin, max = this.fixedMax;
    if (min === null || max === null) {
      let lo = Infinity, hi = -Infinity;
      for (const row of rows) {
        for (const s of this.series) {
          const v = row[s.key];
          if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
        }
      }
      if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
      if (hi - lo < 1e-6) { hi += 1; lo -= 1; }
      const margin = (hi - lo) * 0.12;
      if (min === null) min = lo - margin;
      if (max === null) max = hi + margin;
    }
    const span = max - min || 1;
    const xOf = (t, t0, t1) => padL + ((t - t0) / Math.max(1, t1 - t0)) * plotW;
    const yOf = (v) => padT + (1 - (v - min) / span) * plotH;

    // grid + y labels
    ctx.font = "10px ui-monospace, Consolas, monospace";
    ctx.fillStyle = "#626871";
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    const gridLines = 4;
    for (let i = 0; i <= gridLines; i++) {
      const value = min + (span * i) / gridLines;
      const y = Math.round(yOf(value)) + 0.5;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(formatTick(value), padL - 5, y);
    }

    if (rows.length >= 2) {
      const now = rows[rows.length - 1].t;
      const t1 = now;
      const t0 = Math.max(rows[0].t, t1 - this.windowMs);
      // x ticks
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      for (let i = 0; i <= 3; i++) {
        const t = t0 + ((t1 - t0) * i) / 3;
        const x = xOf(t, t0, t1);
        ctx.fillStyle = "#626871";
        ctx.fillText(`${Math.round((t1 - t) / 1000)}s`, x, h - padB + 4);
      }
      for (const s of this.series) {
        ctx.beginPath();
        let started = false;
        for (const row of rows) {
          if (row.t < t0) continue;
          const x = xOf(row.t, t0, t1);
          const y = yOf(row[s.key]);
          if (!started) { ctx.moveTo(x, y); started = true; }
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.6;
        ctx.lineJoin = "round";
        ctx.stroke();
      }
      // hover crosshair
      if (this.hoverX !== null && this.hoverX >= padL && this.hoverX <= w - padR) {
        let best = null, bestDist = Infinity;
        for (const row of rows) {
          if (row.t < t0) continue;
          const x = xOf(row.t, t0, t1);
          const d = Math.abs(x - this.hoverX);
          if (d < bestDist) { bestDist = d; best = { row, x }; }
        }
        if (best) {
          ctx.strokeStyle = "rgba(255,255,255,0.25)";
          ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(best.x, padT); ctx.lineTo(best.x, padT + plotH); ctx.stroke();
          ctx.setLineDash([]);
          for (const s of this.series) {
            const y = yOf(best.row[s.key]);
            ctx.beginPath(); ctx.arc(best.x, y, 3, 0, Math.PI * 2);
            ctx.fillStyle = s.color; ctx.fill();
          }
          const lines = this.series.map((s) => `${s.label}: ${formatTick(best.row[s.key])}${this.unit ? " " + this.unit : ""}`);
          this.tip.innerHTML = lines.map((line, i) =>
            `<span style="color:${this.series[i].color}">●</span> ${line}`).join("<br>");
          this.tip.classList.remove("hidden");
          const tipW = this.tip.offsetWidth || 120;
          const left = Math.min(w - tipW - 4, Math.max(4, best.x + 10));
          this.tip.style.left = `${left}px`;
          this.tip.style.top = `${Math.max(4, padT)}px`;
        }
      }
    } else {
      ctx.fillStyle = "#626871";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("waiting for samples…", w / 2, h / 2);
      this.tip.classList.add("hidden");
    }
  }
}

function formatTick(v) {
  const a = Math.abs(v);
  if (a >= 1000) return `${(v / 1000).toFixed(2)}k`;
  if (a >= 100) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

/** Small sparkline canvas for tiles. */
export function sparkline(values, { color = "#6e79ff", height = 30 } = {}) {
  const wrap = el("div", { class: "chart-wrap" });
  wrap.style.height = `${height}px`;
  const canvas = el("canvas");
  wrap.append(canvas);
  const draw = (vals) => {
    const rect = wrap.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(40, rect.width || 120);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, height);
    if (!vals || vals.length < 2) return;
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo < 1e-6) { hi += 1; lo -= 1; }
    const pad = 3;
    ctx.beginPath();
    vals.forEach((v, i) => {
      const x = pad + (i / (vals.length - 1)) * (w - pad * 2);
      const y = height - pad - ((v - lo) / (hi - lo)) * (height - pad * 2);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.lineTo(w - pad, height);
    ctx.lineTo(pad, height);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, color + "33");
    grad.addColorStop(1, color + "00");
    ctx.fillStyle = grad;
    ctx.fill();
  };
  draw(values);
  const observer = new ResizeObserver(() => draw(wrap._values));
  wrap._values = values;
  observer.observe(wrap);
  wrap.setValues = (vals) => { wrap._values = vals; draw(vals); };
  return wrap;
}

/** Horizontal meter row (bipolar if min < 0). */
export function meterRow(label, value, min, max, { unit = "", color = null, format = null } = {}) {
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  const track = el("div", { class: "meter-track" });
  const bar = el("div", { class: "meter-bar" });
  if (min < 0) {
    const zero = (0 - min) / (max - min);
    const left = Math.min(frac, zero) * 100;
    const width = Math.abs(frac - zero) * 100;
    bar.style.left = `${left}%`;
    bar.style.width = `${width}%`;
    bar.style.background = color || (value >= 0 ? "#6e79ff" : "#ff5c5c");
    track.append(el("div", { class: "mid" }), bar);
  } else {
    bar.style.left = "0";
    bar.style.width = `${frac * 100}%`;
    if (color) bar.style.background = color;
    track.append(bar);
  }
  const text = format ? format(value) : `${value >= 0 && min < 0 ? "+" : ""}${value.toFixed(2)}${unit}`;
  return el("div", { class: "meter-row" },
    el("span", { class: "muted" }, label), track, el("span", { class: "meter-val" }, text));
}

/** Updates a meterRow in place. */
export function updateMeterRow(row, value, min, max, { unit = "", color = null, format = null } = {}) {
  const track = row.querySelector(".meter-track");
  const bar = row.querySelector(".meter-bar");
  const val = row.querySelector(".meter-val");
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  if (min < 0) {
    const zero = (0 - min) / (max - min);
    bar.style.left = `${Math.min(frac, zero) * 100}%`;
    bar.style.width = `${Math.abs(frac - zero) * 100}%`;
    bar.style.background = color || (value >= 0 ? "#6e79ff" : "#ff5c5c");
  } else {
    bar.style.width = `${frac * 100}%`;
    if (color) bar.style.background = color;
  }
  val.textContent = format ? format(value) : `${value >= 0 && min < 0 ? "+" : ""}${value.toFixed(2)}${unit}`;
  return track;
}
