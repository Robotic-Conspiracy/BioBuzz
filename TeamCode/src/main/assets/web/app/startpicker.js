// Starting position picker shared by the Field page and Recorder replay.
import { el, toast } from "./ui.js";
import {
  FIELD, START_PRESETS, TEAM_AUTO_START, validateStart, loadStartPose, saveStartPose,
} from "./fielddata.js";

const HEADINGS = [0, 90, 180, 270];

/**
 * Renders a start-pose card body. `compact` hides the rule prose. `onChange(pose)` fires on save.
 */
export function createStartPicker(container, { compact = false, onChange = null } = {}) {
  let pose = loadStartPose();
  let alliance = pose.alliance || "blue";

  function matches(preset) {
    return Number(preset.x) === Number(pose.x) && Number(preset.y) === Number(pose.y) &&
      Number(preset.heading) === Number(pose.heading);
  }

  function render() {
    container.replaceChildren();

    const grid = el("div", { class: "preset-grid" });
    const all = [TEAM_AUTO_START, ...START_PRESETS];
    for (const preset of all) {
      const active = matches(preset) || pose.id === preset.id;
      grid.append(el("button", {
        class: "preset-btn" + (active ? " active" : ""),
        type: "button",
        title: `${preset.alliance ? preset.alliance.toUpperCase() + " · " : ""}${preset.x}, ${preset.y}, ${preset.heading}°${preset.note ? " — " + preset.note : ""}`,
        onclick: () => {
          pose = { ...preset, alliance: preset.alliance || "blue" };
          alliance = pose.alliance;
          saveStartPose(pose);
          render();
          if (onChange) onChange(pose);
        },
      },
        el("span", { class: "pr-name" }, preset.name),
        el("span", { class: "pr-coord" }, `${preset.x.toFixed(1)}, ${preset.y.toFixed(1)} · ${preset.heading}°`)));
    }

    const xInput = el("input", { type: "number", step: "0.5", min: "0", max: String(FIELD.width), value: pose.x });
    const yInput = el("input", { type: "number", step: "0.5", min: "0", max: String(FIELD.height), value: pose.y });
    const hInput = el("input", { type: "number", step: "1", value: pose.heading });
    const allianceSel = el("select", {},
      el("option", { value: "auto" }, "Alliance: auto (by x)"),
      el("option", { value: "red" }, "Alliance: red"),
      el("option", { value: "blue" }, "Alliance: blue"));
    allianceSel.value = pose.id === "custom" ? "auto" : (pose.alliance || "auto");

    const headingRow = el("div", { class: "row wrap" });
    for (const h of HEADINGS) {
      headingRow.append(el("button", {
        class: "btn btn-sm", type: "button", onclick: () => { hInput.value = String(h); preview(); },
      }, `${h}°`));
    }

    const validBox = el("div", { class: "valid-list" });

    function readPose() {
      const x = Number(xInput.value), y = Number(yInput.value), heading = Number(hInput.value) || 0;
      const chosen = allianceSel.value;
      const resolved = chosen === "auto" ? (x >= FIELD.halfSplit ? "blue" : "red") : chosen;
      return { id: "custom", name: "Custom start", alliance: resolved, x, y, heading };
    }

    function preview() {
      const candidate = readPose();
      const checks = validateStart(candidate);
      validBox.replaceChildren();
      for (const c of checks) {
        validBox.append(el("div", { class: "valid-item" },
          el("span", { class: "dot dot-" + (c.ok ? "green" : "red") }),
          el("span", { class: c.ok ? "" : "bad" }, c.text)));
      }
      return { candidate, checks };
    }

    const applyBtn = el("button", {
      class: "btn btn-primary btn-sm", type: "button",
      onclick: () => {
        const { candidate, checks } = preview();
        if (!Number.isFinite(candidate.x) || !Number.isFinite(candidate.y)) {
          toast("Enter numeric x and y", "bad");
          return;
        }
        const failed = checks.filter((c) => !c.ok);
        pose = { ...candidate, wall: failed.length ? "" : "validated" };
        saveStartPose(pose);
        render();
        if (failed.length) toast("Start saved with G304 warnings — check the checklist", "bad");
        else toast("Start position saved", "ok");
        if (onChange) onChange(pose);
      },
    }, "Save custom start");

    for (const input of [xInput, yInput, hInput]) input.addEventListener("input", preview);
    allianceSel.addEventListener("change", preview);

    container.append(
      el("div", { class: "field-label small muted mb-8" }, "Legal starting presets — click to select"),
      grid,
      el("div", { class: "small muted mt-16 mb-8" }, "Custom pose (inches, degrees)"),
      el("div", { class: "grid", style: "grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-bottom: 8px" },
        el("label", { class: "small muted" }, "x", xInput),
        el("label", { class: "small muted" }, "y", yInput),
        el("label", { class: "small muted" }, "heading", hInput)),
      el("div", { class: "row-between mb-8 wrap" },
        allianceSel,
        headingRow),
      el("div", { class: "row mb-8" }, applyBtn,
        el("span", { class: "tiny muted" }, "Saved on this browser and reused by the field map and replay.")),
      validBox,
    );

    preview();

    if (!compact) {
      container.append(el("div", { class: "prose mt-16" },
        el("h4", {}, "G304 start rules (summary)"),
        el("ul", {},
          el("li", {}, "Robot stays on its own alliance's third of the field (red: columns A–C, blue: D–F)."),
          el("li", {}, "Robot touches the FIELD perimeter wall (audience or rear wall)."),
          el("li", {}, "Not in the LOADING ZONE and not inside or touching a FLOWER scoring volume."),
          el("li", {}, "Fits the 18 in STARTING CONFIGURATION cube on the 4 pre-load POLLEN."),
          el("li", {}, "Pedro localizes relative to the selected start pose, so pick the matching preset before recording/replaying."))));
    }
  }

  render();
  return {
    getPose: () => pose,
    refresh: render,
  };
}
