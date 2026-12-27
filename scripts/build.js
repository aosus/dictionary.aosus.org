import {
  cpSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { calligraphy } from "./pattern.js";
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
const logo = `<a href="https://aosus.org/" class="logo" aria-label="موقع أسس"><img src="/brand/logo-text.svg" alt="أسس" width="113" height="32" loading="lazy"><img src="/brand/logo-text-dark.svg" alt="أسس" width="113" height="32" loading="lazy"></a>`;
rmSync("dist", { recursive: true, force: true });
cpSync("public", "dist", { recursive: true });
const write = (path, data) => writeFileSync("dist/" + path, data);
// The CDN caches JS and CSS for a year. Version the entire module graph
// together so relative imports cannot resolve to a previous build.
const files = readdirSync("public")
  .filter((name) => /\.(js|css)$/.test(name))
  .sort();
const version = createHash("sha256");
for (const file of files)
  version.update(file).update(readFileSync("public/" + file));
const assets = "/assets/" + version.digest("hex").slice(0, 16);
mkdirSync("dist" + assets, { recursive: true });
for (const file of files)
  cpSync("public/" + file, "dist" + assets + "/" + file);

function page(
  path,
  label,
  content,
  active = "",
  desc = "معجم أسس للمصطلحات التقنية بالعربية والإنجليزية، مع شروح وأمثلة ومراجع من مجتمع أسس.",
) {
  const title = esc(label + " | معجم أسس");
  const nav = [
    ["/", "المعجم"],
    ["/?saved=1", "المحفوظات"],
    ["/resources/", "الموارد"],
    ["/about/", "عن المعجم"],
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
<meta property="og:image" content="${base}/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#008a2f">
<link rel="preload" as="font" href="/fonts/almarai/Almarai-700-arabic.woff2" type="font/woff2" crossorigin>
<script src="${assets}/theme.js"></script>
<link rel="stylesheet" href="${assets}/site.css">
${
  path === "/editor/"
    ? `<script defer src="${assets}/editor-start.js"></script>
${["editor", "dictionary", "proposal", "submission"].map((name) => `<link rel="modulepreload" href="${assets}/${name}.js">`).join("\n")}`
    : ""
}
<script type="module" src="${assets}/site.js"></script>
</head>
<body>
<template id="analytics">
<script src="https://ry.aosus.org/api/script.js?siteId=c00dacaa965c" defer data-replay-block-selector="main"></script>
</template>
<header class="nav"><div class="wrap top">
<a class="skip" href="#main">تخطّ إلى المحتوى</a>
${logo}
<nav id="nav">${nav.map(([url, text]) => `<a href="${url}" data-rybbit-event="navigation" data-rybbit-prop-destination="${url}" ${active === url ? 'aria-current="page"' : ""}>${text}</a>`).join("")}</nav>
<div class="tools">
<a href="/editor/" class="add" data-rybbit-event="editor_click" data-rybbit-prop-from="header">${icon("plus")}أضف مصطلحًا</a>
<button class="icon" id="theme" title="تغيير المظهر" aria-label="تغيير المظهر">${icon("moon")}${icon("sun")}</button>
<button class="icon" id="menu" aria-expanded="false" aria-controls="nav" aria-label="القائمة">${icon("menu")}</button>
</div></div></header>
<main id="main">${content}</main>
<footer class="closing"><div class="wrap">
  <div class="columns">
    <div class="about">${logo}<p>يحرّر مجتمع أسس هذا المعجم لمساعدة المترجمين على اختيار المقابل العربي للمصطلحات التقنية.</p></div>
    <div><h2>المعجم</h2>
      <a href="/#terms">تصفّح المصطلحات</a>
      <a href="/download/">تنزيل المعجم</a>
      <a href="/resources/">موارد وإرشادات</a>
      <a href="/about/">عن المعجم</a>
    </div>
    <div><h2>مجتمع أسس</h2>
      <a href="https://aosus.org/">موقع أسس ${icon("external-link")}</a>
      <a href="https://translation.aosus.org/">دليل الترجمة ${icon("external-link")}</a>
      <a href="https://discourse.aosus.org/t/topic/2487">نقاش المصطلحات ${icon("external-link")}</a>
    </div>
    <div><h2>ساهم في المعجم</h2>
      <a href="/editor/" class="primary" data-rybbit-event="editor_click" data-rybbit-prop-from="footer">${icon("plus")}أضف مصطلحًا</a>
    </div>
  </div>
  <div class="credits"><span>معجم أسس للمصطلحات التقنية</span><a href="${repo}">GitHub ${icon("external-link")}</a></div>
</div></footer>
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
    <a href="${termPath(e.id)}"><h3>${esc(e.short)}</h3><bdi dir="ltr" lang="en">${esc(e.title)}</bdi>${icon("arrow-up-left")}</a></article>`;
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
<section class="hero" data-enter>
  ${calligraphy()}
  <div class="wrap intro">
    <h1>معجم أسس <span>للمصطلحات التقنية</span></h1>
    <p><label for="query">ابحث بالعربية أو الإنجليزية</label>، وتعرّف على الترجمات التي يقترحها مجتمع أسس وأسباب اختيارها.</p>
    <div role="search" class="search">
      ${icon("search")}<input id="query" aria-label="ابحث في المعجم" placeholder="جرّب خوارزمية أو API" autocomplete="off" spellcheck="false" type="search" dir="auto">
      <button type="button" id="clear" aria-label="مسح البحث" class="icon" hidden>${icon("x")}</button><kbd>/</kbd>
      <button type="button" class="icon" id="options" aria-expanded="false" aria-controls="prefs" title="خيارات البحث" aria-label="خيارات البحث">${icon("sliders-horizontal")}</button>
      <div id="prefs" class="popup" hidden>
        <label><input type="checkbox" id="full"> البحث في الشروح أيضًا</label>
        <label><input type="checkbox" id="exact"> مراعاة التشكيل والهمزات</label>
        <div class="examples">جرّب ${["خوارزمية", "API", "تعمية", "Server"].map((s) => `<button data-query="${s}">${s}</button>`).join("")}</div>
      </div>
    </div>
    <div class="suggest">
      <a class="primary" href="#terms" data-rybbit-event="browse_terms">تصفّح المصطلحات ${icon("chevron-left")}</a>
      <button class="outline" id="random" data-rybbit-event="random_term">${icon("shuffle")}مصطلح عشوائي</button>
    </div>
  </div>
</section>
<section class="browse" id="terms" aria-labelledby="terms-title"><div class="wrap">
<h2 id="terms-title">المصطلحات</h2>
<div class="bar">
  <div class="filters">${filters.map(([s, label]) => `<button class="${s}" data-stage="${s}" aria-pressed="${s === "all"}">${label}<span>${num(s === "all" ? entries.length : entries.filter((e) => e.stage === s).length)}</span></button>`).join("")}</div>
  <div class="controls"><label class="order">${icon("arrow-down-a-z")}<select id="order" aria-label="ترتيب المصطلحات"><option value="en">أبجديًا</option><option value="reverse">من Z إلى A</option><option value="ar">حسب العربية</option></select>${icon("chevron-down")}</label>
  <div class="switch"><button class="icon" aria-label="عرض شبكي" aria-pressed="true" data-view="grid">${icon("layout-grid")}</button><button class="icon" aria-label="عرض قائمة" aria-pressed="false" data-view="list">${icon("list")}</button></div></div>
</div>
<div class="status" role="status" id="matches"></div>
<div id="results">${sorted.map(card).join("")}</div>
<div class="empty" hidden><h2></h2><p></p><a class="primary" href="/editor/" data-rybbit-event="editor_click" data-rybbit-prop-from="no_results">${icon("plus")}اقترح مصطلحًا</a></div>
<div class="more"><button id="more" class="outline" data-rybbit-event="more_terms" hidden>عرض المزيد ${icon("chevron-down")}</button></div>
</div></section><script type="module" src="${assets}/search.js"></script>`,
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
    <div class="actions"><a class="primary" href="/editor/?term=${e.id}" data-rybbit-event="editor_click" data-rybbit-prop-from="term">${icon("pencil")}اقترح تعديلًا</a>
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
const tsv = exportTsv(entries, links);
const agreedCount = entries.filter((e) => e.stage === "agreed").length;
const sizeKB = Math.round(Buffer.byteLength(tsv) / 1000);
write("ysmu.tsv", tsv);
page(
  "/download/",
  "تنزيل المعجم",
  `<section class="wrap narrow">${back}<article class="reading prose download">
<h1>تنزيل المعجم</h1>
<p>هذا جدول نصّي بصيغة <bdi dir="ltr">TSV</bdi> يضمّ المصطلحات المتفق عليها فقط، مع ترجماتها العربية المختصرة دون الشروح. يمكنك فتحه في برنامج جداول البيانات أو استيراده في تطبيقك.</p>
<div class="download-file">
  <a class="primary" href="/ysmu.tsv" download data-rybbit-event="download_terms">${icon("download")}تنزيل <bdi dir="ltr">ysmu.tsv</bdi></a>
  <span>${num(agreedCount)} مصطلحًا · ${num(sizeKB)} كيلوبايت</span>
</div>
${readFileSync("scripts/tsv-format.html", "utf8")}
</article></section>`,
  "",
  "نزّل المصطلحات المتفق عليها وترجماتها المختصرة بصيغة TSV وتعرّف على خانات الجدول وكيفية قراءتها.",
);
page(
  "/resources/",
  "الموارد",
  `<section class="wrap narrow">${back}<article class="reading prose"><h1>موارد وإرشادات</h1>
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
<h2>إحصاءات الاستخدام</h2>
<p>نستخدم Rybbit على خادم أسس لمعرفة الصفحات التي يزورها القرّاء، والأزرار التي يستخدمونها، والمرحلة التي يصلون إليها عند اقتراح تعديل. لا نرسل نص البحث أو المسودة إلى الإحصاءات. عند المتابعة إلى GitHub، قد يقارن المتصفّح اقتراحك بالمساهمات العلنية الأخيرة للتحقق من إرساله. يمكنك تعطيل القياس بتفعيل إشارة عدم التتبّع أو التحكم العالمي في الخصوصية في متصفّحك.</p>
<p>الشعار والهوية من <a href="https://github.com/aosus/Design">تصاميم أسس</a> · <a href="/brand/LICENSE.md">CC BY-ND 4.0</a>. الأيقونات من <a href="/icons-LICENSE.txt">Lucide</a>.</p>
</article></section>`,
  "/about/",
);
// Keep source text and its revision in the same response. Escape opening
// tags so even literal HTML in a glossary file stays inside the data block.
const editorData = JSON.stringify(
  entries.map(({ id, stage, name, title, raw, hash }) => ({
    id,
    stage,
    name,
    title,
    raw,
    hash,
  })),
).replaceAll("<", "\\u003c");
page(
  "/editor/",
  "محرّر المصطلحات",
  `<div class="wrap editor">${back}${readFileSync("scripts/editor.html", "utf8")}</div>
  <script id="editor-data" type="application/json">${editorData}</script>`,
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
