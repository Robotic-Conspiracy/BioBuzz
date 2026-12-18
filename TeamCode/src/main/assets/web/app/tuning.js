// Tuning tab: every StaticData tunable grouped by category, staged edits, confirm + apply.
import { el, toast, fmt, modal, confirmModal } from "./ui.js";
import { store, subscribe, refreshSettings, api } from "./store.js";

const UNLOCK_EVENT = "biobuzz:unlock";

export function createTuningPage() {
  let unsub = null;
  let draft = new Map();       // key -> staged number (only keys differing from server)
  let current = [];            // [{key,label,category,unit,min,max,step,default,risky,integer,pending,value}]
  let keep = null;
  let lastLockKey = null;

  async function mount(root) {
    draft = new Map();
    await refreshSettings();
    current = (store.settings && store.settings.settings) || [];
    lastLockKey = null;

    const view = el("div", {});
    root.append(view);

    keep = { view };
    render();
    unsub = subscribe((reason) => {
      if (reason === "settings") {
        current = (store.settings && store.settings.settings) || [];
        // drop staged keys that no longer exist
        for (const key of Array.from(draft.keys())) {
          if (!current.some((s) => s.key === key)) draft.delete(key);
        }
        render();
      } else if (reason === "state" || reason === "lock") {
        const locked = !!(store.state && store.state.locked);
        const serverToken = !store.token;
        const lockKey = `${locked}:${serverToken}`;
        if (lockKey !== lastLockKey) render();
      }
    });
  }

  function locked() {
    return !store.token;
  }

  function render() {
    if (!keep) return;
    const { view } = keep;
    lastLockKey = `${!!(store.state && store.state.locked)}:${!store.token}`;
    view.replaceChildren();

    view.append(el("div", { class: "page-head" },
      el("div", {},
        el("h2", {}, "Tuning"),
        el("p", {}, "Edit every tunable in StaticData. Changes are staged below, confirmed for risky values, and applied on the OpMode loop thread — never from the web server thread.")),
      el("div", { class: "row" },
        el("button", { class: "btn", type: "button", onclick: () => refreshSettings() }, "Reload values"))));

    if (locked()) {
      view.append(el("div", { class: "lock-banner" },
        el("div", {},
          el("strong", {}, "Dashboard locked"),
          el("div", { class: "small muted" }, "Tuning is read-only until you unlock with the team code. Get the code from docs/DASHBOARD.md or a mentor.")),
        el("button", { class: "btn btn-primary", type: "button", onclick: () => window.dispatchEvent(new CustomEvent(UNLOCK_EVENT)) }, "Unlock to edit")));
    }

    if (!current.length) {
      view.append(el("div", { class: "card" },
        el("div", { class: "empty" }, el("strong", {}, "No settings loaded"), "Waiting for /dashboard/api/settings…")));
      return;
    }

    const search = el("input", { type: "search", placeholder: "Filter settings…", oninput: () => filter() });
    keep.search = search;
    const applyBtn = el("button", { class: "btn btn-primary", type: "button", onclick: () => applyDraft() }, "Apply changes");
    const discardBtn = el("button", { class: "btn", type: "button", onclick: () => { draft.clear(); render(); } }, "Discard");
    const resetAllBtn = el("button", { class: "btn btn-danger", type: "button", onclick: () => resetAll() }, "Reset all to defaults");
    view.append(el("div", { class: "toolbar" },
      el("div", { class: "search" }, search),
      el("span", { class: "grow" }),
      el("span", { class: "tiny muted", id: "tuneDirtyCount" }, ""),
      discardBtn, applyBtn, resetAllBtn));

    const categories = [];
    for (const def of current) if (!categories.includes(def.category)) categories.push(def.category);

    keep.rows = [];
    const groups = el("div", {});
    for (const category of categories) {
      const body = el("div", {});
      for (const def of current) {
        if (def.category !== category) continue;
        const row = buildRow(def);
        keep.rows.push({ def, row });
        body.append(row);
      }
      groups.append(el("div", { class: "tune-group card", dataset: { category } },
        el("div", { class: "card-head" }, el("div", { class: "card-title" }, category)),
        body));
    }
    view.append(groups);
    updateDirtyUi();
  }

  function buildRow(def) {
    const server = Number(def.value);
    const staged = draft.has(def.key) ? draft.get(def.key) : server;
    const number = el("input", {
      class: "tune-input", type: "number", min: def.min, max: def.max, step: def.step, value: String(round(def.integer ? Math.round(staged) : staged)),
      disabled: locked() ? true : null,
    });
    const slider = el("input", {
      type: "range", min: def.min, max: def.max, step: def.step, value: String(staged),
      disabled: locked() ? true : null,
    });
    const reset = el("button", {
      class: "btn btn-ghost btn-icon", type: "button", title: `Reset ${def.label} to default (${def.default})`,
      onclick: () => resetOne(def), disabled: locked() ? true : null,
    }, "↺");
    const risky = def.risky ? el("span", { class: "badge-risky" }, "risky") : null;
    const pending = def.pending ? el("span", { class: "pill pill-amber tiny" }, "pending") : null;

    const row = el("div", { class: "tune-row" + (draft.has(def.key) ? " tune-dirty" : "") },
      el("div", { class: "tune-label" },
        el("div", { class: "tune-name" }, def.label, risky, pending),
        el("div", { class: "tune-meta" }, `${def.key} · ${def.min}…${def.max}${def.unit ? " " + def.unit : ""} · def ${def.default}`)),
      el("div", { class: "tune-slider" }, slider),
      number,
      reset);

    const setDraft = (raw, from) => {
      if (raw === "" || raw === null) return;
      let value = Number(raw);
      if (!Number.isFinite(value)) return;
      if (def.integer) value = Math.round(value);
      value = Math.max(def.min, Math.min(def.max, value));
      if (from !== "number") number.value = String(round(value));
      if (from !== "slider") slider.value = String(value);
      if (Math.abs(value - server) < 1e-9) draft.delete(def.key);
      else draft.set(def.key, value);
      row.classList.toggle("tune-dirty", draft.has(def.key));
      updateDirtyUi();
    };
    slider.addEventListener("input", () => setDraft(slider.value, "slider"));
    number.addEventListener("change", () => setDraft(number.value, "number"));
    number.addEventListener("input", () => { if (number.value !== "") setDraft(number.value, "number"); });

    row._def = def;
    row._refresh = () => {
      const staged = draft.has(def.key) ? draft.get(def.key) : server;
      number.value = String(round(def.integer ? Math.round(staged) : staged));
      slider.value = String(staged);
      row.classList.toggle("tune-dirty", draft.has(def.key));
    };
    return row;
  }

  function round(v) {
    return Math.round(v * 1000) / 1000;
  }

  function filter() {
    if (!keep || !keep.search) return;
    const q = keep.search.value.trim().toLowerCase();
    for (const { def, row } of keep.rows) {
      const hay = `${def.label} ${def.key} ${def.category} ${def.unit}`.toLowerCase();
      row.classList.toggle("hidden", q.length > 0 && !hay.includes(q));
    }
    for (const group of keep.view.querySelectorAll(".tune-group")) {
      const any = Array.from(group.querySelectorAll(".tune-row")).some((r) => !r.classList.contains("hidden"));
      group.classList.toggle("hidden", !any);
    }
  }

  function updateDirtyUi() {
    if (!keep) return;
    const count = draft.size;
    const countEl = keep.view.querySelector("#tuneDirtyCount");
    if (countEl) countEl.textContent = count ? `${count} staged change${count === 1 ? "" : "s"}` : "";
  }

  async function applyDraft() {
    if (!store.token) {
      window.dispatchEvent(new CustomEvent(UNLOCK_EVENT));
      return;
    }
    if (!draft.size) { toast("No staged changes", "info"); return; }
    const values = {};
    const risky = [];
    for (const [key, value] of draft) {
      const def = current.find((s) => s.key === key);
      values[key] = value;
      if (def && def.risky) risky.push({ def, value });
    }
    if (risky.length) {
      const list = el("div", { class: "small" },
        el("p", {}, `These settings change robot behavior. Confirm to send ${risky.length} risky change(s):`),
        ...risky.map(({ def, value }) =>
          el("div", { class: "mono", style: "margin:4px 0" }, `${def.key}: ${def.value} → ${value}${def.unit ? " " + def.unit : ""}`)));
      const ok = await confirmModal("Apply risky tuning changes?", list, "Apply changes", true);
      if (!ok) return;
    }
    try {
      await api.setSettings(values);
      draft.clear();
      await refreshSettings();
      toast(`Applied ${Object.keys(values).length} setting(s)`, "ok");
    } catch (err) {
      toast(err.message || "Apply failed", "bad");
      await refreshSettings();
    }
  }

  async function resetOne(def) {
    if (!store.token) { window.dispatchEvent(new CustomEvent(UNLOCK_EVENT)); return; }
    const ok = await confirmModal(`Reset ${def.label}?`, `Set ${def.key} back to its code default of ${def.default}${def.unit ? " " + def.unit : ""}?`, "Reset", false);
    if (!ok) return;
    try {
      await api.resetSettings(def.key);
      draft.delete(def.key);
      await refreshSettings();
      toast(`${def.label} reset to default`, "ok");
    } catch (err) {
      toast(err.message || "Reset failed", "bad");
    }
  }

  async function resetAll() {
    if (!store.token) { window.dispatchEvent(new CustomEvent(UNLOCK_EVENT)); return; }
    const ok = await confirmModal("Reset all tuning?", "Every tunable in StaticData goes back to its code default, and the saved prefs are overwritten.", "Reset all", true);
    if (!ok) return;
    try {
      await api.resetSettings();
      draft.clear();
      await refreshSettings();
      toast("All tunables reset to defaults", "ok");
    } catch (err) {
      toast(err.message || "Reset failed", "bad");
    }
  }

  function unmount() {
    if (unsub) unsub();
    unsub = null;
    keep = null;
    draft = new Map();
    current = [];
  }

  return { title: "Tuning", mount, unmount };
}
