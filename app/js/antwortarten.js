// Antwortarten im Quiz: verbindet Schritte (Zeigen, Chips), Karteikarte und Freitext mit dem Atlas. Die Quiz-Steuerung ruft
// nur `stelle(...)`; hier wird gewählt, gemerkt und gezeigt. Ergebnisse gehen als `beiErgebnis(...)` zurück.
import { baueSchritte, ARTEN, VORGABE_ART } from "./schritte.js";
import { karteninhalt } from "./karteikarte.js";
import { baueArtWahl, zeigeKarteikarte, zeigeSchritte } from "./antwortblatt.js";
import { erstelleZeigen, UMFELD } from "./zeigen.js";
import { schluessel } from "./pruefen.js";
import { ART_NAME, mitFunktion } from "./quiz.js";
import { FALSCHER_NAME, FEHLTIPP } from "./verwechslungen.js";

const TIEF_ANTEIL = 0.08; // so wenige Sichtlinien dürfen das Ziel treffen, damit es als „in der Tiefe“ gilt
const SPEICHER_KEY = "lernatlas:antwortart";
const GUELTIG = new Set(ARTEN.map((a) => a.id));

/** Gemerkte Antwortart dieses Geräts; ohne (oder bei gesperrtem Speicher) die Vorgabe „Zeigen“. */
export function ladeArt(speicher) {
  try {
    const wert = speicher?.getItem(SPEICHER_KEY);
    return GUELTIG.has(wert) ? wert : VORGABE_ART;
  } catch {
    return VORGABE_ART;
  }
}

export function speichereArt(speicher, art) {
  try {
    speicher?.setItem(SPEICHER_KEY, art);
  } catch {
    /* Speicher gesperrt: die Wahl gilt dann nur bis zum Schließen */
  }
}

const sicherSpeicher = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `strukturen` alle Strukturen, `kontext` = bauePruefkontext, `idsVon`
 *  Schlüssel → IDs. `speicher` (localStorage) und `zufall` lassen sich in Tests ersetzen. */
