// Home-Bildschirm-App auf dem iPhone (Standalone, Statusleiste „black-translucent“): Der Inhalt reicht unter die
// Statusleiste, doch iOS meldet die Fensterhöhe (innerHeight, svh, fixed) um deren Höhe zu kurz → unten bliebe ein leerer
// Streifen. Hier wird die echte Höhe aus der Bildschirmgröße bestimmt und als `--app-h` gesetzt (Schalter: html[data-vollbild]).

const MAX_LUECKE = 100; // größere Unterschiede sind Tastatur o. Ä., keine Statusleiste

/** Echte Höhe in px oder null, wenn nichts zu korrigieren ist. Nur iOS-Home-Bildschirm-App (navigator.standalone
 *  existiert nur dort); Android-Chrome und Desktop-PWAs melden die Höhe richtig. */
export function ermittleAppHoehe({ standalone, innerHeight, innerWidth, screenWidth, screenHeight }) {
  if (!standalone || !(innerHeight > 0) || !(screenWidth > 0) || !(screenHeight > 0)) return null;
  const lang = Math.max(screenWidth, screenHeight);
  const kurz = Math.min(screenWidth, screenHeight);
  const voll = innerHeight >= innerWidth ? lang : kurz;
  const luecke = voll - innerHeight;
  return luecke > 0 && luecke <= MAX_LUECKE ? voll : null;
}

export function istStandalone(fenster) {
  const nav = fenster.navigator;
  if (typeof nav?.standalone !== "boolean") return false;
  return nav.standalone || Boolean(fenster.matchMedia?.("(display-mode: standalone)")?.matches);
}

export function beobachteVollbild(dokument) {
  const fenster = dokument.defaultView;
  if (!fenster) return;
  const wurzel = dokument.documentElement;
  let letzte = null;
  let breite = fenster.innerWidth;
  const pruefe = () => {
    const bildschirm = fenster.screen ?? {};
    let hoehe = ermittleAppHoehe({
      standalone: istStandalone(fenster),
      innerHeight: fenster.innerHeight, innerWidth: fenster.innerWidth,
      screenWidth: bildschirm.width, screenHeight: bildschirm.height,
    });
    // Tastatur: innerHeight schrumpft stark, die Korrektur bleibt stehen, solange die Breite gleich ist.
    if (hoehe === null && letzte !== null && breite === fenster.innerWidth && fenster.innerHeight < letzte) hoehe = letzte;
    breite = fenster.innerWidth;
    letzte = hoehe;
    if (hoehe === null) {
      wurzel.removeAttribute("data-vollbild");
      wurzel.style.removeProperty("--app-h");
    } else {
      wurzel.setAttribute("data-vollbild", "");
      wurzel.style.setProperty("--app-h", `${hoehe}px`);
    }
  };
  const spaeter = () => { pruefe(); setTimeout(pruefe, 350); }; // iOS meldet nach dem Drehen erst verzögert
  fenster.addEventListener("resize", pruefe);
  fenster.addEventListener("orientationchange", spaeter);
  fenster.visualViewport?.addEventListener("resize", pruefe);
  pruefe();
}
