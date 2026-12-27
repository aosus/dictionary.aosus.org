// Analytics is optional. A blocked script must never delay search or editing.
function canTrack() {
  if (
    location.hostname !== "dictionary.aosus.org" ||
    navigator.globalPrivacyControl ||
    navigator.doNotTrack === "1"
  )
    return false;
  try {
    return localStorage.getItem("disable-rybbit") === null;
  } catch {
    return false;
  }
}

let pending = canTrack() ? [] : null;
let client;
function track(name, properties = {}) {
  if (client) client.event(name, properties);
  else if (pending && pending.length < 32) pending.push([name, properties]);
}

// Load after search has migrated old ?q= links. Keep the script inert on
// local and preview hosts, including Cloudflare pull request previews.
if (pending) {
  document.addEventListener("dictionary:activity", ({ detail }) =>
    track(detail.name, detail.properties),
  );
  document.addEventListener("DOMContentLoaded", () => {
    if (
      new URLSearchParams(location.search).has("q") ||
      (document.referrer && new URL(document.referrer).searchParams.has("q"))
    ) {
      pending = null;
      return;
    }
    const script = document
      .importNode(document.querySelector("#analytics").content, true)
      .querySelector("script");
    script.onload = () =>
      window.rybbit?.onReady((api) => {
        // The SDK sends the initial pageview just after its ready callbacks.
        queueMicrotask(() => {
          client = api;
          for (const event of pending) track(...event);
          pending = null;
          observeReading();
        });
      });
    script.onerror = () => {
      pending = null;
    };
    document.head.append(script);
  });
}

function observeReading() {
  const sections = {
    "#results": "results",
    ".empty": "empty_results",
    ".senses": "translation",
    ".sources": "references",
    ".related": "related_terms",
    ".reading .actions": "edit_actions",
    ".preview": "preview",
    "#review": "review_button",
    footer: "footer",
  };
  if ("IntersectionObserver" in window) {
    const seen = new Set();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const section = Object.keys(sections).find((key) =>
          entry.target.matches(key),
        );
        if (seen.has(section)) continue;
        seen.add(section);
        track("section_viewed", { section: sections[section] });
      }
    });
    document
      .querySelectorAll(Object.keys(sections).join(","))
      .forEach((el) => observer.observe(el));
  }

  // Use milestones for short mobile sessions that might never fire pagehide.
  let deepest = 0;
  let visibleSince = document.hidden ? null : performance.now();
  let elapsed = 0;
  function updateTime() {
    if (visibleSince !== null) elapsed += performance.now() - visibleSince;
    visibleSince = document.hidden ? null : performance.now();
  }
  document.addEventListener("visibilitychange", updateTime);
  function depth() {
    return Math.min(
      100,
      Math.round(
        (100 * (scrollY + innerHeight)) / document.documentElement.scrollHeight,
      ),
    );
  }
  window.addEventListener(
    "scroll",
    () => {
      const current = depth();
      if (current < deepest || scrollY <= 0) return;
      for (const percent of [25, 50, 75, 90]) {
        if (deepest < percent && current >= percent)
          track("scroll_depth", { percent });
      }
      deepest = current;
    },
    { passive: true },
  );
  window.addEventListener("pagehide", () => {
    updateTime();
    track("page_exit", {
      depth: depth(),
      active_seconds: Math.round(elapsed / 1000),
    });
  });
}
