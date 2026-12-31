// 2D-Zeichnungen der Erklärungen als SVG. Alles ist eine Funktion der Zeit (`zustand`), darum brauchen Zurück, Wiederholen
// und das Standbild keine Sonderfälle. Je Film ein Werk mit denselben Teilen: RUHE und BEWEGUNGEN (Zustand zur Zeit t),
// AUSSCHNITT und ORTE (Bildausschnitt, Beschriftungen), GERUEST und TEILE (feste Zeichnung), erstelleMaler.
import * as atem from "./physiologie-atem.js";
import * as herz from "./physiologie-herz.js";
import * as knochen from "./physiologie-knochen.js";
import * as muskel from "./physiologie-muskel.js";
import * as nerv from "./physiologie-nerv.js";
import * as verdauung from "./physiologie-verdauung.js";
import * as niere from "./physiologie-niere.js";
import { klemm, rund, weich } from "./physiologie-rechnen.js";
import * as protein from "./physiologie-protein.js";
import * as reflex from "./physiologie-reflex.js";

const NS = "http://www.w3.org/2000/svg";
const WERKE = [reflex, muskel, knochen, nerv, herz, atem, verdauung, niere, protein];
export const VORLAUF_MS = 450; // erst fliegt die Kamera, dann läuft das Signal

const alle = (teil) => Object.assign({}, ...WERKE.map((w) => w[teil]));
const RUHE = alle("RUHE");
const BEWEGUNGEN = alle("BEWEGUNGEN");
const AUSSCHNITT = alle("AUSSCHNITT");
const ORTE = alle("ORTE");
const TEILE = alle("TEILE");
export const BEWEGUNGSNAMEN = Object.keys(BEWEGUNGEN);

/** Bildzustand einer Bewegung zur Zeit t (0…1). */
export const zustand = (bewegung, t) => ({ ...RUHE, ...BEWEGUNGEN[bewegung](klemm(t)) });

/** Schlüssel, die eine Zeichnung beschriften kann (für die Datenprüfung). */
export const BESCHRIFTBAR = Object.fromEntries(Object.entries(ORTE).map(([name, orte]) => [name, Object.keys(orte)]));

/** Zeichnung im Element `ort`. zeige(schritt) wechselt Ausschnitt und Beschriftung, male(t) zeichnet das Bild zur Zeit t. */
export function erstelleSchema(ort, { dokument = document } = {}) {
  const svg = dokument.createElementNS(NS, "svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("class", "ps");
  svg.innerHTML = `${WERKE.map((w) => w.GERUEST).join("")}<g data-n="punkte"></g><g data-n="namen"></g>`; // feste Zeichnung aus dieser Datei; Texte kommen unten per textContent
  ort.append(svg);
  const n = Object.fromEntries([...svg.querySelectorAll("[data-n]")].map((e) => [e.dataset.n, e]));
  const maler = new Map(WERKE.flatMap((w) => { const male = w.erstelleMaler(n); return Object.keys(w.TEILE).map((schema) => [schema, male]); }));
  const teile = [...svg.querySelectorAll("[data-teil]")];
  let schritt = null;
  let sicht = null; // Ausschnitt [Mitte x, Mitte y, Maßstab], auf den der Wechsel zuläuft
  let von = null;

  function male(t) {
    if (schritt) maler.get(schritt.schema)(schritt, zustand(schritt.bewegung, t));
  }

  /** Beschriftungen: Schrift bleibt bildschirmgroß, egal wie groß die Zeichnung ist (--ps-s = Maßstab). */
  function beschrifte() {
    n.namen.replaceChildren(
      ...Object.entries(schritt.namen).flatMap(([schluessel, text]) => {
        const [x, y, anker, klein, linie] = ORTE[schritt.schema][schluessel];
        const t = dokument.createElementNS(NS, "text");
        t.textContent = text;
        t.dataset.name = schluessel;
        for (const [k, w] of [["x", x], ["y", y], ["text-anchor", anker], ["class", klein ? "ps-klein" : ""]]) t.setAttribute(k, w);
        if (!linie) return [t];
        const l = dokument.createElementNS(NS, "path");
        l.setAttribute("class", "ps-linie");
        l.dataset.name = schluessel;
        l.setAttribute("d", `M${linie[0]} ${linie[1]}L${linie[2]} ${linie[3]}`);
        return [l, t];
      }),
    );
  }

  const setzeSicht = ([cx, cy, s]) => {
    const { clientWidth: b, clientHeight: h } = ort;
    if (!b || !h) return;
    svg.setAttribute("viewBox", `${rund(cx - b / s / 2)} ${rund(cy - h / s / 2)} ${rund(b / s)} ${rund(h / s)}`);
    svg.style.setProperty("--ps-s", s.toFixed(4));
  };
  /** Ausschnitt an die Größe des Felds anpassen (nach Drehen, Wechsel). */
  function passeAn() {
    if (!schritt || !ort.clientWidth || !ort.clientHeight) return;
    const [x, y, b, h] = AUSSCHNITT[`${schritt.schema}/${schritt.bewegung}`] ?? AUSSCHNITT[schritt.schema];
    sicht = [x + b / 2, y + h / 2, Math.min(ort.clientWidth / b, ort.clientHeight / h, 1.9)];
    setzeSicht(sicht);
  }

  return {
    svg,
    zeige(neu) {
      const verwandt = schritt && TEILE[schritt.schema].includes("mark") && TEILE[neu.schema].includes("mark");
      von = verwandt ? sicht : null;
      schritt = neu;
      n.punkte.innerHTML = "";
      svg.setAttribute("aria-label", neu.bild);
      for (const teilG of teile) teilG.style.display = TEILE[neu.schema].includes(teilG.dataset.teil) ? "" : "none";
      beschrifte();
      passeAn();
    },
    male,
    passeAn,
    /** Wechsel vom Reflexbogen in den Querschnitt und zurück: p = 0 alter, 1 neuer Ausschnitt. */
    fahre(p) {
      if (!von || !sicht) return;
      const q = weich(klemm(p));
      setzeSicht(von.map((w, i) => w + (sicht[i] - w) * q));
      if (p >= 1) von = null;
    },
  };
}
