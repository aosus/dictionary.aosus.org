import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { loadEntries, exportTsv } from "../scripts/entries.js";
import {
  normalize,
  parseFields,
  serialize,
  aliases,
  renderBody,
  validate,
  definition,
} from "../public/dictionary.js";
import { issueLink, proposalBody, parseProposal } from "../public/proposal.js";
import { checkTarget } from "../scripts/apply-proposal.js";

const { entries, links } = loadEntries();
test("editor round-trips every term without losing text or references", () => {
  for (const e of entries) {
    const serialized = serialize(e.f);
    assert.equal(
      serialized.trim(),
      e.raw.trim().replace(/\n{3,}/g, "\n\n"),
      e.name,
    );
    assert.equal(definition(parseFields(serialized), links), e.html);
    const { body } = issueLink(e.path, e.hash, serialized, e.title);
    const proposal = parseProposal(body.replaceAll("\n", "\r\n"));
    checkTarget(proposal, e.raw);
    assert.equal(proposal.raw, serialized);
  }
});
test("five TSV columns per agreed term", () => {
  const rows = exportTsv(entries, links).trimEnd().split("\n");
  assert.equal(rows.length, entries.filter((e) => e.stage === "agreed").length);
  for (const row of exportTsv(entries, links).split("\n").filter(Boolean))
    assert.equal(row.split("\t").length, 5);
});
test("normalized search supports Arabic marks and English variants", () => {
  assert.equal(normalize("خَوَارِزْمِيَّة"), normalize("خوارزمية"));
  assert.equal(normalize("إِيداع"), normalize("ايداع"));
  assert.notEqual(normalize("إِيداع", true), normalize("ايداع", true));
  assert.equal(
    normalize("multi-factor_authentication"),
    "multi factor authentication",
  );
});
test("conflicts and unsafe references fail validation", () => {
  assert.throws(() => aliases([{ name: "one,,Y" }, { name: "y" }]));
  assert.throws(() =>
    validate(parseFields("اسم: نص." + "\n\n::::\nmissing-invalid"), links),
  );
  assert.throws(() => validate(parseFields("اسم: نص"), links));
  assert.throws(() => renderBody("<<bad||javascript:void(0)>>", links));
  assert.throws(() => renderBody("!!!!\nfile:///abc some title", links));
  assert.doesNotMatch(
    renderBody("<script>1</script> **<img>**", links),
    /<script|<img/,
  );
});
test("long proposals fall back to copying, short ones fill in the issue", () => {
  const path = "glossary/experimental/pixel";
  const link = issueLink(path, "new", "اسم: عنصورة.\n", "pixel");
  assert.equal(new URL(link.url).searchParams.get("body"), link.body);
  const long = issueLink(
    path,
    "new",
    "اسم: عنصورة.\n\n" + "مثال ".repeat(500),
    "pixel",
  );
  assert.ok(long.paste);
  assert.ok(!new URL(long.url).searchParams.has("body"));
});
test("constrain paths, stages, file sizes and base revision", () => {
  for (const path of [
    "glossary/experimental/../notes.ysm",
    "glossary/experimental/.x",
    "glossary/constructor/b",
    "glossary/agreed/demo",
    "glossary/experimental/ab\nc",
    "public/site.js",
  ]) {
    assert.throws(() => parseProposal(proposalBody(path, "new", "اسم: نص.")));
  }
  const e = entries[0];
  assert.throws(() => checkTarget({ base: e.hash }, e.raw + "x"));
  assert.throws(() => checkTarget({ base: "new" }, e.raw));
  assert.throws(() => proposalBody(e.path, e.hash, "س".repeat(16000)));
});
test("apply GitHub event fixtures in an isolated checkout", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "dictionary-test-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  cpSync("glossary", join(cwd, "glossary"), { recursive: true });
  const event = join(cwd, "event.json"),
    output = join(cwd, "output.txt");
  function run(path, hash, raw) {
    writeFileSync(
      event,
      JSON.stringify({ issue: { body: proposalBody(path, hash, raw) } }),
    );
    return spawnSync(process.execPath, [resolve("scripts/apply-proposal.js")], {
      cwd,
      env: { GITHUB_EVENT_PATH: event, GITHUB_OUTPUT: output },
    }).status;
  }
  const path = "glossary/experimental/fixture_sample";
  const raw = "اسم: عيّنة.\n";
  assert.equal(run(path, "new", raw), 0);
  assert.equal(readFileSync(join(cwd, path), "utf8"), raw);
  assert.equal(run(path, "new", raw), 1);
  const e = entries[0];
  assert.equal(run(e.path, e.hash, raw), 0);
  assert.equal(run(e.path, e.hash, "تعديل آخر."), 1);
  assert.match(
    readFileSync(output, "utf8"),
    /^path=glossary\/experimental\/fixture_sample\npath=glossary\//,
  );
});
