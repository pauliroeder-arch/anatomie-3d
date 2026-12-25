// Spiel „Wer bin ich?“: Karte mit den Hinweisen, Tipp ins Modell, Auflösung, Übersicht. Regeln in werbinich.js, Tippen und
// Doppeltipp wie im Quiz (zeigen.js), Aussehen wie in der Tast-Übung (tastmodus.js). Alles Sichtbare per textContent.
import { schluessel } from "./pruefen.js";
import { tagVon } from "./leitner.js";
import { UMFELD, erstelleZeigen } from "./zeigen.js";
import { MAX_PUNKTE, erstelleSpiel, kapitelWerBinIch, rollenAus, vorratAus, waehleRunde, zeilenVon } from "./werbinich.js";

const EBENEN = { knochen: true, muskeln: true, baender: false, nerven: false, organe: false }; // nur, was zum Raten gehört
const STIL = `
.karte[data-tast^="wbi"] { display: flex; flex-direction: column; overflow: hidden; max-height: min(46svh, 27rem); }
.karte[data-tast^="wbi"] > * { flex: none; }
.karte[data-tast^="wbi"] > .wbi-rolle { flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin: 8px 0 0; }
.karte[data-tast^="wbi"] .schliessen { grid-row: 1 / span 2; grid-column: 2; }
.wbi-stand { grid-column: 1; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 2px 0 0; color: var(--leise); font-size: 13px; font-variant-numeric: tabular-nums slashed-zero; }
.wbi-punkte { display: inline-flex; gap: 5px; }
.wbi-punkte i { width: 8px; height: 8px; border-radius: 50%; background: var(--eis); transition: background 200ms var(--aus); }
.wbi-punkte i.aus { background: var(--haar-2); }
.wbi-rolle dt { margin: 0 0 1px; font: 600 12px/1.2 var(--ui); letter-spacing: .04em; text-transform: uppercase; color: var(--leise); }
.wbi-rolle dd { white-space: pre-line; margin: 0 0 9px; font-size: 15.5px; line-height: 1.35; overflow-wrap: break-word; }
.wbi-rolle dd:last-child { margin-bottom: 0; }
.wbi-hinweis { margin: 0 0 5px; color: var(--leise); }
.wbi-hinweis dt { display: inline; font: 600 13px/1.35 var(--ui); letter-spacing: 0; text-transform: none; }
.wbi-hinweis dt::after { content: ": "; }
.wbi-hinweis dd { display: inline; margin: 0; font-size: 13.5px; }
.wbi-hinweis:last-child { margin: 0; color: var(--text); }
.wbi-hinweis:not(:first-child):last-child { margin-top: 10px; }
.wbi-hinweis:last-child dt { display: block; margin: 0 0 2px; font: 600 12px/1.2 var(--ui); letter-spacing: .04em; text-transform: uppercase; color: var(--eis); }
.wbi-hinweis:last-child dt::after { content: none; }
.wbi-hinweis:last-child dd { display: block; font-size: 18px; line-height: 1.3; font-weight: 600; }
.wbi-meldung { min-height: 1.3em; margin: 8px 0 0; font-size: 14px; line-height: 1.3; color: var(--leise); }
.wbi-meldung[data-art="tipp"] { color: var(--eis); }
.wbi-ende { list-style: none; padding: 0; }
.wbi-ende li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 12px; padding: 7px 0; border-top: 1px solid var(--haar); }
.wbi-ende em { font: italic 600 16px/1.25 var(--schrift); }
.wbi-ende span { color: var(--leise); font-size: 14px; }
.karte[data-tast^="wbi"] .tast-aktionen { flex-wrap: nowrap; margin-top: 10px; }
.karte[data-tast^="wbi"] .tast-aktionen button { flex: 1 1 auto; padding-inline: 12px; }
@media (max-width: 359.98px) {
  .karte[data-tast^="wbi"] { max-height: 52svh; padding: 10px 14px 12px; }
  .karte[data-tast="wbi-frage"] { max-height: 43svh; }
  body:has(#karte[data-tast="wbi-frage"]) .koerperwahl { grid-template-columns: 1fr 1fr; gap: 0; }
  .karte[data-tast^="wbi"] .tast-aktionen button { padding-inline: 4px; font-size: 14px; }
}
@media (min-width: 900px) and (min-height: 501px) { .karte[data-tast^="wbi"] { max-height: none; flex: 0 1 auto; } }
@media (orientation: landscape) and (max-height: 500px) {
  .karte[data-tast^="wbi"] { max-height: none; padding: 10px 14px; }
  .karte[data-tast^="wbi"] h2 { font-size: 19px; }
  .karte[data-tast^="wbi"] .tast-aktionen { gap: 6px; margin-top: 8px; }
  .karte[data-tast^="wbi"] .tast-aktionen button { padding-inline: 6px; font-size: 13.5px; line-height: 1.15; white-space: normal; }
  .wbi-meldung { margin-top: 5px; }
}
@media (prefers-reduced-motion: reduce) { .wbi-punkte i { transition: none; } }`;

