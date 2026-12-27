export const $ = (q) => document.querySelector(q);
export const all = (q) => Array.from(document.querySelectorAll(q));
// Keep optional analytics out of the parser's ordered module queue. Buffer
// early interactions while the module loads, including editor_opened.
let earlyActivity = [];
export function track(name, properties = {}) {
  if (earlyActivity) {
    if (earlyActivity.length < 32) earlyActivity.push([name, properties]);
    return;
  }
  document.dispatchEvent(
    new CustomEvent("dictionary:activity", {
      detail: { name, properties },
    }),
  );
}
document.addEventListener("DOMContentLoaded", async () => {
  try {
    await import("./analytics.js");
    const queued = earlyActivity;
    earlyActivity = null;
    for (const event of queued) track(...event);
  } catch {
    earlyActivity = null;
  }
});
export function read(key, fallback = null) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
let timeout;
export function toast(text) {
  $("#toast").textContent = text;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($("#toast").textContent = ""), 2800);
}
$("#theme").onclick = () => {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem("theme", dark ? "dark" : "light");
  } catch {}
};
$("#menu").onclick = () => {
  const open = $("#nav").classList.toggle("open");
  $("#menu").setAttribute("aria-expanded", open);
  if (open) $("#nav a").focus();
};
function closeNav() {
  $("#menu").setAttribute("aria-expanded", "false");
  $("#nav").classList.remove("open");
}
for (const event of ["click", "focusin"])
  document.addEventListener(event, (e) => {
    if (!e.target.closest("header")) closeNav();
  });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#nav").classList.contains("open")) {
    closeNav();
    $("#menu").focus();
  }
});

function savedTerms() {
  const items = read("saved", []);
  return Array.isArray(items) ? items : [];
}
export const saved = new Set(savedTerms());
export function updateSaves() {
  for (const b of all("[data-save]")) {
    const active = saved.has(b.dataset.save);
    b.setAttribute("aria-pressed", active);
    b.title = active ? "إزالة من المحفوظات" : "حفظ المصطلح";
    b.setAttribute(
      "aria-label",
      b.title + " " + b.dataset.save.replaceAll("_", " "),
    );
  }
}
updateSaves();
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-save]");
  if (b) {
    const key = b.dataset.save;
    if (saved.has(key)) saved.delete(key);
    else saved.add(key);
    const stored = store("saved", [...saved]);
    updateSaves();
    track("bookmark_change", { term: key, saved: saved.has(key), stored });
    toast(
      !stored
        ? "تعذّر الحفظ في هذا المتصفح"
        : saved.has(key)
          ? "أُضيف إلى المحفوظات"
          : "أُزيل من المحفوظات",
    );
    document.dispatchEvent(new Event("saved"));
  }
  if (e.target.closest("[data-copy-link]")) {
    try {
      await navigator.clipboard.writeText(location.href);
      track("term_link_copied");
      toast("نُسخ الرابط");
    } catch {
      toast("انسخ الرابط من شريط العنوان");
    }
  }
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) {
    saved.clear();
    for (const key of savedTerms()) saved.add(key);
    updateSaves();
    document.dispatchEvent(new Event("saved"));
  }
});
// The referrer drops URL fragments. Return to the list when the full
// introduction would otherwise put the terms below the fold.
const back = $(".back");
if (back && document.referrer) {
  const previous = new URL(document.referrer);
  if (previous.origin === location.origin && previous.pathname === "/") {
    // Referrers don't include fragments. Restore search from the previous
    // same-origin history entry without persisting queries to storage.
    const nav = window.navigation;
    const prior =
      nav?.currentEntry && nav.entries()[nav.currentEntry.index - 1]?.url;
    if (prior?.startsWith(previous.href + "#?"))
      previous.hash = new URL(prior).hash;
    if (
      $(".reading [data-copy-link]") &&
      !previous.hash &&
      !previous.searchParams.get("q") &&
      !previous.searchParams.has("saved")
    )
      previous.hash = "terms";
    back.href = previous.href;
  }
}
