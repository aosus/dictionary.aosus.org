// One representation for the static build, browser editor and proposal checks.
export const stages = {
  agreed: [
    "متفق عليه",
    "المتفق عليها",
    "circle-check",
    "اختار مجتمع أسس هذه الترجمات بعد النقاش.",
  ],
  candidate: [
    "مرشّح",
    "المرشّحة",
    "clock-3",
    "بلغت هذه المصطلحات مرحلة التصويت أو اقترب النقاش فيها من نهايته.",
  ],
  experimental: [
    "تجريبي",
    "التجريبية",
    "flask-conical",
    "اقتراحات ما زالت قيد النقاش ولم يتفق عليها المجتمع.",
  ],
  unstaged: [
    "مؤجّل",
    "المؤجّلة",
    "pause",
    "مصطلحات أُجّل نقاشها للتركيز على غيرها.",
  ],
};
export const repo = "https://github.com/aosus/dictionary.aosus.org";
export const esc = (str) =>
  String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export const num = (n) => new Intl.NumberFormat("ar-EG").format(n);
export const icon = (name) =>
  `<svg class="ico" aria-hidden="true"><use href="/icons.svg#${name}"></use></svg>`;
export const badge = (s) =>
  `<span class="badge ${s}">${icon(stages[s][2])} ${stages[s][0]}</span>`;
export const saveButton = (id) =>
  `<button type="button" class="save icon" data-save="${id}" aria-pressed="false" aria-label="حفظ ${id}" title="حفظ المصطلح">${icon("bookmark")}</button>`;
export const lines = (s) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
export const slug = (s) => s.trim().replace(/\s+/g, "_");
export const display = (name) => name.replaceAll("_", " ");
export const termPath = (id) => "/term/" + id + "/";
export const normalize = (str, exact = false) =>
  (exact
    ? str
    : str
        .normalize("NFKD")
        .replace(/[\p{M}ـ]/gu, "")
        .replace(/ى/g, "ي")
        .replace(/ة/g, "ه")
        .replace(/[\u200c\u200d\u202a-\u202e]/g, "")
  )
    .toLowerCase()
    .replace(/[-_\s]+/g, " ")
    .trim();

