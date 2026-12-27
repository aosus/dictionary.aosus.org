// Run before the module graph. Even if an import stalls or fails, the
// user can reload this exact URL without losing their local draft.
(() => {
  const status = document.querySelector("#load");
  const message = document.querySelector("#load-message");
  status.hidden = true;
  const slow = setTimeout(() => {
    message.textContent = "استغرق فتح المحرّر وقتًا أطول من المعتاد.";
    status.hidden = false;
  }, 5000);
  import("./editor.js")
    .then(({ start }) => start())
    .catch((error) => {
      console.error("Editor initialization failed", error);
      message.textContent = "تعذّر فتح المحرّر. تحقّق من الاتصال ثم أعد المحاولة.";
      status.hidden = false;
      document.dispatchEvent(
        new CustomEvent("dictionary:activity", {
          detail: {
            name: "editor_load_failed",
            properties: { reason: "initialization" },
          },
        }),
      );
    })
    .finally(() => clearTimeout(slow));
})();
