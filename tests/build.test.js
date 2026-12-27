import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "dictionary-build-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const dir of ["public", "glossary", "scripts"])
    cpSync(dir, join(cwd, dir), { recursive: true });
  const read = (path) => readFileSync(join(cwd, "dist", path), "utf8");
  function build() {
    execFileSync(process.execPath, [resolve("scripts/build.js")], { cwd });
    return read("editor/index.html");
  }
  return { cwd, read, build };
}

test("a shared module change invalidates the complete JS and CSS graph", (t) => {
  const { cwd, read, build } = fixture(t);
  function version(html) {
    return html.match(/src="(\/assets\/[a-f0-9]+)\/site\.js"/)[1];
  }
  const old = version(build());
  appendFileSync(join(cwd, "public/site.js"), "\n// next release\n");
  const editor = build();
  const current = version(editor);
  assert.notEqual(current, old);
  for (const html of [
    editor,
    read("index.html"),
    read("term/algorithm/index.html"),
  ]) {
    for (const [, url] of html.matchAll(
      /(?:src|href)="(\/[^"]+\.(?:js|css))"/g,
    )) {
      assert.ok(url.startsWith(current + "/"), url);
      assert.ok(read(url).length);
    }
    assert.doesNotMatch(html, /<script[^>]+src="[^"]*\/analytics\.js"/);
  }
  for (const file of ["editor-start.js", "editor.js", "site.js", "search.js"]) {
    const source = read(current + "/" + file);
    for (const [, name] of source.matchAll(
      /(?:from |import\()"\.\/([^"]+\.js)"/g,
    )) {
      assert.ok(read(current + "/" + name).length, name);
    }
  }
});

test("the editor ships complete, safely encoded term sources and matching revisions", (t) => {
  const { cwd, read, build } = fixture(t);
  const raw = "اسم: مثال.\n\n</script><script>alert(1)</script>\n";
  writeFileSync(join(cwd, "glossary/experimental/markup_test"), raw);
  const html = build();
  assert.doesNotMatch(html, /<script>alert/);
  const data = JSON.parse(
    html.match(
      /<script id="editor-data" type="application\/json">([\s\S]*?)<\/script>/,
    )[1],
  );
  const index = JSON.parse(read("entries.json"));
  assert.equal(data.length, index.length);
  assert.equal(data.find((e) => e.id === "markup_test").raw, raw);
  for (const [i, entry] of index.entries()) {
    const source = JSON.parse(read(`term/${entry.id}/source.json`));
    assert.deepEqual(data[i], { ...entry, ...source });
  }
});

test("the download page explains the exported columns and reports the current term count", (t) => {
  const { read, build } = fixture(t);
  build();
  const resources = read("resources/index.html").split("</main>")[0];
  assert.match(resources, /href="[^"]*\/download\/"/);
  assert.doesNotMatch(resources, /href="\/ysmu\.tsv"/);
  assert.match(read("index.html"), /<footer[\s\S]*href="\/download\/"/);

  const page = read("download/index.html");
  const rows = read("ysmu.tsv").trimEnd().split("\n");
  const columns = page.match(/<ol>([\s\S]*?)<\/ol>/)[1];
  assert.equal(columns.match(/<li>/g).length, rows[0].split("\t").length);
  assert.ok(page.includes(rows.length.toLocaleString("ar-EG") + " مصطلحًا"));
  assert.match(
    page,
    /href="\/ysmu\.tsv" download data-rybbit-event="download_terms"/,
  );
});
