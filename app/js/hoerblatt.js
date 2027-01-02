// „Hör-Runde“: Die App liest eine Frage vor, lässt Zeit zum lauten Antworten, liest die Antwort vor und macht von selbst weiter.
// Fragen und Texte in hoerrunde.js, Karte in uebungsbuehne.js. Gesprochen wird die Aufnahme (stimme.js); gibt es keine oder fehlt das Netz,
// liest die Stimme des Geräts. Die erste Ansage kommt ohne Umweg aus dem Tipp: iPhones sprechen sonst nicht.
import { waehleStimme } from "./aussprache.js";
import { kapitelId } from "./heute.js";
import { DENKZEIT, NACHKLANG, RUNDE, endeText, erstelleRunde, vorratAus, waehleFragen } from "./hoerrunde.js";
import { erstelleStimme } from "./stimme.js";
import { erstelleBuehne } from "./uebungsbuehne.js";
import { UMFELD } from "./zeigen.js";

const STUMM_NACH = 1500; // ms: Safari meldet das Ende einer Ansage nicht immer; spricht dann niemand mehr, geht es weiter
const LAENGSTENS = 45_000; // ms je Ansage
const STIL = `
.karte[data-tast^="hoer"] { display: flex; flex-direction: column; overflow: hidden; max-height: min(54svh, 28rem); }
.karte[data-tast^="hoer"] > * { flex: none; }
.karte[data-tast^="hoer"] .schliessen { grid-row: 1 / span 2; grid-column: 2; }
.karte[data-tast^="hoer"] .tast-runde { grid-column: 1; margin: 2px 0 0; font-variant-numeric: tabular-nums; }
.karte[data-tast^="hoer"] > .hoer-rolle { flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.hoer-antwort { margin: var(--a2) 0 0; font-size: var(--s-gross); line-height: 1.4; }
.hoer-lage { min-height: 1.4em; margin: var(--a3) 0 0; color: var(--leise); font-size: var(--s-text); line-height: 1.4; }
.hoer-zeit { height: 4px; margin-top: var(--a2); border-radius: 2px; background: var(--glas-hell); overflow: hidden; }
.hoer-zeit i { display: block; height: 100%; border-radius: 2px; background: var(--an-grund); transform: scaleX(0); transform-origin: left; }
.hoer-knoepfe { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--a2); margin-top: var(--a3); }
.hoer-knoepfe button { min-height: 60px; padding-inline: var(--a2); font-size: var(--s-gross); }
.hoer-knoepfe .hoer-pause { min-height: 48px; font-size: var(--s-text); grid-column: 1 / -1; }
.hoer-knoepfe[data-art="frage"] .hoer-pause { min-height: 60px; font-size: var(--s-gross); grid-column: auto; }
.hoer-knoepfe[data-art="pause"] .tast-haupt { grid-column: 1 / -1; }
@media (min-width: 900px) and (min-height: 501px) { .karte[data-tast^="hoer"] { max-height: none; flex: 0 1 auto; } }
@media (orientation: landscape) and (max-height: 500px) {
  .karte[data-tast^="hoer"] { max-height: calc(100svh - var(--sicher-oben) - var(--sicher-unten) - 24px); padding: var(--a2) var(--a4); }
  .karte[data-tast^="hoer"] h2 { font-size: var(--s-titel3); }
  .karte[data-tast^="hoer"] .tast-frage { margin-top: var(--a1); font-size: var(--s-gross); line-height: 1.25; }
  .hoer-antwort { margin-top: var(--a1); font-size: var(--s-text); line-height: 1.35; }
  .hoer-lage { margin-top: var(--a1); }
  .hoer-lage:empty { min-height: 0; margin: 0; }
  .hoer-knoepfe { margin-top: var(--a2); gap: var(--a2); }
  .hoer-knoepfe[data-art="frage"] { grid-template-columns: auto minmax(0, 1fr); }
  .hoer-knoepfe[data-art="antwort"] { grid-template-columns: minmax(44px, 1fr) auto auto; }
  .hoer-knoepfe button, .hoer-knoepfe .hoer-pause, .hoer-knoepfe[data-art="frage"] .hoer-pause { min-height: 46px; font-size: var(--s-text); grid-column: auto; }
  .hoer-knoepfe[data-art="antwort"] button { padding-inline: var(--a2); }
}`;

