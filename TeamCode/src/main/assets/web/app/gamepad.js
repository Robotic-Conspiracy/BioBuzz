// SVG gamepad visualizer for gamepad1 (sticks, triggers, buttons, dpad).
import { el } from "./ui.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

export function createGamepad() {
  const svg = svgEl("svg", { viewBox: "0 0 360 210", role: "img", "aria-label": "Gamepad 1 state" });

  // triggers
  const trigLFill = svgEl("rect", { class: "gp-trigger-fill", x: 58, y: 46, width: 84, height: 6, rx: 3 });
  const trigRFill = svgEl("rect", { class: "gp-trigger-fill", x: 218, y: 46, width: 84, height: 6, rx: 3 });
  svg.append(
    svgEl("rect", { class: "gp-trigger-track", x: 58, y: 30, width: 84, height: 14, rx: 4 }),
    svgEl("rect", { class: "gp-trigger-track", x: 218, y: 30, width: 84, height: 14, rx: 4 }),
    trigLFill, trigRFill,
  );
  const tL = svgEl("text", { class: "gp-label", x: 58, y: 25 }); tL.textContent = "LT 0.00";
  const tR = svgEl("text", { class: "gp-label", x: 302, y: 25, "text-anchor": "end" }); tR.textContent = "RT 0.00";
  svg.append(tL, tR);

  // bumpers
  const lb = svgEl("rect", { class: "gp-btn", x: 58, y: 62, width: 84, height: 16, rx: 5 });
  const rb = svgEl("rect", { class: "gp-btn", x: 218, y: 62, width: 84, height: 16, rx: 5 });
  svg.append(lb, rb);
  const lbT = svgEl("text", { class: "gp-label", x: 100, y: 73, "text-anchor": "middle" }); lbT.textContent = "LB";
  const rbT = svgEl("text", { class: "gp-label", x: 260, y: 73, "text-anchor": "middle" }); rbT.textContent = "RB";
  svg.append(lbT, rbT);

  // body outline
  svg.append(svgEl("rect", { x: 14, y: 86, width: 332, height: 112, rx: 34, fill: "#111316", stroke: "#2a2e35", "stroke-width": 2 }));

  // left stick
  const lsBase = svgEl("circle", { class: "gp-stick-base", cx: 96, cy: 142, r: 28 });
  const ls = svgEl("circle", { class: "gp-stick", cx: 96, cy: 142, r: 12 });
  svg.append(lsBase, ls);
  const lsT = svgEl("text", { class: "gp-label", x: 96, y: 196, "text-anchor": "middle" }); lsT.textContent = "LEFT STICK";
  svg.append(lsT);

  // right stick
  const rsBase = svgEl("circle", { class: "gp-stick-base", cx: 186, cy: 158, r: 26 });
  const rs = svgEl("circle", { class: "gp-stick", cx: 186, cy: 158, r: 11 });
  svg.append(rsBase, rs);
  const rsT = svgEl("text", { class: "gp-label", x: 186, y: 196, "text-anchor": "middle" }); rsT.textContent = "RIGHT STICK";
  svg.append(rsT);

  // dpad
  const dpad = {};
  const dpadAt = { up: [56, 112], down: [56, 132], left: [46, 122], right: [66, 122] };
  for (const [name, [x, y]] of Object.entries(dpadAt)) {
    const b = svgEl("rect", { class: "gp-btn", x: x - 8, y: y - 8, width: 16, height: 16, rx: 3 });
    dpad[name] = b;
    svg.append(b);
  }

  // face buttons (diamond)
  const face = {};
  const facePos = { y: [282, 108], b: [302, 128], a: [282, 148], x: [262, 128] };
  for (const [name, [x, y]] of Object.entries(facePos)) {
    const c = svgEl("circle", { class: "gp-btn", cx: x, cy: y, r: 11 });
    face[name] = c;
    svg.append(c);
    const label = svgEl("text", { class: "gp-label", x, y: y + 3.5, "text-anchor": "middle" });
    label.textContent = name.toUpperCase();
    svg.append(label);
  }

  // start/back marks
  const startDot = svgEl("circle", { class: "gp-btn", cx: 180, cy: 100, r: 4 });
  svg.append(startDot);

  const node = el("div", { class: "chart-wrap" }, svg);

  const setOn = (nodeEl, on) => nodeEl.classList.toggle("on", !!on);

  function update(gp = {}) {
    const lx = clamp(gp.leftX), ly = clamp(gp.leftY);
    ls.setAttribute("cx", 96 + lx * 16);
    ls.setAttribute("cy", 142 - ly * 16);
    const rx = clamp(gp.rightX), ry = clamp(gp.rightY);
    rs.setAttribute("cx", 186 + rx * 14);
    rs.setAttribute("cy", 158 - ry * 14);
    const lt = clamp01(gp.leftTrigger), rt = clamp01(gp.rightTrigger);
    trigLFill.setAttribute("width", Math.max(0.01, 84 * lt));
    trigRFill.setAttribute("width", Math.max(0.01, 84 * rt));
    tL.textContent = `LT ${lt.toFixed(2)}`;
    tR.textContent = `RT ${rt.toFixed(2)}`;
    setOn(lb, gp.leftBumper);
    setOn(rb, gp.rightBumper);
    setOn(face.a, gp.a);
    setOn(face.b, gp.b);
    setOn(face.x, gp.x);
    setOn(face.y, gp.y);
    setOn(dpad.up, gp.dpadUp);
    setOn(dpad.down, gp.dpadDown);
    setOn(dpad.left, gp.dpadLeft);
    setOn(dpad.right, gp.dpadRight);
    setOn(startDot, gp.start);
  }

  return { node, update };
}

function clamp(v) { const n = Number(v) || 0; return Math.max(-1, Math.min(1, n)); }
function clamp01(v) { const n = Number(v) || 0; return Math.max(0, Math.min(1, n)); }
