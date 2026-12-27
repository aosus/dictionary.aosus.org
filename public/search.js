import { normalize, num } from "./dictionary.js";
import { $, all, read, store, saved, updateSaves, track } from "./site.js";
const params = new URLSearchParams(location.search);
const savedOnly = params.has("saved");
// Rybbit captures URL parameters and SPA navigations. Keep live search
// state in an ordinary fragment, preserving older query-string links.
if (location.hash.startsWith("#?"))
  for (const [key, value] of new URLSearchParams(location.hash.slice(2)))
    params.set(key, value);
const query = $("#query"),
  grid = $("#results"),
  matches = $("#matches"),
  order = $("#order");
const cards = all(".card"),
  filters = all(".filters button");
// Legacy glossary bookmarks use the filename, a synonym or an abbreviation.
function openBookmark() {
  if (
    !location.hash ||
    location.hash.startsWith("#?") ||
    ["#main", "#terms"].includes(location.hash)
  )
    return;
  const key = location.hash.slice(1).toLowerCase();
  const target = cards.find((c) =>
    c.dataset.names.toLowerCase().split(",").filter(Boolean).includes(key),
  );
  if (target) location.replace(target.querySelector("a").href);
}
openBookmark();
window.addEventListener("hashchange", openBookmark);
let stage =
  filters.find((b) => b.dataset.stage === params.get("stage"))?.dataset.stage ||
  "all";
let limit = Math.max(
  24,
  Math.min(cards.length, parseInt(params.get("limit"), 10) || 24),
);
query.value = params.get("q") || "";
order.value = params.get("sort") || "en";
if (!order.value) order.value = "en";
for (const key of ["full", "exact"]) $("#" + key).checked = read(key, false);
if (savedOnly) {
  $("nav [aria-current]").removeAttribute("aria-current");
  $("nav a:nth-child(2)").setAttribute("aria-current", "page");
  $("h1").textContent = "المحفوظات";
  $(".intro p").textContent = "المصطلحات التي حفظتها على هذا الجهاز.";
  $(".suggest").hidden = true;
  $(".examples").hidden = true;
  query.setAttribute("aria-label", "ابحث في المحفوظات");
  query.placeholder = "ابحث في المحفوظات…";
}
function view(value) {
  grid.classList.toggle("list", value === "list");
  all("[data-view]").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.view === value),
  );
  store("view", value);
}
view(read("view", "grid"));
all("[data-view]").forEach(
  (b) =>
    (b.onclick = () => {
      view(b.dataset.view);
      track("results_view", { view: b.dataset.view });
    }),
);

