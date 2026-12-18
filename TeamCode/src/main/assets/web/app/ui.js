// tiny DOM + notification helpers shared by every page.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key === "class") node.className = value;
    else if (key === "html") node.innerHTML = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === "dataset") Object.assign(node.dataset, value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export function toast(message, kind = "info", ms = 3200) {
  const root = $("#toasts");
  const item = el("div", { class: `toast toast-${kind}` },
    el("span", { class: `dot dot-${kind === "ok" ? "green" : kind === "bad" ? "red" : "accent"}` }),
    el("span", {}, message));
  root.append(item);
  setTimeout(() => item.remove(), ms);
}

export function fmt(value, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return n.toFixed(digits);
}

export function fmtSigned(value, digits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return (n > 0 ? "+" : "") + n.toFixed(digits);
}

export function clock(ms) {
  if (!ms) return "—";
  const d = new Date(ms);
  return d.toLocaleTimeString([], { hour12: false });
}

export function relTime(ms, now = Date.now()) {
  if (!ms) return "—";
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  return `${m}m ${s % 60}s ago`;
}

// ---------------------------------------------------------------- modal

let modalClose = null;

export function closeModal() {
  $("#modalRoot").classList.add("hidden");
  if (modalClose) {
    const fn = modalClose;
    modalClose = null;
    fn(null);
  }
}

/**
 * Opens the shared modal. `build(body, foot, resolve)` returns nothing; call resolve(value)
 * from buttons and the caller awaits the promise.
 */
export function modal(title, build) {
  return new Promise((resolve) => {
    if (modalClose) modalClose(null);
    modalClose = resolve;
    $("#modalTitle").textContent = title;
    const body = clear($("#modalBody"));
    const foot = clear($("#modalFoot"));
    build(body, foot, (value) => {
      const fn = modalClose;
      modalClose = null;
      $("#modalRoot").classList.add("hidden");
      if (fn) fn(value);
    });
    $("#modalRoot").classList.remove("hidden");
  });
}

export function confirmModal(title, message, confirmLabel = "Confirm", danger = false) {
  return modal(title, (body, foot, resolve) => {
    body.append(el("div", {}, message));
    foot.append(
      el("button", { class: "btn", onclick: () => resolve(false) }, "Cancel"),
      el("button", { class: `btn ${danger ? "btn-danger" : "btn-primary"}`, onclick: () => resolve(true) }, confirmLabel),
    );
  });
}

export function promptModal(title, label, initial = "", placeholder = "", type = "text") {
  return modal(title, (body, foot, resolve) => {
    const input = el("input", { type, value: initial, placeholder });
    body.append(el("label", {}, label, input));
    const submit = () => resolve(input.value);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
    foot.append(
      el("button", { class: "btn", onclick: () => resolve(null) }, "Cancel"),
      el("button", { class: "btn btn-primary", onclick: submit }, "OK"),
    );
    setTimeout(() => input.focus(), 0);
  });
}

export function initModalShell() {
  $("#modalClose").addEventListener("click", () => closeModal());
  $("#modalRoot").addEventListener("click", (e) => { if (e.target.id === "modalRoot") closeModal(); });
}
