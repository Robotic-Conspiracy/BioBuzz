// Overview tab: live tiles, launcher/battery charts, drive meters, gamepad and alerts.
import { el, fmt, fmtSigned } from "./ui.js";
import { store, subscribe } from "./store.js";
import { LineChart, sparkline, meterRow, updateMeterRow } from "./charts.js";
import { createGamepad } from "./gamepad.js";
import { computeAlerts, createAlertsPanel, createAlertMemory } from "./alerts.js";
import { FIELD } from "./fielddata.js";

export function hiddenWidgets() {
  try {
    const raw = JSON.parse(localStorage.getItem("biobuzz.dashboard.hiddenWidgets") || "[]");
    return new Set(Array.isArray(raw) ? raw : []);
  } catch { return new Set(); }
}

export function saveHiddenWidgets(set) {
  localStorage.setItem("biobuzz.dashboard.hiddenWidgets", JSON.stringify(Array.from(set)));
  window.dispatchEvent(new CustomEvent("biobuzz:layout"));
}

export const WIDGETS = [
  { id: "session", label: "Session" },
  { id: "launcher", label: "Launcher tile" },
  { id: "battery", label: "Battery tile" },
  { id: "drivemode", label: "Drive mode tile" },
  { id: "pose", label: "Robot pose tile" },
  { id: "launcher-chart", label: "Launcher chart" },
  { id: "drive", label: "Drive power meters" },
  { id: "intake", label: "Intake & feeder meters" },
  { id: "auto", label: "Autonomous card" },
  { id: "gamepad", label: "Gamepad visualizer" },
  { id: "alerts", label: "Alerts & health" },
];

const DRIVE_MODE_NAMES = ["Normal", "Always inverted", "Invert while intaking"];

