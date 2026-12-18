// Quiz-Steuerung: verbindet Atlas, Oberfläche und Quiz-Logik: freies Üben und die Abfrage-Runde zu 10.
import { EBENE_DER_ART, abfragbar, bauePruefkontext, frage, frageRichtig, vorrat, werte } from "./quiz.js";
import { schluessel } from "./pruefen.js";
import { vorgabe } from "./leitner.js";
import { kapitelId } from "./heute.js";
import { aktuelle, beantworte, fertig, neuerStapelGeordnet, standText } from "./stapel.js";

const NUR_SITZUNG = "Fortschritt wird nur bis zum Schließen gemerkt.";
const NUR_LOKAL = "Fortschritt bleibt in diesem Browser auf diesem Gerät.";
const START_ZEIT = 8000; // so lange wartet „Abfrage starten“ auf den gespeicherten Fortschritt
const START_ABBRUCH = "Der Speicher antwortet nicht. Die Abfrage wurde abgebrochen – versuche es gleich noch einmal.";
const ALLE_EBENEN = { knochen: true, baender: true, muskeln: true, nerven: true };

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `strukturen` = alle Strukturen der Inhalte, `fortschritt` =
 *  erstelleFortschritt(). `zufall` mischt die Stapel und wählt links oder rechts. */
