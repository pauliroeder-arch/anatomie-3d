// Übung „Bewegungskette“: Bewegung ansehen → Hauptmuskel antippen → Nerv wählen → Ansatz am Knochen zeigen. Logik in kette.js,
// Karte in uebungsbuehne.js, Tippen in zeigen.js, Knochen und Fläche in ansatzuebung.js.
import { kartenText } from "./ansaetze.js";
import { gelenkName, schluesselNachRolle } from "./bewegung.js";
import { ansatzVon, kettenTitel, nervFrage, nervVon, rechts, rolleBei, vorratAus, waehleKetten } from "./kette.js";
import { schluessel } from "./pruefen.js";
import { erstelleBuehne } from "./uebungsbuehne.js";
import { nameMitFugen } from "./wortfugen.js";
import { UMFELD, erstelleZeigen } from "./zeigen.js";

const EBENEN = { knochen: true, muskeln: true, baender: false, nerven: false, organe: false };
const URTEIL = { mit: "hilft mit. Gesucht ist ein Hauptmuskel.", gegen: "macht das Gegenteil.", fremd: "macht diese Bewegung nicht." };
const LANG = 40; // Zeichen: ab hier wird ein Name in halber Breite zu hoch
const STIL = `
.karte[data-tast^="kette"] { display: flex; flex-direction: column; overflow: hidden auto; overscroll-behavior: contain; max-height: min(50svh, 27rem); }
.karte[data-tast^="kette"] > * { flex: none; }
.karte[data-tast^="kette"] .schliessen { grid-row: 1 / span 2; grid-column: 2; }
.karte[data-tast^="kette"] .tast-runde { grid-column: 1; margin: 2px 0 0; }
.karte[data-tast="kette-wahl"] { max-height: min(62svh, 30rem); }
.kette-glieder { display: grid; gap: var(--a2); margin: var(--a3) 0 0; padding: 0; list-style: none; font-size: var(--s-text); line-height: 1.35; }
.kette-glieder li { display: grid; grid-template-columns: 3.9rem minmax(0, 1fr) 20px; gap: 0 var(--a2); align-items: baseline; }
.kette-glieder b { color: var(--leise); font-weight: 600; }
.kette-glieder span { overflow-wrap: break-word; }
.kette-glieder i { font-style: normal; font-weight: 700; text-align: right; }
.kette-glieder li[data-richtig="ja"] i { color: var(--richtig); }
.kette-glieder li[data-richtig="nein"] i { color: var(--falsch); }
.kette-wahl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--a2); margin-top: var(--a3); }
.kette-wahl[data-lang] { grid-template-columns: minmax(0, 1fr); }
.kette-wahl button { min-height: 48px; overflow-wrap: normal; hyphens: manual; padding: var(--a2) var(--a3); text-align: left; white-space: normal; border-radius: 18px; font: 500 var(--s-text)/1.25 var(--ui); }
.kette-wahl .fuge::after { content: "\\AD"; }
.kette-wahl .kette-weiss { grid-column: 1 / -1; justify-self: start; min-height: 44px; border-radius: 999px; padding-inline: var(--a4); }
.kette-meldung { min-height: 1.3em; margin: var(--a2) 0 0; color: var(--leise); font-size: var(--s-text); line-height: 1.3; }
.kette-meldung:empty { min-height: 0; margin: 0; }
@media (max-width: 359px) { .kette-wahl { grid-template-columns: minmax(0, 1fr); } .kette-wahl button { min-height: 44px; } }
@media (min-width: 900px) and (min-height: 501px) { .karte[data-tast^="kette"] { max-height: none; flex: 0 1 auto; } }
@media (orientation: landscape) and (max-height: 500px) {
  .karte[data-tast^="kette"] { max-height: none; padding: var(--a2) var(--a4); }
  .karte[data-tast^="kette"] h2 { font-size: var(--s-gross); }
  .karte[data-tast^="kette"] .tast-frage { margin-top: var(--a1); font-size: var(--s-gross); line-height: 1.25; }
  .kette-glieder { margin-top: var(--a2); gap: var(--a1); font-size: var(--s-text); }
  .kette-wahl, .kette-wahl[data-lang] { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--a1); margin-top: var(--a2); }
  .kette-wahl button { min-height: 44px; padding: var(--a1) var(--a3); font-size: var(--s-text); }
}`;

