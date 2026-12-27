import { repo, validName, stages } from "./dictionary.js";

const fence = "```";
export const maxBytes = 16000;
export function proposalBody(path, base, raw) {
  if (raw.includes(fence) || new TextEncoder().encode(raw).length > maxBytes)
    throw Error(
      "النص طويل جدًا أو يحتوي على ثلاث علامات اقتباس معكوسة متتالية.",
    );
  return [
    "اقتراح من محرّر معجم أسس",
    "",
    fence + "text",
    "aosus-dictionary-v1",
    path,
    base,
    raw.trimEnd(),
    fence,
  ].join("\n");
}
export function parseProposal(body) {
  const [intro, blank, open, version, path, base, ...rest] = body
    .replaceAll("\r\n", "\n")
    .trim()
    .split("\n");
  if (
    intro !== "اقتراح من محرّر معجم أسس" ||
    blank !== "" ||
    open !== fence + "text" ||
    version !== "aosus-dictionary-v1" ||
    rest.pop() !== fence
  )
    throw Error("صيغة اقتراح غير صالحة.");
  const raw = rest.join("\n") + "\n";
  if (
    !raw.trim() ||
    /[\x00-\x09\x0b-\x1f\x7f]/.test(raw) ||
    raw.includes(fence) ||
    new TextEncoder().encode(raw).length > maxBytes
  )
    throw Error("نص غير صالح.");
  const [dir, stage, name] = path.split("/");
  if (
    dir !== "glossary" ||
    !Object.hasOwn(stages, stage) ||
    !name ||
    !validName(name) ||
    path !== "glossary/" + stage + "/" + name
  )
    throw Error("مسار غير صالح.");
  if (
    !(base === "new" ? stage === "experimental" : /^[a-f0-9]{64}$/.test(base))
  )
    throw Error("مرجع غير صالح.");
  return { path, base, raw, name, stage };
}
export function issueLink(path, base, raw, title) {
  const body = proposalBody(path, base, raw);
  const url = new URL(repo + "/issues/new");
  url.searchParams.set(
    "title",
    (base === "new" ? "إضافة مصطلح: " : "تعديل مصطلح: ") + title,
  );
  url.searchParams.set("body", body);
  const paste = url.href.length > 7000;
  if (paste) url.searchParams.delete("body");
  return { body, url: url.href, paste };
}
