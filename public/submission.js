// Only compare public GitHub results in memory. Never send draft text,
// a private filename, an author or a correlation ID in a lookup.
const api = "https://api.github.com/repos/aosus/dictionary.aosus.org/";
const clean = (text) => text.replace(/\r\n/g, "\n").trimEnd();
async function get(path, raw = false) {
  const response = await fetch(api + path, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: {
      Accept: raw
        ? "application/vnd.github.raw+json"
        : "application/vnd.github+json",
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error("GitHub lookup failed");
  return raw ? response.text() : response.json();
}

export async function submitted({ method, body, path, text, since }) {
  const recent = (item) => Date.parse(item.created_at) >= since - 10000;
  if (method === "issue") {
    const issues = await get("issues?state=all&per_page=10");
    return issues.some(
      (issue) =>
        recent(issue) &&
        !issue.pull_request &&
        clean(issue.body || "") === clean(body),
    );
  }
  const pulls = await get("pulls?state=all&per_page=5");
  for (const pr of pulls.filter(recent).slice(0, 2)) {
    const files = await get(`pulls/${pr.number}/files`);
    const file = files.find(
      (file) => file.filename === path && file.status !== "removed",
    );
    if (file && clean(await get("git/blobs/" + file.sha, true)) === clean(text))
      return true;
  }
  return false;
}

// One check on return, and at most one retry in case GitHub hasn't indexed
// the submission yet. A closed tab or a changed proposal can remain unknown.
export function watchSubmission(proposal, onMatch) {
  let attempts = 0,
    timer,
    checking = false,
    stopped = false;
  function stop() {
    stopped = true;
    clearTimeout(timer);
    window.removeEventListener("focus", schedule);
    document.removeEventListener("visibilitychange", schedule);
  }
  function schedule() {
    if (document.hidden || checking || stopped) return;
    clearTimeout(timer);
    timer = setTimeout(check, 1500);
  }
  async function check() {
    if (!document.hidden && document.hasFocus()) {
      attempts++;
      checking = true;
      try {
        if (await submitted(proposal)) {
          if (!stopped) onMatch();
          stop();
          return;
        }
      } catch {
        // A blocked or rate-limited lookup is not evidence of abandonment.
      } finally {
        checking = false;
      }
    }
    if (attempts >= 2) stop();
    else if (!stopped && !document.hidden && document.hasFocus())
      timer = setTimeout(check, 30000);
  }
  window.addEventListener("focus", schedule);
  document.addEventListener("visibilitychange", schedule);
  timer = setTimeout(check, 15000);
  return stop;
}
