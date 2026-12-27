import { test } from "node:test";
import assert from "node:assert/strict";

// Use the same module initialization order as the generated pages, with a
// fake Rybbit client so that running tests never sends a production event.
async function load(
  t,
  { hostname = "dictionary.aosus.org", search = "", optOut, referrer } = {},
) {
  const events = [];
  let script;
  const globals = {
    document: Object.assign(new EventTarget(), {
      referrer,
      querySelector: () => ({ content: {} }),
      importNode: () => ({ querySelector: () => ({}) }),
      head: {
        append(node) {
          script = node;
        },
      },
      documentElement: { scrollHeight: 2000 },
    }),
    location: { hostname, search },
    window: Object.assign(new EventTarget(), {
      rybbit: {
        onReady(callback) {
          callback({ event: (name, data) => events.push({ name, data }) });
        },
      },
    }),
    localStorage: { getItem: () => (optOut === "storage" ? "1" : null) },
    navigator: {
      globalPrivacyControl: optOut === "gpc",
      doNotTrack: optOut === "dnt" ? "1" : "0",
    },
    scrollY: 500,
    innerHeight: 500,
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  await import("../public/analytics.js?test=" + encodeURIComponent(t.name));
  document.dispatchEvent(
    new CustomEvent("dictionary:activity", {
      detail: { name: "editor_opened", properties: { mode: "edit" } },
    }),
  );
  document.dispatchEvent(new Event("DOMContentLoaded"));
  return { script, events };
}

for (const options of [
  { hostname: "localhost" },
  { hostname: "preview.aosus-dictionary.pages.dev" },
  { optOut: "gpc" },
  { optOut: "dnt" },
  { optOut: "storage" },
  { search: "?q=private" },
  { referrer: "https://dictionary.aosus.org/?q=private" },
]) {
  test("skip analytics for " + JSON.stringify(options), async (t) => {
    const { script, events } = await load(t, options);
    assert.equal(script, undefined);
    assert.deepEqual(events, []);
  });
}

test("queue early activity, count scroll milestones once and report exit depth", async (t) => {
  const { script, events } = await load(t);
  assert.deepEqual(events, []);
  script.onload();
  await Promise.resolve();
  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new Event("pagehide"));
  assert.deepEqual(events.slice(0, 3), [
    { name: "editor_opened", data: { mode: "edit" } },
    { name: "scroll_depth", data: { percent: 25 } },
    { name: "scroll_depth", data: { percent: 50 } },
  ]);
  assert.equal(events.length, 4);
  assert.equal(events[3].name, "page_exit");
  assert.equal(events[3].data.depth, 50);
});
