// Top-down 2D field canvas: used by the Field page 2D toggle and recorder replay map.
import { FIELD, ELEMENTS, COLUMNS, ALLIANCES, AUTO_WAYPOINTS } from "./fielddata.js";

export function drawField2D(canvas, opts = {}) {
  const { pose = null, trail = null, startPose = null, waypoints = true, label = "", padTop = 12, padBottom = 12, padSide = 12 } = opts;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(120, Math.round(rect.width || canvas.clientWidth || 400));
  const h = Math.max(120, Math.round(rect.height || canvas.clientHeight || 400));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const size = Math.max(80, Math.min(w - padSide * 2, h - padTop - padBottom));
  const ox = (w - size) / 2;
  const oy = padTop + (h - padTop - padBottom - size) / 2;
  const s = size / FIELD.width;
  const px = (x) => ox + x * s;
  const py = (y) => oy + (FIELD.height - y) * s;
  // y axis flips, so a canvas rotation of -heading draws a +heading CCW arrow.
  const rot = (deg) => (-deg * Math.PI) / 180;

  ctx.fillStyle = "#0a0b0c";
  ctx.fillRect(0, 0, w, h);

  // alliance halves
  ctx.fillStyle = "rgba(239,68,68,0.10)";
  ctx.fillRect(px(0), py(FIELD.height), (size / 2), size);
  ctx.fillStyle = "rgba(59,130,246,0.10)";
  ctx.fillRect(px(FIELD.halfSplit), py(FIELD.height), size / 2, size);

  // grid + columns
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i++) {
    const x = px((i / 6) * FIELD.width);
    ctx.beginPath(); ctx.moveTo(x, py(0)); ctx.lineTo(x, py(FIELD.height)); ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    const y = py((i / 6) * FIELD.height);
    ctx.beginPath(); ctx.moveTo(px(0), y); ctx.lineTo(px(FIELD.width), y); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.30)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(px(FIELD.halfSplit), py(0)); ctx.lineTo(px(FIELD.halfSplit), py(FIELD.height)); ctx.stroke();

  // column labels
  ctx.font = "600 10px ui-monospace, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const col of COLUMNS) {
    const cx = px((col.x0 + col.x1) / 2);
    ctx.fillStyle = col.alliance === "red" ? "rgba(255,150,150,0.65)" : "rgba(150,190,255,0.65)";
    ctx.fillText(col.id, cx, py(FIELD.height) + 8);
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.font = "700 22px Inter, system-ui, sans-serif";
    ctx.fillText(col.id, cx, py(FIELD.height / 2));
    ctx.font = "600 10px ui-monospace, Consolas, monospace";
  }

  // perimeter wall
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(px(0), py(FIELD.height), size, size);
  ctx.fillStyle = "rgba(239,68,68,0.7)";
  ctx.fillRect(px(0) - 3, py(FIELD.height), 3, size);
  ctx.fillStyle = "rgba(59,130,246,0.7)";
  ctx.fillRect(px(FIELD.width), py(FIELD.height), 3, size);

  // loading zones
  for (const a of Object.values(ALLIANCES)) {
    const L = a.loading;
    ctx.fillStyle = a.color + "33";
    ctx.strokeStyle = a.color + "99";
    ctx.lineWidth = 1;
    ctx.fillRect(px(L.x), py(L.y + L.h), L.w * s, L.h * s);
    ctx.strokeRect(px(L.x), py(L.y + L.h), L.w * s, L.h * s);
    ctx.fillStyle = "#c4c8ce";
    ctx.font = "600 8px ui-monospace, Consolas, monospace";
    ctx.fillText("LOADING", px(L.x + L.w / 2), py(L.y + L.h / 2));
  }

  // garden + hive + flowers
  for (const e of ELEMENTS) {
    if (e.kind === "garden") {
      ctx.beginPath();
      ctx.arc(px(e.x), py(e.y), e.r * s, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(31,61,44,0.75)";
      ctx.fill();
      ctx.strokeStyle = "rgba(61,122,82,0.9)";
      ctx.stroke();
    }
  }
  for (const e of ELEMENTS) {
    if (e.kind === "hive") {
      const cx = px(e.x), cy = py(e.y), r = e.r * s;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(217,164,65,0.55)";
      ctx.fill();
      ctx.strokeStyle = "#f5c451";
      ctx.stroke();
      ctx.fillStyle = "#f5c451";
      ctx.font = "700 9px ui-monospace, Consolas, monospace";
      ctx.fillText("HIVE", cx, cy);
    }
  }
  for (const e of ELEMENTS) {
    if (e.kind !== "flower") continue;
    const cx = px(e.x), cy = py(e.y), r = e.r * s;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = e.color + "55";
    ctx.fill();
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // auto waypoints
  if (waypoints) {
    ctx.font = "600 8px ui-monospace, Consolas, monospace";
    for (const wp of AUTO_WAYPOINTS) {
      const x = px(wp.x), y = py(wp.y);
      ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#5ab8ff";
      ctx.fill();
      ctx.fillStyle = "#9ecbff";
      ctx.fillText(wp.label, x, y - 8);
    }
  }

  // trail
  if (Array.isArray(trail) && trail.length > 1) {
    ctx.beginPath();
    let started = false;
    for (const p of trail) {
      if (!Array.isArray(p)) continue;
      const x = px(p[0]), y = py(p[1]);
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(110,121,255,0.9)";
    ctx.lineWidth = 1.6;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  // start marker
  if (startPose) {
    const sx = px(startPose.x), sy = py(startPose.y);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot(startPose.heading || 0));
    ctx.strokeStyle = "rgba(61,220,132,0.9)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    // 18 in robot box
    const b = 18 * s;
    ctx.strokeRect(-b / 2, -b / 2, b, b);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(b * 0.62, 0);
    ctx.moveTo(b * 0.62, 0); ctx.lineTo(b * 0.38, -b * 0.22);
    ctx.moveTo(b * 0.62, 0); ctx.lineTo(b * 0.38, b * 0.22);
    ctx.strokeStyle = "#3ddc84";
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(61,220,132,0.9)";
    ctx.font = "600 8px ui-monospace, Consolas, monospace";
    ctx.fillText("START", sx, sy + 14);
  }

  // live robot
  if (pose) {
    const x = px(pose.x), y = py(pose.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot(pose.heading || 0));
    const b = 18 * s;
    ctx.fillStyle = "rgba(110,121,255,0.85)";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.2;
    ctx.fillRect(-b / 2, -b / 2, b, b);
    ctx.strokeRect(-b / 2, -b / 2, b, b);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(b / 2, 0);
    ctx.lineTo(b / 2 - 6, -4);
    ctx.lineTo(b / 2 - 6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (label) {
    ctx.fillStyle = "#8a9099";
    ctx.font = "600 10px ui-monospace, Consolas, monospace";
    ctx.textAlign = "right";
    ctx.fillText(label, w - 8, h - 8);
    ctx.textAlign = "center";
  }
}
