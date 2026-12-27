import test from "node:test";
import assert from "node:assert/strict";
import { submitted } from "../public/submission.js";

const since = Date.parse("2026-01-01T12:00:00Z");
const recent = { created_at: "2026-01-01T12:00:10Z" };
const old = { created_at: "2025-12-30T10:00:00Z" };
const path = "glossary/experimental/example";
const body = "اقتراح تجريبي\nنص المسودة";
const text = "اسم: عيّنة.\n";
const api = "https://api.github.com/repos/aosus/dictionary.aosus.org/";

function github(t, routes) {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    // Requests contain only fixed paths or identifiers from a public response.
    assert.ok(url.startsWith(api));
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "no-referrer");
    assert.equal(options.body, undefined);
    assert.equal(options.method ?? "GET", "GET");
    const route = url.slice(api.length);
    assert.ok(Object.hasOwn(routes, route), "unexpected lookup " + route);
    const result = routes[route];
    if (result instanceof Response) return result;
    return typeof result === "string"
      ? new Response(result)
      : Response.json(result);
  });
}

test("only a recent public issue matching the complete proposal confirms submission", async (t) => {
  const issues = [
    { ...old, body },
    { ...recent, body, pull_request: {} },
    { ...recent, body: body + " changed" },
    { ...recent, body: null },
  ];
  github(t, { "issues?state=all&per_page=10": issues });
  const proposal = { method: "issue", since, body };
  assert.equal(await submitted(proposal), false);
  issues.push({ ...recent, body: body.replace("\n", "\r\n") + "\n" });
  assert.equal(await submitted(proposal), true);
});

test("a manual PR must match both the file path and the actual new contents", async (t) => {
  const files = [{ filename: "glossary/experimental/other", sha: "abc" }];
  const routes = {
    "pulls?state=all&per_page=5": [
      { ...old, number: 1 },
      { ...recent, number: 2 },
    ],
    "pulls/2/files": files,
    "git/blobs/abc": "other text",
  };
  github(t, routes);
  const proposal = { method: "manual", since, path, text };
  assert.equal(await submitted(proposal), false);
  files[0].filename = path;
  assert.equal(await submitted(proposal), false);
  routes["git/blobs/abc"] = text;
  assert.equal(await submitted(proposal), true);
});

test("a rate limit is an unknown outcome", async (t) => {
  github(t, {
    "issues?state=all&per_page=10": new Response(null, { status: 429 }),
  });
  await assert.rejects(
    submitted({ method: "issue", since, body }),
    /lookup failed/,
  );
});
