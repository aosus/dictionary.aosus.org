import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { loadEntries, exportTsv } from "./entries.js";
import {
  esc,
  icon,
  saveButton,
  badge,
  repo,
  stages,
  termPath,
  renderBody,
  num,
} from "../public/dictionary.js";

const { entries, links } = loadEntries();
const base = "https://dictionary.aosus.org";
const routes = [];
rmSync("dist", { recursive: true, force: true });
cpSync("public", "dist", { recursive: true });
const write = (path, data) => writeFileSync("dist/" + path, data);
function page(
  path,
  label,
  content,
  active = "",
  desc = "معجم أسس للمصطلحات التقنية بالعربية والإنجليزية، مع شروح وأمثلة ومراجع من مجتمع أسس.",
) {
  const title = esc(label + " | معجم أسس");
  const nav = [
    ["/", "المعجم", "book-open"],
    ["/?saved=1", "المحفوظات", "bookmark"],
    ["/resources/", "الموارد", "library-big"],
    ["/about/", "عن المعجم", "info"],
  ];
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${esc(desc)}">
<link rel="icon" href="/favicon.svg">
<link rel="canonical" href="${base}${path}">
<meta property="og:type" content="website"><meta property="og:locale" content="ar_AR">
<meta property="og:title" content="${title}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${base}${path}">
<link rel="preload" as="font" href="/fonts/almarai/Almarai-700-arabic.woff2" type="font/woff2" crossorigin>
<script src="/theme.js"></script>
<link rel="stylesheet" href="/site.css">
<script type="module" src="/site.js"></script>
</head>
<body>
<a class="skip" href="#main">تخطّ إلى المحتوى</a>
<header><div class="wrap top">
<a href="https://aosus.org/" class="logo" aria-label="موقع أسس"><img src="/brand/logo-text.svg" alt="أسس" width="113" height="32"><img src="/brand/logo-text-dark.svg" alt="أسس" width="113" height="32"></a>
<nav id="nav">${nav.map(([url, text, i]) => `<a href="${url}" ${active === url ? 'aria-current="page"' : ""}>${icon(i)}${text}</a>`).join("")}</nav>
<div class="tools">
<button class="icon" id="theme" title="تغيير المظهر" aria-label="تغيير المظهر">${icon("moon")}${icon("sun")}</button>
<a href="/editor/" class="primary">${icon("plus")}أضف مصطلحًا</a>
<button class="icon" id="menu" aria-expanded="false" aria-controls="nav" aria-label="القائمة">${icon("menu")}</button>
</div></div></header>
<main id="main">${content}</main>
<footer><div class="wrap"><span>معجم أسس للمصطلحات التقنية</span>
<a href="https://translation.aosus.org/">دليل الترجمة ${icon("external-link")}</a>
<a href="https://discourse.aosus.org/t/topic/2487">مجتمع أسس ${icon("external-link")}</a>
<a href="${repo}">GitHub ${icon("external-link")}</a></div></footer>
<div role="status" id="toast"></div></body></html>`;
  if (path === "/404.html") return write("404.html", html);
  routes.push(path);
  mkdirSync("dist" + path, { recursive: true });
  write(path.slice(1) + "index.html", html);
}

function card(e) {
  const body = e.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  return `<article class="card" data-stage="${e.stage}" data-id="${e.id}" data-names="${e.name}" data-alias="${esc(e.f.sp)}" data-trans="${esc(e.f.trans)}" data-full="${esc(body)}">
    ${badge(e.stage)}${saveButton(e.id)}
    <a href="${termPath(e.id)}"><h2>${esc(e.short)}</h2><bdi dir="ltr" lang="en">${esc(e.title)}</bdi>${icon("arrow-up-left")}</a></article>`;
}
const sorted = [...entries].sort((a, b) =>
  a.title.localeCompare(b.title, "en"),
);
const filters = [
  ["all", "الكل"],
  ...Object.entries(stages).map(([s, v]) => [s, v[1]]),
];
page(
  "/",
  "المصطلحات التقنية بالعربية والإنجليزية",
  `
<section class="hero">
  <div class="ornament right"></div><div class="ornament left"></div>
  <div class="intro">
    <h1>معجم <em>أسس</em> التقني</h1>
    <p>مصطلحات تقنية بالعربية والإنجليزية، يحرّرها مجتمع أسس.</p>
    <div role="search" class="search">
      ${icon("search")}<input id="query" aria-label="ابحث في المعجم" placeholder="ابحث عن مصطلح بالعربية أو الإنجليزية…" autocomplete="off" spellcheck="false" type="search" dir="auto">
      <button type="button" id="clear" aria-label="مسح البحث" class="icon" hidden>${icon("x")}</button><kbd>/</kbd>
      <button type="button" class="icon" id="options" aria-expanded="false" aria-controls="prefs" title="خيارات البحث" aria-label="خيارات البحث">${icon("sliders-horizontal")}</button>
      <div id="prefs" class="popup" hidden>
        <label><input type="checkbox" id="full"> البحث في الشروح أيضًا</label>
        <label><input type="checkbox" id="exact"> مراعاة التشكيل والهمزات</label>
      </div>
    </div>
    <div class="suggest"><span>جرّب</span>${["خوارزمية", "API", "تعمية", "Server"].map((s) => `<button data-query="${s}">${s}</button>`).join("")}<button id="random">${icon("shuffle")}مصطلح عشوائي</button></div>
  </div>
</section>
<section class="wrap browse" aria-label="تصفح المعجم">
<div class="bar">
  <div class="filters">${filters.map(([s, label]) => `<button class="${s}" data-stage="${s}" aria-pressed="${s === "all"}">${label}<span>${num(s === "all" ? entries.length : entries.filter((e) => e.stage === s).length)}</span></button>`).join("")}</div>
  <div class="controls"><label class="order">${icon("arrow-down-a-z")}<select id="order" aria-label="ترتيب المصطلحات"><option value="en">أبجديًا</option><option value="reverse">من Z إلى A</option><option value="ar">حسب العربية</option></select>${icon("chevron-down")}</label>
  <div class="switch"><button class="icon" aria-label="عرض شبكي" aria-pressed="true" data-view="grid">${icon("layout-grid")}</button><button class="icon" aria-label="عرض قائمة" aria-pressed="false" data-view="list">${icon("list")}</button></div></div>
</div>
<div class="status" role="status" id="matches"></div>
<div id="results">${sorted.map(card).join("")}</div>
<div class="empty" hidden><h2></h2><p></p><a class="primary" href="/editor/">${icon("plus")}اقترح مصطلحًا</a></div>
<div class="more"><button id="more" class="outline" hidden>عرض المزيد ${icon("chevron-down")}</button></div>
</section><script type="module" src="/search.js"></script>`,
  "/",
);

const back = `<a class="back" href="/">${icon("arrow-right")}المعجم</a>`;
for (const e of entries) {
  const path = termPath(e.id);
  page(
    path,
    e.short + " · " + e.title,
    `<section class="wrap narrow">${back}
    <article class="reading"><div class="heading">${badge(e.stage)}
    <button type="button" class="icon" data-copy-link aria-label="نسخ رابط المصطلح" title="نسخ الرابط">${icon("link")}</button>${saveButton(e.id)}</div>
    <h1 dir="ltr" lang="en">${esc(e.title)}</h1>
    <div class="prose">${e.html}</div>
    <div class="actions"><a class="primary" href="/editor/?term=${e.id}">${icon("pencil")}اقترح تعديلًا</a>
    <a class="outline" href="${repo}/commits/main/${e.path}">${icon("history")}سجل التعديلات</a></div>
    </article></section>`,
    "/",
    e.f.trans.replace(/[{}\n]/g, " ").slice(0, 160),
  );
  write(
    path.slice(1) + "source.json",
    JSON.stringify({ raw: e.raw, hash: e.hash }),
  );
}
write(
  "entries.json",
  JSON.stringify(
    entries.map(({ id, stage, name, title }) => ({ id, stage, name, title })),
  ),
);
// Keep the translation site's JSON endpoint usable by existing clients.
write(
  "search-index.json",
  JSON.stringify(
    entries.map(({ stage, id, title, f, html }) => ({
      s: stage,
      id,
      t: title,
      a: f.trans.replace(/[{}]/g, "").replaceAll("\n", " "),
      k: f.sp.trim().replaceAll(" ", "_").replaceAll("\n", " "),
      b: html
        .replace(/^.*?<\/div><\/div>/s, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    })),
  ),
);
write("ysmu.tsv", exportTsv(entries, links));
page(
  "/resources/",
  "الموارد",
  `<section class="wrap narrow">${back}<article class="reading prose"><h1>موارد وإرشادات</h1>
<a class="outline" href="/ysmu.tsv" download>${icon("download")}تنزيل المصطلحات المتفق عليها (TSV)</a>
${renderBody(readFileSync("glossary/notes.ysm", "utf8"), links)}</article></section>`,
  "/resources/",
);
page(
  "/about/",
  "عن المعجم",
  `<section class="wrap narrow">${back}<article class="reading prose">
<h1>عن المعجم</h1>
<p>يساعدك معجم أسس على اختيار المقابل العربي للمصطلح التقني. يمكنك البحث بالكلمة العربية أو الإنجليزية أو اختصارها، وقراءة سبب اختيار الترجمة وأمثلة على استعمالها حيث تتوفر.</p>
<p>بدأ هذا العمل في غرفة الترجمة بمجتمع أسس. نُقلت المواد من <a href="https://github.com/aosus/translation.aosus.org">موقع ترجمة أسس</a>، وأصلها <a href="https://github.com/noureddin/ysmu">معجم يسمو للمصطلحات التقنية الحديثة</a> برخصة CC0.</p>
<h2>مراحل الاتفاق</h2>${Object.values(stages)
    .map(([s, name, i, desc]) => `<p><strong>${name}</strong> · ${desc}</p>`)
    .join("")}
<h2>كيف أساهم؟</h2><p>افتح المصطلح واختر «اقترح تعديلًا»، أو <a href="/editor/">أضف مصطلحًا</a>. بعد المعاينة، أرسل الاقتراح بحسابك على GitHub ليُفتح طلب دمج للمراجعة، أو افتح طلب الدمج بنفسك. لا يتغيّر المعجم المنشور إلا بعد الدمج.</p>
<p>يمكنك أيضًا <a href="https://discourse.aosus.org/t/topic/2487">مناقشة المصطلحات في مجتمع أسس</a>. تُحفظ المفضلة ومسودات التحرير في هذا المتصفح فقط.</p>
<p>الشعار والهوية من <a href="https://github.com/aosus/Design">تصاميم أسس</a> · <a href="/brand/LICENSE.md">CC BY-ND 4.0</a>. الأيقونات من <a href="/icons-LICENSE.txt">Lucide</a>.</p>
</article></section>`,
  "/about/",
);
page(
  "/editor/",
  "محرّر المصطلحات",
  `<div class="wrap editor">${back}${readFileSync("scripts/editor.html", "utf8")}</div><script type="module" src="/editor.js"></script>`,
);
page(
  "/404.html",
  "صفحة غير موجودة",
  `<section class="wrap narrow"><h1>لم نجد هذه الصفحة</h1>${back}</section>`,
);
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map((path) => "<url><loc>" + base + path + "</loc></url>").join("")}</urlset>`,
);
write(
  "robots.txt",
  "User-agent: *\nAllow: /\nSitemap: " + base + "/sitemap.xml\n",
);
console.log(entries.length + " terms, " + routes.length + " pages generated.");
