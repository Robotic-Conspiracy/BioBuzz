// Match recorder + replay: record on the hub, inspect/download, replay timeline synced to charts/map.
import { el, toast, fmt, clock } from "./ui.js";
import { store, subscribe, api } from "./store.js";
import { LineChart } from "./charts.js";
import { drawField2D } from "./field2d.js";
import { createStartPicker } from "./startpicker.js";
import { loadStartPose } from "./fielddata.js";

const KEY_NAMES = ["t", "x", "y", "heading", "launcherVel", "launcherTarget", "batteryV", "lf", "rf", "lb", "rb", "intake", "windmill"];

export function createRecorderPage() {
  let unsub = null;
  let keep = null;
  let rec = { count: 0, durationMs: 0, samples: [] };
  let rows = [];
  let cursor = 0;
  let playing = false;
  let speed = 1;
  let raf = 0;
  let anchor = null;
  let lastUiPaint = 0;
  let startPose = loadStartPose();
  let hasPose = false;
  let onStartPose = null;

  async function mount(root) {
    cursor = 0; playing = false; speed = 1; rec = { count: 0, durationMs: 0, samples: [] }; rows = [];
    startPose = loadStartPose();

    const view = el("div", {});
    root.append(view);

    view.append(el("div", { class: "page-head" },
      el("div", {},
        el("h2", {}, "Recorder & replay"),
        el("p", {}, "Samples every OpMode loop on the hub (pose, speed, target, battery, drive, intake, feeder). Pick the starting position first so the replay map lines up with the field; download JSON/CSV locally."))));

    const recPill = el("span", { class: "pill pill-muted" }, "idle");
    const countEl = el("div", { class: "rec-stat" }, el("div", { class: "k" }, "Samples"), el("div", { class: "v" }, "0"));
    const durEl = el("div", { class: "rec-stat" }, el("div", { class: "k" }, "Duration"), el("div", { class: "v" }, "0.0 s"));
    const startBtn = el("button", { class: "btn btn-primary", type: "button", onclick: () => startRecording() }, "● Start recording");
    const stopBtn = el("button", { class: "btn btn-danger", type: "button", onclick: () => stopRecording() }, "■ Stop");
    const loadBtn = el("button", { class: "btn", type: "button", onclick: () => loadLatest() }, "Load recording");
    const jsonBtn = el("button", { class: "btn", type: "button", onclick: () => downloadJson() }, "Download JSON");
    const csvBtn = el("button", { class: "btn", type: "button", onclick: () => downloadCsv() }, "Download CSV");
    const controls = el("div", { class: "card mb-12" },
      el("div", { class: "card-head" },
        el("div", {}, el("div", { class: "card-title" }, "Hub recording buffer"), el("div", { class: "card-sub" }, "ring buffer of 18,000 loop samples (~6 min)")),
        recPill),
      el("div", { class: "card-body" },
        el("div", { class: "rec-controls" }, startBtn, stopBtn, loadBtn, jsonBtn, csvBtn),
        el("div", { class: "rec-stats mt-16" }, countEl, durEl)));

    // replay area
    const launcherHost = el("div", { class: "card-body" });
    const batteryHost = el("div", { class: "card-body" });
    const slider = el("input", { type: "range", min: "0", max: "0", value: "0", step: "1", oninput: () => { cursor = Number(slider.value) || 0; paint(true); } });
    const playBtn = el("button", { class: "btn", type: "button", onclick: () => togglePlay() }, "▶ Play");
    const speedSel = el("select", { title: "Replay speed", onchange: () => { speed = Number(speedSel.value) || 1; if (playing) anchor = null; } },
      ...[0.25, 0.5, 1, 2, 4].map((s) => el("option", { value: String(s), selected: s === 1 ? true : null }, `${s}×`)));
    const readout = el("div", { class: "rec-stats mt-16" });
    const replayCard = el("div", { class: "card span-2" },
      el("div", { class: "card-head" },
        el("div", {}, el("div", { class: "card-title" }, "Replay timeline"), el("div", { class: "card-sub" }, "scrub or play the loaded recording")),
        playBtn),
      el("div", { class: "card-body" },
        el("div", { class: "timeline" }, slider, speedSel),
        readout),
      el("div", { style: "border-top:1px solid var(--line)" },
        el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Launcher velocity vs target")),
        launcherHost),
      el("div", { style: "border-top:1px solid var(--line)" },
        el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Battery voltage")),
        batteryHost));

    const launcherChart = new LineChart(launcherHost, {
      series: [
        { key: "launcherVel", label: "velocity", color: "#6e79ff" },
        { key: "launcherTarget", label: "target", color: "#f5c451" },
      ],
      height: 150, min: 0, max: null, unit: "ticks/s",
    });
    const batteryChart = new LineChart(batteryHost, {
      series: [{ key: "batteryV", label: "battery", color: "#3ddc84" }],
      height: 110, showLegend: false, unit: "V",
    });

    // map + start + events
    const mapCanvas = el("canvas", { style: "width:100%;height:100%;display:block" });
    const mapStage = el("div", { class: "field-stage rec-map" }, mapCanvas);
    const mapCard = el("div", { class: "card" },
      el("div", { class: "card-head" },
        el("div", {}, el("div", { class: "card-title" }, "Replay map"), el("div", { class: "card-sub" }, "start pose + recorded trail"))),
      el("div", { class: "card-body", style: "padding:0" }, mapStage));

    const pickerBody = el("div", {});
    const startCard = el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Robot starting position")),
      el("div", { class: "card-body" }, pickerBody));
    const picker = createStartPicker(pickerBody, {
      compact: true,
      onChange: (pose) => { startPose = pose; paintMap(); },
    });

    const eventsBody = el("div", { class: "card-body event-list" });
    const eventsCard = el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Session events")),
      eventsBody);

    view.append(el("div", { class: "grid grid-2" },
      replayCard,
      el("div", { class: "side-stack" }, mapCard, startCard, eventsCard)));

    keep = {
      view, recPill, countEl, durEl, startBtn, stopBtn, readout, launcherChart, batteryChart,
      slider, playBtn, eventsBody, mapCanvas, mapStage,
    };

    onStartPose = () => { startPose = loadStartPose(); picker.refresh(); paintMap(); };
    window.addEventListener("biobuzz:startpose", onStartPose);
    paint(true);
    loadLatest();
    unsub = subscribe((reason) => {
      if (reason === "state") {
        syncRecordingUi();
        renderEvents();
      }
    });
    syncRecordingUi();
    renderEvents();
  }

  function syncRecordingUi() {
    if (!keep) return;
    const state = store.state;
    const recording = !!(state && state.recording);
    const liveCount = (state && state.recorded) || 0;
    keep.recPill.textContent = recording ? "recording" : "idle";
    keep.recPill.className = "pill " + (recording ? "pill-red" : "pill-muted");
    keep.stopBtn.disabled = !recording;
    if (recording) {
      keep.countEl.querySelector(".v").textContent = String(liveCount);
    } else {
      paintStats();
    }
  }

  function paintStats() {
    if (!keep) return;
    keep.countEl.querySelector(".v").textContent = String(rec.count);
    keep.durEl.querySelector(".v").textContent = `${((rec.durationMs || 0) / 1000).toFixed(1)} s`;
  }

  async function startRecording() {
    try {
      await api.recordStart();
      toast("Recording started — sample count resets on the hub", "ok");
    } catch (err) {
      toast(err.message || "Cannot record", "bad");
    }
  }

  async function stopRecording() {
    try {
      await api.recordStop();
      toast("Recording stopped", "ok");
      await loadLatest();
    } catch (err) {
      toast(err.message || "Cannot stop", "bad");
    }
  }

  async function loadLatest() {
    try {
      const data = await api.record();
      rec = {
        count: Number(data.count) || 0,
        durationMs: Number(data.durationMs) || 0,
        samples: Array.isArray(data.samples) ? data.samples : [],
      };
      rows = rec.samples.map((s) => {
        const o = {};
        KEY_NAMES.forEach((k, i) => { o[k] = s[i]; });
        return o;
      });
      hasPose = rows.some((r) => Math.abs(r.x) > 1e-6 || Math.abs(r.y) > 1e-6);
      playing = false;
      if (keep) keep.playBtn.textContent = "▶ Play";
      cursor = Math.max(0, rows.length - 1);
      if (keep) keep.slider.max = String(Math.max(0, rows.length - 1));
      paint(true);
      paintStats();
    } catch (err) {
      toast("Could not load recording: " + (err.message || err), "bad");
    }
  }

  function togglePlay() {
    if (rows.length < 2) { toast("Load a recording with at least 2 samples first", "info"); return; }
    playing = !playing;
    if (playing) {
      if (cursor >= rows.length - 1) cursor = 0;
      anchor = null;
      keep.playBtn.textContent = "⏸ Pause";
      raf = requestAnimationFrame(step);
    } else {
      keep.playBtn.textContent = "▶ Play";
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function step(now) {
    if (!playing || !keep) return;
    if (!anchor) anchor = { wall: now, t: rows[cursor].t };
    const targetT = anchor.t + (now - anchor.wall) * speed;
    let moved = false;
    while (cursor < rows.length - 1 && rows[cursor + 1].t <= targetT) {
      cursor++;
      moved = true;
    }
    if (cursor >= rows.length - 1) {
      playing = false;
      keep.playBtn.textContent = "▶ Play";
    }
    if (moved || now - lastUiPaint > 80) {
      lastUiPaint = now;
      paint(false);
    }
    if (playing) raf = requestAnimationFrame(step);
  }

  function paint(force) {
    if (!keep) return;
    keep.slider.max = String(Math.max(0, rows.length - 1));
    keep.slider.value = String(cursor);
    const row = rows[cursor] || null;

    // charts show the recording up to the replay cursor; window spans the whole run
    const shown = rows.slice(0, cursor + 1);
    keep.launcherChart.windowMs = Math.max(1000, rec.durationMs + 200);
    keep.batteryChart.windowMs = Math.max(1000, rec.durationMs + 200);
    keep.launcherChart.setData(shown);
    keep.batteryChart.setData(shown.filter((r) => r.batteryV > 0));

    keep.readout.replaceChildren();
    if (!row) {
      keep.readout.append(el("span", { class: "muted small" }, "No recording loaded — press Load recording, or record a match."));
    } else {
      const items = [
        ["t", `${(row.t / 1000).toFixed(2)} s`],
        ["x", fmt(row.x, 2)],
        ["y", fmt(row.y, 2)],
        ["heading", `${fmt(row.heading, 1)}°`],
        ["launcher", `${fmt(row.launcherVel, 0)} / ${fmt(row.launcherTarget, 0)}`],
        ["battery", `${fmt(row.batteryV, 2)} V`],
        ["wheel power", `${fmt(row.lf, 2)} ${fmt(row.rf, 2)} ${fmt(row.lb, 2)} ${fmt(row.rb, 2)}`],
        ["intake / feeder", `${fmt(row.intake, 2)} / ${fmt(row.windmill, 2)}`],
      ];
      for (const [k, v] of items) {
        keep.readout.append(el("div", { class: "rec-stat" }, el("div", { class: "k" }, k), el("div", { class: "v", style: "font-size:13px" }, v)));
      }
    }
    paintMap();
  }

  function paintMap() {
    if (!keep) return;
    const row = rows[cursor];
    const pose = hasPose && row ? { x: row.x, y: row.y, heading: row.heading } : null;
    const trail = hasPose ? rows.slice(0, cursor + 1).map((r) => [r.x, r.y, r.heading, r.t]) : [];
    drawField2D(keep.mapCanvas, {
      pose,
      trail,
      startPose,
      waypoints: true,
      label: row ? `t=${(row.t / 1000).toFixed(2)}s ${hasPose ? "" : "· no pose recorded"}` : "no samples",
    });
  }

  function renderEvents() {
    if (!keep) return;
    const events = (store.state && store.state.events) || [];
    keep.eventsBody.replaceChildren();
    if (!events.length) {
      keep.eventsBody.append(el("div", { class: "empty" }, el("strong", {}, "No events"), "Run an autonomous OpMode to see path/state events."));
      return;
    }
    for (const ev of events.slice(-80).reverse()) {
      keep.eventsBody.append(el("div", { class: "event-row" },
        el("span", { class: "event-t" }, clock(ev.t)),
        el("span", { class: "event-text" }, ev.text)));
    }
  }

  function download(filename, text, type) {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = el("a", { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadJson() {
    if (!rec.count) { toast("Nothing to download", "info"); return; }
    download(`biobuzz-record-${Date.now()}.json`, JSON.stringify({
      startPose, keys: KEY_NAMES, count: rec.count, durationMs: rec.durationMs, samples: rec.samples,
    }), "application/json");
  }

  function downloadCsv() {
    if (!rec.count) { toast("Nothing to download", "info"); return; }
    const lines = [KEY_NAMES.join(",")];
    for (const s of rec.samples) lines.push(s.join(","));
    download(`biobuzz-record-${Date.now()}.csv`, lines.join("\n"), "text/csv");
  }

  function unmount() {
    if (unsub) unsub();
    unsub = null;
    if (onStartPose) window.removeEventListener("biobuzz:startpose", onStartPose);
    onStartPose = null;
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    anchor = null;
    if (keep) {
      keep.launcherChart.destroy();
      keep.batteryChart.destroy();
    }
    keep = null;
  }

  return { title: "Recorder", mount, unmount };
}
