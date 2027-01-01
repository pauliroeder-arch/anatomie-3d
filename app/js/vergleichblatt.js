// Blatt „Vergleich“: zwei verwechselte Strukturen nebeneinander, am Modell in zwei Farben. Texte sind die Kartenzeilen.
import { fettTeile } from "./text.js";
import { EBENE_DER_ART } from "./quiz.js";
import { schluessel } from "./pruefen.js";
import { EIGENES_NETZ } from "./isolieren.js";
import { blickFuer } from "./paarfragen.js";
import { vergleiche } from "./verwechslungen.js";

const ZU_MS = 340;
export const ROLLE = { a: "agonist1", b: "antagonist" }; // blau glatt, orange gestreift: nie nur die Farbe

/** Zwei Strukturen als Tabelle: oben die Namen in ihrer Modellfarbe, darunter die Zeilen aus `vergleiche`.
 *  Mit `beiName(struktur)` sind die Namen Knöpfe (für Knochenpunkte, die sich nicht zugleich färben lassen). */
export function vergleichstabelle({ dokument, paar, zeilen, beiName = null }) {
  const bau = (tag, klasse, text) => {
    const k = dokument.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  };
  const mitFett = (k, text) => {
    for (const t of fettTeile(text)) k.append(t.fett ? bau("strong", "", t.text) : dokument.createTextNode(t.text));
    return k;
  };
  const tabelle = bau("div", "vergleich-tabelle");
  paar.forEach((s, i) => {
    const kopf = bau(beiName ? "button" : "div", `vergleich-name ${beiName ? "" : i ? "zwei" : "eins"}`.trim());
    if (beiName) {
      kopf.type = "button";
      kopf.dataset.id = s.id;
      kopf.addEventListener("click", () => beiName(s));
    }
    kopf.append(bau("em", "", s.latein));
    if (s.deutsch) kopf.append(bau("small", "", s.deutsch));
    tabelle.append(kopf);
  });
  for (const z of zeilen) {
    const gruppe = bau("section", `vergleich-zeile${z.gleich ? " gleich" : ""}`);
    gruppe.append(bau("h3", "", z.gleich ? `${z.titel}: bei beiden gleich` : z.titel));
    if (z.gleich) gruppe.append(mitFett(bau("p", ""), z.a));
    else {
      [z.a, z.b].forEach((text, i) => {
        const p = bau("p", text === null ? "leer" : "");
        p.append(bau("span", "nur-vorlesen", `${paar[i].latein}: `));
        mitFett(p, text ?? "steht nicht auf der Karte");
        gruppe.append(p);
      });
    }
    tabelle.append(gruppe);
  }
  return tabelle;
}