/** `atlas` wie in main.js, `ui` = baueOberflaeche. */
export function erstelleHoerRunde({ atlas, ui, fortschritt, dokument = document, fenster = window, zufall = Math.random }) {
  let lauf = null; // { runde, vorher, art: "frage" | "antwort" | "ende", ruht, teile }
  let alle = null;
  let zuletzt = [];
  let zaehler = 0; // verwirft überholte Starts
  let ansage = null; // bleibt referenziert, sonst verliert Safari ihr `end`
  let uhr = 0;
  let wache = 0;
  let sperre = null; // Bildschirm bleibt an
  const waehleRoh = atlas.waehle;
  const aufnahme = erstelleStimme({ fenster });
  const synthese = () => fenster.speechSynthesis ?? null;
  const vorrat = () => (atlas.daten ? (alle ??= vorratAus(atlas.daten.strukturen)) : []);
  function stimme() {
    try {
      return typeof fenster.SpeechSynthesisUtterance === "function" ? waehleStimme(synthese()?.getVoices?.()) : null;
    } catch {
      return null;
    }
  }

  if (!dokument.getElementById("hoer-stil")) {
    const stil = dokument.createElement("style");
    stil.id = "hoer-stil";
    stil.textContent = STIL;
    dokument.head.append(stil);
  }
  const buehne = erstelleBuehne({ atlas, ui, name: "hoeren", vorsilbe: "hoer", beende: () => beende(), dokument, fenster });
  const { neu, knopf } = buehne;

  // ---------- Stimme und Zeit ----------
  function still() {
    aufnahme.halte();
    fenster.clearTimeout(uhr);
    fenster.clearInterval(wache);
    const lief = ansage;
    ansage = null; // vor `cancel`: Dessen `end` und `error` gelten dann nicht mehr
    if (!lief) return;
    try {
      synthese().cancel();
    } catch {
      /* dann läuft der Satz eben aus */
    }
  }
  const TIPP_NOETIG = "Tippe auf „Weiter“, dann liest die App vor.";
  const GERAET_TIPP = "Die Aufnahme lädt nicht. Tippe auf „Weiter“, dann liest die Stimme deines Geräts vor.";
  let gesprochen = false; // hat das Gerät schon einmal hörbar gesprochen?
  function sage(text, danach) {
    still();
    if (!aufnahme.hat(text)) return sageGeraet(text, danach);
    const lage = (was) => () => void (lauf.teile.lage.textContent = was);
    aufnahme.spiele(text, {
      laedt: lage("Die Stimme lädt …"),
      beginnt: lage(""),
      fertig: danach,
      gesperrt: () => halte(TIPP_NOETIG),
      angehalten: () => halte("Angehalten."),
      fehlt: () => sageGeraet(text, danach),
    });
  }
  function sageGeraet(text, danach) {
    const mit = stimme();
    if (!mit) return halte(aufnahme.da() ? "Die Aufnahme lädt nicht. Prüfe dein Netz." : "Keine deutsche Stimme gefunden.");
    const satz = new fenster.SpeechSynthesisUtterance(text);
    satz.voice = mit;
    satz.lang = mit.lang.replace("_", "-");
    satz.rate = 0.95;
    const fertig = () => {
      if (ansage !== satz) return;
      ansage = null;
      fenster.clearInterval(wache);
      danach();
    };
    satz.onstart = () => (gesprochen = true);
    satz.onend = fertig;
    satz.onerror = (e) => (e?.error === "not-allowed" && ansage === satz ? halte(TIPP_NOETIG) : fertig());
    ansage = satz;
    const seit = Date.now();
    wache = fenster.setInterval(() => {
      const s = synthese();
      const lange = Date.now() - seit;
      if (ansage === satz && s.speaking) gesprochen = true; // manche Stimmen melden ihren Anfang nicht
      if (ansage !== satz || !((lange > STUMM_NACH && !s.speaking && !s.pending) || lange > LAENGSTENS)) return;
      still(); // auch abbrechen: Hinter einer hängenden Ansage käme die nächste nie dran
      // Das iPhone verschluckt die erste Ansage, wenn sie nicht aus einem Tipp kommt, sondern erst nach einem Ladefehler
      if (!gesprochen && aufnahme.da()) return halte(GERAET_TIPP);
      danach();
    }, 500);
    try {
      synthese().speak(satz);
    } catch {
      fertig();
    }
  }
  function warte(ms, danach) {
    fenster.clearTimeout(uhr);
    uhr = fenster.setTimeout(danach, ms);
  }
  /** Bildschirm an lassen, solange die Runde läuft; ältere Geräte können das nicht. */
  async function haltWach() {
    if (!lauf || sperre || dokument.visibilityState !== "visible") return;
    try {
      const neue = await fenster.navigator.wakeLock?.request("screen");
      if (!neue) return;
      if (!lauf || sperre) return void neue.release();
      sperre = neue;
      neue.addEventListener?.("release", () => sperre === neue && (sperre = null));
    } catch {
      /* dann geht der Bildschirm wie sonst aus */
    }
  }
  function lassSchlafen() {
    const alte = sperre;
    sperre = null;
    alte?.release?.().catch?.(() => {});
  }
  dokument.addEventListener("visibilitychange", () => {
    if (dokument.visibilityState === "hidden" && lauf && !lauf.ruht) halte("Angehalten, weil die App nicht zu sehen war."); // sonst liefen Fragen ungehört durch
    void haltWach();
  });

  // ---------- Modell ----------
  function zeigeMuskel(struktur) {
    atlas.quizUeberblick(false);
    if (!struktur) {
      waehleRoh(null, { karte: false });
      atlas.viewer.zeigeMarkierung();
      return atlas.quizUeberblick(true, { knoepfe: false }); // immer die ganze Figur: Der Blick verrät nichts
    }
    if (!atlas.viewer.objekte.has(struktur.id)) return; // Muskeln laden noch
    waehleRoh(struktur.id, { karte: false, fliegen: true, schild: false, glimm: true, umfeld: UMFELD });
    atlas.viewer.zeigeMarkierung({ eis: [struktur.id] });
  }

  // ---------- Ablauf ----------
  function zeichne(lage = "") {
    const { teile: t, art, ruht, runde } = lauf;
    const { nr, von } = runde.stand();
    const f = runde.frage();
    t.stand.textContent = `Frage ${nr} von ${von}`;
    t.frage.textContent = f.frage;
    t.antwort.hidden = art !== "antwort";
    t.antwort.textContent = art === "antwort" ? f.karte : "";
    t.lage.textContent = lage;
    const hatte = t.knoepfe.contains(dokument.activeElement);
    t.knoepfe.dataset.art = ruht ? "pause" : art;
    t.knoepfe.replaceChildren(...(ruht ? [t.weiter] : art === "frage" ? [t.zeigen, t.pause] : [t.sass, t.nochmal, t.pause]));
    if (hatte) t.knoepfe.firstChild.focus({ preventScroll: true });
    laufband(0);
  }
  /** Der Strich füllt sich in `ms`; 0 leert ihn. */
  function laufband(ms) {
    const { band } = lauf.teile;
    for (const a of band.getAnimations?.() ?? []) a.cancel();
    if (ms) band.animate?.([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: ms, fill: "forwards" });
  }
  function frage() {
    lauf.art = "frage";
    zeichne();
    zeigeMuskel(null);
    const f = lauf.runde.frage();
    sage(f.frage, () => {
      lauf.teile.lage.textContent = "Antworte laut.";
      laufband(DENKZEIT);
      warte(DENKZEIT, antwort);
    });
    for (const text of [f.antwort, lauf.runde.naechste()?.frage]) aufnahme.bereite(text);
  }
  function antwort() {
    lauf.art = "antwort";
    zeichne();
    const f = lauf.runde.frage();
    zeigeMuskel(f.struktur);
    sage(f.antwort, () => {
      laufband(NACHKLANG);
      warte(NACHKLANG, () => werte(null));
    });
  }
  function werte(gewusst) {
    if (lauf?.art !== "antwort") return;
    still();
    const f = lauf.runde.frage();
    if (lauf.runde.werte(gewusst)) fortschritt.meldeAntwort?.({ kapitel: kapitelId(f.struktur), richtig: gewusst });
    if (lauf.runde.frage()) frage();
    else zeigeEnde();
  }
  function halte(grund = "") {
    if (!lauf || lauf.art === "ende") return;
    still();
    lauf.ruht = true;
    zeichne(grund);
  }
  function weiter() {
    if (!lauf?.ruht) return;
    lauf.ruht = false;
    (lauf.art === "antwort" ? antwort : frage)();
  }

  function zeigeSpiel() {
    const kopf = buehne.kopf("Hör-Runde", " ");
    const zeit = neu("div", "hoer-zeit");
    zeit.setAttribute("aria-hidden", "true");
    const t = (lauf.teile = {
      stand: kopf.querySelector(".tast-runde"),
      frage: neu("p", "tast-frage"),
      antwort: neu("p", "hoer-antwort"),
      lage: neu("p", "hoer-lage"),
      band: zeit.appendChild(neu("i")),
      knoepfe: neu("div", "hoer-knoepfe"),
      zeigen: knopf("Antwort hören", antwort, "tast-haupt"),
      sass: knopf("Saß", () => werte(true), "tast-haupt"),
      nochmal: knopf("Nochmal", () => werte(false)),
      pause: knopf("Pause", () => halte(), "hoer-pause"),
      weiter: knopf("Weiter", weiter, "tast-haupt"),
    });
    t.lage.setAttribute("role", "status");
    const rolle = neu("div", "hoer-rolle");
    rolle.append(t.frage, t.antwort);
    buehne.zeigeKarte("spiel", [kopf, rolle, t.lage, zeit, t.knoepfe]);
  }
  function zeigeEnde() {
    lauf.art = "ende";
    lassSchlafen();
    zeigeMuskel(null);
    const { von, sassen, bewertet } = lauf.runde.stand();
    const text = endeText({ von, sassen, bewertet });
    buehne.zeigeKarte("ende", [buehne.kopf("Runde fertig"), neu("p", "tast-frage", text), buehne.reihe("tast-aktionen", knopf("Weitere 10", () => starte({ aus: lauf.aus }), "tast-haupt"))]);
    sage(`Runde fertig. ${text}.`, () => {});
  }

  // ---------- Starten und Beenden ----------
  /** Vorlesen geht mit den Aufnahmen oder einer deutschen Stimme des Geräts; sonst gibt es die Kachel nicht. */
  const moeglich = () => aufnahme.da() || Boolean(stimme());
  /** `aus`: Schlüssel, aus denen gefragt wird (Lernauswahl), sonst alles. */
  async function starte({ aus = null } = {}) {
    const topf = aus ? vorrat().filter((e) => aus.includes(e.schluessel)) : vorrat();
    if (!atlas.viewer || !topf.length || !moeglich()) return false;
    const mein = ++zaehler;
    still();
    const vorher = lauf?.vorher ?? buehne.raeumeFrei(); // nächste Runde: Was vorher war, bleibt für das Ende gemerkt
    const fragen = waehleFragen(topf, { zuletzt, zufall, anzahl: RUNDE });
    zuletzt = fragen.map((f) => f.schluessel);
    lauf = { runde: erstelleRunde(fragen), vorher, aus, art: "frage", ruht: false, teile: null };
    atlas.setzeTippZiel(() => {}); // Tippen ins Modell stört nicht, etwa in der Tasche
    zeigeSpiel();
    frage(); // sofort, noch im Tipp
    void haltWach();
    await buehne.stelleEbenen({ knochen: true, muskeln: true }, () => mein === zaehler);
    if (mein === zaehler && lauf?.art === "antwort") zeigeMuskel(lauf.runde.frage().struktur); // Antwort kam vor dem Modell
    return mein === zaehler;
  }

  function beende({ zurueck = true } = {}) {
    if (!lauf) return;
    zaehler += 1;
    still();
    lassSchlafen();
    const { vorher } = lauf;
    lauf = null;
    atlas.quizUeberblick(false);
    waehleRoh(null, { karte: false });
    buehne.stelleHer(vorher, zurueck);
  }

  // Wer von außen etwas wählt (Suche, Liste), beendet die Runde; die Karte gehört dann der Auswahl.
  atlas.waehle = (id, optionen = {}) => {
    if (lauf && id && optionen.karte !== false) beende({ zurueck: false });
    return waehleRoh(id, optionen);
  };
  atlas.beiQuiz((an) => an && beende({ zurueck: false }));

  return {
    starte,
    beende,
    vorrat,
    aktiv: () => lauf !== null,
    moeglich,
    /** Verzeichnis der Aufnahmen (stimme.js), sobald es geladen ist. */
    nimmAufnahmen: (verzeichnis) => aufnahme.nimm(verzeichnis),
    /** Die laufende Runde (für Tests); null außerhalb. */
    runde: () => lauf?.runde ?? null,
  };
}
