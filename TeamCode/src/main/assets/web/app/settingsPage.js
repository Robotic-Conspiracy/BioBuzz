// Settings tab: dashboard profiles (browser + hub), layout editor, import/export, robot info.
import { el, toast, confirmModal, fmt } from "./ui.js";
import { store, subscribe, api, refreshSettings } from "./store.js";
import { hiddenWidgets, saveHiddenWidgets, WIDGETS } from "./overview.js";
import { loadStartPose, saveStartPose, defaultStartPose, validateStart, FIELD } from "./fielddata.js";

const BROWSER_KEY = "biobuzz.dashboard.profiles";

function browserProfiles() {
  try {
    const raw = JSON.parse(localStorage.getItem(BROWSER_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}

function writeBrowserProfiles(list) {
  localStorage.setItem(BROWSER_KEY, JSON.stringify(list));
}

export function createSettingsPage() {
  let unsub = null;
  let keep = null;
  let hubProfiles = [];

  async function mount(root) {
    await refreshSettings();
    const view = el("div", {});
    root.append(view);
    view.append(el("div", { class: "page-head" },
      el("div", {}, el("h2", {}, "Settings"), el("p", {}, "Save named dashboard profiles to this browser and the Control Hub, choose which overview widgets to show, import/export JSON, and review robot frame details."))));

    const nameInput = el("input", { type: "text", value: store.profileName || "default", placeholder: "Profile name", maxlength: "40" });
    const saveBtn = el("button", { class: "btn btn-primary", type: "button", onclick: () => saveProfile(nameInput.value) }, "Save profile");
    const exportBtn = el("button", { class: "btn", type: "button", onclick: () => exportProfile() }, "Export JSON");
    const fileInput = el("input", { type: "file", accept: "application/json,.json", class: "hidden", onchange: () => importFile(fileInput) });
    const importBtn = el("button", { class: "btn", type: "button", onclick: () => fileInput.click() }, "Import JSON");

    const profilesCard = el("div", { class: "card mb-12" },
      el("div", { class: "card-head" },
        el("div", {}, el("div", { class: "card-title" }, "Profiles"), el("div", { class: "card-sub" }, "Layout, start pose and a tuning snapshot. Hub profiles sync across laptops.")),
        el("span", { class: "pill pill-muted", id: "profLockPill" }, "locked")),
      el("div", { class: "card-body" },
        el("div", { class: "row wrap mb-12" }, nameInput, saveBtn, exportBtn, importBtn, fileInput),
        el("div", { id: "hubProfiles" }),
        el("div", { id: "browserProfiles", style: "margin-top:12px" })));

    const layoutBody = el("div", { class: "card-body" });
    const layoutCard = el("div", { class: "card" },
      el("div", { class: "card-head" },
        el("div", {}, el("div", { class: "card-title" }, "Overview layout"), el("div", { class: "card-sub" }, "Show or hide overview widgets; saved in the current profile too.")),
        el("button", { class: "btn btn-sm", type: "button", onclick: () => { saveHiddenWidgets(new Set()); renderLayout(); toast("Layout reset", "ok"); } }, "Show all")),
      layoutBody);

    const startBody = el("div", { class: "card-body" });
    const startCard = el("div", { class: "card" },
      el("div", { class: "card-head" }, el("div", { class: "card-title" }, "Robot & field info")),
      startBody);

    view.append(profilesCard,
      el("div", { class: "grid grid-2" }, layoutCard, startCard));

    keep = { view, nameInput, layoutBody, startBody, profilesCard };
    renderLayout();
    renderInfo();
    renderLists();
    syncLockPill();

    unsub = subscribe((reason) => {
      if (reason === "state" || reason === "lock" || reason === "settings") {
        syncLockPill();
        renderInfo();
      }
    });
    loadHubProfiles();
  }

  function syncLockPill() {
    if (!keep) return;
    const pill = keep.profilesCard.querySelector("#profLockPill");
    const unlocked = !!store.token;
    pill.textContent = unlocked ? "unlocked · hub sync on" : "locked · browser only";
    pill.className = "pill " + (unlocked ? "pill-green" : "pill-amber");
  }

  function snapshot() {
    const settings = (store.settings && store.settings.settings) || [];
    const tuning = {};
    for (const s of settings) tuning[s.key] = s.value;
    return {
      layout: Array.from(hiddenWidgets()),
      startPose: loadStartPose(),
      tuning,
    };
  }

  async function saveProfile(rawName) {
    const name = (rawName || "").trim();
    if (!name) { toast("Enter a profile name", "bad"); return; }
    store.profileName = name;
    localStorage.setItem("biobuzz.dashboard.profile", name);
    const data = snapshot();
    const entry = { name, savedAt: Date.now(), data };
    const list = browserProfiles().filter((p) => p.name !== name);
    list.unshift(entry);
    writeBrowserProfiles(list);
    renderLists();
    if (store.token) {
      try {
        await api.saveProfile(name, data);
        toast(`Profile "${name}" saved to browser and hub`, "ok");
        await loadHubProfiles();
      } catch (err) {
        toast(`Saved to browser only: ${err.message || err}`, "bad");
      }
    } else {
      toast(`Profile "${name}" saved to browser (unlock to sync to hub)`, "ok");
    }
  }

  async function loadHubProfiles() {
    try {
      const res = await api.profiles();
      hubProfiles = Array.isArray(res.profiles) ? res.profiles : [];
    } catch {
      hubProfiles = [];
    }
    renderLists();
  }

  function renderLists() {
    if (!keep) return;
    const hubHost = keep.profilesCard.querySelector("#hubProfiles");
    hubHost.replaceChildren(el("div", { class: "tune-group-title" }, "On the Control Hub"));
    if (!hubProfiles.length) {
      hubHost.append(el("div", { class: "small muted mb-8" }, "No hub profiles yet."));
    } else {
      const table = el("table", { class: "table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Profile"), el("th", {}, "Start pose"), el("th", { class: "right" }, "Actions"))),
        el("tbody", {}, ...hubProfiles.map((p) => {
          const data = p.data || {};
          const sp = data.startPose || {};
          return el("tr", {},
            el("td", {}, el("span", { class: "mono" }, p.id || p.name || "?")),
            el("td", { class: "mono muted" }, sp.name ? `${sp.name}` : "—"),
            el("td", { class: "right" }, el("div", { class: "row", style: "justify-content:flex-end" },
              el("button", { class: "btn btn-sm", type: "button", onclick: () => loadData(data, "hub") }, "Load"),
              el("button", { class: "btn btn-sm btn-danger", type: "button", onclick: () => deleteHub(p) }, "Delete"))));
        })));
      hubHost.append(table);
    }

    const browserHost = keep.profilesCard.querySelector("#browserProfiles");
    browserHost.replaceChildren(el("div", { class: "tune-group-title" }, "In this browser"));
    const list = browserProfiles();
    if (!list.length) {
      browserHost.append(el("div", { class: "small muted" }, "No browser profiles yet."));
      return;
    }
    const table = el("table", { class: "table" },
      el("thead", {}, el("tr", {}, el("th", {}, "Profile"), el("th", {}, "Saved"), el("th", { class: "right" }, "Actions"))),
      el("tbody", {}, ...list.map((p) => el("tr", {},
        el("td", {}, p.name),
        el("td", { class: "mono muted" }, p.savedAt ? new Date(p.savedAt).toLocaleString() : "—"),
        el("td", { class: "right" }, el("div", { class: "row", style: "justify-content:flex-end" },
          el("button", { class: "btn btn-sm", type: "button", onclick: () => loadData(p.data, "browser") }, "Load"),
          el("button", { class: "btn btn-sm btn-danger", type: "button", onclick: () => deleteBrowser(p.name) }, "Delete")))))));
    browserHost.append(table);
  }

  async function deleteHub(profile) {
    if (!store.token) { toast("Unlock to delete hub profiles", "bad"); return; }
    const ok = await confirmModal("Delete hub profile?", `Delete "${profile.id}" from the Control Hub's files?`, "Delete", true);
    if (!ok) return;
    try {
      await api.deleteProfile(profile.id);
      toast("Hub profile deleted", "ok");
      await loadHubProfiles();
    } catch (err) {
      toast(err.message || "Delete failed", "bad");
    }
  }

  function deleteBrowser(name) {
    writeBrowserProfiles(browserProfiles().filter((p) => p.name !== name));
    renderLists();
    toast("Browser profile deleted", "ok");
  }

  async function loadData(data, source) {
    if (!data || typeof data !== "object") { toast("Profile has no data", "bad"); return; }
    // layout + start pose apply immediately
    if (Array.isArray(data.layout)) saveHiddenWidgets(new Set(data.layout));
    if (data.startPose && Number.isFinite(Number(data.startPose.x)) && Number.isFinite(Number(data.startPose.y))) {
      saveStartPose({
        id: data.startPose.id || "custom",
        name: data.startPose.name || "Custom start",
        alliance: data.startPose.alliance || (Number(data.startPose.x) >= FIELD.halfSplit ? "blue" : "red"),
        x: Number(data.startPose.x), y: Number(data.startPose.y),
        heading: Number(data.startPose.heading) || 0,
        wall: data.startPose.wall || "",
      });
    }
    renderLayout();
    renderInfo();

    // tuning snapshot: only apply valid keys that differ; needs unlock
    const tuning = data.tuning && typeof data.tuning === "object" ? data.tuning : null;
    if (!tuning || !Object.keys(tuning).length) {
      toast(`Loaded ${source} profile`, "ok");
      return;
    }
    const settings = (store.settings && store.settings.settings) || [];
    const defs = new Map(settings.map((s) => [s.key, s]));
    const changes = {};
    for (const [key, raw] of Object.entries(tuning)) {
      const def = defs.get(key);
      const value = Number(raw);
      if (!def || !Number.isFinite(value)) continue;
      if (value < def.min || value > def.max) continue;
      if (Math.abs(value - Number(def.value)) > 1e-9) changes[key] = value;
    }
    if (!Object.keys(changes).length) {
      toast(`Loaded ${source} profile (tuning already matches)`, "ok");
      return;
    }
    if (!store.token) {
      toast(`Layout + start applied. Unlock to apply ${Object.keys(changes).length} tuning value(s).`, "bad");
      return;
    }
    const list = el("div", { class: "mono small" },
      ...Object.entries(changes).map(([k, v]) => el("div", {}, `${k}: ${defs.get(k).value} → ${v}`)));
    const ok = await confirmModal("Apply profile tuning?", el("div", {}, el("p", {}, "This profile contains different tuning values. Apply them to the robot?"), list), "Apply tuning", true);
    if (!ok) { toast("Profile loaded without tuning", "ok"); return; }
    try {
      await api.setSettings(changes);
      await refreshSettings();
      toast(`Profile loaded and ${Object.keys(changes).length} tuning value(s) applied`, "ok");
    } catch (err) {
      toast(err.message || "Tuning apply failed", "bad");
    }
  }

  function renderLayout() {
    if (!keep) return;
    const hidden = hiddenWidgets();
    keep.layoutBody.replaceChildren();
    const grid = el("div", { class: "grid", style: "grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 12px" });
    for (const w of WIDGETS) {
      const cb = el("input", { type: "checkbox", checked: !hidden.has(w.id) ? true : null });
      cb.checked = !hidden.has(w.id);
      cb.addEventListener("change", () => {
        const next = hiddenWidgets();
        if (cb.checked) next.delete(w.id); else next.add(w.id);
        saveHiddenWidgets(next);
        toast("Overview layout updated", "ok");
      });
      grid.append(el("label", { class: "row small", style: "gap:6px" }, cb, w.label));
    }
    keep.layoutBody.append(grid);
  }

  function renderInfo() {
    if (!keep) return;
    const startPose = loadStartPose();
    const checks = validateStart(startPose);
    const failed = checks.filter((c) => !c.ok);
    const session = (store.state && store.state.session) || {};
    keep.startBody.replaceChildren(
      el("table", { class: "table" },
        el("tbody", {},
          el("tr", {}, el("td", { class: "muted" }, "Field frame"), el("td", {}, `${FIELD.width} × ${FIELD.height} in · red wall x = 0, blue wall x = ${FIELD.width} · audience wall y = 0`)),
          el("tr", {}, el("td", { class: "muted" }, "Pose source"), el("td", {}, "Pedro Pathing 3.x Follower + goBILDA Pinpoint (auto only)")),
          el("tr", {}, el("td", { class: "muted" }, "Start pose"), el("td", { class: "mono" }, `${startPose.name || "custom"} · x ${fmt(startPose.x, 1)} y ${fmt(startPose.y, 1)} θ ${fmt(startPose.heading, 0)}°`)),
          el("tr", {}, el("td", { class: "muted" }, "Start validity"), el("td", { class: failed.length ? "warn" : "ok" }, failed.length ? `${failed.length} G304 warning(s): ${failed.map((f) => f.text).join("; ")}` : "passes G304 checklist")),
          el("tr", {}, el("td", { class: "muted" }, "Hardware missing"), el("td", {}, session.missingHardware || "none reported")),
          el("tr", {}, el("td", { class: "muted" }, "Web endpoint"), el("td", { class: "mono" }, `${location.host}/dashboard/`)))),
      el("div", { class: "card-foot" }, "Dashboard stays locked until unlocked with the team code. Tuning applies on the OpMode loop and is saved to SharedPreferences(\"biobuzz\")."));
  }

  function exportProfile() {
    const data = { name: store.profileName || "default", exportedAt: new Date().toISOString(), ...snapshot() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = el("a", { href: url, download: `biobuzz-profile-${Date.now()}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importFile(input) {
    const file = input.files && input.files[0];
    input.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || typeof data !== "object" || (!data.layout && !data.startPose && !data.tuning)) {
        toast("Not a BioBuzz profile file", "bad");
        return;
      }
      await loadData(data, "imported file");
    } catch (err) {
      toast("Import failed: invalid JSON", "bad");
    }
  }

  function unmount() {
    if (unsub) unsub();
    unsub = null;
    keep = null;
    hubProfiles = [];
  }

  return { title: "Settings", mount, unmount };
}
