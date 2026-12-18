// Dashboard boot: router, sidebar, top bar, unlock flow, alerts, palette and hotkeys.
import { $, clear, el, toast, clock, modal, closeModal, initModalShell } from "./ui.js";
import { store, subscribe, startPolling, api } from "./store.js";
import { createOverviewPage, saveHiddenWidgets } from "./overview.js";
import { createTuningPage } from "./tuning.js";
import { createFieldPage } from "./field.js";
import { createRecorderPage } from "./recorder.js";
import { createGamepadPage } from "./gamepadPage.js";
import { createLogsPage } from "./logs.js";
import { createSettingsPage } from "./settingsPage.js";
import { computeAlerts, createAlertMemory } from "./alerts.js";
import { START_PRESETS, TEAM_AUTO_START, saveStartPose } from "./fielddata.js";

const ROUTES = [
  { id: "overview", label: "Overview", icon: "◉", key: "1", factory: createOverviewPage },
  { id: "tuning", label: "Tuning", icon: "≋", key: "2", factory: createTuningPage },
  { id: "field", label: "Field", icon: "▦", key: "3", factory: createFieldPage },
  { id: "recorder", label: "Recorder", icon: "●", key: "4", factory: createRecorderPage },
  { id: "gamepad", label: "Gamepad", icon: "⬡", key: "5", factory: createGamepadPage },
  { id: "logs", label: "Logs", icon: "≡", key: "6", factory: createLogsPage },
  { id: "settings", label: "Settings", icon: "⚙", key: "7", factory: createSettingsPage },
];
const BY_ID = Object.fromEntries(ROUTES.map((r) => [r.id, r]));

let active = null;       // { id, page }
let routeSeq = 0;
const alertMem = createAlertMemory();
const seenAlerts = new Set();
let paletteOpen = false;
let paletteItems = [];
let paletteIndex = 0;

