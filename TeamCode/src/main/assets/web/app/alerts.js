// Health alerts derived from live state. Every page can render the same list.
import { el } from "./ui.js";

export function createAlertMemory() {
  return { launcherStalledSince: 0, lastSeverity: {} };
}

export function computeAlerts(state, connected, mem) {
  const now = Date.now();
  const out = [];
  const add = (id, sev, text) => out.push({ id, sev, text });
  const session = (state && state.session) || {};
  const tel = (state && state.telemetry) || {};
  const auto = (state && state.auto) || {};
  const pose = (state && state.pose) || {};

  if (!connected) add("disconnected", "bad", "Hub unreachable — retrying every 100 ms.");
  if (state) {
    if (session.missingHardware) add("missing-hw", "warn", `Missing hardware: ${session.missingHardware}`);
    if (session.running && session.lastLoopAtMs && now - session.lastLoopAtMs > 800) {
      add("loop-stale", "warn", `OpMode loop is stale (${Math.round((now - session.lastLoopAtMs) / 100) / 10}s since last update).`);
    }
    const battery = Number(tel.batteryV) || 0;
    if (battery > 0 && battery < 11.5) add("battery-low", "bad", `Battery low: ${battery.toFixed(2)} V — charge now.`);
    else if (battery > 0 && battery < 12.2) add("battery-warn", "warn", `Battery getting low: ${battery.toFixed(2)} V.`);
    // launcher not reaching target while a target is commanded
    const target = Number(tel.launcherTarget) || 0;
    const vel = Number(tel.launcherVel) || 0;
    const needsSpin = target > 100 && (session.kind === "teleop" || session.kind === "auto");
    const within = tel.launcherReady || Math.abs(vel - target) <= Math.max(30, Math.abs(target) * 0.04);
    if (needsSpin && !within) {
      if (!mem.launcherStalledSince) mem.launcherStalledSince = now;
      if (now - mem.launcherStalledSince > 3000) {
        add("launcher-stall", "warn", `Launcher is at ${vel.toFixed(0)} / ${target.toFixed(0)} ticks/s for over 3 s.`);
      }
    } else {
      mem.launcherStalledSince = 0;
    }
    if (state.locked) add("locked", "ok", "Dashboard is locked. Unlock to change tuning.");
    else add("unlocked", "info", "Dashboard is unlocked — tuning edits are allowed.");
    if (session.kind === "auto" && !auto.ready) add("auto-disabled", "warn", "Auto is disabled on this robot (missing hardware).");
    if (session.kind === "auto" && auto.ready && !pose.valid) add("no-pose", "warn", "No Pinpoint pose yet.");
  }
  return out;
}

/** Standalone alerts panel with stable DOM (redraw on change). */
export function createAlertsPanel() {
  const node = el("div", { class: "alert-list" });
  let lastKey = "";
  return {
    node,
    update(alerts) {
      const key = alerts.map((a) => a.id + ":" + a.sev).join("|");
      if (key === lastKey) return;
      lastKey = key;
      node.replaceChildren();
      if (!alerts.length) {
        node.append(el("div", { class: "empty" }, el("strong", {}, "All clear"), "No active alerts."));
        return;
      }
      for (const a of alerts) {
        node.append(el("div", { class: `alert alert-${a.sev === "bad" ? "bad" : a.sev === "warn" ? "warn" : "ok"}` },
          el("span", { class: `dot dot-${a.sev === "bad" ? "red" : a.sev === "warn" ? "amber" : a.sev === "info" ? "accent" : "green"}` }),
          el("span", {}, a.text)));
      }
    },
  };
}
