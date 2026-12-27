import { $, all, read, store, toast, track } from "./site.js";
import {
  esc,
  aliases,
  repo,
  termPath,
  display,
  slug,
  validName,
  title,
  parseFields,
  serialize,
  validate,
  definition,
  badge,
} from "./dictionary.js";
import { issueLink } from "./proposal.js";
import { watchSubmission } from "./submission.js";

// The SDK's automatic outbound tracking includes the complete link. GitHub
// links can contain the whole draft, and preview links are unpublished.
for (const area of [$("#preview"), $("#confirm")])
  area.addEventListener("click", (event) => {
    if (event.target.closest("a")) event.stopPropagation();
  });

async function load(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error("تعذّر تحميل بيانات المصطلح.");
  return response.json();
}
function diff(before, after) {
  // Keep unchanged context outside the changed range legible for long entries.
  const left = before ? before.trim().split("\n") : [];
  const right = after.trim().split("\n");
  let prefix = 0,
    suffix = 0;
  while (prefix < left.length && left[prefix] === right[prefix]) prefix++;
  while (
    suffix < Math.min(left.length, right.length) - prefix &&
    left.at(-1 - suffix) === right.at(-1 - suffix)
  )
    suffix++;
  const block = (tag, lines) =>
    lines.length
      ? "<" + tag + ">" + esc(lines.join("\n")) + "</" + tag + ">"
      : "";
  return (
    block("div", left.slice(Math.max(prefix - 2, 0), prefix)) +
    block("del", left.slice(prefix, left.length - suffix)) +
    block("ins", right.slice(prefix, right.length - suffix)) +
    block("div", right.slice(right.length - suffix, right.length - suffix + 2))
  );
}
async function start() {
  const id = new URLSearchParams(location.search).get("term");
  const entries = await load("/entries.json");
  const links = aliases(entries);
  const entry = entries.find((e) => e.id === id);
  if (id && !entry) throw Error("لم نجد هذا المصطلح في المعجم.");
  const { raw, hash } = entry
    ? await load(termPath(id) + "source.json")
    : { raw: "", hash: "new" };
  const stage = entry?.stage || "experimental";
  const fields = parseFields(raw);
  const [en = "", alt = "", short = ""] = (entry?.name || "")
    .split(",")
    .map(display);
  const initial = { en, alt, short, ...fields };
  const key = "draft:" + (entry?.id || "") + ":" + hash;
  const dialog = $("#confirm");
  let draft, proposal;
  const values = () =>
    Object.fromEntries(Object.keys(initial).map((k) => [k, $("#" + k).value]));
  const fill = (obj) =>
    Object.keys(initial).forEach((k) => ($("#" + k).value = obj[k] ?? ""));
  const existing = read(key);
  const mode = entry ? "edit" : "new";
  track("editor_opened", { mode, restored: !!existing });
  let step, lastField, stopWatching;
  function begin() {
    if (step) return;
    step = "started";
    track("edit_started", { mode, restored: !!existing });
  }
  function handoff(method) {
    if (step === "confirmed") return;
    step = "github";
    track("edit_handoff", {
      mode,
      method,
      paste: method === "issue" && proposal.paste,
    });
    stopWatching?.();
    if (!window.rybbit?.event) return;
    stopWatching = watchSubmission(
      { method, body: proposal.body, ...draft, since: Date.now() },
      () => {
        step = "confirmed";
        track("edit_submitted", { mode, method });
      },
    );
  }
  window.addEventListener("pagehide", () => {
    if (step && step !== "github" && step !== "confirmed")
      track("edit_left_before_github", {
        mode,
        step,
        last_field: lastField,
        valid: !!draft,
      });
  });
  fill(existing || initial);
  if (existing) toast("استُعيدت مسودتك");
  for (const k of ["en", "alt", "short"]) {
    const input = $("#" + k);
    input.readOnly = !!entry;
    if (entry && !input.value) input.placeholder = "—";
  }
  $("#load").hidden = true;
  $(".workspace").hidden = false;
  $("#edit-title").textContent = entry ? "تعديل مصطلح" : "إضافة مصطلح";
  $("#stage").innerHTML = badge(stage);
  if (entry) {
    $(".back").href = termPath(id);
    $(".back").append(" / " + entry.title);
  }
  function update() {
    draft = null;
    const v = values();
    const unchanged = Object.keys(initial).every((k) => initial[k] === v[k]);
    const name =
      entry?.name ||
      [slug(v.en).toLowerCase(), slug(v.alt).toLowerCase(), slug(v.short)]
        .join(",")
        .replace(/,+$/, "");
    const label = title(name);
    $("#preview-title").textContent = label;
    $("#validation").textContent = "";
    $("#review").disabled = true;
    $("#reset").disabled = unchanged;
    if (unchanged) store(key, null);
    else if (!store(key, v)) toast("تعذّر حفظ المسودة على هذا الجهاز");
    $("#preview").textContent = "تظهر الترجمة هنا أثناء الكتابة.";
    if (unchanged && !entry) return;
    try {
      if (
        !validName(name) ||
        [v.en, v.alt, v.short].some((x) => x.includes(","))
      )
        throw Error(
          "اكتب المصطلح الإنجليزي بالحروف اللاتينية والأرقام والمسافات والشرطات.",
        );
      if (!entry) aliases([...entries, { name }]);
      const text = serialize(v);
      const parsed = parseFields(text);
      validate(v, links);
      if (
        Object.keys(fields).some(
          (k) =>
            parsed[k] !== v[k].trim() &&
            ["trans", "expl"].includes(k) &&
            !/^\s*$/.test(v[k]),
        )
      )
        throw Error("راجع فواصل الفقرات وحقول الترجمة.");
      $("#preview").innerHTML = definition(parsed, links);
      if (unchanged || text === serialize(fields)) return;
      const path = "glossary/" + stage + "/" + name;
      proposal = issueLink(path, hash, text, label);
      draft = { text, path };
      $("#review").disabled = false;
    } catch (err) {
      $("#validation").textContent = err.message;
    }
  }
  $("#edit").oninput = (event) => {
    if (step === "confirmed") step = null;
    lastField = event.target.id;
    begin();
    update();
  };
  $("#reset").onclick = () => {
    if (confirm("تجاهل التعديلات والعودة إلى النسخة الأصلية؟")) {
      track("edit_discarded", { mode, step: step || "restored" });
      stopWatching?.();
      step = lastField = null;
      fill(initial);
      update();
    }
  };
  $("#edit").onsubmit = (event) => {
    event.preventDefault();
    update();
    if (!draft) return;
    $("#path").textContent = draft.path;
    $(".diff").innerHTML = diff(raw, draft.text);
    $("#copied").textContent = "";
    $("#issue").href = proposal.url;
    $("#issue").textContent = proposal.paste
      ? "نسخ الاقتراح وفتح GitHub"
      : "متابعة إلى GitHub";
    $("#explain").textContent =
      (proposal.paste
        ? "الاقتراح طويل. الصق المحتوى المنسوخ في وصف المسألة على GitHub ثم أرسلها."
        : "راجع المسألة المعبأة على GitHub ثم اضغط «Create issue».") +
      " سيفتح المساعد طلب دمج باسم الحساب الآلي، مع الإشارة إلى حسابك. يلزم اعتماد المراجعين قبل النشر.";
    $("#instructions").textContent = entry
      ? "الصق النص مكان محتوى الملف كاملًا في محرّر GitHub، ثم احفظ التغيير في فرع جديد وافتح طلب دمج بحسابك."
      : "أنشئ ملفًا بالاسم المعروض أعلاه في مجلد experimental، والصق النص ثم افتح طلب دمج بحسابك.";
    $("#manual").href = entry
      ? repo + "/edit/main/" + draft.path
      : repo +
        "/new/main/glossary/experimental?filename=" +
        encodeURIComponent(draft.path.split("/").pop());
    $("#source").value = draft.text;
    all("dialog details").forEach((el) => (el.open = false));
    dialog.showModal();
    begin();
    if (step === "started") {
      step = "reviewed";
      track("edit_reviewed", { mode });
    }
  };
  async function copy(body) {
    const text = body ? proposal.body : draft.text;
    $("#source").value = text;
    try {
      await navigator.clipboard.writeText(text);
      $("#copied").textContent = body
        ? "نُسخ الاقتراح كاملًا."
        : "نُسخ نص المصطلح.";
    } catch {
      $("#source-box").open = true;
      $("#source").focus();
      $("#source").select();
      $("#copied").textContent =
        "تعذّر النسخ التلقائي. انسخ النص المحدد يدويًا قبل المتابعة.";
    }
  }
  $("#close").onclick = () => dialog.close();
  $("#copy").onclick = () => copy(false);
  $("#copy-body").onclick = () => copy(true);
  $("#manual").onclick = () => {
    copy(false);
    handoff("manual");
  };
  $("#issue").onclick = () => {
    if (proposal.paste) copy(true);
    handoff("issue");
  };
  update();
}
start().catch((e) => {
  $("#load").textContent = e.message;
  track("editor_load_failed");
});
