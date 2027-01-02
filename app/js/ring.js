// Der Ring der App: Tagesziel und Kapitel („Üben“) und das Ende einer Runde (quizkarte.js). Das Aussehen steht im CSS (.ring).
const SVG = "http://www.w3.org/2000/svg";

/** Ring mit Anteil 0…1 und optionaler Zahl in der Mitte; `beschriftung` ist der Text für Vorlesehilfen ("": nur Schmuck).
 *  `rund`: Der Ring schließt sich ganz, der Anteil leuchtet darin heller, und in der Mitte erscheint ein Haken. */
export function baueRing({ anteil, mitte, beschriftung, klasse = "", erreicht = false, sichtbar = true, rund = false }, dokument = document, fenster = window) {
  const svg = (tag, attribute) => {
    const k = dokument.createElementNS(SVG, tag);
    for (const [n, w] of Object.entries(attribute)) k.setAttribute(n, w);
    return k;
  };
  const r = dokument.createElement("span");
  r.className = `ring ${klasse}`.trim();
  r.setAttribute("role", "img");
  r.setAttribute("aria-label", beschriftung);
  r.dataset.erreicht = erreicht ? "ja" : "nein";
  const s = svg("svg", { viewBox: "0 0 36 36", "aria-hidden": "true", focusable: "false" });
  const breite = klasse.includes("klein") ? 5 : 3.4;
  const kreis = (name) => svg("circle", { class: name, cx: 18, cy: 18, r: 15.2, "stroke-width": breite, pathLength: 100 });
  s.append(kreis("ring-spur"), ...(rund ? [kreis("ring-rund")] : []), ...(rund && !anteil ? [] : [kreis("ring-fuell")]));
  if (rund) s.append(svg("path", { class: "ring-haken", d: "m12.4 18.4 3.9 3.9 7.4-8.2", pathLength: 100 }));
  r.append(s);
  if (mitte !== undefined) {
    const zahl = dokument.createElement("span");
    zahl.className = "ring-zahl";
    zahl.textContent = mitte;
    zahl.setAttribute("aria-hidden", "true");
    r.append(zahl);
  }
  const ziel = Math.min(1, Math.max(0, anteil));
  const setze = (a, b) => (r.style.setProperty("--a", String(a)), rund && r.style.setProperty("--b", String(b)));
  // Erst leer zeichnen, im nächsten Bild auf den Stand laufen lassen (Übergang im CSS); ohne Bewegung sofort.
  const sofort = !sichtbar || Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  setze(sofort ? ziel : 0, sofort ? 1 : 0);
  if (!sofort) fenster.requestAnimationFrame(() => fenster.requestAnimationFrame(() => setze(ziel, 1)));
  return r;
}