const ROLLE = { hilft: " Hilft bei der Hauptbewegung nur mit.", gegen: " Arbeitet gegen die Hauptbewegung." };
const hinweisZahl = (n) => (n === 1 ? "1 Hinweis" : `${n} Hinweisen`);

/** `atlas` wie in main.js, `ui` = baueOberflaeche. */
export function erstelleWerBinIch({ atlas, ui, fortschritt, dokument = document, fenster = window, zufall = Math.random }) {
  let alle = null; // Vorrat, neu berechnet, sobald die Bewegungen geladen sind
  let rollen = null;
  let gerechnetMit = null;
  let lauf = null; // { aus, ohneRegion, vorher, spiel, frage, zuletzt }
  let zeigen = null;
  let zaehler = 0; // verwirft überholte Starts
  const waehleRoh = atlas.waehle;
  function vorrat() {
    if (!atlas.daten) return [];
    const bewegungen = atlas.bewegung?.liste?.() ?? [];
    if (gerechnetMit !== bewegungen.length) {
      gerechnetMit = bewegungen.length;
      rollen = rollenAus(bewegungen, atlas.daten.strukturen);
      alle = vorratAus(atlas.daten.strukturen, rollen);
    }
    return alle;
  }

  if (!dokument.getElementById("wbi-stil")) {
    const stil = dokument.createElement("style");
    stil.id = "wbi-stil";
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
  function aktionen(...knoepfe) {
    const a = neu("div", "tast-aktionen");
    a.append(...knoepfe);
    return a;
  }
  /** Überschrift, darunter (neben dem ✕, spart eine Zeile) der Stand. */
  function kopf(titel, { latein = false, unter = null } = {}) {
    const h = neu("header", "karte-kopf");
    const t = neu("h2", "", titel);
    if (latein) t.lang = "la";
    t.tabIndex = -1;
    const x = knopf("✕", () => beende(), "schliessen");
    x.setAttribute("aria-label", "Spiel beenden");
    h.append(t, x);
    if (unter) h.append(unter);
    return h;
  }
  function zeigeKarte(art, kinder) {
    ui.tastKarte.zeige((karte) => {
      karte.replaceChildren(...kinder);
      karte.dataset.tast = `wbi-${art}`;
    }, () => beende());
    dokument.querySelector("#karte h2")?.focus({ preventScroll: true });
  }
  /** Kasten, der als Einziges scrollt; Kopf und Knöpfe bleiben stehen. */
  function rolle(tag, klasse, name) {
    const r = neu(tag, `wbi-rolle ${klasse}`);
    r.tabIndex = 0;
    r.setAttribute("aria-label", name);
    return r;
  }
  /** Ein Hinweis: der neueste groß, die davor klein in einer Zeile (nur per CSS). */
  function hinweisZeile(h) {
    const d = neu("div", "wbi-hinweis");
    d.append(...zeile(h));
    return d;
  }
  const zeile = ({ titel, text }) => [neu("dt", "", titel), neu("dd", "", text)];

  /** „Muskel 2 von 5“ und fünf Lichter: so viele Punkte gibt es jetzt noch (oder gab es). */
  function stand(a, punkte, text) {
    const p = neu("p", "wbi-stand");
    const lichter = neu("span", "wbi-punkte");
    lichter.setAttribute("role", "img");
    lichter.setAttribute("aria-label", text);
    for (let i = 0; i < MAX_PUNKTE; i += 1) lichter.append(neu("i", i < punkte ? "" : "aus"));
    p.append(neu("span", "", `Muskel ${a.nr} von ${a.von}`), lichter);
    return p;
  }
  const standJetzt = (a) => stand(a, a.moeglich, a.moeglich === 1 ? "noch 1 Punkt möglich" : `noch ${a.moeglich} Punkte möglich`);

  // ---------- Raten ----------
  function stelleFrage() {
    const a = lauf.spiel.aktuell();
    zeigen.abbrechen();
    waehleRoh(null, { karte: false });
    const f = (lauf.frage = {
      stand: standJetzt(a),
      hinweise: rolle("dl", "wbi-frage", "Hinweise"),
      meldung: neu("p", "wbi-meldung", "Du weißt es? Tippe den Muskel an."),
      mehr: knopf("Nächster Hinweis", () => naechsterHinweis(), "tast-haupt"),
    });
    f.hinweise.setAttribute("aria-live", "polite");
    f.meldung.setAttribute("role", "status");
    f.hinweise.append(hinweisZeile(a.hinweise[0]));
    f.mehr.disabled = !a.mehr;
    zeigeKarte("frage", [kopf("Wer bin ich?", { unter: f.stand }), f.hinweise, f.meldung, aktionen(f.mehr, knopf("Weiß ich nicht", () => (lauf.spiel.weissNicht(), loese())))]);
    atlas.quizUeberblick(true); // immer die ganze Figur: Der Blick verrät nichts
    zeigen.zeigeAuf({
      ziele: new Set([a.schluessel]),
      beiFehl: ({ id, name }) => getippt(id, name),
      beiFertig: ({ richtig }) => {
        if (!richtig || !lauf) return;
        const id = treffer;
        lauf.spiel.tippe(atlas.struktur(id));
        loese(id);
      },
      beiTreffer: ({ id }) => (treffer = id),
    });
  }
  let treffer = null; // die getippte Seite

  function melde(text, art = "") {
    lauf.frage.meldung.textContent = text;
    lauf.frage.meldung.dataset.art = art;
  }

  /** Den zuletzt aufgedeckten Hinweis anfügen und ins Bild rollen. */
  function zeigeHinweis() {
    const { frage: f, spiel } = lauf;
    const a = spiel.aktuell();
    const neuer = hinweisZeile(a.hinweise.at(-1));
    f.hinweise.append(neuer);
    f.hinweise.scrollTop = neuer.offsetTop - f.hinweise.offsetTop;
    const s = standJetzt(a);
    f.stand.replaceWith(s);
    f.stand = s;
    if (!a.mehr) {
      if (dokument.activeElement === f.mehr) dokument.querySelector("#karte h2").focus({ preventScroll: true });
      f.mehr.disabled = true;
    }
  }
  function naechsterHinweis() {
    if (!lauf?.spiel.hinweis()) return;
    zeigeHinweis();
    melde(lauf.spiel.aktuell().mehr ? "" : "Das war der letzte Hinweis.");
  }

  /** Ein anderer Muskel (oder ein Knochen) wurde getippt: nie „falsch“, nur sein Name. */
  function getippt(id, name) {
    if (!lauf) return;
    const art = lauf.spiel.tippe(atlas.struktur(id));
    if (art === "passt") {
      atlas.viewer.zeigeMarkierung(); // keine Warnfarbe: Der Tipp war gut
      zeigeHinweis();
      melde(`${name}: Passt auch, noch ein Hinweis.`, "tipp");
    } else if (art) melde(art === "anderes" ? `Das ist: ${name}. Gesucht ist ein Muskel.` : `Das ist: ${name}.${ROLLE[lauf.spiel.rolleBei(atlas.struktur(id))] ?? ""}`, "tipp");
  }

  // ---------- Auflösung und Ende ----------
  /** `id`: die getippte Seite; ohne sie („Weiß ich nicht“) fliegt die Kamera hin. */
  function loese(id = null) {
    const a = lauf.spiel.aktuell();
    const e = a.ergebnis;
    zeigen.abbrechen();
    atlas.quizUeberblick(false);
    fortschritt.meldeAntwort?.({ kapitel: e.kapitel, richtig: e.gewusst });
    fortschritt.bewerte(e.schluessel, e.note, { ausgang: fortschritt.karte(e.schluessel) });
    const ergebnis = neu("p", "tast-ergebnis");
    ergebnis.setAttribute("role", "status");
    if (e.gewusst) ergebnis.dataset.richtig = "ja";
    ergebnis.append(neu("strong", "", e.gewusst ? "Genau" : "Hier ist er"), neu("span", "", e.gewusst ? `mit ${e.hinweise === 1 ? "einem Hinweis" : hinweisZahl(e.hinweise)}` : e.struktur.deutsch));
    const karte = rolle("dl", "", "Kartenzeilen");
    const zeilen = zeilenVon(e.struktur);
    for (const [feld, titel] of [["U", "Ursprung"], ["A", "Ansatz"], ["I", "Innervation"], ["funktion", "Funktion"]]) if (zeilen[feld]) karte.append(...zeile({ titel, text: zeilen[feld] }));
    const letzter = a.nr === a.von;
    zeigeKarte("loesung", [
      kopf(e.struktur.latein, { latein: true, unter: stand(a, e.punkte, e.punkte === 1 ? "1 Punkt" : `${e.punkte} Punkte`) }), ergebnis, karte,
      aktionen(knopf(letzter ? "Zur Übersicht" : "Weiter", () => (lauf.spiel.weiter() ? stelleFrage() : zeigeEnde()), "tast-haupt")),
    ]);
    const struktur = id ? atlas.struktur(id) : e.struktur;
    waehleRoh(struktur.id, { karte: false, fliegen: !id, schild: false, glimm: true, umfeld: UMFELD });
    if (id) atlas.quizRahme(struktur);
  }

  function zeigeEnde() {
    const { zeilen, punkte } = lauf.spiel.uebersicht();
    lauf.zuletzt = zeilen.map((z) => z.schluessel);
    const liste = rolle("ul", "wbi-ende", "Diese Muskeln waren es");
    for (const z of zeilen) {
      const li = neu("li");
      const name = neu("em", "", z.struktur.latein);
      name.lang = "la";
      li.append(name, neu("span", "", z.gewusst ? `mit ${hinweisZahl(z.hinweise)}` : "aufgelöst"));
      liste.append(li);
    }
    zeigeKarte("ende", [
      kopf("Runde geschafft", { unter: neu("p", "wbi-stand", punkte === 1 ? "1 Punkt" : `${punkte} Punkte`) }), liste,
      aktionen(knopf("Noch eine Runde", () => neueRunde(), "tast-haupt"), knopf("Fertig", () => beende())),
    ]);
    // Alle Gesuchten leuchten noch einmal zusammen
    const ids = zeilen.map((z) => z.struktur.id);
    waehleRoh(ids[0], { karte: false, fliegen: false, schild: false, mit: ids.slice(1) });
    atlas.viewer.zeigeMarkierung({ eis: ids });
    const rahmen = atlas.viewer.rahmenVonObjekten(ids);
    if (rahmen) atlas.viewer.fliegeZu(rahmen);
  }

  // ---------- Starten und Beenden ----------
  function neueRunde() {
    atlas.viewer.zeigeMarkierung();
    const auswahl = vorrat().filter((e) => atlas.viewer.objekte.has(e.struktur.id) && (!lauf.aus || lauf.aus.has(e.schluessel)));
    const fragen = waehleRunde(auswahl, { karte: fortschritt.karte, tag: tagVon(fortschritt.jetzt()), zuletzt: lauf.zuletzt, zufall });
    if (!fragen.length) return beende(), false;
    lauf.spiel = erstelleSpiel(fragen, { ohneRegion: lauf.ohneRegion, rollen });
    stelleFrage();
    return true;
  }

  /** Spiel starten: mit allen Muskeln oder mit denen aus `aus` (Schlüssel); `ohneRegion`: alle aus derselben Region. */
  async function starte({ aus = null, ohneRegion = false } = {}) {
    if (!atlas.viewer || !vorrat().length) return false;
    beende({ zurueck: false });
    if (atlas.quiz?.an()) {
      const q = dokument.getElementById("quiz-an");
      q.checked = false;
      q.dispatchEvent(new fenster.Event("change", { bubbles: true }));
    }
    atlas.tasten?.beende();
    atlas.ansatzuebung?.beende();
    atlas.seitenuebung?.beende();
    atlas.touren?.beende();
    atlas.faelle?.schliesse({ fokus: false });
    atlas.pruefung?.schliesse?.({ fokus: false });
    atlas.vergleich?.schliesse({ fokus: false });
    atlas.bewegung?.schliesse?.();
    atlas.physiologie?.schliesse?.();
    atlas.engstellen?.beende?.(); // Lähmungsbild: seine Farben verrieten Muskeln
    const mein = ++zaehler;
    const vorher = {
      ebenen: atlas.ebenenAn(), huellen: atlas.huellenAn(), haut: Boolean(atlas.tasten?.hautAn()), weg: atlas.weggenommen(),
      region: atlas.region(), tipp: atlas.tippZiel(), kamera: atlas.viewer.kameraZustand(), breite: fenster.innerWidth,
    };
    lauf = { aus: aus && new Set(aus), ohneRegion, vorher, spiel: null, frage: null, zuletzt: [] };
    if (vorher.region !== "alle") atlas.setzeRegion("alle");
    atlas.allesZeigen();
    atlas.karteWeicht();
    atlas.viewer.holeAlleZurueck();
    atlas.huellenRuhen("werbinich", true); // Kapseln und ihre Bandfarbe gehören nicht zum Rätsel
    atlas.setzeTippZiel(() => {});
    if (vorher.haut) atlas.tasten.setzeHaut(false);
    zeigen ??= erstelleZeigen({
      atlas,
      nachId: new Map(atlas.daten.strukturen.map((s) => [s.id, s])),
      idsVon: (key) => atlas.daten.strukturen.filter((s) => schluessel(s) === key).map((s) => s.id),
    });
    zeigeKarte("laedt", [kopf("Wer bin ich?"), neu("p", "wbi-meldung", "Einen Moment …")]);
    for (const [ebene, an] of Object.entries(EBENEN)) {
      if (atlas.ebenenAn()[ebene] === an) continue;
      const da = await atlas.zeigeEbene(ebene, an);
      if (mein !== zaehler) return false; // inzwischen beendet
      if (an && !da) return beende(), false; // nicht geladen: Den Hinweis dazu gibt zeigeEbene
    }
    return neueRunde();
  }

  function beende({ zurueck = true } = {}) {
    if (!lauf) return;
    zaehler += 1;
    const { vorher } = lauf;
    lauf = null;
    zeigen.abbrechen();
    atlas.quizUeberblick(false);
    atlas.setzeTippZiel(vorher.tipp);
    atlas.viewer.zeigeMarkierung();
    waehleRoh(null, { karte: false });
    ui.tastKarte.verberge();
    atlas.huellenRuhen("werbinich", false);
    atlas.viewer.holeAlleZurueck();
    for (const [ebene, an] of Object.entries(vorher.ebenen)) if (atlas.ebenenAn()[ebene] !== an) atlas.zeigeEbene(ebene, an);
    if (vorher.huellen && !atlas.huellenAn()) atlas.zeigeHuellen(true); // gingen mit den Bändern aus
    if (vorher.haut) atlas.tasten.setzeHaut(true);
    for (const id of vorher.weg) atlas.viewer.nimmWeg(id);
    if (!zurueck) return void atlas.karteKehrtZurueck(false);
    if (vorher.region !== "alle") atlas.setzeRegion(vorher.region);
    if (vorher.breite === fenster.innerWidth) atlas.viewer.setzeKameraZustand(vorher.kamera);
    atlas.karteKehrtZurueck();
  }

  // Wer von außen etwas wählt (Suche, Liste), beendet das Spiel; die Karte gehört dann der Auswahl.
  atlas.waehle = (id, optionen = {}) => {
    if (lauf && id && optionen.karte !== false) beende({ zurueck: false });
    return waehleRoh(id, optionen);
  };
  dokument.getElementById("quiz-an")?.addEventListener("change", (e) => e.target.checked && beende({ zurueck: false }));

  const kapitel = () => kapitelWerBinIch(vorrat());
  return {
    vorrat,
    kapitel,
    starte,
    uebeKapitel: (id) => starte(id === "werbinich|alle" ? {} : { aus: kapitel().find((k) => k.id === id)?.schluessel ?? [], ohneRegion: true }),
    beende,
    aktiv: () => lauf !== null,
    /** Der laufende Muskel mit seinen gezeigten Hinweisen (für Tests); null außerhalb. */
    aktuell: () => lauf?.spiel?.aktuell() ?? null,
  };
}
