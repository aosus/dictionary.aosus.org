// Apply the entrance only to a fresh visit, before the first paint.
if (
  !location.search &&
  !location.hash &&
  matchMedia("(prefers-reduced-motion: no-preference)").matches
)
  document.documentElement.classList.add("m-enter");
try {
  document.documentElement.classList.toggle(
    "dark",
    (localStorage.getItem("theme") ||
      (matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light")) === "dark",
  );
} catch {}
