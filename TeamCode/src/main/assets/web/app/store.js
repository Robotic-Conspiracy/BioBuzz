// robot API client, live polling store and rolling history for charts.

const UNLOCK_CODE = ""; // unlock is entered by the user in the unlock dialog
const TOKEN_KEY = "biobuzz.dashboard.token";
const HISTORY_MAX = 600;      // ~60 s at 10 Hz

export const store = {
  state: null,
  settings: null,
  history: [],                // {t, launcherVel, launcherTarget, batteryV, lf, rf, lb, rb, intakePower, windmillPower}
  latencyMs: null,
  connected: false,
  lastOk: 0,
  token: localStorage.getItem(TOKEN_KEY) || "",
  profileName: localStorage.getItem("biobuzz.dashboard.profile") || "default",
};

const listeners = new Set();
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(reason) { for (const fn of listeners) fn(reason); }

async function request(path, options = {}) {
  const res = await fetch(`/dashboard/api${path}`, {
    cache: "no-store",
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  let body = null;
  try { body = await res.json(); } catch { body = null; }
  if (!res.ok) throw new Error(body && body.error ? body.error : `HTTP ${res.status}`);
  return body;
}

export async function unlockDashboard(code) {
  const res = await request("/unlock", { method: "POST", body: JSON.stringify({ code }) });
  if (!res || !res.ok) throw new Error(res && res.error ? res.error : "unlock failed");
  store.token = res.token;
  localStorage.setItem(TOKEN_KEY, store.token);
  emit("lock");
  return res;
}

export async function lockDashboard() {
  try { await request("/lock", { method: "POST", body: "{}" }); } catch { /* ignore */ }
  store.token = "";
  localStorage.removeItem(TOKEN_KEY);
  if (store.state) store.state.locked = true;
  emit("lock");
}

async function authed(path, payload = {}) {
  const res = await request(path, { method: "POST", body: JSON.stringify({ ...payload, token: store.token }) });
  if (res && res.ok === false) {
    if (/locked/i.test(res.error || "")) store.token = "";
    throw new Error(res.error || "request rejected");
  }
  return res;
}

export const api = {
  state: () => request("/state"),
  settings: () => request("/settings"),
  setSettings: (values) => authed("/settings", { values }),
  resetSettings: (key) => authed("/settings/reset", key ? { key } : {}),
  recordStart: () => authed("/record/start"),
  recordStop: () => authed("/record/stop"),
  record: () => request("/record"),
  profiles: () => request("/profiles"),
  saveProfile: (name, data) => authed("/profiles", { name, data }),
  deleteProfile: (id) => authed("/profiles/delete", { id }),
  unlock: unlockDashboard,
  lock: lockDashboard,
};

let timer = null;
let loading = false;

export async function pollNow() {
  if (loading) return;
  loading = true;
  const started = performance.now();
  try {
    const state = await api.state();
    store.latencyMs = Math.round(performance.now() - started);
    if (state.locked && store.token) {
      store.token = "";
      localStorage.removeItem(TOKEN_KEY);
    }
    store.state = state;
    store.connected = true;
    store.lastOk = Date.now();
    const tel = state.telemetry || {};
    store.history.push({
      t: state.now,
      launcherVel: tel.launcherVel || 0,
      launcherTarget: tel.launcherTarget || 0,
      batteryV: tel.batteryV || 0,
      lf: tel.lf || 0, rf: tel.rf || 0, lb: tel.lb || 0, rb: tel.rb || 0,
      intakePower: tel.intakePower || 0,
      windmillPower: tel.windmillPower || 0,
    });
    if (store.history.length > HISTORY_MAX) store.history.splice(0, store.history.length - HISTORY_MAX);
    emit("state");
  } catch (error) {
    store.connected = false;
    store.latencyMs = null;
    emit("state");
  } finally {
    loading = false;
  }
}

export function startPolling() {
  stopPolling();
  pollNow();
  timer = setInterval(() => { if (!document.hidden) pollNow(); }, 100);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pollNow(); });
}

export function stopPolling() {
  if (timer) clearInterval(timer);
  timer = null;
}

export async function refreshSettings() {
  try {
    store.settings = await api.settings();
    emit("settings");
  } catch {
    store.settings = null;
  }
}