const entries = cards.map((card) => ({
  card,
  ...card.dataset,
  en: card.querySelector("bdi").textContent,
  ar: card.querySelector("h3").textContent,
}));
const collator = new Intl.Collator("ar", { sensitivity: "base" });
let count = 0;
let searchTimer;
function finishSearch() {
  if (!searchTimer) return;
  clearTimeout(searchTimer);
  searchTimer = null;
  track("search", {
    results: count,
    scope: savedOnly ? "saved" : "all",
    stage,
    full: $("#full").checked,
    exact: $("#exact").checked,
  });
}
function scheduleSearch() {
  clearTimeout(searchTimer);
  searchTimer = query.value.trim() ? setTimeout(finishSearch, 750) : null;
}
window.addEventListener("pagehide", finishSearch);
grid.addEventListener("click", (event) => {
  const card = event.target.closest(".card a")?.closest(".card");
  if (!card) return;
  finishSearch();
  track("term_selected", {
    term: card.dataset.id,
    position: Array.from(grid.children).indexOf(card) + 1,
    source: query.value.trim() ? "search" : savedOnly ? "saved" : "browse",
  });
});
function refresh(reset = true) {
  if (reset) limit = 24;
  const norm = (s) => normalize(s, $("#exact").checked);
  const q = norm(query.value);
  $(".hero").classList.toggle("compact", savedOnly || !!query.value);
  $("#clear").hidden = !query.value;
  $("kbd").hidden = !!query.value;
  const found = [];
  for (const e of entries) {
    if (savedOnly && !saved.has(e.id)) continue;
    const fields = [
      e.en,
      e.id,
      e.ar,
      ...e.alias.split("\n"),
      ...e.en.split(/[,()]/),
    ].map(norm);
    const rank =
      !q || fields.includes(q)
        ? 0
        : fields.some((s) => s.startsWith(q))
          ? 1
          : fields.some((s) => s.includes(q)) || norm(e.trans).includes(q)
            ? 2
            : $("#full").checked && norm(e.full).includes(q)
              ? 3
              : -1;
    if (rank >= 0) found.push({ ...e, rank });
  }
  for (const b of filters) {
    const s = b.dataset.stage;
    b.setAttribute("aria-pressed", stage === s);
    b.querySelector("span").textContent = num(
      s === "all" ? found.length : found.filter((e) => e.stage === s).length,
    );
  }
  const result = found.filter((e) => stage === "all" || e.stage === stage);
  count = result.length;
  result.sort(
    (a, b) =>
      a.rank - b.rank ||
      (order.value === "ar"
        ? collator.compare(a.ar, b.ar)
        : a.en.localeCompare(b.en, "en") *
          (order.value === "reverse" ? -1 : 1)),
  );
  matches.textContent = q
    ? `نتائج البحث عن «${query.value.trim()}» (${num(result.length)})`
    : "";
  grid.replaceChildren(...result.slice(0, limit).map((e) => e.card));
  updateSaves();
  $("#more").hidden = result.length <= limit;
  $(".empty").hidden = result.length !== 0;
  if (!result.length) {
    const none = savedOnly && !saved.size;
    $(".empty h2").textContent = none
      ? "لم تحفظ أي مصطلح بعد"
      : "لم نجد مصطلحًا مطابقًا";
    $(".empty p").textContent = none
      ? "اضغط على علامة الحفظ بجانب أي مصطلح لتجده هنا."
      : "جرّب كلمة أخرى أو اختر مرحلة مختلفة.";
    $(".empty a").hidden = savedOnly;
  }
  const next = new URLSearchParams();
  if (query.value) next.set("q", query.value);
  if (stage !== "all") next.set("stage", stage);
  if (order.value !== "en") next.set("sort", order.value);
  if (limit > 24) next.set("limit", limit);
  const fragment = next.size
    ? "#?" + next
    : location.hash.startsWith("#?")
      ? ""
      : location.hash;
  const url = (savedOnly ? "/?saved=1" : "/") + fragment;
  if (location.pathname + location.search + location.hash !== url)
    history.replaceState(null, "", url);
}
filters.forEach(
  (b) =>
    (b.onclick = () => {
      stage = b.dataset.stage;
      refresh();
      track("filter_terms", { stage, results: count });
    }),
);
$("#more").onclick = () => {
  limit += 24;
  refresh(false);
};
$("#random").onclick = () =>
  location.assign(
    cards[Math.floor(Math.random() * cards.length)].querySelector("a").href,
  );
function search(value) {
  if (value !== undefined) {
    query.value = value;
    stage = "all";
    prefs(false);
    query.focus({ preventScroll: true });
  }
  refresh();
  scheduleSearch();
  // Keep the field visible when the opening section changes height.
  const rect = query.getBoundingClientRect();
  if (rect.top < $("header").offsetHeight || rect.bottom > innerHeight)
    query.scrollIntoView({ block: "center", behavior: "instant" });
}
all("[data-query]").forEach((b) => (b.onclick = () => search(b.dataset.query)));
$("#clear").onclick = () => search("");
query.oninput = () => search();
order.onchange = () => {
  refresh();
  track("sort_terms", { order: order.value });
};
function prefs(show) {
  $("#prefs").hidden = !show;
  $("#options").setAttribute("aria-expanded", show);
}
$("#options").onclick = () => prefs($("#prefs").hidden);
document.addEventListener("click", (e) => {
  if (!e.target.closest("#prefs,#options")) prefs(false);
});
for (const key of ["full", "exact"])
  $("#" + key).onchange = (e) => {
    store(key, e.target.checked);
    refresh();
    track("search_option", { option: key, enabled: e.target.checked });
  };
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!$("#prefs").hidden) prefs(false);
    else if (query === document.activeElement) query.blur();
  }
  if (
    e.key === "/" &&
    document.activeElement !== query &&
    !e.ctrlKey &&
    !e.metaKey
  ) {
    e.preventDefault();
    query.focus();
  }
  if (e.key === "Enter" && document.activeElement === query)
    grid.querySelector("a")?.click();
});
document.addEventListener("saved", () => {
  if (savedOnly) refresh(false);
});
refresh(false);
if (query.value) scheduleSearch();
else if (!savedOnly && location.hash.startsWith("#?"))
  $("#terms").scrollIntoView();
