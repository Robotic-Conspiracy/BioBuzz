// Gamepad tab: live SVG controller + raw axis values + current teleop mapping.
import { el, fmt } from "./ui.js";
import { store, subscribe } from "./store.js";
import { createGamepad } from "./gamepad.js";

const ROWS = [
  ["leftX", "Left stick X", (v) => fmt(v, 2)],
  ["leftY", "Left stick Y", (v) => fmt(v, 2)],
  ["rightX", "Right stick X", (v) => fmt(v, 2)],
  ["rightY", "Right stick Y", (v) => fmt(v, 2)],
  ["leftTrigger", "Left trigger", (v) => fmt(v, 2)],
  ["rightTrigger", "Right trigger", (v) => fmt(v, 2)],
  ["a", "A", (v) => (v ? "held" : "—")],
  ["b", "B", (v) => (v ? "held" : "—")],
  ["x", "X", (v) => (v ? "held" : "—")],
  ["y", "Y", (v) => (v ? "held" : "—")],
  ["leftBumper", "Left bumper", (v) => (v ? "held" : "—")],
  ["rightBumper", "Right bumper", (v) => (v ? "held" : "—")],
  ["dpadUp", "D-pad up", (v) => (v ? "held" : "—")],
  ["dpadDown", "D-pad down", (v) => (v ? "held" : "—")],
  ["dpadLeft", "D-pad left", (v) => (v ? "held" : "—")],
  ["dpadRight", "D-pad right", (v) => (v ? "held" : "—")],
];

export function createGamepadPage() {
  let unsub = null;
  let keep = null;

  function mount(root) {
    const view = el("div", {});
    root.append(view);
    view.append(el("div", { class: "page-head" },
      el("div", {}, el("h2", {}, "Gamepad"), el("p", {}, "Live gamepad1 state from the teleop loop. Read-only visualizer of sticks, triggers, bumpers, face buttons and D-pad."))));

    const pad = createGamepad();
    const padCard = el("div", { class: "card gamepad-card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Gamepad 1"), el("span", { class: "pill pill-muted" }, "live")),
      el("div", { class: "card-body" }, pad.node));

    const valuesBody = el("tbody");
    const valuesCard = el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Raw values")),
      el("table", { class: "table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Input"), el("th", { class: "right" }, "Value"))),
        valuesBody));

    const mappingCard = el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Teleop mapping (from code)")),
      el("div", { class: "card-body prose" },
        el("ul", {},
          el("li", {}, "Left stick: drive forward / strafe (mecanum), right stick X: rotate."),
          el("li", {}, "Right trigger: run intake (pulls in); left trigger: reverse intake."),
          el("li", {}, "Right bumper: spin launcher to LAUNCHER_TARGET_VELOCITY; feeder runs when launcher is in tolerance."),
          el("li", {}, "Left bumper: reverse launcher at LAUNCHER_REVERSE_VELOCITY (feeder reverses while held)."),
          el("li", {}, "A: extend the flower intake servo while held, otherwise folded."),
          el("li", {}, "D-pad ↑: toggle always-inverted drive; D-pad ↓: toggle invert-while-intaking; Y: cycle all 3 drive modes."),
          el("li", {}, "B / X / D-pad ← →: not mapped in this teleop."))));

    view.append(el("div", { class: "grid grid-2" }, padCard, el("div", { class: "side-stack" }, valuesCard, mappingCard)));

    const cells = {};
    for (const [key, label, format] of ROWS) {
      const value = el("td", { class: "num right" }, "—");
      cells[key] = { value, format };
      valuesBody.append(el("tr", {}, el("td", {}, label), value));
    }

    keep = { pad, cells };
    update();
    unsub = subscribe((reason) => { if (reason === "state") update(); });
  }

  function update() {
    if (!keep) return;
    const gp = (store.state && store.state.gamepad) || {};
    keep.pad.update(gp);
    for (const [key, cell] of Object.entries(keep.cells)) {
      cell.value.textContent = cell.format(gp[key]);
      cell.value.classList.toggle("ok", !!gp[key] && typeof gp[key] === "boolean");
    }
  }

  function unmount() {
    if (unsub) unsub();
    unsub = null;
    keep = null;
  }

  return { title: "Gamepad", mount, unmount };
}