export function erstelleAntwortarten({ atlas, ui, strukturen, kontext, idsVon, zufall = Math.random, speicher = sicherSpeicher(), dokument = document }) {
  let art = ladeArt(speicher);
  const zeigen = erstelleZeigen({ atlas, nachId: kontext.nachId, idsVon });
  let blatt = null; // das gerade offene Schritt- oder Karteiblatt
  let beantwortet = () => []; // Wertungen der Schritte, die im offenen Blatt schon beantwortet sind

  function abbrechen() {
    atlas.quizUeberblick?.(false);
    blatt?.stoppe?.();
    blatt = null;
    beantwortet = () => [];
    zeigen.abbrechen();
  }

  /** Knoten der Antwortart-Auswahl für das Freitext-Blatt (die anderen Blätter bauen ihn selbst). */
  function artKnoten(wahl) {
    const neu = (tag, klasse, text) => Object.assign(dokument.createElement(tag), { ...(klasse ? { className: klasse } : {}), ...(text !== undefined ? { textContent: text } : {}) });
    return baueArtWahl(neu, wahl);
  }

  /** Eine Frage in der gewählten Antwortart stellen. `opts`:
   *  struktur, fragenDaten, offen (Teile, die an der Karte offen sind), key, runde, nurFrei (Fokus-Zusatzfragen bleiben Freitext),
   *  zeigeStruktur() (Auswahl und Kamera auf die Struktur, wie bisher), beiErgebnis(ergebnis), beiSchliessen().
   *  `ergebnis` = { antworten, fragenDaten } (Freitext) | { wertungen, fragenDaten, note } (Zeigen, Chips) | { nurNote } (Karteikarte). */
  function stelle(opts, { menueOffen = false } = {}) {
    abbrechen();
    const { struktur, fragenDaten, runde, zeigeStruktur, nachBlatt = () => {}, nachAntwort = nachBlatt, beiErgebnis, beiSchliessen } = opts;
    let blattDa = false; // erst wenn das Blatt steht, ist der freie Bereich für den Fokus-Rahmen fest
    const waehleArt = (neu, { fokus = false } = {}) => {
      art = neu;
      speichereArt(speicher, art);
      stelle(opts, { menueOffen: fokus });
      if (fokus) dokument.querySelector(`#karte .art-knopf[data-art="${neu}"]`)?.focus({ preventScroll: true });
    };
    const wirksam = opts.nurFrei ? "frei" : art;
    const artWahl = { art: wirksam, beiWahl: waehleArt, offen: menueOffen };

    if (wirksam === "frei") {
      zeigeStruktur();
      const daten = mitFunktion(fragenDaten, opts.offen, struktur);
      ui.quizKarte.zeigeFrage(daten, {
        beiAufloesen: (antworten) => beiErgebnis({ antworten, fragenDaten: daten }),
        beiSchliessen,
        artWahl: opts.nurFrei ? null : artKnoten(artWahl),
      });
      return nachBlatt();
    }
    if (wirksam === "karte") return stelleKarte();

    // Im freien Üben ist die Struktur schon angetippt: „Zeigen“ hätte nichts zu suchen, der Name kommt dann als Chips.
    const schritte = baueSchritte({ art: wirksam === "zeigen" && runde ? "zeigen" : "chips", struktur, fragenDaten, strukturen, kontext, zufall });
    if (!schritte.length) return stelleKarte(); // nicht genug echte Ablenker: Karteikarte statt erfundener Antworten

    let gezeigt = false;
    const zeigeStrukturEinmal = () => {
      if (gezeigt) return;
      gezeigt = true;
      zeigeStruktur();
      if (blattDa) nachBlatt(); // später gezeigt (nach dem Zeigen-Schritt)
    };
    const zeigenErst = schritte[0].typ === "zeigen";
    if (zeigenErst) {
      atlas.waehle(null, { karte: false });
      atlas.quizZeige?.(null); // Zeigen-Fragen werden nie isoliert: es verriete die Antwort
    }
    else zeigeStrukturEinmal();
    const nameIndex = schritte.findIndex((s) => s.name === "name");
    const wertungenAus = (ergebnisse) =>
      schritte.flatMap((s, i) => (ergebnisse[i] ? [{ feld: s.name, antwort: ergebnisse[i].antwort, richtig: ergebnisse[i].richtig, hinweis: ergebnisse[i].hinweis ?? "", eingegeben: ergebnisse[i].eingegeben !== false }] : []));

    // Markiert ist, was wirklich erscheint: ohne Zeigen-Schritt (freies Üben, Punkte) sind es Chips, nicht „Zeigen“
    if (wirksam === "zeigen" && !schritte.some((s) => s.typ === "zeigen")) artWahl.art = "chips";

    blatt = null;
    const neuesBlatt = (element) =>
      zeigeSchritte(element, {
        untertitel: ART_NAME[fragenDaten.art] ?? "",
        schritte,
        artWahl,
        name: nameIndex >= 0 || fragenDaten.teile ? kontext.nachId.get(fragenDaten.id)?.latein ?? "" : "",
        nameBekannt: (ergebnisse) => nameIndex < 0 || Boolean(ergebnisse[nameIndex]),
        starteZeigen: (schritt, api) => {
          const steuer = zeigen.zeigeAuf({
            ziele: schritt.ziele,
            modus: schritt.modus,
            ebenen: schritt.ebenen,
            mindestens: schritt.mindestens,
            auch: schritt.auch,
            beiFehl: ({ key: getippt, name, hilfe }) => {
              if (schritt.name === "name" && getippt.split(":")[0] === struktur.typ) atlas.verwechslungen?.merke(schluessel(struktur), getippt, FEHLTIPP);
              api.fehltipp(name, hilfe);
            },
            beiAuswahl: ({ anzahl }) => api.auswahl(anzahl),
            beiFertig: (erg) => {
              atlas.quizUeberblick?.(false);
              api.fertig(erg);
              if (!erg.hilfe || schritt.modus !== "eine") return;
              // Das Blatt hat jetzt „Weiter“ statt der Knöpfe: das gezeigte Ziel noch einmal in den freien Teil darüber holen
              // (die Seite, die auch die Auflösung zeigt)
              const ids = [...schritt.ziele].flatMap((k) => idsVon(k) ?? []);
              const id = ids.includes(struktur.id) ? struktur.id : ids[0];
              if (id) atlas.waehle(id, { fliegen: true, karte: false, schild: true, glimm: true, umfeld: UMFELD });
            },
          });
          // Liegt das Ziel aus keiner Richtung frei, steht ein ruhiger Hinweis darunter (nennt das Ziel nicht).
          if (schritt.modus === "eine") {
            setTimeout(() => {
              if (!api.lebt()) return;
              const ids = [...schritt.ziele].flatMap((k) => idsVon(k) ?? []);
              if (atlas.viewer?.sichtAnteil && atlas.viewer.sichtAnteil(ids) < TIEF_ANTEIL) api.tiefenHinweis();
            }, 60);
          }
          return steuer;
        },
        beiSchritt: (i, ergebnisse) => {
          atlas.quizUeberblick?.(false);
          if (schritte[i].typ === "zeigen") {
            if (gezeigt || blattDa) { // auch das eben gezeigte Ziel loslassen: sein Gebiet verriete den nächsten Schritt
              gezeigt = false;
              atlas.waehle(null, { karte: false });
              atlas.quizZeige?.(null);
            }
            if (blattDa && !ergebnisse[i]) atlas.quizUeberblick?.(true);
          } else zeigeStrukturEinmal();
        },
        beiStand: (ergebnisse) => {
          beantwortet = () => wertungenAus(ergebnisse);
          opts.beiStand?.(ergebnisse.filter(Boolean).length / ergebnisse.length);
        },
        beiAntwort: () => gezeigt && nachAntwort(), // höheres Blatt: das Gefragte neu darüber zeigen
        beiFertig: (ergebnisse) => {
          zeigen.abbrechen();
          const richtig = ergebnisse.every((e) => e.richtig);
          const fehl = ergebnisse.some((e) => (e.fehl ?? 0) > 0);
          if (nameIndex >= 0) {
            const e = ergebnisse[nameIndex];
            if (e.richtig && !e.fehl) atlas.verwechslungen?.gewusst(schluessel(struktur));
            else if (!e.richtig) atlas.verwechslungen?.merke(schluessel(struktur), schritte[nameIndex].chips?.find((c) => !c.richtig && c.text === e.antwort)?.key, FALSCHER_NAME);
          }
          beiErgebnis({
            wertungen: wertungenAus(ergebnisse),
            fragenDaten: { ...fragenDaten, felder: schritte.map((s) => ({ name: s.name, titel: s.titel, loesung: s.loesung, pruefung: "auto" })) },
            // Richtig erst nach Fehltipps: eher „Schwer“ als „Gut“
            note: richtig && fehl ? "schwer" : null,
          });
        },
      });
    ui.quizKarte.zeigeEigene((element) => (blatt = neuesBlatt(element)), beiSchliessen);
    blattDa = true;
    if (gezeigt) nachBlatt();
    if (zeigenErst) atlas.quizUeberblick?.(true); // die Karte steht: jetzt ist der freie Teil der Bühne bekannt

    function stelleKarte() {
      zeigeStruktur();
      const inhalt = karteninhalt(struktur, atlas.daten?.quellen ?? {});
      ui.quizKarte.zeigeEigene((element) => {
        blatt = zeigeKarteikarte(element, { inhalt, artWahl: { ...artWahl, art: "karte" }, beiNote: (note) => beiErgebnis({ nurNote: note }), beiAufdecken: () => nachAntwort() });
      }, beiSchliessen);
      nachBlatt();
    }
  }

  return {
    art: () => art,
    setzeArt(neu) {
      if (!GUELTIG.has(neu)) return;
      art = neu;
      speichereArt(speicher, art);
    },
    stelle,
    abbrechen,
    /** Was an der offenen Frage schon beantwortet ist: [{ feld, richtig, … }]; [] vor der ersten Antwort. */
    beantwortet: () => beantwortet(),
    zeigen,
    /** Schlüssel einer Struktur (für Tests und die Steuerung). */
    schluesselVon: schluessel,
  };
}
