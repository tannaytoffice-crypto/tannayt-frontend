import React, { useEffect, useState } from "react";

export default function PWAInstallPrompt() {
  const [installEvent, setInstallEvent] = useState(null);
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const isIos = (/iphone|ipad|ipod/i.test(window.navigator.userAgent) || (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1)) && !standalone;
    let dismissed = false;
    try { dismissed = window.localStorage.getItem("tannayt-pwa-dismissed") === "1"; } catch { /* Storage may be unavailable in private mode. */ }
    setInstalled(standalone);
    setIos(isIos);
    if (standalone || dismissed) return;

    const onPrompt = (event) => {
      event.preventDefault();
      setInstallEvent(event);
      setShow(true);
    };
    const onInstalled = () => {
      setInstalled(true);
      setShow(false);
      setInstallEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (isIos) setShow(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
    setShow(false);
  }

  function dismiss() {
    setShow(false);
    try { window.localStorage.setItem("tannayt-pwa-dismissed", "1"); } catch { /* The prompt can still be dismissed for this visit. */ }
  }

  if (!show || installed) return null;
  return (
    <aside role="region" aria-label="Installer TANNAYT" style={{ margin: "12px auto", width: "min(94%, 1040px)", padding: "13px 16px", border: "1px solid #d8c69f", borderRadius: 12, background: "#fffdf8", color: "#10243f", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
      <div style={{ flex: "1 1 220px" }}>
        <b>Installer TANNAYT sur votre téléphone</b>
        <div style={{ fontSize: 12, color: "#66758a", marginTop: 4 }}>
          {ios ? "Sur iPhone : ouvrez le menu Partager de Safari, puis choisissez « Sur l’écran d’accueil »." : "Retrouvez TANNAYT comme une application, directement depuis votre écran d’accueil."}
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        {!ios && installEvent && <button type="button" onClick={install} style={{ border: 0, borderRadius: 8, padding: "10px 14px", background: "#10243f", color: "#fff", fontWeight: 700 }}>Installer</button>}
        <button type="button" onClick={dismiss} style={{ border: "1px solid #d8d1c4", borderRadius: 8, padding: "9px 12px", background: "transparent", color: "#526174" }}>Plus tard</button>
      </div>
    </aside>
  );
}
