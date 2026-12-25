// Übung „Kennmuskeln“: Nervenwurzel → Kennmuskel → Reflex, im Modell angetippt oder mit vier Knöpfen gewählt. Daten und Fragen in
// kennmuskeln.js, Tippen und Doppeltipp wie im Quiz (zeigen.js), Aussehen wie in der Tast-Übung (tastmodus.js).
import { NOTEN, tagVon, vorgabe, zaehltFuerPlan } from "./leitner.js";
import { RUNDE, aufloesung, fragenArt, kapitelKennmuskeln, vorratAus } from "./kennmuskeln.js";
import { schluessel } from "./pruefen.js";
import { waehleRunde } from "./werbinich.js";
import { UMFELD, erstelleZeigen } from "./zeigen.js";
import { raeumeLage, stelleLageHer } from "./lage.js";

const EBENEN = { knochen: true, muskeln: true, baender: false, nerven: false, organe: false }; // nur, was zur Frage gehört
const ANSAGE_MS = 100; // eine Vorlesehilfe meldet nur Text, der in einen schon stehenden Statusbereich kommt
const STIL = `
:is(.heute-zeile, .heute-gruppe)[data-ebene="kennmuskeln"] { --ton: var(--an); }
.karte[data-tast^="kenn"] { display: flex; flex-direction: column; overflow: hidden; max-height: min(50svh, 27rem); }
.karte[data-tast^="kenn"] > * { flex: none; }
.karte[data-tast^="kenn"] .schliessen { grid-row: 1 / span 2; grid-column: 2; }
.karte[data-tast^="kenn"] .tast-runde { grid-column: 1; margin: 2px 0 0; }
.karte[data-tast^="kenn"] > .kenn-rolle { flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin: 10px 0 0; }
.kenn-rolle dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 5px 12px; margin: 0; font-size: 15.5px; line-height: 1.35; }
.kenn-rolle dt { color: var(--leise); font-weight: 600; }
.kenn-rolle dd { margin: 0; overflow-wrap: break-word; }
.kenn-rolle p { margin: 8px 0 0; color: var(--leise); font-size: 14px; line-height: 1.35; }
.kenn-rolle a { color: var(--an); display: inline-block; min-height: 32px; margin-right: 12px; }
.kenn-wahl { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
.kenn-wahl button { min-height: 48px; font: 600 17px/1.2 var(--ui); font-variant-numeric: tabular-nums; }
.kenn-wahl .kenn-weiss { grid-column: 1 / -1; justify-self: start; min-height: 44px; font-size: 15px; }
.kenn-meldung { min-height: 1.3em; margin: 6px 0 0; color: var(--leise); font-size: 14px; line-height: 1.3; }
.kenn-meldung[data-art="nah"] { color: var(--an); }
@media (max-width: 359.98px) { .karte[data-tast^="kenn"] { padding: 10px 14px 12px; max-height: 54svh; } .kenn-wahl { margin-top: 8px; } .kenn-wahl button { font-size: 16px; } .karte[data-tast^="kenn"] .tast-aktionen { margin-top: 8px; } }
@media (min-width: 900px) and (min-height: 501px) { .karte[data-tast^="kenn"] { max-height: none; flex: 0 1 auto; } }
@media (orientation: landscape) and (max-height: 500px) {
  .karte[data-tast^="kenn"] { max-height: none; padding: 8px 14px; }
  .karte[data-tast^="kenn"] h2 { font-size: 19px; }
  .karte[data-tast^="kenn"] .tast-frage { margin-top: 4px; font-size: 16px; line-height: 1.25; }
  .kenn-wahl { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
  .kenn-wahl .kenn-weiss { grid-column: span 2; justify-self: stretch; }
  .kenn-rolle dl { grid-template-columns: minmax(0, 1fr); gap: 0; font-size: 14.5px; } /* schmale Spalte: Titel über dem Text, sonst brechen lange Wörter */
  .kenn-rolle dd { margin-bottom: 5px; }
  .kenn-wahl button { min-height: 44px; padding-inline: 6px; font-size: 15px; }
  .karte[data-tast^="kenn"] .tast-aktionen { margin-top: 8px; }
}`;

