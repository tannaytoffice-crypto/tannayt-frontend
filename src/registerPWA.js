// Register the TANNAYT service worker only on secure production origins.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" })
      .catch((error) => {
        console.error("TANNAYT PWA: service worker registration failed.", error);
      });
  });
}
