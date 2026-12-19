// „Anzeige prüfen“ im Info-Dialog: zeigt live die Höhen- und Randwerte des Geräts (Fehlersuche, z. B. Home-Bildschirm-App).
export function messeAnzeige(fenster, dokument) {
  const wurzel = dokument.documentElement;
  const mess = (css) => {
    const el = dokument.createElement("div");
    el.className = "anzeige-mess";
    el.style.height = css;
    dokument.body.append(el);
    const h = el.getBoundingClientRect().height;
    el.remove();
    return `${Math.round(h)}`;
  };
  const rand = (seite) => {
    const el = dokument.createElement("div");
    el.className = "anzeige-mess";
    el.style.height = `env(safe-area-inset-${seite}, 0px)`;
    dokument.body.append(el);
    const h = el.getBoundingClientRect().height;
    el.remove();
    return `${Math.round(h)}`;
  };
  const unten = (sel) => {
    const e = dokument.querySelector?.(sel);
    return e ? String(Math.round(e.getBoundingClientRect().bottom)) : "–";
  };
  const vv = fenster.visualViewport;
  const standalone = fenster.navigator?.standalone === true || Boolean(fenster.matchMedia?.("(display-mode: standalone)")?.matches);
  return [
    ["Standalone", standalone ? "ja" : "nein"],
    ["navigator.standalone", String(fenster.navigator?.standalone)],
    ["Ausrichtung", fenster.innerWidth > fenster.innerHeight ? "quer" : "hoch"],
    ["innerWidth × innerHeight", `${fenster.innerWidth} × ${fenster.innerHeight}`],
    ["screen (B × H)", `${fenster.screen?.width} × ${fenster.screen?.height}`],
    ["visualViewport.height", vv ? String(Math.round(vv.height)) : "–"],
    ["documentElement.clientHeight", String(wurzel.clientHeight)],
    ["100vh / 100svh", `${mess("100vh")} / ${mess("100svh")}`],
    ["100dvh / 100lvh", `${mess("100dvh")} / ${mess("100lvh")}`],
    ["safe-area oben / unten", `${rand("top")} / ${rand("bottom")}`],
    ["Unterkante body / Bühne", `${unten("body")} / ${unten(".buehne")}`],
    ["Unterkante Dock (screen.height)", `${unten(".ebenen")} (${fenster.screen?.height})`],
  ];
}

export function baueAnzeigePruefung(dokument) {
  const feld = dokument.getElementById("anzeige-pruefen");
  const liste = dokument.getElementById("anzeige-werte");
  const fenster = dokument.defaultView;
  if (!feld || !liste || !fenster) return;
  const zeichne = () => {
    if (!feld.open) return;
    liste.replaceChildren();
    for (const [name, wert] of messeAnzeige(fenster, dokument)) {
      const dt = dokument.createElement("dt");
      const dd = dokument.createElement("dd");
      dt.textContent = name;
      dd.textContent = wert;
      liste.append(dt, dd);
    }
  };
  feld.addEventListener("toggle", zeichne);
  fenster.addEventListener("resize", zeichne);
  fenster.visualViewport?.addEventListener("resize", zeichne);
  fenster.setInterval(zeichne, 1000);
}