export function createOverviewPage() {
  let unsub = null;
  const charts = [];
  let mem = createAlertMemory();
  let spark = null;
  let keep = null;
  const view = el("div", {});

  function widget(id, node) {
    if (hiddenWidgets().has(id)) node.classList.add("hidden");
    node.dataset.widget = id;
    return node;
  }

  function mount(root) {
    view.replaceChildren();
    mem = createAlertMemory();

    keep = {};

    const statusPill = el("span", { class: "pill pill-muted" }, "idle");
    keep.loop = el("span", {}, "0 ", el("span", { class: "unit" }, "loops"));
    const opModeText = el("div", { class: "mono small muted", style: "margin-top:2px" }, "—");
    keep.opModeText = opModeText;
    keep.statusPill = statusPill;
    const sessionTile = widget("session", el("div", { class: "card" },
      el("div", { class: "tile" },
        el("div", { class: "tile-label" }, "Session", statusPill),
        el("div", { class: "tile-value" }, keep.loop),
        opModeText,
      )));

    keep.launcherVal = el("span", {}, "—", el("span", { class: "unit" }, "ticks/s"));
    keep.launcherPill = el("span", { class: "pill pill-muted" }, "idle");
    keep.launcherFoot = el("div", { class: "tile-foot" }, "target —");
    const launcherTile = widget("launcher", el("div", { class: "card" },
      el("div", { class: "tile" },
        el("div", { class: "tile-label" }, "Launcher velocity", keep.launcherPill),
        el("div", { class: "tile-value" }, keep.launcherVal),
        keep.launcherFoot,
      )));

    keep.batteryVal = el("span", {}, "—", el("span", { class: "unit" }, "V"));
    keep.batteryFoot = el("div", { class: "tile-foot" }, "no sensor");
    const sparkHost = el("div", { style: "margin-top:4px" });
    const batteryTile = widget("battery", el("div", { class: "card" },
      el("div", { class: "tile" },
        el("div", { class: "tile-label" }, "Battery"),
        el("div", { class: "tile-value" }, keep.batteryVal),
        keep.batteryFoot,
        sparkHost,
      )));

    keep.modeVal = el("div", { class: "tile-value", style: "font-size:18px" }, "—");
    const modeTile = widget("drivemode", el("div", { class: "card" },
      el("div", { class: "tile" },
        el("div", { class: "tile-label" }, "Drive mode"),
        keep.modeVal,
        el("div", { class: "tile-foot" }, "D-pad ↑ always inverted · ↓ invert while intaking"),
      )));

    keep.poseVal = el("div", { class: "tile-value", style: "font-size:16px" }, "no pose");
    keep.poseFoot = el("div", { class: "tile-foot" }, "Pinpoint pose (inches)");
    const poseTile = widget("pose", el("div", { class: "card" },
      el("div", { class: "tile" },
        el("div", { class: "tile-label" }, "Robot pose"),
        keep.poseVal,
        keep.poseFoot,
      )));

    const launcherChartHost = el("div", { class: "card-body" });
    const launcherCard = widget("launcher-chart", el("div", { class: "card span-2" },
      el("div", { class: "card-head" },
        el("div", {}, el("div", { class: "card-title" }, "Launcher velocity vs target"), el("div", { class: "card-sub" }, "last 60 seconds")),
        el("div", { class: "legend" },
          el("span", { class: "legend-item" }, el("span", { class: "legend-swatch", style: "background:#6e79ff" }), "velocity"),
          el("span", { class: "legend-item" }, el("span", { class: "legend-swatch", style: "background:#f5c451" }), "target"))),
      launcherChartHost));

    const batteryChartHost = el("div", { class: "card-body" });
    const batteryCard = widget("battery-chart", el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Battery voltage"), el("div", { class: "card-sub" }, "last 60 seconds")),
      batteryChartHost));

    keep.driveRows = {
      lf: meterRow("Left front", 0, -1, 1),
      rf: meterRow("Right front", 0, -1, 1),
      lb: meterRow("Left back", 0, -1, 1),
      rb: meterRow("Right back", 0, -1, 1),
    };
    const driveCard = widget("drive", el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Drive power"), el("div", { class: "card-sub" }, "scaled −1…1")),
      el("div", { class: "card-body meter-list" }, Object.values(keep.driveRows))));

    keep.intakeRow = meterRow("Intake", 0, -1, 1);
    keep.feederRow = meterRow("Feeder (windmill)", 0, -1, 1);
    keep.flowerRow = meterRow("Flower servo", 0, 0, 1);
    keep.flowerNote = el("div", { class: "card-foot" }, "Flower intake: folded");
    const intakeCard = widget("intake", el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Intake & feeder")),
      el("div", { class: "card-body meter-list" }, keep.intakeRow, keep.feederRow, keep.flowerRow),
      keep.flowerNote));

    keep.autoPill = el("span", { class: "pill pill-muted" }, "idle");
    keep.autoPath = el("div", { class: "mono small muted", style: "margin-top:8px" }, "—");
    const autoCard = widget("auto", el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Autonomous")),
      el("div", { class: "card-body" },
        el("div", { class: "row-between" }, el("span", { class: "muted small" }, "State"), keep.autoPill),
        keep.autoPath)));

    const pad = createGamepad();
    keep.pad = pad;
    const gamepadCard = widget("gamepad", el("div", { class: "card gamepad-card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Gamepad 1")),
      el("div", { class: "card-body" }, pad.node)));

    keep.alertPanel = createAlertsPanel();
    const alertsCard = widget("alerts", el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Alerts & health")),
      el("div", { class: "card-body" }, keep.alertPanel.node)));

    keep.launcherChart = new LineChart(launcherChartHost, {
      series: [
        { key: "launcherVel", label: "velocity", color: "#6e79ff" },
        { key: "launcherTarget", label: "target", color: "#f5c451" },
      ],
      height: 150, min: 0, max: null, unit: "ticks/s",
    });
    keep.batteryChart = new LineChart(batteryChartHost, {
      series: [{ key: "batteryV", label: "battery", color: "#3ddc84" }],
      height: 110, showLegend: false, unit: "V",
    });
    charts.length = 0;
    charts.push(keep.launcherChart, keep.batteryChart);

    spark = sparkline([], { height: 26, color: "#3ddc84" });
    sparkHost.append(spark);
    const batteryHistory = [];

    view.append(el("div", { class: "page-head" },
      el("div", {}, el("h2", {}, "Overview"),
        el("p", {}, `Live telemetry from the hub, polled at 10 Hz. Field frame: ${FIELD.width} × ${FIELD.height} in, red wall at x = 0, blue wall at x = ${FIELD.width} in.`))));

    view.append(el("div", { class: "grid grid-4 mb-12" }, sessionTile, launcherTile, batteryTile, modeTile));
    view.append(el("div", { class: "grid grid-2 mb-12" }, poseTile, autoCard, launcherCard, batteryCard, driveCard, intakeCard, gamepadCard, alertsCard));
    root.append(view);

    keep.batteryHistory = batteryHistory;
    unsub = subscribe((reason) => { if (reason === "state" || reason === "lock") update(); });
    update();
  }

  function update() {
    if (!keep) return;
    const state = store.state;
    const connected = store.connected;
    const tel = (state && state.telemetry) || {};
    const session = (state && state.session) || {};
    const auto = (state && state.auto) || {};
    const pose = (state && state.pose) || {};

    // session
    const kind = session.kind || "idle";
    keep.statusPill.textContent = !connected ? "offline" : !session.running ? "no opmode" : kind === "auto" ? "autonomous" : "teleop";
    keep.statusPill.className = "pill " + (!connected ? "pill-red" : session.running ? "pill-green" : "pill-muted");
    keep.loop.firstChild.nodeValue = String(session.loopCount || 0) + " ";
    keep.opModeText.textContent = session.opMode ? session.opMode : "start a TeleOp or Autonomous on the Driver Station";

    // launcher
    const vel = Number(tel.launcherVel) || 0;
    const target = Number(tel.launcherTarget) || 0;
    const ready = !!tel.launcherReady;
    keep.launcherVal.firstChild.nodeValue = fmt(vel, 0);
    const spinning = Math.abs(vel) > 20 || target > 100;
    keep.launcherPill.textContent = ready ? "at target" : spinning ? "spinning up" : "idle";
    keep.launcherPill.className = "pill " + (ready ? "pill-green" : spinning ? "pill-amber" : "pill-muted");
    keep.launcherFoot.textContent = `target ${fmt(target, 0)} ticks/s · P ${fmt(tel.pidP, 1)} I ${fmt(tel.pidI, 2)} D ${fmt(tel.pidD, 2)} F ${fmt(tel.pidF, 2)}`;

    // battery
    const battery = Number(tel.batteryV) || 0;
    keep.batteryVal.firstChild.nodeValue = battery > 0 ? battery.toFixed(2) : "—";
    keep.batteryFoot.textContent = battery <= 0 ? "no voltage sensor"
      : battery < 11.5 ? "LOW — charge now" : battery < 12.2 ? "getting low" : "healthy";
    keep.batteryFoot.className = "tile-foot " + (battery <= 0 ? "muted" : battery < 11.5 ? "bad" : battery < 12.2 ? "warn" : "muted");
    if (battery > 0) {
      keep.batteryHistory.push(battery);
      if (keep.batteryHistory.length > 120) keep.batteryHistory.shift();
      if (spark && spark.setValues) spark.setValues(keep.batteryHistory);
    }

    // drive mode + pose
    const mode = Number(tel.driveMode) || 0;
    keep.modeVal.textContent = DRIVE_MODE_NAMES[mode] || `Mode ${mode}`;
    if (pose.valid) {
      keep.poseVal.textContent = `x ${fmt(pose.x, 1)}  y ${fmt(pose.y, 1)}  θ ${fmt(pose.heading, 0)}°`;
      const age = Math.max(0, (Date.now() - (pose.atMs || Date.now())) / 1000);
      keep.poseFoot.textContent = `Pinpoint pose · updated ${age.toFixed(1)}s ago`;
    } else {
      keep.poseVal.textContent = "no pose";
      keep.poseFoot.textContent = "Teleop does not publish Pinpoint pose; run auto";
    }

    // charts
    keep.launcherChart.setData(store.history);
    keep.batteryChart.setData(store.history.filter((r) => r.batteryV > 0));

    // meters
    updateMeterRow(keep.driveRows.lf, tel.lf || 0, -1, 1);
    updateMeterRow(keep.driveRows.rf, tel.rf || 0, -1, 1);
    updateMeterRow(keep.driveRows.lb, tel.lb || 0, -1, 1);
    updateMeterRow(keep.driveRows.rb, tel.rb || 0, -1, 1);
    updateMeterRow(keep.intakeRow, tel.intakePower || 0, -1, 1);
    updateMeterRow(keep.feederRow, tel.windmillPower || 0, -1, 1, { format: (v) => fmtSigned(v, 2) });
    updateMeterRow(keep.flowerRow, tel.flowerServo || 0, 0, 1, { format: (v) => v.toFixed(2) });
    keep.flowerNote.textContent = tel.flowerExtended ? "Flower intake: extended (A held)" : "Flower intake: folded";

    // auto
    const st = auto.state || "";
    keep.autoPill.textContent = st || (auto.ready ? "idle" : "disabled");
    keep.autoPill.className = "pill " + (!auto.ready ? "pill-amber" : st === "Intaking" || st === "Shooting" ? "pill-accent" : "pill-muted");
    keep.autoPath.textContent = auto.path ? `path: ${auto.path}` : auto.ready ? "no active path" : "missing hardware disables auto";

    // gamepad
    keep.pad.update((state && state.gamepad) || {});

    // alerts
    keep.alertPanel.update(computeAlerts(state, connected, mem));
  }

  function unmount() {
    if (unsub) unsub();
    unsub = null;
    for (const c of charts) c.destroy();
    charts.length = 0;
    keep = null;
    spark = null;
  }

  return { title: "Overview", mount, unmount };
}