function routeId() {
  const match = location.hash.match(/^#\/([a-z]+)/);
  return match && BY_ID[match[1]] ? match[1] : "overview";
}

function buildNav() {
  const nav = clear($("#nav"));
  nav.append(el("div", { class: "nav-group" }, "Dashboard"));
  for (const route of ROUTES) {
    nav.append(el("button", {
      class: "nav-item", type: "button", dataset: { route: route.id },
      onclick: () => { location.hash = `#/${route.id}`; },
    },
      el("span", { class: "nav-ico" }, route.icon),
      el("span", {}, route.label),
      el("span", { class: "nav-key" }, route.key)));
  }
  nav.append(el("div", { class: "nav-group" }, "Shortcuts"));
  nav.append(el("div", { class: "small muted", style: "padding:0 9px; line-height:1.6" },
    el("div", {}, el("kbd", {}, "Ctrl"), " ", el("kbd", {}, "K"), " command palette"),
    el("div", {}, el("kbd", {}, "L"), " lock / unlock"),
    el("div", {}, el("kbd", {}, "R"), " start / stop recording")));
}

function markNav(id) {
  for (const btn of document.querySelectorAll(".nav-item")) {
    btn.classList.toggle("active", btn.dataset.route === id);
  }
  const route = BY_ID[id] || BY_ID.overview;
  $("#pageTitle").textContent = route.label;
  document.title = `${route.label} · BioBuzz Dashboard`;
}

async function renderRoute() {
  const id = routeId();
  const seq = ++routeSeq;
  if (active) {
    try { active.page.unmount(); } catch (err) { console.error(err); }
    active = null;
  }
  const view = clear($("#view"));
  markNav(id);
  const route = BY_ID[id];
  const page = route.factory();
  active = { id, page };
  try {
    await page.mount(view);
  } catch (err) {
    console.error("page mount failed", err);
    view.append(el("div", { class: "card" }, el("div", { class: "empty" }, el("strong", {}, "Page failed to load"), String(err && err.message || err))));
  }
  if (seq !== routeSeq && active && active.page === page) {
    try { page.unmount(); } catch { /* ignore */ }
  }
}

// ------------------------------------------------------------------ lock

async function openUnlock() {
  const code = await modal("Unlock dashboard", (body, foot, resolve) => {
    const input = el("input", { type: "password", placeholder: "Team unlock code", autocomplete: "off" });
    body.append(
      el("div", { class: "small muted" }, "Unlocking allows tuning edits, resetting defaults, and recording. The code is in docs/DASHBOARD.md or ask a mentor."),
      el("label", {}, "Unlock code", input));
    const submit = () => resolve(input.value);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
    foot.append(
      el("button", { class: "btn", type: "button", onclick: () => resolve(null) }, "Cancel"),
      el("button", { class: "btn btn-primary", type: "button", onclick: submit }, "Unlock"));
    setTimeout(() => input.focus(), 0);
  });
  if (code === null) return;
  try {
    await api.unlock(code);
    toast("Dashboard unlocked", "ok");
    subscribeRefreshLockUi();
  } catch (err) {
    toast(err.message || "Wrong unlock code", "bad");
  }
}

async function lockNow() {
  try {
    await api.lock();
    toast("Dashboard locked", "ok");
  } catch (err) {
    toast("Could not lock", "bad");
  }
}

async function toggleLock() {
  if (store.token && !(store.state && store.state.locked)) await lockNow();
  else await openUnlock();
}

function subscribeRefreshLockUi() {
  updateTopbar();
}

async function toggleRecord() {
  if (!store.token) { await openUnlock(); return; }
  try {
    const recording = !!(store.state && store.state.recording);
    if (recording) {
      await api.recordStop();
      toast("Recording stopped", "ok");
    } else {
      await api.recordStart();
      toast("Recording started", "ok");
    }
  } catch (err) {
    toast(err.message || "Recording request failed", "bad");
  }
}

// ------------------------------------------------------------------ top bar + alerts

function updateTopbar() {
  const state = store.state;
  const session = (state && state.session) || {};

  const conn = $("#connPill");
  if (!store.connected) {
    conn.textContent = "offline";
    conn.className = "pill pill-muted";
  } else {
    conn.textContent = `live · ${store.latencyMs ?? "—"} ms`;
    conn.className = "pill pill-green";
  }

  $("#latency").textContent = store.latencyMs !== null ? `${store.latencyMs} ms` : "";

  const op = $("#opmodePill");
  if (!store.connected) {
    op.textContent = "no hub";
    op.className = "pill pill-red";
  } else if (!session.running) {
    op.textContent = "no opmode";
    op.className = "pill pill-muted";
  } else {
    op.textContent = `${session.kind === "auto" ? "AUTO" : "TELEOP"} · ${session.opMode || "running"}`;
    op.className = "pill " + (session.kind === "auto" ? "pill-accent" : "pill-green");
  }

  const rec = $("#recordPill");
  const recording = !!(state && state.recording);
  rec.classList.toggle("hidden", !recording);
  if (recording) rec.textContent = `● REC ${state.recorded || 0}`;

  const unlocked = !!store.token && !(state && state.locked);
  $("#lockLabel").textContent = unlocked ? "Unlocked" : "Locked";
  $("#lockIcon").className = "dot " + (unlocked ? "dot-amber" : "dot-green");
  document.body.classList.toggle("is-unlocked", unlocked);

  // alert pill
  const alerts = computeAlerts(state, store.connected, alertMem);
  const issues = alerts.filter((a) => a.sev === "warn" || a.sev === "bad");
  const pill = $("#alertPill");
  if (pill) {
    pill.textContent = `${issues.length} alert${issues.length === 1 ? "" : "s"}`;
    pill.className = "pill " + (issues.some((a) => a.sev === "bad") ? "pill-red" : "pill-amber") + (issues.length ? "" : " hidden");
  }

  // toast new warnings/errors once
  for (const alert of issues) {
    const key = `${alert.id}:${alert.sev}`;
    if (seenAlerts.has(key)) continue;
    seenAlerts.add(key);
    if (state) toast(alert.text, alert.sev === "bad" ? "bad" : "warn", 4200);
  }
  // allow repeat toasts after the condition clears
  for (const key of Array.from(seenAlerts)) {
    const id = key.split(":")[0];
    if (!issues.some((a) => a.id === id)) seenAlerts.delete(key);
  }
}

// ------------------------------------------------------------------ palette

function paletteCommands() {
  const cmds = ROUTES.map((r) => ({
    label: `Go to ${r.label}`,
    sub: `page · key ${r.key}`,
    run: () => { location.hash = `#/${r.id}`; },
  }));
  cmds.push({
    label: store.token ? "Lock dashboard" : "Unlock dashboard (code)",
    sub: "action · L",
    run: () => toggleLock(),
  });
  cmds.push({
    label: store.state && store.state.recording ? "Stop recording" : "Start recording",
    sub: "action · R",
    run: () => toggleRecord(),
  });
  cmds.push({
    label: "Reset overview layout",
    sub: "action · show every widget",
    run: () => { saveHiddenWidgets(new Set()); toast("Overview layout reset", "ok"); },
  });
  cmds.push({
    label: "Toggle field 2D / 3D view",
    sub: "page · Field",
    run: () => {
      const mode = localStorage.getItem("biobuzz.dashboard.fieldMode") === "2d" ? "3d" : "2d";
      localStorage.setItem("biobuzz.dashboard.fieldMode", mode);
      location.hash = "#/field";
      if (routeId() === "field") renderRoute();
      toast(`Field view: ${mode.toUpperCase()}`, "ok");
    },
  });
  for (const preset of [TEAM_AUTO_START, ...START_PRESETS]) {
    cmds.push({
      label: `Start pose: ${preset.name}`,
      sub: `field · ${preset.x}, ${preset.y}, ${preset.heading}°`,
      run: () => {
        saveStartPose({ ...preset });
        toast(`Start pose set: ${preset.name}`, "ok");
      },
    });
  }
  return cmds;
}

function renderPalette() {
  const q = $("#paletteInput").value.trim().toLowerCase();
  const all = paletteCommands();
  paletteItems = all
    .map((cmd) => ({ cmd, score: matchScore(cmd, q) }))
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 40)
    .map((x) => x.cmd);
  if (paletteIndex >= paletteItems.length) paletteIndex = Math.max(0, paletteItems.length - 1);
  const list = clear($("#paletteList"));
  if (!paletteItems.length) {
    list.append(el("div", { class: "palette-empty" }, "No matching commands"));
    return;
  }
  paletteItems.forEach((cmd, i) => {
    list.append(el("div", {
      class: "palette-item" + (i === paletteIndex ? " active" : ""),
      onmousemove: () => { if (paletteIndex !== i) { paletteIndex = i; markPaletteActive(); } },
      onclick: () => runPaletteItem(i),
    },
      el("span", {}, cmd.label),
      el("span", { class: "p-sub" }, cmd.sub || "")));
  });
}

