import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  stages,
  title,
  validName,
  parseFields,
  validate,
  aliases,
  definition,
  shortTranslation,
  related,
  lines,
  slug,
} from "../public/dictionary.js";

export const digest = (raw) => createHash("sha256").update(raw).digest("hex");
export function loadEntries() {
  const entries = [];
  for (const stage of Object.keys(stages)) {
    for (const name of readdirSync("glossary/" + stage).sort()) {
      const path = "glossary/" + stage + "/" + name;
      if (!validName(name) || !lstatSync(path).isFile())
        throw Error("Invalid path " + path);
      const raw = readFileSync(path, "utf8");
      const f = parseFields(raw);
      entries.push({
        stage,
        name,
        id: name.split(",")[0],
        title: title(name),
        path,
        hash: digest(raw),
        raw,
        f,
        short: shortTranslation(f.trans),
      });
    }
  }
  const links = aliases(entries);
  for (const entry of entries) {
    try {
      validate(entry.f, links);
      entry.html = definition(entry.f, links);
    } catch (e) {
      throw Error(entry.path + " — " + e.message);
    }
  }
  return { entries, links };
}

// Preserve the five-column ysmu format for existing dictionary clients.
export function exportTsv(entries, links) {
  return (
    entries
      .filter((e) => e.stage === "agreed")
      .map(({ name, title, f }) => {
        const summary = f.trans
          .replaceAll("(ج: ", "(ج:\u00a0")
          .replaceAll("}} ", "}}\u2003")
          .replace(/(?<!\})\} /g, "}\u2002")
          .replaceAll("\n.\n", "   ")
          .replaceAll("\n", "  ");
        const extra = related(f).map((x) => links.get(x.toLowerCase()).id);
        if (f.expl && !/^(?:----|""""|''''|\+\+\(\(|\[\[)/.test(f.expl))
          extra.unshift("@");
        return [
          title.replace(/-$/, "–"),
          summary,
          extra.join(" "),
          name.split(",").filter(Boolean).join(" "),
          lines(f.sp).map(slug).join(" "),
        ].join("\t");
      })
      .join("\n") + "\n"
  );
}