export function erstelleVergleich({ atlas, strukturen, dokument = document, fenster = window }) {
  const el = (id) => dokument.getElementById(id);
  const blatt = el("vergleich");
  let offen = false;
  let schliessTimer = null;
  let ebenenVorher = null;
  let tippVorher = null;
  let nr = 0;
  const still = () => Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  /** Rechte oder unpaare Struktur zu einem Schlüssel. */
  const struktur = (key) => strukturen.find((s) => s.seite !== "links" && schluessel(s) === key) ?? strukturen.find((s) => schluessel(s) === key) ?? null;

  async function zeigeAmModell(paar) {
    const mein = ++nr;
    const ebenen = [...new Set(paar.map((s) => EBENE_DER_ART[s.typ]).filter(Boolean))];
    for (const e of ebenen) if (!atlas.ebenenAn()[e]) await atlas.zeigeEbene(e, true);
    if (mein !== nr || !offen || !atlas.viewer) return;
    if (!paar.every((s) => EIGENES_NETZ.has(s.typ))) return waehle(paar[0]); // Knochenpunkte: einzeln zeigen
    atlas.viewer.zeigeRollen(new Map(paar.map((s, i) => [s.id, i ? ROLLE.b : ROLLE.a])));
    const rahmen = atlas.viewer.rahmenVonObjekten(paar.map((s) => s.id));
    const blick = blickFuer(...paar);
    if (rahmen && blick) atlas.viewer.fliegeZuAus(rahmen, blick);
    else if (rahmen) atlas.viewer.fliegeZu(rahmen);
  }
  function waehle(s) {
    atlas.waehle(s.id, { karte: false, schild: true });
    for (const k of blatt.querySelectorAll("button.vergleich-name")) k.setAttribute("aria-pressed", String(k.dataset.id === s.id));
  }

  function zeichne(paar, beiAbfragen) {
    const punkte = !paar.every((s) => EIGENES_NETZ.has(s.typ));
    const tabelle = vergleichstabelle({ dokument, paar, zeilen: vergleiche(...paar), beiName: punkte ? waehle : null });
    const knopf = dokument.createElement("button");
    knopf.type = "button";
    knopf.className = "pruef-haupt";
    knopf.textContent = "Beide abfragen";
    knopf.id = "vergleich-abfragen";
    knopf.addEventListener("click", () => {
      schliesse({ fokus: false, zurueck: false });
      beiAbfragen();
    });
    el("vergleich-inhalt").replaceChildren(tabelle);
    el("vergleich-fuss").replaceChildren(knopf);
    el("vergleich-inhalt").scrollTop = 0;
  }

  /** `keys`: zwei Schlüssel; `beiAbfragen()` startet die Runde mit beiden. */
  function oeffne(keys, { beiAbfragen = () => {} } = {}) {
    const paar = keys.map(struktur);
    if (paar.some((s) => !s)) return false;
    atlas.touren?.beende?.();
    atlas.tasten?.beende();
    atlas.ansatzuebung?.beende();
    atlas.werbinich?.beende();
    atlas.puzzle?.beende();
    atlas.seitenuebung?.beende();
    atlas.kennmuskeln?.beende();
    atlas.kette?.beende();
    atlas.wurzel?.beende();
    atlas.hoeren?.beende();
    if (!offen) {
      atlas.faelle?.schliesse({ fokus: false });
      atlas.bewegung?.schliesse();
      atlas.karteWeicht?.();
      ebenenVorher = { ebenen: { ...atlas.ebenenAn() }, huellen: atlas.huellenAn?.() };
      tippVorher = atlas.tippZiel?.() ?? null;
      atlas.rueckweg?.halte("vergleich", () => schliesse());
      atlas.setzeTippZiel(() => {}); // ein Tipp ins Modell öffnet keine Karte über dem Vergleich
    }
    clearTimeout(schliessTimer);
    zeichne(paar, beiAbfragen);
    offen = true;
    blatt.hidden = false;
    void blatt.offsetWidth;
    blatt.classList.add("da");
    blatt.focus({ preventScroll: true });
    zeigeAmModell(paar);
    return true;
  }

  function schliesse({ fokus = true, zurueck = true } = {}) {
    if (!offen) return;
    offen = false;
    nr += 1;
    atlas.viewer?.zeigeRollen?.(null);
    atlas.setzeTippZiel(tippVorher);
    if (atlas.auswahl()) atlas.waehle(null);
    const jetzt = atlas.ebenenAn();
    for (const [ebene, an] of Object.entries(ebenenVorher.ebenen)) if (jetzt[ebene] !== an) atlas.zeigeEbene(ebene, an);
    if (ebenenVorher.huellen && !atlas.huellenAn()) atlas.zeigeHuellen(true);
    ebenenVorher = null;
    atlas.rueckweg?.loese("vergleich");
    atlas.karteKehrtZurueck?.(zurueck);
    blatt.classList.remove("da");
    clearTimeout(schliessTimer);
    schliessTimer = setTimeout(() => (blatt.hidden = true), still() ? 0 : ZU_MS);
    if (fokus) el("heute-chip")?.focus?.({ preventScroll: true });
  }

  el("vergleich-zu").addEventListener("click", () => schliesse());
  dokument.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !offen || e.defaultPrevented || dokument.querySelector("dialog[open]")) return;
    e.preventDefault();
    schliesse();
  });
  atlas.beiQuiz((an) => an && schliesse({ fokus: false, zurueck: false }));
  // Über die Suche gewählt: das Blatt weicht der Karte
  const waehleAlt = atlas.waehle;
  atlas.waehle = (id, optionen) => {
    if (id && offen && optionen?.karte !== false) schliesse({ fokus: false, zurueck: false });
    return waehleAlt(id, optionen);
  };
  return { oeffne, schliesse, offen: () => offen };
}