function matchScore(cmd, q) {
  if (!q) return 1;
  const hay = `${cmd.label} ${cmd.sub || ""}`.toLowerCase();
  if (hay.startsWith(q)) return 100;
  if (hay.includes(q)) return 50;
  // subsequence match
  let qi = 0;
  for (const ch of hay) {
    if (ch === q[qi]) qi++;
    if (qi === q.length) return 10;
  }
  return -1;
}

function markPaletteActive() {
  const items = document.querySelectorAll(".palette-item");
  items.forEach((node, i) => node.classList.toggle("active", i === paletteIndex));
  const current = items[paletteIndex];
  if (current && current.scrollIntoView) current.scrollIntoView({ block: "nearest" });
}

function runPaletteItem(index) {
  const cmd = paletteItems[index];
  if (!cmd) return;
  closePalette();
  setTimeout(() => { try { cmd.run(); } catch (err) { toast(String(err && err.message || err), "bad"); } }, 0);
}

function openPalette() {
  paletteOpen = true;
  paletteIndex = 0;
  const root = $("#palette");
  root.classList.remove("hidden");
  const input = $("#paletteInput");
  input.value = "";
  renderPalette();
  setTimeout(() => input.focus(), 0);
}

function closePalette() {
  paletteOpen = false;
  $("#palette").classList.add("hidden");
}

// ------------------------------------------------------------------ boot

function isTyping(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function boot() {
  initModalShell();
  buildNav();

  // alert pill in top bar
  const alertPill = el("button", { id: "alertPill", class: "pill pill-amber hidden", type: "button", title: "View alerts", onclick: () => { location.hash = "#/overview"; } }, "");
  $(".topbar-left").append(alertPill);

  $("#lockBtn").addEventListener("click", () => toggleLock());
  $("#paletteBtn").addEventListener("click", () => openPalette());

  const paletteInput = $("#paletteInput");
  paletteInput.addEventListener("input", () => { paletteIndex = 0; renderPalette(); });
  paletteInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      paletteIndex = Math.min(paletteItems.length - 1, paletteIndex + 1);
      markPaletteActive();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      paletteIndex = Math.max(0, paletteIndex - 1);
      markPaletteActive();
    } else if (e.key === "Enter") {
      e.preventDefault();
      runPaletteItem(paletteIndex);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closePalette();
    }
  });
  $("#palette").addEventListener("mousedown", (e) => { if (e.target.id === "palette") closePalette(); });

  window.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (paletteOpen) closePalette(); else openPalette();
      return;
    }
    if (e.key === "Escape") {
      if (paletteOpen) { closePalette(); return; }
      if (!$("#modalRoot").classList.contains("hidden")) { closeModal(); return; }
    }
    if (paletteOpen || !$("#modalRoot").classList.contains("hidden")) return;
    if (isTyping(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const key = e.key.toLowerCase();
    const route = ROUTES.find((r) => r.key === key);
    if (route) {
      e.preventDefault();
      location.hash = `#/${route.id}`;
      return;
    }
    if (key === "l") { e.preventDefault(); toggleLock(); return; }
    if (key === "r") { e.preventDefault(); toggleRecord(); return; }
    if (key === "/") {
      e.preventDefault();
      if (routeId() !== "tuning") { location.hash = "#/tuning"; setTimeout(() => { const s = document.querySelector('input[type="search"]'); if (s) s.focus(); }, 250); }
      else { const s = document.querySelector('input[type="search"]'); if (s) s.focus(); }
    }
  });

  window.addEventListener("biobuzz:unlock", () => openUnlock());
  window.addEventListener("biobuzz:layout", () => { if (active && active.id === "overview") renderRoute(); });

  window.addEventListener("hashchange", renderRoute);
  if (!location.hash) location.replace("#/overview");

  subscribe((reason) => { if (reason === "state" || reason === "lock" || reason === "settings") updateTopbar(); });

  startPolling();
  renderRoute();
  updateTopbar();
}

boot();