export function erstelleQuiz({ atlas, ui, strukturen, fortschritt, zufall = Math.random, startZeit = START_ZEIT }) {
  const kontext = bauePruefkontext(strukturen);
  // Schlüssel → IDs (links und rechts) und alle Schlüssel aller abfragbaren Strukturen, unabhängig von den Ebenen.
  const alle = vorrat(strukturen, ALLE_EBENEN);
  const idsVon = new Map(alle.map((eintrag) => [eintrag.schluessel, eintrag.ids]));
  const alleSchluessel = alle.map((eintrag) => eintrag.schluessel);
  let an = false;
  let aktuell = null;
  // Schlüssel der Struktur, deren Frage im freien Üben gerade offen ist (noch nicht aufgelöst).
  let offenFrei = null;
  let runde = false;
  let startet = false; // Start wartet auf den Fortschritt
  // Runde nur für diese Schlüssel (Kapitel oder „fällig“, von der Lernzentrale „Heute“); null = alle offenen der eingeschalteten Ebenen.
  let runden = null;
  let stapel = null;
  // Zählt jede neue Frage (und jedes Ende): ein verspäteter Rückruf einer alten Frage tut nichts.
  let lauf = 0;
  // Einmalige Meldung in der Hinweiszeile der Leiste; verschwindet mit dem nächsten Start oder Quiz aus.
  let meldung = "";

  // Der Regions-Filter der Ansicht gilt auch für den Vorrat der Abfrage.
  const imVorrat = () => strukturen.filter((s) => atlas.regionErlaubt?.(s) ?? true);
  const gesamtText = () => {
    const eintraege = vorrat(imVorrat(), atlas.ebenenAn());
    if (!eintraege.length) return null;
    return `${fortschritt.anzahlVon(eintraege.map((e) => e.schluessel))} von ${eintraege.length} geschafft`;
  };

  /** Quiz-Leiste neu zeigen: Stand, Knöpfe und Hinweis. */
  function zeigeStand() {
    if (!an) return;
    const gesamt = gesamtText();
    let text;
    if (gesamt === null) text = "Schalte eine Ebene ein.";
    else if (stapel) text = `${standText(stapel)} · ${gesamt}`;
    else if (runde) text = `Alles geschafft · ${gesamt}`;
    else text = `Tippe eine Struktur an. · ${gesamt}`;
    const faellig = runde || gesamt === null ? 0 : fortschritt.faellige(vorrat(imVorrat(), atlas.ebenenAn()).map((e) => e.schluessel)).length;
    ui.zeigeQuizStand({ text, runde, faellig, laedt: startet, hinweis: meldung || (fortschritt.status() === "nur-sitzung" ? (fortschritt.lokal?.() ? NUR_LOKAL : NUR_SITZUNG) : "") });
  }
  // Der Hörer darf nie werfen: sonst bliebe das Laden des Fortschritts hängen.
  fortschritt.beiAenderung(() => {
    try {
      zeigeStand();
    } catch (fehler) {
      console.error("Quiz-Stand nicht gezeigt:", fehler);
    }
  });

  /** Ohne Quiz-Frage: Auswahl weg, Karte zu. */
  function zu() {
    aktuell = null;
    offenFrei = null;
    ui.quizKarte.verberge();
    atlas.waehle(null, { karte: false });
  }

  /** Wertung zeigen. `fertigMit(richtig, note)` (nur in der Runde) bekommt das Ergebnis, wenn die Person „Weiter“
   *  wählt; „Nochmal“ zählt wie falsch. Die Selbstbewertung ist vorbelegt (falsch → Nochmal, richtig → Gut), bis die
   *  Person selbst wählt. */
  function loeseAuf(struktur, fragenDaten, antworten, fertigMit) {
    let wertungen = werte(fragenDaten, antworten, struktur, kontext);
    let gewaehlt = null;
    const aktuelleNote = () => gewaehlt ?? vorgabe(frageRichtig(wertungen));
    // Stand der Karte vor dieser Frage: mehrfaches Umwählen rückt das Fach nur einmal vor.
    const key = schluessel(struktur);
    const ausgang = fortschritt.karte(key);
    const nr = lauf;
    // Freies Üben: die Antwort zählt beim Auflösen (offen = keine Wertung; nur ein klares „falsch“ ist ein Fehler).
    if (!fertigMit) fortschritt.meldeAntwort?.({ kapitel: kapitelId(struktur), richtig: frageRichtig(wertungen) === false ? false : true });
    // Jetzt darf das Namensschild erscheinen.
    atlas.waehle(struktur.id, { fliegen: false, karte: false, schild: true });
    let erstes = true; // nur das erste Zeigen gleitet auf, nicht das Neuzeichnen nach einer Wahl
    const zeichne = () => {
      const richtig = frageRichtig(wertungen);
      // In der Runde klappt „Karte zeigen“ die Karte in der Wertung auf (die Infokarte wäre eine Sackgasse).
      const knoepfe = [
        {
          text: "Karte zeigen",
          aktion: ({ karte } = {}) => {
            if (fertigMit) {
              if (karte) karte.open = true;
              return;
            }
            atlas.waehle(struktur.id, { fliegen: false, quiz: true });
          },
        },
      ];
      if (fertigMit) {
        knoepfe.push({
          text: "Weiter",
          gesperrt: richtig === null,
          aktion: () => {
            // Ein zweiter Klick auf dieselbe Frage tut nichts.
            if (nr !== lauf) return;
            const note = aktuelleNote();
            fortschritt.bewerte(key, note, { ausgang });
            const geschafft = frageRichtig(wertungen) === true && note !== "nochmal";
            fortschritt.meldeAntwort?.({ kapitel: kapitelId(struktur), richtig: geschafft });
            fertigMit(geschafft);
          },
        });
      }
      const aufgleiten = erstes;
      erstes = false;
      ui.quizKarte.zeigeWertung(fragenDaten, wertungen, {
        aufgleiten,
        beiWertung(feld, wert) {
          if (nr !== lauf) return;
          wertungen = wertungen.map((w) => (w.feld === feld ? { ...w, richtig: wert } : w));
          zeichne();
        },
        bewertung: {
          note: aktuelleNote(),
          beiNote(note) {
            if (nr !== lauf) return;
            gewaehlt = note;
            // Freies Üben: die ausdrückliche Wahl zählt sofort (in der Runde erst bei „Weiter“).
            if (!fertigMit) fortschritt.bewerte(key, note, { ausgang });
            zeichne();
          },
        },
        karteZeilen: [...(struktur.kern ?? []), ...(struktur.mehr ?? [])],
        knoepfe,
        // In der Runde schließt Escape nichts.
        ...(fertigMit ? {} : { beiSchliessen: () => tipp(null) }),
      });
    };
    zeichne();
  }

  function tipp(id) {
    if (!an || runde) return;
    if (!id) return zu();
    const struktur = kontext.nachId.get(id);
    if (!struktur) {
      aktuell = null;
      offenFrei = null;
      return atlas.waehle(id, { fliegen: false, quiz: true });
    }
    if (!abfragbar(struktur)) {
      aktuell = null;
      offenFrei = null;
      const zusatz = struktur.typ === "organ" ? "Organe werden nicht abgefragt." : "Knorpel wird nicht abgefragt.";
      return atlas.waehle(id, { fliegen: false, zusatz, quiz: true });
    }
    // Dieselbe Struktur noch einmal angetippt, solange ihre Frage offen ist: nichts tun (die Eingaben bleiben).
    if (offenFrei === schluessel(struktur)) return;
    const fragenDaten = frage(struktur, kontext.nachId);
    aktuell = struktur.id;
    offenFrei = schluessel(struktur);
    atlas.waehle(struktur.id, { fliegen: false, karte: false, schild: false, ohneGebiet: true });
    ui.quizKarte.zeigeFrage(fragenDaten, {
      beiAufloesen: (antworten) => {
        offenFrei = null;
        loeseAuf(struktur, fragenDaten, antworten);
      },
      beiSchliessen: () => tipp(null),
    });
  }

  /** Stapel (Zustand und Karte) und Auswahl weg; im freien Üben wählen Tipps wieder. */
  function raeume() {
    lauf += 1;
    runden = null;
    runde = false;
    stapel = null;
    aktuell = null;
    offenFrei = null;
    ui.quizKarte.verberge();
    atlas.waehle(null, { karte: false });
  }

  /** Stapelende (oder „alles geschafft“, wenn es nichts Offenes gab). */
  function zeigeEnde(alles) {
    lauf += 1;
    aktuell = null;
    atlas.waehle(null, { karte: false });
    const eintraege = rundenVorrat();
    ui.quizKarte.zeigeStapelEnde(
      {
        ersterVersuchRichtig: stapel?.ersterVersuchRichtig ?? 0,
        anzahl: stapel?.anzahl ?? 0,
        geschafft: fortschritt.anzahlVon(eintraege.map((e) => e.schluessel)),
        gesamt: eintraege.length,
        allesGeschafft: alles,
      },
      {
        beiNaechste: () => starteRunde({ behalte: true }),
        beiBeenden: () => beendeRunde(),
        beiVonVorn: async () => {
          await fortschritt.bereit;
          fortschritt.vergiss(eintraege.map((e) => e.schluessel));
          return starteRunde({ behalte: true });
        },
      },
    );
    zeigeStand();
  }

  /** Aktuelle Frage des Stapels stellen. Ist ihre Ebene aus, wird sie erst eingeschaltet. */
  async function stelleFrage() {
    const nr = ++lauf;
    const key = aktuelle(stapel);
    if (key === null) return zeigeEnde(false);
    const ids = idsVon.get(key);
    const struktur = kontext.nachId.get(ids[Math.floor(zufall() * ids.length)]);
    const ebene = EBENE_DER_ART[struktur.typ];
    if (!atlas.ebenenAn()[ebene]) {
      const ok = await atlas.zeigeEbene(ebene, true);
      if (nr !== lauf) return;
      if (!ok) {
        // Der Vorrat stammt aus geladenen Ebenen: scheitert das Einschalten, ist etwas grundsätzlich kaputt.
        beendeRunde();
        meldung = "Die Runde wurde beendet, weil eine Ebene nicht geladen werden konnte.";
        return zeigeStand();
      }
    }
    const fragenDaten = frage(struktur, kontext.nachId);
    aktuell = struktur.id;
    atlas.waehle(struktur.id, { fliegen: true, karte: false, schild: false, ohneGebiet: true });
    ui.quizKarte.zeigeFrage(fragenDaten, {
      beiAufloesen: (antworten) =>
        loeseAuf(struktur, fragenDaten, antworten, (richtig) => {
          if (richtig) fortschritt.merke(key);
          lauf += 1;
          stapel = beantworte(stapel, richtig, zufall);
          return fertig(stapel) ? zeigeEnde(false) : stelleFrage();
        }),
    });
    zeigeStand();
  }

  /** Vorrat der Runde: bei einer Runde für ein Kapitel (oder „fällig“) dessen Schlüssel aus allen Ebenen, sonst die der
   *  eingeschalteten Ebenen. */
  const rundenVorrat = () => (runden ? alle.filter((e) => runden.has(e.schluessel)) : vorrat(imVorrat(), atlas.ebenenAn()));

  /** Neuer Stapel aus den offenen Strukturen der eingeschalteten Ebenen. Mit `{ schluessel: [...] }` nur aus diesen
   *  (Kapitel-Quiz, „Wiederholen“); `{ behalte: true }` führt eine solche Runde fort („Nächste 10“). */
  async function starteRunde(optionen = {}) {
    if (!an || startet) return;
    if (!optionen.behalte) runden = Array.isArray(optionen.schluessel) ? new Set(optionen.schluessel) : null;
    // Erst den gespeicherten Fortschritt abwarten: sonst würde Geschafftes noch einmal gefragt. Der Knopf zeigt sofort
    // einen Ladezustand; nach `startZeit` ms ohne Antwort bricht der Start mit einem Hinweis ab.
    startet = true;
    meldung = "";
    zeigeStand();
    let uhr;
    let rechtzeitig;
    try {
      rechtzeitig = await Promise.race([
        fortschritt.bereit.then(() => true),
        new Promise((fertig) => (uhr = setTimeout(() => fertig(false), startZeit))),
      ]);
    } finally {
      clearTimeout(uhr);
      startet = false;
    }
    if (!an) return;
    if (!rechtzeitig) {
      meldung = START_ABBRUCH;
      return zeigeStand();
    }
    const eintraege = rundenVorrat();
    if (!eintraege.length) return zeigeStand();
    const schluesselListe = eintraege.map((e) => e.schluessel);
    const faellig = fortschritt.faellige(schluesselListe);
    const neue = fortschritt.neue(schluesselListe);
    lauf += 1;
    meldung = "";
    runde = true;
    ui.quizKarte.verberge();
    atlas.setzeTippZiel(() => {}); // Tipps wählen in der Runde nichts
    if (!faellig.length && !neue.length) {
      stapel = null;
      return zeigeEnde(true);
    }
    stapel = neuerStapelGeordnet(faellig, neue, zufall);
    return stelleFrage();
  }

  /** Runde beenden: zurück ins freie Üben; Geschafftes bleibt. */
  function beendeRunde() {
    if (!runde) return;
    runden = null;
    raeume();
    if (an) atlas.setzeTippZiel((id) => tipp(id));
    zeigeStand();
  }

  /** Alles Geschaffte vergessen (alle abfragbaren Strukturen aller Ebenen). Eine laufende Runde endet. Gibt die
   *  Momentaufnahme vor dem Löschen zurück (für `stelleWiederHer`). */
  async function setzeZurueck() {
    await fortschritt.bereit;
    const vorher = fortschritt.momentaufnahme();
    beendeRunde();
    fortschritt.vergiss(alleSchluessel);
    zeigeStand();
    return vorher;
  }

  /** Das Zurücksetzen rückgängig machen. */
  function stelleWiederHer(momentaufnahme) {
    fortschritt.stelleWiederHer(momentaufnahme);
    zeigeStand();
  }

  function setzeAn(neu) {
    neu = Boolean(neu);
    if (neu === an) return;
    if (neu) {
      an = true;
      ui.setzeQuiz(true);
      aktuell = null;
      ui.quizKarte.verberge();
      atlas.waehle(null);
      atlas.setzeTippZiel((id) => tipp(id));
      zeigeStand();
    } else {
      raeume();
      meldung = "";
      an = false;
      atlas.setzeTippZiel(null);
      ui.setzeQuiz(false);
    }
  }

  return {
    an: () => an,
    setzeAn,
    tipp,
    aktuelleId: () => aktuell,
    starteRunde,
    beendeRunde,
    setzeZurueck,
    stelleWiederHer,
    /** Zahl der abfragbaren Strukturen (alle Ebenen): so viele löscht „Fortschritt zurücksetzen“. */
    anzahl: () => alleSchluessel.length,
    /** Stand der Leiste neu zeigen (nach einem Ebenenwechsel). */
    aktualisiere: zeigeStand,
  };
}
