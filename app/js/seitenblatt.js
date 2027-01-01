// Übung „Rechts oder links?“: ein loser, zufällig gedrehter Knochen, zwei Knöpfe, zur Auflösung gleitet er an seinen Platz im
// Skelett. Auswahl und Lage in seiten.js, das Lösen aus dem Skelett in viewer.js, Aussehen wie in der Tast-Übung (tastmodus.js).
import { sperreKnoepfe } from "./antwortblatt.js";
import { NOTEN, tagVon, vorgabe, zaehltFuerPlan } from "./leitner.js";
import { RUNDE, kapitelSeiten, vorratAus, zufallsLage, zufallsSeite } from "./seiten.js";
import { waehleRunde } from "./werbinich.js";
import { raeumeLage, stelleLageHer } from "./lage.js";

const MITTE = [0, 1, 0]; // in der Mittelebene des Körpers: Auch von weitem verrät der Ort die Seite nicht
const VORN = [0, 0.08, 1];
const HEIM_MS = 900;
const ANSAGE_MS = 100; // eine Vorlesehilfe meldet nur Text, der in einen schon stehenden Statusbereich kommt
const UMKREIS = 0.2; // m: so viel Skelett ist nach der Auflösung mindestens um den Knochen zu sehen
const STIL = `
:is(.heute-zeile, .heute-gruppe)[data-ebene="seiten"] { --ton: var(--an); }
.karte[data-tast^="seiten"] .schliessen { grid-row: 1 / span 2; grid-column: 2; }
.karte[data-tast^="seiten"] .tast-runde { grid-column: 1; margin: 2px 0 0; }
.seiten-wahl { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
.seiten-wahl button { min-height: 52px; font: 600 18px/1.2 var(--ui); }
.seiten-wahl + .tast-aktionen { margin-top: 8px; }
.karte[data-tast="seiten-frage"] .tast-aktionen button { flex: 1 1 auto; }
@media (max-width: 359.98px) { .karte[data-tast^="seiten"] { padding: 10px 14px 12px; max-height: 47svh; } .karte[data-tast^="seiten"] .tast-leise { font-size: 13px; } .seiten-wahl { margin-top: 8px; } .seiten-wahl button { min-height: 46px; } }
@media (orientation: landscape) and (max-height: 500px) { .seiten-wahl button { min-height: 48px; padding-inline: 8px; font-size: 17px; } }
@media (orientation: landscape) and (max-height: 350px) { /* SE quer: Name und Knöpfe reichen */
  .karte[data-tast^="seiten"] { padding: 8px 12px; }
  .karte[data-tast^="seiten"] h2 { font-size: 16px; }
  .karte[data-tast^="seiten"] .tast-ergebnis { margin-top: 4px; }
  .karte[data-tast^="seiten"] .tast-ergebnis strong { font-size: 18px; }
  .karte[data-tast^="seiten"] .tast-ergebnis span { font-size: 14px; }
  .karte[data-tast="seiten-ergebnis"] .tast-leise { font-size: 13px; line-height: 1.3; }
  .karte[data-tast="seiten-ergebnis"] .tast-aktionen { margin-top: 8px; }
  .karte[data-tast="seiten-frage"] :is(.tast-leise, .tast-frage span) { display: none; }
  .karte[data-tast^="seiten"] .tast-frage { margin-top: 4px; }
  .seiten-wahl { margin-top: 6px; }
  .seiten-wahl button { min-height: 44px; }
  .seiten-wahl + .tast-aktionen { margin-top: 6px; }
}`;

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `isoliereZurueck()` stellt die Isolierung der App wieder her. */
export function erstelleSeitenUebung({ atlas, ui, fortschritt, isoliereZurueck, dokument = document, fenster = window, zufall = Math.random }) {
  let runde = null; // { fragen, i, richtig, aus, vorher }
  let frage = null; // { eintrag, seite, gewertet, ausgang, geloest, rahmen }
  let alle = null;
  let zuletzt = [];
  let zaehler = 0; // verwirft einen Start, der noch auf die Knochen wartet
  const waehleRoh = atlas.waehle;
  const vorrat = () => (atlas.daten ? (alle ??= vorratAus(atlas.daten.strukturen)) : []);

  if (!dokument.getElementById("seiten-stil")) {
    const stil = dokument.createElement("style");
    stil.id = "seiten-stil";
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
  /** Überschrift, darunter (neben dem ✕, spart eine Zeile) der Stand. */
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
  /** `fokus`: Was in der Karte den Fokus bekommt. */
  function zeigeKarte(art, kinder, fokus = "h2") {
    ui.tastKarte.zeige((karte) => {
      karte.replaceChildren(...kinder);
      karte.dataset.tast = `seiten-${art}`;
    }, () => beende());
    const k = dokument.getElementById("karte");
    k.scrollTop = 0;
    const ziel = k.querySelector(fokus);
    sperreKnoepfe(k, ziel); // ein schneller Doppeltipp überspringt die Lösung nicht
    ziel?.focus({ preventScroll: true });
  }
  function name(struktur) {
    const n = neu("strong", "", struktur.latein);
    n.lang = "la";
    return n;
  }

  // ---------- Frage und Auflösung ----------
  const stand = () => `Knochen ${runde.i + 1} von ${runde.fragen.length}`;
  const rahme = () => frage && !frage.geloest && atlas.viewer.fliegeZuAus(frage.rahmen, VORN);

  function stelleFrage() {
    const eintrag = runde.fragen[runde.i];
    const seite = zufallsSeite(zufall);
    const nochmal = frage?.eintrag === eintrag;
    waehleRoh(null, { karte: false });
    atlas.viewer.zeigeMarkierung();
    atlas.viewer.isoliere([eintrag[seite]]);
    const rahmen = atlas.viewer.stelleFrei(eintrag[seite], { drehung: zufallsLage(zufall), mitte: MITTE });
    atlas.viewer.heim = rahme; // Fadenkreuz, Doppeltipp ins Leere und Taste R: Der Knochen füllt wieder das Bild
    frage = { eintrag, seite, rahmen, geloest: false, gewertet: nochmal && frage.gewertet, ausgang: fortschritt.karte(eintrag.schluessel) };
    const text = neu("p", "tast-frage");
    text.append(name(eintrag.struktur), neu("span", "", `, ${eintrag.struktur.deutsch}`));
    zeigeKarte("frage", [
      kopf("Rechts oder links?", stand()), text,
      neu("p", "tast-leise", "Dreh ihn mit dem Finger. Gemeint ist die Seite am Körper."),
      reihe("seiten-wahl", knopf("Links", () => loese("links")), knopf("Rechts", () => loese("rechts"))),
      reihe("tast-aktionen", knopf("Weiß ich nicht", () => loese(null))),
    ]);
    rahme(); // erst jetzt steht fest, was die Karte frei lässt
  }

  /** Werten (nur die erste Antwort je Frage) und den Knochen heimbringen. `antwort` null: „Weiß ich nicht“. */
  function loese(antwort) {
    const f = frage;
    if (!f || f.geloest) return;
    f.geloest = true;
    atlas.viewer.heim = null;
    const { eintrag, seite } = f;
    const { struktur, schluessel } = eintrag;
    const richtig = antwort === seite;
    if (!f.gewertet) {
      f.gewertet = true;
      fortschritt.meldeAntwort?.({ kapitel: `seiten|${eintrag.teil}`, richtig });
      if (zaehltFuerPlan(f.ausgang, richtig, tagVon(fortschritt.jetzt()))) fortschritt.bewerte(schluessel, vorgabe(richtig) ?? NOTEN[0].id, { ausgang: f.ausgang });
      if (richtig) {
        fortschritt.merke(schluessel);
        runde.richtig += 1;
      }
    }
    const ergebnis = neu("p", "tast-ergebnis");
    if (antwort) ergebnis.dataset.richtig = richtig ? "ja" : "nein";
    ergebnis.append(neu("strong", "", !antwort ? "Hier sitzt er" : richtig ? "Genau" : "Noch nicht"), neu("span", "", `${struktur.latein}, ${seite === "rechts" ? "rechte" : "linke"} Körperseite`));
    const ansage = neu("p", "nur-vorlesen"); // der Fokus geht auf „Weiter“, darum eigens angesagt
    ansage.setAttribute("role", "status");
    const satz = [...ergebnis.children].map((x) => x.textContent).join(". ");
    fenster.setTimeout(() => (ansage.textContent = `${satz}.`), ANSAGE_MS);
    const weiter = runde.i + 1 < runde.fragen.length;
    zeigeKarte("ergebnis", [
      kopf("Rechts oder links?", stand()), ergebnis, ansage,
      neu("p", "tast-leise", "Von vorn gesehen: Die rechte Körperseite ist links im Bild."),
      reihe("tast-aktionen", knopf("Nochmal", () => stelleFrage()), knopf(weiter ? "Weiter" : "Fertig", () => (weiter ? ((runde.i += 1), stelleFrage()) : abschluss()), "tast-haupt")),
    ], ".tast-haupt");
    zeigeAmPlatz(f);
  }

  /** Das Skelett kommt dazu, der Knochen gleitet an seinen Platz und leuchtet. */
  async function zeigeAmPlatz(f) {
    const { viewer } = atlas;
    const id = f.eintrag[f.seite];
    viewer.isoliere([...viewer.objekte].filter(([, netz]) => netz.userData.ebene === "knochen").map(([k]) => k));
    viewer.zeigeMarkierung({ eis: [id] });
    viewer.fliegeZuAus({ mitte: f.rahmen.heim, radius: Math.max(UMKREIS, f.rahmen.radius * 1.3) }, VORN);
    const da = await viewer.setzeHeim({ dauer: HEIM_MS });
    if (!da || frage !== f) return;
    waehleRoh(id, { karte: false, fliegen: false, schild: false, glimm: true }); // macht durchsichtig, was davor liegt
    viewer.zeigeMarker([]); // Knochenpunkte luden zum Antippen ein
  }

  function abschluss() {
    const { richtig, fragen, aus } = runde;
    zeigeKarte("ergebnis", [
      kopf("Runde geschafft"), neu("p", "tast-frage", `${richtig} von ${fragen.length} richtig`),
      reihe("tast-aktionen", knopf("Noch eine Runde", () => starte({ aus }), "tast-haupt"), knopf("Schließen", () => beende())),
    ]);
  }

  // ---------- Starten und Beenden ----------
  /** Alles andere schließen und das ganze Skelett bereitstellen. → was `beende` wiederherstellt. */
  function raeumeFrei() {
    if (atlas.quiz?.an()) {
      const q = dokument.getElementById("quiz-an");
      q.checked = false;
      q.dispatchEvent(new fenster.Event("change", { bubbles: true }));
    }
    atlas.tasten?.beende();
    atlas.ansatzuebung?.beende();
    atlas.werbinich?.beende();
    atlas.kennmuskeln?.beende();
    atlas.kette?.beende();
    atlas.wurzel?.beende();
    atlas.hoeren?.beende();
    atlas.puzzle?.beende();
    atlas.touren?.beende();
    atlas.faelle?.schliesse({ fokus: false });
    atlas.pruefung?.schliesse?.({ fokus: false });
    atlas.vergleich?.schliesse({ fokus: false });
    atlas.bewegung?.schliesse?.();
    atlas.physiologie?.schliesse?.();
    atlas.engstellen?.beende?.();
    const vorher = { knochen: atlas.ebenenAn().knochen, lage: raeumeLage(atlas, fenster), tipp: atlas.tippZiel() };
    atlas.viewer.holeAlleZurueck(); // ein weggenommener Knochen bliebe unsichtbar
    return vorher;
  }

  /** Eine Runde mit allen Knochen oder denen aus `aus` (Schlüssel). */
  async function starte({ aus = null } = {}) {
    if (!atlas.viewer) return false;
    const auswahl = vorrat().filter((e) => (!aus || aus.includes(e.schluessel)) && atlas.viewer.objekte.has(e.rechts) && atlas.viewer.objekte.has(e.links));
    const fragen = waehleRunde(auswahl, { karte: fortschritt.karte, tag: tagVon(fortschritt.jetzt()), zuletzt, zufall, anzahl: RUNDE });
    if (!fragen.length) return false;
    const mein = ++zaehler;
    if (runde) atlas.viewer.setzeHeim(); // „Noch eine Runde“: Was vorher war, bleibt für das Ende gemerkt
    const vorher = runde?.vorher ?? raeumeFrei();
    runde = { fragen, i: 0, richtig: 0, aus, vorher };
    frage = null;
    zuletzt = fragen.map((e) => e.schluessel);
    atlas.setzeTippZiel(() => {}); // Antippen zeigt keinen Namen
    atlas.tasten?.hautRuhen?.("seiten", true);
    if (!atlas.ebenenAn().knochen) await atlas.zeigeEbene("knochen", true);
    if (mein !== zaehler) return false; // inzwischen beendet
    stelleFrage();
    return true;
  }

  function beende({ zurueck = true } = {}) {
    if (!runde) return;
    zaehler += 1;
    const { vorher } = runde;
    runde = null;
    frage = null;
    if (atlas.viewer.heim === rahme) atlas.viewer.heim = null;
    atlas.viewer.setzeHeim();
    atlas.viewer.zeigeMarkierung();
    waehleRoh(null, { karte: false });
    atlas.setzeTippZiel(vorher.tipp);
    isoliereZurueck();
    atlas.tasten?.hautRuhen?.("seiten", false);
    ui.tastKarte.verberge();
    if (!vorher.knochen) atlas.zeigeEbene("knochen", false);
    stelleLageHer(atlas, fenster, vorher.lage, zurueck);
  }

  // Wer von außen etwas wählt (Suche, Liste), beendet die Übung; die Karte gehört dann der Auswahl.
  atlas.waehle = (id, optionen = {}) => {
    if (runde && id && optionen.karte !== false) beende({ zurueck: false });
    return waehleRoh(id, optionen);
  };
  dokument.getElementById("quiz-an")?.addEventListener("change", (e) => e.target.checked && beende({ zurueck: false }));

  const kapitel = () => kapitelSeiten(vorrat());
  return {
    kapitel,
    vorrat,
    starte,
    uebeKapitel: (id) => starte({ aus: kapitel().find((k) => k.id === id)?.schluessel ?? null }),
    beende,
    aktiv: () => runde !== null,
    /** Die laufende Frage { eintrag, seite, geloest } (für Tests); null außerhalb. */
    frage: () => frage,
  };
}
