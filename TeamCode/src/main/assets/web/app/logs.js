// Logs tab: session events recorded by the auto state machine and robot diagnostics.
import { el, clock, relTime } from "./ui.js";
import { store, subscribe } from "./store.js";

export function createLogsPage() {
  let unsub = null;
  let keep = null;

  function mount(root) {
    const view = el("div", {});
    root.append(view);
    view.append(el("div", { class: "page-head" },
      el("div", {}, el("h2", {}, "Logs"), el("p", {}, "Events published by the robot (path transitions, auto state) plus live session diagnostics. Newest first."))));

    const summary = el("div", { class: "grid grid-4 mb-12" });
    const eventsBody = el("div", { class: "card-body" });
    const eventsCard = el("div", { class: "card" },
      el("div", { class: "card-head" },
        el("div", {}, el("div", { class: "card-title" }, "Robot event log"), el("div", { class: "card-sub" }, "most recent events from /dashboard/api/state")),
        el("span", { class: "pill pill-muted", id: "logCount" }, "0 events")),
      eventsBody);
    view.append(summary, eventsCard);

    keep = { view, summary, eventsBody, eventsCard };
    render();
    unsub = subscribe((reason) => { if (reason === "state") render(); });
  }

  function stat(label, value, sub) {
    return el("div", { class: "card" },
      el("div", { class: "tile" },
        el("div", { class: "tile-label" }, label),
        el("div", { class: "tile-value", style: "font-size:18px" }, value),
        el("div", { class: "tile-foot" }, sub)));
  }

  function render() {
    if (!keep) return;
    const state = store.state;
    const session = (state && state.session) || {};
    const pose = (state && state.pose) || {};
    const auto = (state && state.auto) || {};
    const events = (state && state.events) || [];
    const now = Date.now();

    keep.summary.replaceChildren(
      stat("OpMode", session.opMode || "none", `state: ${session.kind || "idle"} · ${session.running ? "running" : "not running"}`),
      stat("Loops", String(session.loopCount || 0), session.lastLoopAtMs ? `last loop ${relTime(session.lastLoopAtMs, now)}` : "no loops yet"),
      stat("Trail points", String(((state && state.trail) || []).length), pose.valid ? `pose updated ${relTime(pose.atMs, now)}` : "no Pinpoint pose yet"),
      stat("Auto", auto.state || "idle", auto.ready ? `path: ${auto.path || "—"}` : "auto disabled on this hardware"));

    keep.eventsCard.querySelector("#logCount").textContent = `${events.length} event${events.length === 1 ? "" : "s"}`;
    keep.eventsBody.replaceChildren();
    if (!events.length) {
      keep.eventsBody.append(el("div", { class: "empty" },
        el("strong", {}, "No events yet"),
        "Run an autonomous OpMode so path transitions are published to the dashboard."));
      return;
    }
    const table = el("table", { class: "table log-table" },
      el("thead", {}, el("tr", {}, el("th", {}, "Time"), el("th", {}, "Ago"), el("th", {}, "Event"))),
      el("tbody", {},
        ...events.slice().reverse().map((ev) =>
          el("tr", {},
            el("td", { class: "mono nowrap" }, clock(ev.t)),
            el("td", { class: "mono nowrap muted" }, relTime(ev.t, now)),
            el("td", {}, ev.text)))));
    keep.eventsBody.append(table);
  }

  function unmount() {
    if (unsub) unsub();
    unsub = null;
    keep = null;
  }

  return { title: "Logs", mount, unmount };
}