/** `atlas` wie in main.js, `ui` = baueOberflaeche. */
export function erstelleKennmuskelUebung({ atlas, ui, fortschritt, dokument = document, fenster = window, zufall = Math.random }) {
  let lauf = null; // { fragen, i, richtig, aus, vorher }
  let frage = null; // { eintrag, art, fehl, geloest, ausgang, meldung }
  let alle = null;
  let nachId = null;
  let zeigen = null;
  let zuletzt = [];
  let zaehler = 0; // verwirft überholte Starts
  const waehleRoh = atlas.waehle;
  const vorrat = () => (atlas.daten ? (alle ??= vorratAus(atlas.daten.strukturen)) : []);

  if (!dokument.getElementById("kenn-stil")) {
    const stil = dokument.createElement("style");
    stil.id = "kenn-stil";
    stil.textContent = STIL;
    dokument.head.append(stil);
  }

  // ---------- Bausteine ----------
  function neu(tag, klasse, text) {
    const k = dokument.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  }
  function knopf(text, aktion, klasse = "") {
    const k = neu("button", klasse, text);
    k.type = "button";
    k.addEventListener("click", aktion);
    return k;
  }
  function reihe(klasse, ...knoepfe) {
    const r = neu("div", klasse);
    r.append(...knoepfe);
    return r;
  }
  function kopf(titel, unter = "") {
    const h = neu("header", "karte-kopf");
    const t = neu("h2", "", titel);
    t.tabIndex = -1;
    const x = knopf("✕", () => beende(), "schliessen");
    x.setAttribute("aria-label", "Übung beenden");
    h.append(t, x);
    if (unter) h.append(neu("p", "tast-runde", unter));
    return h;
  }
  function zeigeKarte(art, kinder, fokus = "h2") {
    ui.tastKarte.zeige((karte) => {
      karte.replaceChildren(...kinder);
      karte.dataset.tast = `kenn-${art}`;
    }, () => beende());
    const k = dokument.getElementById("karte");
    k.scrollTop = 0;
    k.querySelector(fokus)?.focus({ preventScroll: true });
  }

  // ---------- Frage ----------
  const stand = () => `Frage ${lauf.i + 1} von ${lauf.fragen.length}`;

  function stelleFrage() {
    const eintrag = lauf.fragen[lauf.i];
    const art = fragenArt(eintrag, zufall, nachId);
    zeigen.abbrechen();
    waehleRoh(null, { karte: false });
    atlas.viewer.zeigeMarkierung();
    const meldung = neu("p", "kenn-meldung");
    meldung.setAttribute("role", "status");
    const f = (frage = { eintrag, art, fehl: 0, geloest: false, ausgang: fortschritt.karte(eintrag.schluessel), meldung });
    const weiss = knopf("Weiß ich nicht", () => loese(false), "kenn-weiss");
    if (art.art === "wahl") {
      zeigeKarte("frage", [kopf("Kennmuskeln", stand()), neu("p", "tast-frage", art.frage), reihe("kenn-wahl", ...art.wahl.map((text) => knopf(text, () => loese(text === art.richtig, { gewaehlt: text }))), weiss)]);
      atlas.quizUeberblick(true);
      return;
    }
    zeigeKarte("frage", [kopf("Kennmuskeln", stand()), neu("p", "tast-frage", art.frage), meldung, reihe("tast-aktionen", weiss)]);
    atlas.quizUeberblick(true); // immer die ganze Figur: Der Blick verrät nichts
    let treffer = null;
    zeigen.zeigeAuf({
      ziele: art.ziele,
      beiTreffer: ({ id }) => (treffer = id),
      beiFehl: ({ key, name }) => {
        if (frage !== f || f.geloest) return;
        const nah = art.auch.has(key);
        if (nah) atlas.viewer.zeigeMarkierung(); // keine Warnfarbe: Der Muskel gehört zur Wurzel, ist nur nicht der wichtigste
        else f.fehl += 1;
        meldung.dataset.art = nah ? "nah" : "";
        meldung.textContent = nah ? `${name} gehört auch zu ${eintrag.eintrag.id}. Gesucht ist der wichtigste.` : `Das ist: ${name}.`;
      },
      beiFertig: ({ richtig }) => richtig && frage === f && loese(f.fehl === 0, { id: treffer }),
    });
  }

  // ---------- Auflösung ----------
  /** `gewusst`: beim ersten Mal richtig. `id`: der getroffene Muskel, `gewaehlt`: der gedrückte Knopf. */
  function loese(gewusst, { id = null, gewaehlt = null } = {}) {
    const f = frage;
    if (!f || f.geloest) return;
    f.geloest = true;
    zeigen.abbrechen();
    atlas.quizUeberblick(false);
    const { eintrag } = f;
    fortschritt.meldeAntwort?.({ kapitel: `kennmuskeln|${eintrag.teil}`, richtig: gewusst });
    if (zaehltFuerPlan(f.ausgang, gewusst, tagVon(fortschritt.jetzt()))) fortschritt.bewerte(eintrag.schluessel, vorgabe(gewusst) ?? NOTEN[0].id, { ausgang: f.ausgang });
    if (gewusst) {
      fortschritt.merke(eintrag.schluessel);
      lauf.richtig += 1;
    }
    const e = eintrag.eintrag;
    const titel = eintrag.art === "wurzel" ? e.id : e.name;
    const urteil = gewusst ? "Genau" : id ? "Gefunden" : gewaehlt ? "Noch nicht" : "So ist es";
    const ergebnis = neu("p", "tast-ergebnis");
    if (gewusst || gewaehlt) ergebnis.dataset.richtig = gewusst ? "ja" : "nein";
    ergebnis.append(neu("strong", "", urteil), neu("span", "", titel));
    const ansage = neu("p", "nur-vorlesen"); // der Fokus geht auf „Weiter“, darum eigens angesagt
    ansage.setAttribute("role", "status");
    fenster.setTimeout(() => (ansage.textContent = `${urteil}. ${titel}.`), ANSAGE_MS);
    const rolle = neu("div", "kenn-rolle");
    rolle.tabIndex = 0;
    rolle.setAttribute("role", "group");
    rolle.setAttribute("aria-label", "Auflösung");
    const liste = neu("dl");
    for (const z of aufloesung(eintrag)) liste.append(neu("dt", "", z.titel), neu("dd", "", z.text));
    rolle.append(liste);
    if (e.hinweis) rolle.append(neu("p", "", e.hinweis));
    const quellen = neu("p");
    for (const q of e.quellen) {
      const a = neu("a", "", q.titel);
      a.href = q.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      quellen.append(a);
    }
    rolle.append(quellen);
    const weiter = lauf.i + 1 < lauf.fragen.length;
    zeigeKarte("ergebnis", [
      kopf("Kennmuskeln", stand()), ergebnis, ansage, rolle,
      reihe("tast-aktionen", knopf(weiter ? "Weiter" : "Fertig", () => (weiter ? ((lauf.i += 1), stelleFrage()) : abschluss()), "tast-haupt")),
    ], ".tast-haupt");
    leuchte(eintrag.ids, id);
  }

  /** Die Muskeln leuchten, die Kamera zeigt sie; `id`: die getippte Seite. */
  function leuchte(ids, id) {
    const links = id?.endsWith("-l");
    const da = ids.map((x) => (links ? x.replace(/-r$/, "-l") : x)).filter((x) => atlas.viewer.objekte.has(x));
    if (!da.length) return;
    waehleRoh(da[0], { karte: false, fliegen: true, schild: false, glimm: true, umfeld: UMFELD, mit: da.slice(1) });
    atlas.viewer.zeigeMarkierung({ eis: da }); // alle Köpfe gleich, nicht nur der erste
  }

  function abschluss() {
    const { richtig, fragen, aus } = lauf;
    waehleRoh(null, { karte: false });
    zeigeKarte("ergebnis", [
      kopf("Runde geschafft"), neu("p", "tast-frage", `${richtig} von ${fragen.length} gewusst`),
      reihe("tast-aktionen", knopf("Noch eine Runde", () => starte({ aus }), "tast-haupt"), knopf("Schließen", () => beende())),
    ]);
  }

  // ---------- Starten und Beenden ----------
  /** Alles andere schließen. → was `beende` wiederherstellt. */
  function raeumeFrei() {
    if (atlas.quiz?.an()) {
      const q = dokument.getElementById("quiz-an");
      q.checked = false;
      q.dispatchEvent(new fenster.Event("change", { bubbles: true }));
    }
    for (const uebung of [atlas.tasten, atlas.ansatzuebung, atlas.seitenuebung, atlas.werbinich, atlas.puzzle, atlas.touren]) uebung?.beende();
    for (const blatt of [atlas.faelle, atlas.pruefung, atlas.vergleich]) blatt?.schliesse?.({ fokus: false });
    atlas.bewegung?.schliesse?.();
    atlas.physiologie?.schliesse?.();
    atlas.engstellen?.beende?.(); // Lähmungsbild: seine Farben verrieten Muskeln
    const vorher = { ebenen: atlas.ebenenAn(), huellen: atlas.huellenAn(), haut: Boolean(atlas.tasten?.hautAn()), weg: atlas.weggenommen() };
    vorher.lage = raeumeLage(atlas, fenster);
    vorher.tipp = atlas.tippZiel();
    atlas.viewer.holeAlleZurueck();
    atlas.huellenRuhen("kennmuskeln", true);
    if (vorher.haut) atlas.tasten.setzeHaut(false);
    return vorher;
  }

  /** Eine Runde mit allen Fragen oder denen aus `aus` (Schlüssel). */
  async function starte({ aus = null } = {}) {
    if (!atlas.viewer) return false;
    const auswahl = vorrat().filter((e) => !aus || aus.includes(e.schluessel));
    const fragen = waehleRunde(auswahl, { karte: fortschritt.karte, tag: tagVon(fortschritt.jetzt()), zuletzt, zufall, anzahl: RUNDE });
    if (!fragen.length) return false;
    const mein = ++zaehler;
    const vorher = lauf?.vorher ?? raeumeFrei(); // „Noch eine Runde“: Was vorher war, bleibt für das Ende gemerkt
    lauf = { fragen, i: 0, richtig: 0, aus, vorher };
    frage = null;
    zuletzt = fragen.map((e) => e.schluessel);
    atlas.setzeTippZiel(() => {}); // Antippen zeigt keinen Namen
    nachId ??= new Map(atlas.daten.strukturen.map((s) => [s.id, s]));
    zeigen ??= erstelleZeigen({ atlas, nachId, idsVon: (key) => atlas.daten.strukturen.filter((s) => schluessel(s) === key).map((s) => s.id) });
    zeigeKarte("laedt", [kopf("Kennmuskeln"), neu("p", "kenn-meldung", "Einen Moment …")]);
    for (const [ebene, an] of Object.entries(EBENEN)) {
      if (atlas.ebenenAn()[ebene] === an) continue;
      const da = await atlas.zeigeEbene(ebene, an);
      if (mein !== zaehler) return false; // inzwischen beendet
      if (an && !da) return beende(), false; // nicht geladen: Den Hinweis dazu gibt zeigeEbene
    }
    stelleFrage();
    return true;
  }

  function beende({ zurueck = true } = {}) {
    if (!lauf) return;
    zaehler += 1;
    const { vorher } = lauf;
    lauf = null;
    frage = null;
    zeigen.abbrechen();
    atlas.quizUeberblick(false);
    atlas.setzeTippZiel(vorher.tipp);
    atlas.viewer.zeigeMarkierung();
    waehleRoh(null, { karte: false });
    ui.tastKarte.verberge();
    atlas.huellenRuhen("kennmuskeln", false);
    atlas.viewer.holeAlleZurueck();
    for (const [ebene, an] of Object.entries(vorher.ebenen)) if (atlas.ebenenAn()[ebene] !== an) atlas.zeigeEbene(ebene, an);
    if (vorher.huellen && !atlas.huellenAn()) atlas.zeigeHuellen(true); // gingen mit den Bändern aus
    if (vorher.haut) atlas.tasten.setzeHaut(true);
    for (const id of vorher.weg) atlas.viewer.nimmWeg(id);
    stelleLageHer(atlas, fenster, vorher.lage, zurueck);
  }

  // Wer von außen etwas wählt (Suche, Liste), beendet die Übung; die Karte gehört dann der Auswahl.
  atlas.waehle = (id, optionen = {}) => {
    if (lauf && id && optionen.karte !== false) beende({ zurueck: false });
    return waehleRoh(id, optionen);
  };
  dokument.getElementById("quiz-an")?.addEventListener("change", (e) => e.target.checked && beende({ zurueck: false }));

  const kapitel = () => kapitelKennmuskeln(vorrat());
  return {
    vorrat,
    kapitel,
    starte,
    uebeKapitel: (id) => starte({ aus: kapitel().find((k) => k.id === id)?.schluessel ?? null }),
    beende,
    aktiv: () => lauf !== null,
    /** Die laufende Frage (für Tests); null außerhalb. */
    frage: () => frage,
  };
}
