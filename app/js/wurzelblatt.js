// „Knochen einsetzen“ (aus dem Startblatt des Körper-Puzzles): Hand- oder Fußwurzel ist blass, gefragt wird nach dem Platz eines
// Knochens, ein Tipp setzt ihn ein. Knochen, Hinweise und Ablauf in wurzel.js, Karte in uebungsbuehne.js.
import { freierTeil } from "./ueberblick.js";
import { erstelleBuehne } from "./uebungsbuehne.js";
import { WURZELN, erstelleRunde, frageNach, merksprueche, zuSehen } from "./wurzel.js";

const FLUG_MS = 450;
const VOR = 0.05; // m: So weit vor seinem Platz erscheint der Knochen
const KIPP = [Math.sin(0.35), 0, 0, Math.cos(0.35)]; // 40° nach vorn gekippt
const LEUCHTET_MS = 1200;
const STIL = `
.karte[data-tast^="wurzel"] { display: flex; flex-direction: column; overflow: hidden; max-height: min(46svh, 26rem); }
.karte[data-tast^="wurzel"] > * { flex: none; }
.karte[data-tast^="wurzel"] .schliessen { grid-row: 1 / span 2; grid-column: 2; }
.karte[data-tast^="wurzel"] .tast-runde { grid-column: 1; margin: 2px 0 0; font-variant-numeric: tabular-nums; }
.wurzel-meldung { min-height: 2.5em; margin: var(--a2) 0 0; color: var(--leise); font-size: var(--s-text); line-height: 1.25; }
.wurzel-meldung[data-art="da"] { color: var(--richtig); }
.wurzel-meldung[data-art="geloest"] { color: var(--text); }
.karte[data-tast^="wurzel"] > .wurzel-rolle { flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: grid; gap: var(--a2); margin-top: var(--a2); font-size: var(--s-text); line-height: 1.35; }
.wurzel-rolle p { margin: 0; }
.wurzel-rolle .leise { color: var(--leise); font-size: var(--s-text); }
.wurzel-rolle a { color: inherit; }
@media (min-width: 900px) and (min-height: 501px) { .karte[data-tast^="wurzel"] { max-height: none; flex: 0 1 auto; } }
@media (orientation: landscape) and (max-height: 500px) {
  .karte[data-tast^="wurzel"] { max-height: calc(100svh - var(--sicher-oben) - var(--sicher-unten) - 24px); padding: var(--a2) var(--a4); }
  .karte[data-tast^="wurzel"] h2 { font-size: var(--s-titel3); }
}`;

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `isoliereZurueck()` stellt die Isolierung der App wieder her. */
export function erstelleWurzelUebung({ atlas, ui, fortschritt, isoliereZurueck, dokument = document, fenster = window, zufall = Math.random }) {
  let lauf = null; // { teil, runde, vorher, ids, wartet, frage, stand, meldung, knoepfe }
  let nachId = null;
  let glimm = 0;
  let zaehler = 0; // verwirft überholte Starts
  const waehleRoh = atlas.waehle;

  if (!dokument.getElementById("wurzel-stil")) {
    const stil = dokument.createElement("style");
    stil.id = "wurzel-stil";
    stil.textContent = STIL;
    dokument.head.append(stil);
  }
  const buehne = erstelleBuehne({ atlas, ui, name: "wurzel", vorsilbe: "wurzel", beende: () => beende(), dokument, fenster });
  const { neu, knopf, reihe, zeigeKarte } = buehne;
  const latein = (text) => Object.assign(neu("strong", "", text), { lang: "la" });

  // ---------- Modell ----------
  const rahme = () => {
    if (!lauf) return;
    const w = WURZELN[lauf.teil];
    atlas.viewer.passeEin(w.knochen.map((k) => k.id), { frei: freierTeil(dokument, fenster), rand: 34, richtung: w.blick });
  };
  function leuchte(ids, { bleibt = false } = {}) {
    fenster.clearTimeout(glimm);
    atlas.viewer.zeigeMarkierung({ eis: ids });
    if (ids.length && !bleibt) glimm = fenster.setTimeout(() => lauf && atlas.viewer.zeigeMarkierung(), LEUCHTET_MS);
  }
  /** Der Knochen kommt von vorn und gleitet an seinen Platz. */
  function setzeEin(id, bleibt) {
    const { viewer } = atlas;
    viewer.setzeLuecken(lauf.runde.blass().filter((x) => x !== id));
    const platz = viewer.mitteVon(id);
    const blick = viewer.blickrichtung();
    if (platz) {
      viewer.stelleFrei(id, { drehung: KIPP, mitte: platz.toArray().map((x, i) => x + blick[i] * VOR) });
      viewer.setzeHeim({ dauer: FLUG_MS });
    }
    leuchte([id], { bleibt });
  }

  // ---------- Karte ----------
  function melde(text, art = "") {
    lauf.meldung.textContent = text;
    lauf.meldung.dataset.art = art;
  }
  function zeichneFrage() {
    const { nr, von } = lauf.runde.stand();
    const [vor, name, nach] = frageNach(nachId.get(lauf.runde.frage()));
    lauf.stand.textContent = `Knochen ${nr} von ${von}`;
    lauf.frage.replaceChildren(vor, latein(name), nach);
  }
  function zeichneKnoepfe(wartet) {
    lauf.wartet = wartet;
    lauf.weiss.hidden = wartet;
    lauf.weiter.hidden = !wartet;
    if (wartet) lauf.weiter.focus({ preventScroll: true });
  }
  const kurz = (id) => `${nachId.get(id).latein}, ${nachId.get(id).deutsch}`;

  function werte(r) {
    if (r.art === "leer") return;
    if (r.art === "hinweis") return melde(r.text);
    if (r.erstes) fortschritt.meldeAntwort?.({ kapitel: `wurzel|${WURZELN[lauf.teil].region}`, richtig: r.gewusst });
    const geloest = r.art === "geloest";
    setzeEin(r.id, geloest);
    if (geloest) {
      melde(`Hier sitzt er: ${kurz(r.id)}.`, "geloest");
      zeichneKnoepfe(true);
    } else {
      melde(`Genau: ${kurz(r.id)}.`, "da");
      naechste();
    }
  }
  function naechste() {
    if (!lauf.runde.frage()) return zeigeEnde();
    if (lauf.runde.nochmal()) atlas.viewer.setzeLuecken(lauf.runde.blass()); // der Verpatzte ist wieder zu suchen
    zeichneFrage();
  }
  function weiter() {
    if (!lauf?.wartet) return;
    leuchte([]);
    zeichneKnoepfe(false);
    melde("");
    naechste();
  }

  function zeichneSpiel() {
    lauf.frage = neu("p", "tast-frage");
    lauf.meldung = neu("p", "wurzel-meldung", "Tippe auf den blassen Knochen.");
    lauf.meldung.setAttribute("role", "status");
    lauf.weiss = knopf("Weiß ich nicht", () => werte(lauf.runde.loese()));
    lauf.weiter = knopf("Weiter", weiter, "tast-haupt");
    const kopf = buehne.kopf(WURZELN[lauf.teil].titel, " ");
    lauf.stand = kopf.querySelector(".tast-runde");
    zeichneFrage();
    zeichneKnoepfe(false);
    zeigeKarte("spiel", [kopf, lauf.frage, lauf.meldung, reihe("tast-aktionen", lauf.weiss, lauf.weiter)]);
  }

  /** „**E**in **K**ahn“ → fette Buchstaben; der Vorspann „Proximale Reihe:“ bleibt normal. */
  function spruch(zeile) {
    const p = neu("p");
    p.append(...zeile.split("**").map((text, i) => (i % 2 ? neu("strong", "", text) : text)));
    return p;
  }
  function zeigeEnde() {
    const { teil, runde } = lauf;
    const w = WURZELN[teil];
    const { gewusst, gesamt } = runde.stand();
    lauf.wartet = true; // Tippen fragt nichts mehr
    const rolle = neu("div", "wurzel-rolle");
    const verpatzt = runde.verpatzt().map((id) => nachId.get(id).latein.replace(" ", "\u00a0"));
    if (verpatzt.length) rolle.append(neu("p", "leise", `Noch einmal ansehen: ${verpatzt.join(", ")}`));
    const sprueche = merksprueche(teil, nachId);
    if (sprueche.length) {
      rolle.append(...sprueche.map(spruch));
      const q = atlas.daten.quellen["wikipedia-handwurzelknochen"];
      const a = neu("a", "", q.titel);
      Object.assign(a, { href: q.url, target: "_blank", rel: "noopener noreferrer" });
      const p = neu("p", "leise");
      p.append(a);
      rolle.append(p);
    }
    zeigeKarte("ende", [
      buehne.kopf(`${w.titel} fertig`), neu("p", "tast-frage", `${gewusst} von ${gesamt} auf Anhieb`), buehne.ansage(`${gewusst} von ${gesamt} auf Anhieb`),
      ...(rolle.children.length ? [rolle] : []),
      reihe("tast-aktionen", knopf(`Jetzt die ${WURZELN[w.andere].titel}`, () => starte({ teil: w.andere }), "tast-haupt"), knopf("Nochmal", () => starte({ teil }))),
    ]);
    rahme();
  }

  // ---------- Starten und Beenden ----------
  async function starte({ teil = "hand" } = {}) {
    if (!atlas.viewer || !WURZELN[teil]) return false;
    const mein = ++zaehler;
    fenster.clearTimeout(glimm);
    const vorher = lauf?.vorher ?? buehne.raeumeFrei(); // nächste Runde: Was vorher war, bleibt für das Ende gemerkt
    nachId ??= new Map(atlas.daten.strukturen.map((s) => [s.id, s]));
    lauf = { teil, runde: erstelleRunde(teil, { zufall }), vorher, wartet: true };
    waehleRoh(null, { karte: false });
    atlas.setzeTippZiel((id) => lauf && !lauf.wartet && id && werte(lauf.runde.tippe(id)));
    atlas.viewer.setzeHeim();
    atlas.viewer.zeigeMarkierung();
    if (!(await buehne.stelleEbenen({ knochen: true }, () => mein === zaehler))) return false;
    atlas.viewer.isoliere(zuSehen(teil, atlas.daten.strukturen));
    atlas.viewer.setzeLuecken(lauf.runde.blass());
    atlas.viewer.heim = rahme; // Fadenkreuz, Doppeltipp ins Leere und Taste R
    zeichneSpiel();
    rahme(); // erst jetzt steht fest, was die Karte frei lässt
    return true;
  }

  function beende({ zurueck = true } = {}) {
    if (!lauf) return;
    zaehler += 1;
    fenster.clearTimeout(glimm);
    const { vorher } = lauf;
    lauf = null;
    if (atlas.viewer.heim === rahme) atlas.viewer.heim = null;
    atlas.viewer.setzeHeim();
    atlas.viewer.setzeLuecken([]);
    waehleRoh(null, { karte: false });
    isoliereZurueck();
    buehne.stelleHer(vorher, zurueck);
  }

  // Wer von außen etwas wählt (Suche, Liste), beendet die Übung; die Karte gehört dann der Auswahl.
  atlas.waehle = (id, optionen = {}) => {
    if (lauf && id && optionen.karte !== false) beende({ zurueck: false });
    return waehleRoh(id, optionen);
  };
  atlas.beiQuiz((an) => an && beende({ zurueck: false }));

  return {
    starte,
    beende,
    aktiv: () => lauf !== null,
    /** Die laufende Runde (für Tests); null außerhalb. */
    runde: () => lauf?.runde ?? null,
  };
}