export function title(name) {
  const [first, second, short] = name.split(",");
  return display(
    first + (second ? ", " + second : "") + (short ? " (" + short + ")" : ""),
  );
}
export function validName(name) {
  return (
    name.length <= 120 &&
    /^[A-Za-z0-9][A-Za-z0-9_-]*(?:,[A-Za-z0-9_-]+|,[A-Za-z0-9_-]*,[A-Za-z0-9_-]+)?$/.test(
      name,
    )
  );
}
export function parseFields(raw) {
  const [trans = "", ...rest] = raw
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/\n[ \t]*\n+/);
  const f = { trans, expl: "", rel: "", sp: "", sources: "" };
  const body = [];
  for (const block of rest) {
    const key = { "::::": "rel", "####": "sp", "!!!!": "sources" }[
      block.slice(0, 4)
    ];
    if (key && !f[key] && block[4] === "\n") f[key] = block.slice(5);
    else body.push(block);
  }
  f.expl = body.join("\n\n");
  return f;
}
export function serialize(f) {
  const section = (marker, key) =>
    lines(f[key]).length ? marker + "\n" + lines(f[key]).join("\n") : "";
  return (
    [
      f.trans.trim(),
      f.expl.trim(),
      section("!!!!", "sources"),
      section("::::", "rel"),
      section("####", "sp"),
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}
export const related = (f) =>
  lines(f.rel)
    .filter((s) => !s.startsWith("# "))
    .map(slug);
export function aliases(entries) {
  const map = new Map();
  for (const e of entries)
    for (const x of e.name.split(",").filter(Boolean)) {
      const k = x.toLowerCase();
      if (map.has(k)) throw Error("اسم مكرر: " + x);
      map.set(k, e);
    }
  return map;
}
export function validate(f, links) {
  if (!shortTranslation(f.trans) || !/\p{Script=Arabic}/u.test(f.trans))
    throw Error("اكتب الترجمة بالعربية.");
  if (/\n\s*\n/.test(f.trans)) throw Error("اكتب الشرح في الحقل المخصّص له.");
  if (lines(f.trans).some((l) => !/(?:\.|\.\)|\})$/.test(l)))
    throw Error("اختم كل سطر من الترجمة بنقطة.");
  if (/^(?:!!!!|::::|####)$/m.test(f.expl))
    throw Error(
      "استعمل الحقول المخصّصة للمراجع والمصطلحات المرتبطة والصيغ الأخرى.",
    );
  for (const key of related(f))
    if (!links.has(key.toLowerCase()))
      throw Error("مصطلح مرتبط غير موجود: " + display(key));
  for (const l of lines(f.sources))
    if (!/^https?:\/\/\S+\s+\S/i.test(l))
      throw Error("اكتب في كل سطر رابط المصدر ثم مسافة وعنوان المصدر.");
}

// Ysmark inline tokens. Escape literal text and construct only known elements.
const shortcuts = new Map(
  Object.entries({
    لسان: "https://wiki.dorar-aliraq.net/lisan-alarab/",
    سوري: "https://scs.org.sy/scs/qamous/search?q=scs/qamous/showterm/",
    "٠٠سوري": "https://archive.org/details/SOI2000ENAR/page/",
    "١٢مصري": "https://archive.org/details/CAI2012AREN/page/",
    تنسيق: "https://archive.org/details/BUR2000ENFRAR/page/",
    عربآيز: "https://www.arabeyes.org/techdict:",
    مصطلح: "https://mostalah.org/search?q=",
  }),
);
function link(url, label) {
  const [key, ...tail] = url.split(":");
  const prefix = shortcuts.get(key);
  if (prefix)
    url =
      prefix + tail.join(":") + (prefix.endsWith("/page/") ? "/mode/1up" : "");
  if (!/^https?:\/\/[^\s<>"]+$/i.test(url) || !URL.canParse(url))
    throw Error("رابط غير صالح: " + url);
  label = label
    ?.replace(/\{\{##(.+?)##\}\}/g, (_, s) => s.toUpperCase())
    .replace(/\{\{(.+?)\}\}/g, "$1");
  return `<a href="${esc(url)}" rel="noreferrer noopener">${esc(label || url)}</a>`;
}
function internal(key, links, label) {
  const entry = links.get(slug(key).toLowerCase());
  if (!entry) throw Error("مرجع مفقود: " + key);
  return `<a href="${termPath(entry.id)}">${label ? esc(label) : '<bdi dir="ltr">' + esc(entry.title) + "</bdi>"}</a>`;
}
function inline(text, links, depth = 0) {
  if (depth > 5) throw Error("تداخل كبير في التنسيق.");
  const token = /<<(.*?)>>|\*\*(.*?)\*\*|``(.*?)``|~~(.*?)~~|\{\{(.*?)\}\}/g;
  let out = "",
    last = 0;
  const literal = (s) =>
    esc(s.replaceAll("&nbsp;", "\u00a0").replaceAll("++", "\u00a0")).replaceAll(
      "\n",
      "<br>",
    );
  for (const match of text.matchAll(token)) {
    out += literal(text.slice(last, match.index));
    last = match.index + match[0].length;
    const [, href, bold, code, strike, latin] = match;
    if (href !== undefined) {
      if (href.includes("||")) {
        const [label, url] = href.split("||");
        out += link(url, label);
      } else if (href.includes("::") && !href.includes("://")) {
        const [label, key] = href.split("::");
        out += internal(key, links, label);
      } else out += link(href);
    } else if (code !== undefined)
      out += '<code dir="ltr">' + esc(code) + "</code>";
    else {
      const content = inline(
        (bold ?? strike ?? latin).replace(/^##|##$/g, ""),
        links,
        depth + 1,
      );
      const tag =
        bold !== undefined ? "strong" : strike !== undefined ? "s" : "bdi";
      out += "<" + tag + ">" + content + "</" + tag + ">";
    }
  }
  return out + literal(text.slice(last));
}
export function renderBody(text, links) {
  const chunks = [],
    stack = [];
  for (const block of text.trim().split(/\n[ \t]*\n+/)) {
    if (!block || block === "@@@@") continue;
    if (block === "----") {
      chunks.push("<hr>");
      continue;
    }
    const list = block.match(
      /^(?:\[\[[^;\n]*?(?:;(\d+))?\]\]\n)?(\+\+|##)\(\($/,
    );
    if (list) {
      const tag = list[2] === "++" ? "ul" : "ol";
      chunks.push(
        "<" + tag + (list[1] ? ' start="' + list[1] + '"' : "") + ">",
      );
      stack.push({ tag, item: false });
      continue;
    }
    if (block === ">>>>" || block === "{{{{") {
      chunks.push(
        block === ">>>>" ? "<blockquote>" : '<blockquote dir="ltr" lang="en">',
      );
      stack.push({ tag: "blockquote" });
      continue;
    }
    const end = {
      "))++": "ul",
      "))##": "ol",
      "<<<<": "blockquote",
      "}}}}": "blockquote",
    }[block];
    if (typeof end === "string") {
      const top = stack.pop();
      if (top?.tag !== end) throw Error("راجع تنسيق القوائم والاقتباسات.");
      chunks.push((top.item ? "</li>" : "") + "</" + end + ">");
      continue;
    }
    if (block === "****" || block.startsWith("-- ")) {
      const top = stack.at(-1);
      if (!top || top.tag === "blockquote") throw Error("راجع بداية القائمة.");
      chunks.push(
        (top.item ? "</li>" : "") +
          "<li>" +
          inline(block === "****" ? "" : block.slice(3), links),
      );
      top.item = true;
    } else if (/^(?:""""|'''')\n/.test(block)) {
      chunks.push(
        `<blockquote${block[0] === "'" ? ' dir="ltr" lang="en"' : ""}>${inline(block.slice(5), links)}</blockquote>`,
      );
    } else if (block.startsWith("!!!!\n")) {
      chunks.push(
        '<ul class="sources">' +
          lines(block.slice(5))
            .map((l) => {
              const [url, ...title] = l.split(/\s+/);
              return "<li>" + link(url, title.join(" ")) + "</li>";
            })
            .join("") +
          "</ul>",
      );
    } else if (/^\[\[[a-z]+\]\]\n== /.test(block)) {
      const anchor = block.slice(2, block.indexOf("]]"));
      chunks.push(
        '<h2 id="' + esc(anchor) + '">' + esc(block.split("== ")[1]) + "</h2>",
      );
    } else chunks.push("<p>" + inline(block, links) + "</p>");
  }
  if (stack.length) throw Error("راجع نهاية القائمة أو الاقتباس.");
  return chunks.join("\n");
}
export function shortTranslation(trans) {
  const first =
    lines(trans)
      .map((l) =>
        l.replace(/^\{+[^}]+\}+\s*/, "").replace(/^[^:{(]{1,22}:\s*/, ""),
      )
      .find((l) => l && l !== ".") || "";
  return first.split(/(?:\s+\(|\. |، |؛ )/)[0].replace(/\.$/, "");
}
export function definition(f, links) {
  const rows = lines(f.trans)
    .map((l) => {
      if (l === ".") return "<hr>";
      const context = l.match(/^\{+([^}]+)\}+\s*/);
      const rest = l.slice(context?.[0].length || 0);
      const pos = rest.match(/^([^:{(]{1,22}):\s*/);
      return (
        (context ? "<h3>" + esc(context[1]) + "</h3>" : "") +
        (rest
          ? '<div class="sense">' +
            (pos ? "<small>" + esc(pos[1]) + "</small>" : "") +
            "<span>" +
            inline(rest.slice(pos?.[0].length || 0), links) +
            "</span></div>"
          : "")
      );
    })
    .join("");
  const relatedLinks = related(f).map((key) => internal(key, links));
  return `<div class="senses">${rows}</div>${renderBody(f.expl, links)}
    ${f.sources ? "<h2>للاستزادة</h2>" + renderBody("!!!!\n" + f.sources, links) : ""}
    ${relatedLinks.length ? '<h2>مصطلحات ذات صلة</h2><div class="related">' + relatedLinks.join("") + "</div>" : ""}`;
}