/** `atlas` wie in main.js, `ui` = baueOberflaeche. */
export function erstelleKettenUebung({ atlas, ui, fortschritt, dokument = document, fenster = window, zufall = Math.random }) {
  let lauf = null; // { ketten, i, glieder, gewusst, aus, vorher }
  let kette = null; // { b, titel, schritt, muskel, id, zeilen, fehl, wahl }
  let alle = null;
  let nachId = null;
  let zeigen = null;
  let zeiger = null; // Versprechen auf den Knochenzeiger; ergibt null, wenn die Flächen nicht laden
  let amKnochen = null; // der Zeiger, solange er das Modell verstellt
  let zuletzt = [];
  let zaehler = 0; // verwirft überholte Starts und Schritte
  const waehleRoh = atlas.waehle;
  const vorrat = () => (atlas.daten && atlas.bewegung?.liste().length ? (alle ??= vorratAus(atlas.bewegung.liste(), atlas.daten.strukturen)) : []);

  if (!dokument.getElementById("kette-stil")) {
    const stil = dokument.createElement("style");
    stil.id = "kette-stil";
    stil.textContent = STIL;
    dokument.head.append(stil);
  }
  const buehne = erstelleBuehne({ atlas, ui, name: "kette", vorsilbe: "kette", beende: () => beende(), dokument, fenster });
  const { neu, knopf, reihe, zeigeKarte } = buehne;
  const kopf = () => buehne.kopf(kette.titel, lauf.ketten.length > 1 ? `Kette ${lauf.i + 1} von ${lauf.ketten.length}` : "");

  // ---------- Karte ----------
  /** Die gelösten Glieder: „Muskel  M. soleus  ✓“. Das Zeichen sagt es auch ohne Farbe. */
  function glieder() {
    if (!kette.zeilen.length) return [];
    const ul = neu("ul", "kette-glieder");
    ul.setAttribute("aria-label", "Bisher");
    for (const z of kette.zeilen) {
      const li = neu("li");
      const zeichen = neu("i", "", z.richtig === null ? "" : z.richtig ? "✓" : "✕");
      zeichen.setAttribute("aria-hidden", "true");
      li.append(neu("b", "", z.titel), neu("span", "", z.text), zeichen);
      if (z.richtig !== null) {
        li.dataset.richtig = z.richtig ? "ja" : "nein";
        li.append(neu("span", "nur-vorlesen", z.richtig ? "gewusst" : "nicht gewusst"));
      }
      ul.append(li);
    }
    return [ul];
  }
  /** Ein Glied ist beantwortet. `richtig` null: nur gezeigt, nicht gefragt. */
  function haengeAn(titel, text, richtig) {
    kette.zeilen.push({ titel, text, richtig });
    if (richtig === null) return;
    lauf.glieder += 1;
    if (richtig) lauf.gewusst += 1;
    fortschritt.meldeAntwort?.({ kapitel: `kette|${gelenkName(kette.b)}`, richtig });
  }
  function meldung(text = "") {
    const m = neu("p", "kette-meldung", text);
    m.setAttribute("role", "status");
    return m;
  }

  // ---------- 1. Muskel ----------
  function stelleKette() {
    const { b, voll } = lauf.ketten[lauf.i];
    raeumeKnochen();
    zeigen.abbrechen();
    waehleRoh(null, { karte: false });
    atlas.viewer.zeigeMarkierung();
    const k = (kette = { b, titel: kettenTitel(b), schritt: "muskel", muskel: null, id: null, zeilen: [], fehl: 0, wahl: null });
    const status = meldung();
    const weiss = () => {
      const s = voll[Math.floor(zufall() * voll.length)];
      muskelDa(s.id, false);
    };
    zeigeKarte("frage", [kopf(), neu("p", "tast-frage", "Welcher Hauptmuskel macht das? Tippe ihn an."), status, reihe("tast-aktionen", knopf("Weiß ich nicht", weiss))]);
    atlas.bewegung.zeigeAchse(b.id, { leuchten: false });
    let getroffen = null;
    zeigen.zeigeAuf({
      ziele: schluesselNachRolle(b, (id) => (nachId.get(id) ? schluessel(nachId.get(id)) : null)).agonist,
      beiTreffer: ({ id }) => (getroffen = id),
      beiFehl: ({ key, id }) => {
        if (kette !== k || k.schritt !== "muskel") return;
        const s = nachId.get(id);
        const rolle = s?.typ === "muskel" ? rolleBei(b, key, nachId) : null;
        if (rolle === "mit") atlas.viewer.zeigeMarkierung(); // keine Warnfarbe: Er macht ja mit
        else if (rolle) k.fehl += 1;
        status.textContent = rolle ? `${s.latein} ${URTEIL[rolle]}` : `${s?.latein ?? "Das"} ist kein Muskel.`;
      },
      beiFertig: ({ richtig }) => richtig && kette === k && k.schritt === "muskel" && muskelDa(getroffen, k.fehl === 0),
    });
  }

  function muskelDa(id, gewusst) {
    if (kette.schritt !== "muskel") return;
    zeigen.abbrechen();
    atlas.setzeTippZiel(() => {}); // bis zum Ansatz ist nichts anzutippen
    atlas.bewegung.verbergeAchse();
    kette.muskel = rechts(id, nachId);
    kette.id = id;
    haengeAn("Muskel", kette.muskel.latein, gewusst);
    stelleNerv();
    if (kette.schritt === "nerv") leuchte(); // nach der Karte: Die Kamera weiß dann, wie viel Platz über ihr bleibt
  }
  function leuchte() {
    if (!atlas.viewer.objekte.has(kette.id)) return;
    waehleRoh(kette.id, { karte: false, fliegen: true, schild: false, glimm: true, umfeld: UMFELD });
    atlas.viewer.zeigeMarkierung({ eis: [kette.id] });
  }

  // ---------- 2. Nerv ----------
  function stelleNerv() {
    const f = nervFrage(kette.muskel, atlas.daten.strukturen, zufall);
    if (!f) { // nur Fließtext auf der Karte: nicht gefragt
      if (nervVon(kette.muskel)) haengeAn("Nerv", nervVon(kette.muskel), null);
      return void stelleAnsatz("");
    }
    kette.schritt = "nerv";
    kette.wahl = f;
    const antworte = (text) => {
      if (kette?.wahl !== f || kette.schritt !== "nerv") return;
      kette.schritt = "zwischen";
      const richtig = text === f.richtig;
      haengeAn("Nerv", f.richtig, richtig);
      stelleAnsatz(richtig || !text ? "" : `Nicht ${text}.`, richtig ? "Genau." : `Nerv: ${f.richtig}.`);
    };
    const antwort = (text) => {
      const k = knopf("", () => antworte(text));
      k.append(...nameMitFugen(dokument, text));
      k.setAttribute("aria-label", text); // ohne die weichen Trennstriche
      return k;
    };
    const wahl = reihe("kette-wahl", ...f.wahl.map(antwort), knopf("Weiß ich nicht", () => antworte(null), "kette-weiss"));
    if (f.wahl.some((text) => text.length > LANG)) wahl.dataset.lang = ""; // untereinander statt in schmalen Türmen
    zeigeKarte("wahl", [kopf(), ...glieder(), neu("p", "tast-frage", "Welcher Nerv versorgt ihn?"), wahl]);
  }

  // ---------- 3. Ansatz ----------
  /** `vorab`: was am Nerv falsch war; `gesagt`: das Urteil für die Vorlesehilfe (zu sehen ist es am Haken). */
  async function stelleAnsatz(vorab, gesagt = "") {
    const k = kette;
    const mein = zaehler;
    const eintrag = ansatzVon(k.muskel);
    k.schritt = "ansatz";
    if (eintrag) {
      const z = await zeiger;
      if (mein !== zaehler || kette !== k) return;
      if (z) {
        const status = meldung(vorab);
        amKnochen = z;
        waehleRoh(null, { karte: false });
        atlas.viewer.zeigeMarkierung();
        const loese = (tipp) => {
          if (kette !== k || k.schritt !== "ansatz") return;
          const { urteil, statt, fliegHin } = z.loese(eintrag, tipp);
          haengeAn("Ansatz", kartenText(k.muskel, "a"), Boolean(tipp) && urteil.richtig);
          zeigeFertig([tipp ? `${urteil.text}.` : "", statt].filter(Boolean).join(" "));
          fliegHin();
        };
        zeigeKarte("frage", [
          kopf(), ...glieder(), ...(gesagt ? [buehne.ansage(gesagt)] : []), neu("p", "tast-frage", "Wo setzt er an? Tippe auf den Knochen."), status,
          reihe("tast-aktionen", knopf("Weiß ich nicht", () => loese(null))),
        ]);
        z.frage(eintrag, { beiTipp: loese, beiDaneben: () => (status.textContent = "Daneben. Tippe auf einen Knochen.") });
        return;
      }
    }
    const text = kartenText(k.muskel, "a"); // ohne geprüfte Fläche: nur gezeigt, nicht gefragt
    if (text) haengeAn("Ansatz", text, null);
    zeigeFertig(vorab);
  }

  // ---------- Kette und Runde fertig ----------
  function zeigeFertig(satz) {
    kette.schritt = "fertig";
    const weiter = lauf.i + 1 < lauf.ketten.length;
    zeigeKarte("ergebnis", [
      kopf(), ...glieder(), ...(satz ? [neu("p", "kette-meldung", satz), buehne.ansage(satz)] : []),
      reihe("tast-aktionen", knopf(weiter ? "Nächste Kette" : "Fertig", () => (weiter ? ((lauf.i += 1), stelleKette()) : abschluss()), "tast-haupt")),
    ], ".tast-haupt");
  }
  function abschluss() {
    const { gewusst, glieder: gefragt, aus } = lauf;
    raeumeKnochen();
    waehleRoh(null, { karte: false });
    atlas.viewer.zeigeMarkierung();
    zeigeKarte("ergebnis", [
      buehne.kopf("Runde geschafft"), neu("p", "tast-frage", `${gewusst} von ${gefragt} Gliedern gewusst`),
      reihe("tast-aktionen", knopf("Noch eine Runde", () => starte({ aus }), "tast-haupt"), knopf("Schließen", () => beende())),
    ]);
  }

  // ---------- Starten und Beenden ----------
  function raeumeKnochen() {
    amKnochen?.raeumeAuf();
    amKnochen = null;
  }
  /** Eine Runde aus allen Bewegungen oder denen aus `aus` (Kennungen). */
  async function starte({ aus = null } = {}) {
    if (!atlas.viewer) return false;
    const ketten = waehleKetten(vorrat().filter((e) => !aus || aus.includes(e.b.id)), { zuletzt, zufall });
    if (!ketten.length) return false;
    const mein = ++zaehler;
    raeumeKnochen();
    const vorher = lauf?.vorher ?? buehne.raeumeFrei(); // „Noch eine Runde“: Was vorher war, bleibt für das Ende gemerkt
    lauf = { ketten, i: 0, glieder: 0, gewusst: 0, aus, vorher };
    kette = null;
    zuletzt = ketten.map((e) => e.b.id);
    atlas.setzeTippZiel(() => {});
    nachId ??= new Map(atlas.daten.strukturen.map((s) => [s.id, s]));
    zeigen ??= erstelleZeigen({ atlas, nachId, idsVon: (key) => atlas.daten.strukturen.filter((s) => schluessel(s) === key).map((s) => s.id) });
    zeiger ??= atlas.ansatzuebung.ladeZeiger().catch((fehler) => {
      console.error("Ansatzflächen nicht geladen:", fehler);
      zeiger = null; // beim nächsten Start noch einmal versuchen
      return null;
    });
    zeigeKarte("laedt", [buehne.kopf("Bewegungskette"), neu("p", "kette-meldung", "Einen Moment …")]);
    if (!(await buehne.stelleEbenen(EBENEN, () => mein === zaehler))) return false;
    stelleKette();
    return true;
  }

  function beende({ zurueck = true } = {}) {
    if (!lauf) return;
    zaehler += 1;
    const { vorher } = lauf;
    lauf = null;
    kette = null;
    zeigen.abbrechen();
    atlas.bewegung.verbergeAchse();
    raeumeKnochen();
    waehleRoh(null, { karte: false });
    buehne.stelleHer(vorher, zurueck);
  }

  // Wer von außen etwas wählt (Suche, Liste), beendet die Übung; die Karte gehört dann der Auswahl.
  atlas.waehle = (id, optionen = {}) => {
    if (lauf && id && optionen.karte !== false) beende({ zurueck: false });
    return waehleRoh(id, optionen);
  };
  atlas.beiQuiz((an) => an && beende({ zurueck: false }));

  return {
    vorrat,
    starte,
    beende,
    aktiv: () => lauf !== null,
    /** Die laufende Kette (für Tests); null außerhalb. */
    kette: () => kette,
  };
}
