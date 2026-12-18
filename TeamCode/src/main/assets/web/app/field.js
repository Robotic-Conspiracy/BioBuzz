// Field tab: live 3D field + StarterBot, 2D toggle, camera presets, start-pose picker.
import { el, fmt } from "./ui.js";
import { store, subscribe } from "./store.js";
import { loadStartPose } from "./fielddata.js";
import { drawField2D } from "./field2d.js";
import { createStartPicker } from "./startpicker.js";

const CAMERA_LABELS = { overview: "Overview", top: "Top", follow: "Follow", driver: "Driver", free: "Free orbit" };

export function createFieldPage() {
  let unsub = null;
  let field3d = null;
  let host3d = null;
  let host2d = null;
  let canvas2d = null;
  let view3d = true;
  let resizeObs = null;
  let keep = null;
  let disposed = false;
  let startPose = loadStartPose();
  let showTrail = true;
  let showWaypoints = true;
  let view = null;
  let onStartPose = null;

  async function mount(root) {
    disposed = false;
    view3d = localStorage.getItem("biobuzz.dashboard.fieldMode") !== "2d";
    startPose = loadStartPose();

    const stage = el("div", { class: "field-stage" });
    const overlay = el("div", { class: "field-overlay" });
    const hud = el("div", { class: "field-hud" });
    const help = el("div", { class: "field-help" }, "Drag orbit · Shift/right-drag pan · wheel zoom");
    stage.append(overlay, hud, help);

    // camera buttons + mode toggle
    const camBtns = {};
    const camRow = el("div", { class: "row" });
    for (const cam of ["overview", "top", "follow", "driver"]) {
      const btn = el("button", { class: "btn btn-sm", type: "button", onclick: () => field3d && field3d.setCamera(cam) }, CAMERA_LABELS[cam]);
      camBtns[cam] = btn;
      camRow.append(btn);
    }
    const modeBtn = el("button", { class: "btn btn-sm", type: "button", onclick: toggleMode }, view3d ? "2D map" : "3D view");
    const trailBtn = el("button", { class: "btn btn-sm", type: "button", onclick: toggleTrail }, "Trail: on");
    const wpBtn = el("button", { class: "btn btn-sm", type: "button", onclick: toggleWaypoints }, "Waypoints: on");
    overlay.append(camRow, modeBtn, trailBtn, wpBtn);

    host3d = el("div", { style: "position:absolute;inset:0" });
    host2d = el("div", { class: "hidden", style: "position:absolute;inset:0;display:flex;align-items:center;justify-content:center" });
    canvas2d = el("canvas", { style: "width:100%;height:100%;display:block" });
    host2d.append(canvas2d);
    stage.append(host3d, host2d);

    // side panel
    const pickerBody = el("div", {});
    const startCard = el("div", { class: "card" },
      el("div", { class: "card-head" },
        el("div", {}, el("div", { class: "card-title" }, "Starting position"), el("div", { class: "card-sub" }, "G304 legal presets or custom pose")),
      ),
      el("div", { class: "card-body" }, pickerBody));
    const picker = createStartPicker(pickerBody, {
      onChange: (pose) => {
        startPose = pose;
        if (field3d) field3d.setStartPose(startPose);
        draw2d();
      },
    });

    const infoCard = el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "How to read the field")),
      el("div", { class: "card-body prose" },
        el("ul", {},
          el("li", {}, "Red alliance wall at x = 0, blue alliance wall at x = 144 in."),
          el("li", {}, "Canvas/3D +y (far wall) is opposite the audience wall (y = 0)."),
          el("li", {}, "Purple line is the recorded robot trail; blue dots are blue auto waypoints."),
          el("li", {}, "Robot pose only appears once an autonomous OpMode publishes Pinpoint pose."),
          el("li", {}, "The green dashed box marks the chosen start pose for recorder/replay."))));

    const side = el("div", { class: "side-stack" }, startCard, infoCard);

    view = el("div", {});
    view.append(
      el("div", { class: "page-head" },
        el("div", {}, el("h2", {}, "Field"), el("p", {}, "Live 3D view of the 144 × 144 in BIOBUZZ field and the goBILDA mecanum StarterBot. Toggle 2D for a top-down canvas map."))),
      el("div", { class: "field-layout" }, stage, side));
    root.append(view);

    keep = { hud, camBtns, modeBtn, stage, overlay };

    // load Three.js lazily so the other tabs stay light
    if (view3d) {
      try {
        const mod = await import("./field3d.js");
        if (disposed) return;
        field3d = new mod.Field3D(host3d);
        field3d.onCameraChange = (mode) => { markCamera(mode); };
        field3d.setStartPose(startPose);
        host2d.classList.add("hidden");
        host3d.classList.remove("hidden");
        markCamera(field3d.cameraMode);
      } catch (err) {
        console.error("3D view failed, falling back to 2D", err);
        view3d = false;
        host3d.classList.add("hidden");
        host2d.classList.remove("hidden");
        keep.modeBtn.textContent = "3D view";
      }
    } else {
      host3d.classList.add("hidden");
      host2d.classList.remove("hidden");
    }

    resizeObs = new ResizeObserver(() => draw2d());
    resizeObs.observe(stage);

    onStartPose = () => {
      startPose = loadStartPose();
      picker.refresh();
      if (field3d) field3d.setStartPose(startPose);
      draw2d();
      update();
    };
    window.addEventListener("biobuzz:startpose", onStartPose);
    unsub = subscribe((reason) => { if (reason === "state") update(); });
    update();
  }

  function markCamera(mode) {
    if (!keep) return;
    for (const [cam, btn] of Object.entries(keep.camBtns)) {
      btn.classList.toggle("btn-primary", cam === mode);
    }
  }

  function toggleMode() {
    if (!keep) return;
    if (view3d) {
      // switch to 2D
      if (field3d) { field3d.dispose(); field3d = null; }
      host3d.replaceChildren();
      view3d = false;
      localStorage.setItem("biobuzz.dashboard.fieldMode", "2d");
      keep.modeBtn.textContent = "3D view";
      host3d.classList.add("hidden");
      host2d.classList.remove("hidden");
      draw2d();
      return;
    }
    view3d = true;
    localStorage.setItem("biobuzz.dashboard.fieldMode", "3d");
    keep.modeBtn.textContent = "2D map";
    mount3d();
  }

  async function mount3d() {
    try {
      const mod = await import("./field3d.js");
      if (disposed || !keep || !view3d) return;
      if (!field3d) field3d = new mod.Field3D(host3d);
      field3d.onCameraChange = (mode) => markCamera(mode);
      field3d.setStartPose(startPose);
      field3d.setOverlays({ trail: showTrail, waypoints: showWaypoints });
      host2d.classList.add("hidden");
      host3d.classList.remove("hidden");
    } catch (err) {
      console.error("3D view failed", err);
      view3d = false;
      keep.modeBtn.textContent = "3D view";
      host3d.classList.add("hidden");
      host2d.classList.remove("hidden");
      draw2d();
    }
  }

  function toggleTrail() {
    showTrail = !showTrail;
    const btn = Array.from(keep.overlay.querySelectorAll("button")).find((b) => b.textContent.startsWith("Trail"));
    if (btn) btn.textContent = `Trail: ${showTrail ? "on" : "off"}`;
    if (field3d) field3d.showTrail = showTrail;
    draw2d();
  }

  function toggleWaypoints() {
    showWaypoints = !showWaypoints;
    const btn = Array.from(keep.overlay.querySelectorAll("button")).find((b) => b.textContent.startsWith("Waypoints"));
    if (btn) btn.textContent = `Waypoints: ${showWaypoints ? "on" : "off"}`;
    if (field3d) field3d.setOverlays({ trail: showTrail, waypoints: showWaypoints });
    draw2d();
  }

  function currentPose() {
    const pose = store.state && store.state.pose;
    return pose && pose.valid ? pose : null;
  }

  function draw2d() {
    if (view3d || !canvas2d) return;
    const state = store.state;
    drawField2D(canvas2d, {
      pose: currentPose(),
      trail: showTrail && state ? state.trail : null,
      startPose,
      waypoints: showWaypoints,
      padTop: 52,
      padBottom: 76,
      padSide: 16,
    });
  }

  function update() {
    const state = store.state;
    const pose = currentPose();
    if (field3d) {
      field3d.update(state || {});
      field3d.showTrail = showTrail;
    }
    if (!view3d) draw2d();

    if (!keep) return;
    const auto = (state && state.auto) || {};
    keep.hud.replaceChildren(
      el("div", {}, el("b", {}, "Pose "), pose ? `x ${fmt(pose.x, 2)}  y ${fmt(pose.y, 2)}  θ ${fmt(pose.heading, 1)}°` : "no pose"),
      el("div", {}, el("b", {}, "Start "), `${startPose.name || "custom"} · ${fmt(startPose.x, 1)}, ${fmt(startPose.y, 1)} · ${fmt(startPose.heading, 0)}°`),
      el("div", {}, el("b", {}, "Auto "), auto.state ? `${auto.state} · ${auto.path || "—"}` : "idle"),
    );
  }

  function unmount() {
    disposed = true;
    if (unsub) unsub();
    unsub = null;
    if (resizeObs) resizeObs.disconnect();
    resizeObs = null;
    if (onStartPose) window.removeEventListener("biobuzz:startpose", onStartPose);
    onStartPose = null;
    if (field3d) { field3d.dispose(); field3d = null; }
    keep = null;
    view = null;
    if (host3d) host3d.replaceChildren();
    canvas2d = null;
  }

  return { title: "Field", mount, unmount };
}
