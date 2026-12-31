// Quiz-Steuerung: verbindet Atlas, Oberfläche und Quiz-Logik: freies Üben und die Abfrage-Runde zu 10.
import { EBENE_DER_ART, abfragbar, bauePruefkontext, frage, frageRichtig, vorrat, werte } from "./quiz.js";
import { schluessel } from "./pruefen.js";
import { tagVon, vorgabe } from "./leitner.js";
import { kapitelId, tagesStand } from "./heute.js";
import { aktuelle, anteil, beantworte, fertig, neuerStapelGeordnet, offene, standText } from "./stapel.js";
import { FOKUS_PRAEFIX, erstelleFokus, fokusFrage } from "./fokus.js";
import { normalisiere } from "./text.js";
import { erstelleAntwortarten } from "./antwortarten.js";
import { teileVon } from "./schritte.js";
import { TEIL_NAME, noteMitRest, nurOffene, offenNach, ungefragt } from "./teile.js";

const NUR_SITZUNG = "Fortschritt wird nur bis zum Schließen gemerkt.";
const START_ZEIT = 8000; // so lange wartet „Abfrage starten“ auf den gespeicherten Fortschritt
const START_ABBRUCH = "Der Speicher antwortet nicht. Die Abfrage wurde abgebrochen. Versuche es gleich noch einmal.";
const RUNDE = 10; // so viele Fragen hat eine Runde höchstens; mit `groesse` weniger
const ALLE_EBENEN = { knochen: true, baender: true, muskeln: true, nerven: true };

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `strukturen` = alle Strukturen der Inhalte, `fortschritt` =
 *  erstelleFortschritt(). `zufall` mischt die Stapel und wählt links oder rechts. */
export function erstelleQuiz({ atlas, ui, strukturen, gelenke = [], fortschritt, zufall = Math.random, startZeit = START_ZEIT }) {
  const kontext = bauePruefkontext(strukturen);
  const fokusDaten = erstelleFokus({ strukturen, gelenke });
  let fokus = null; // Pool des Fokus, solange eine Fokus-Runde läuft
  // Schlüssel → IDs (links und rechts) und alle Schlüssel aller abfragbaren Strukturen, unabhängig von den Ebenen.
  const alle = vorrat(strukturen, ALLE_EBENEN);
  const idsVon = new Map(alle.map((eintrag) => [eintrag.schluessel, eintrag.ids]));
  const alleSchluessel = alle.map((eintrag) => eintrag.schluessel);
  // Antwortarten (Zeigen, Chips, Karteikarte, Freitext): welche gilt, bestimmt die Person im Blatt.
  const arten = erstelleAntwortarten({ atlas, ui, strukturen, kontext, idsVon: (key) => idsVon.get(key) ?? [], zufall });
  let an = false;
  let aktuell = null;
  // Schlüssel der Struktur, deren Frage im freien Üben gerade offen ist (noch nicht aufgelöst).
  let offenFrei = null;
  let runde = false;
  let startet = false; // Start wartet auf den Fortschritt
  // Runde nur für diese Schlüssel (Kapitel oder „fällig“, von der Lernzentrale „Heute“); null = alle offenen der eingeschalteten Ebenen.
  let runden = null;
  let groesse = RUNDE; // Fragen je Runde, bleibt bei „Weiter üben“
  let einTeil = false; // kurze Runde: je Karte nur ein Teil
  let gewaehlterTeil = new Map(); // kurze Runde: Schlüssel → Teil (die Wiederholung fragt denselben)
  let sichern = null; // merkt, was an der laufenden Frage der Runde schon beantwortet ist (wenn die Runde vorher endet)
  let teilStand = 0; // so viel der laufenden Frage ist beantwortet, 0…1 (Balken)
  let ersteTeile = { richtig: 0, gesamt: 0 }; // Teile im ersten Durchgang, für die Bilanz am Ende
  let nurTeil = null; // Runde zu einem Teil („Innervation“): wo er offen ist, wird nur er gefragt
  // Von der Lernzentrale „Heute“: Beschriftung des Knopfs am Ende und Rückruf, wenn die Runde endet (Stapelende oder Abbrechen).
  let rundenEnde = null;
  let stapel = null;
  // Zählt jede neue Frage (und jedes Ende): ein verspäteter Rückruf einer alten Frage tut nichts.
  let lauf = 0;
  // Welche Seite (links oder rechts) in der Runde gefragt wurde: Schlüssel → { id, text }, für die Namen am Ende.
  let gefragt = new Map();
  // Am Stapelende eine Karte geöffnet: hierhin geht es nach dem Schließen zurück.
  let zurueckZumEnde = null;
  // Einmalige Meldung in der Hinweiszeile der Leiste; verschwindet mit dem nächsten Start oder Quiz aus.
  let meldung = "";

  // Der Regions-Filter der Ansicht gilt auch für den Vorrat der Abfrage.
  // Ebenso die Lernauswahl aus „Quiz und Üben“.
  const lernfilter = () => (atlas.lernfilter?.().aktiv ? atlas.lernfilter() : null);
  const imVorrat = () => {
    const nur = lernfilter();
    return strukturen.filter((s) => (atlas.regionErlaubt?.(s) ?? true) && (!nur || nur.drin(s)));
  };
  /** Kommt die laufende Runde ganz aus der Lernauswahl? Gemerktes und Vertauschtes darf darüber hinausgehen. */
  const nurAuswahl = () => {
    const nur = fokus ? null : lernfilter();
    if (!nur || !runden) return nur;
    return [...runden].every((k) => (idsVon.get(k) ?? []).some((id) => nur.drin(kontext.nachId.get(id)))) ? nur : null;
  };
  /** Schlüssel des Bereichs, in dem gerade gelernt wird: der Fokus-Pool oder der Vorrat der eingeschalteten Ebenen. */
  // Runde für ein Kapitel oder „fällig“ (Lernzentrale „Heute“): nur diese Schlüssel, ohne Fokus-Ansicht im 3D-Modell.
  const bereichSchluessel = () =>
    fokus ? fokus.schluessel : runden ? alleSchluessel.filter((k) => runden.has(k)) : vorrat(imVorrat(), atlas.ebenenAn()).map((e) => e.schluessel);

  const gesamtText = () => {
    if (fokus) return `${fortschritt.anzahlVon(fokus.schluessel)} von ${fokus.schluessel.length} geschafft`;
    const eintraege = vorrat(imVorrat(), atlas.ebenenAn());
    if (!eintraege.length) return null;
    return `${fortschritt.anzahlVon(eintraege.map((e) => e.schluessel))} von ${eintraege.length} geschafft`;
  };

  /** Quiz-Leiste neu zeigen: Stand, Knöpfe und Hinweis. */
  function zeigeStand() {
    if (!an) return;
    const gesamt = gesamtText();
    const text = gesamt === null ? (lernfilter() && Object.values(atlas.ebenenAn()).some(Boolean) ? "Hier ist nichts aus deiner Auswahl. Schalte andere Ebenen ein." : "Schalte eine Ebene ein.") : stapel ? standText(stapel) : runde ? "Alles geschafft" : "Tippe eine Struktur an.";
    const faellig = runde || gesamt === null ? 0 : fortschritt.faellige(vorrat(imVorrat(), atlas.ebenenAn()).map((e) => e.schluessel)).length;
    ui.zeigeQuizStand({ bereich: fokus && gesamt !== null ? `Fokus: ${fokus.titel}` : nurAuswahl() ? `Auswahl: ${nurAuswahl().text}` : "", text, zahl: gesamt ?? "", ...(runde ? { anteil: stapel ? anteil(stapel, teilStand) : 1 } : {}), runde, faellig, fokus: Boolean(fokus), laedt: startet, hinweis: meldung || (fortschritt.status() === "nur-sitzung" && !fortschritt.lokal?.() ? NUR_SITZUNG : "") });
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
    arten.abbrechen();
    atlas.quizZeige?.(null);
    aktuell = null;
    offenFrei = null;
    ui.quizKarte.verberge();
    atlas.waehle(null, { karte: false });
  }

  /** Teile, die zu dieser Karte einzeln gemerkt werden; [] bei nur einem Teil (Knochen, Bänder) und bei Fokus-Fragen. */
  function teileZu(key, struktur) {
    if (key.startsWith(FOKUS_PRAEFIX)) return [];
    const teile = teileVon(struktur, frage(struktur, kontext.nachId));
    return teile.length > 1 ? teile : [];
  }

  /** Für die Bilanz: die Teile einer Antwort im ersten Durchgang. */
  function zaehleTeile(richtig) {
    if (stapel?.durchgang !== 1) return;
    ersteTeile.gesamt += richtig.length;
    ersteTeile.richtig += richtig.filter(Boolean).length;
  }

  /** Was an der Karte noch zu fragen ist: ihre offenen Teile; ohne solche alle. */
  const offeneTeile = (karte, teile) => (karte?.offen?.length ? karte.offen : teile);
  /** Nur diese Teile wurden gefragt: Die Karte bleibt fällig, der Rest steht als offen da. */
  function merkeTeile(key, struktur, ausgang, wertungen, falsch) {
    const teile = teileZu(key, struktur);
    fortschritt.merkeTeile(key, offenNach(offeneTeile(ausgang, teile), wertungen, teile), { ausgang, falsch });
  }
  /** Die Runde endet mitten in einer Frage: Beantwortetes zählt, der Rest bleibt offen. */
  function sichereTeile(key, struktur, ausgang, wertungen) {
    const da = wertungen.filter((w) => w.richtig === true || w.richtig === false);
    if (!da.length || !teileZu(key, struktur).length) return;
    const falsch = da.some((w) => !w.richtig);
    merkeTeile(key, struktur, ausgang, da, falsch);
    fortschritt.meldeAntwort?.({ kapitel: kapitelId(struktur), richtig: !falsch });
  }

  /** Wertung zeigen. `fertigMit(richtig)` (nur in der Runde) bekommt das Ergebnis, wenn die Person „Weiter“
   *  wählt; „Nochmal“ zählt wie falsch. Die Selbstbewertung ist vorbelegt (falsch → Nochmal, richtig → Gut), bis die
   *  Person selbst wählt. */
  function loeseAuf(struktur, fragenDaten, antworten, fertigMit, vor = {}) {
    // `vor` (Zeigen, Chips): fertige Wertungen und eine eigene Vorgabe-Note, statt aus Texteingaben zu werten
    if (vor.fragenDaten) fragenDaten = vor.fragenDaten;
    let wertungen = vor.wertungen ?? werte(fragenDaten, antworten, struktur, kontext);
    let gewaehlt = null;
    const aktuelleNote = () => gewaehlt ?? (frageRichtig(wertungen) === true ? vor.note : null) ?? vorgabe(frageRichtig(wertungen));
    // Stand der Karte vor dieser Frage: mehrfaches Umwählen rückt das Fach nur einmal vor.
    const key = fragenDaten.schluessel ?? schluessel(struktur);
    const ausgang = fortschritt.karte(key);
    const teile = teileZu(key, struktur);
    /** Bewertung merken, dazu die Teile, die nicht saßen. Gibt zurück, was offen ist und diesmal gar nicht gefragt wurde. */
    const merkeNote = (note) => {
      if (fertigMit && einTeil) {
        const rest = ungefragt(offeneTeile(ausgang, teile), wertungen, teile);
        if (rest.length) return merkeTeile(key, struktur, ausgang, wertungen, note === "nochmal"), rest;
      }
      const rest = ungefragt(ausgang?.offen, wertungen, teile);
      fortschritt.bewerte(key, noteMitRest(note, rest), { ausgang, offen: teile.length ? offenNach(ausgang?.offen, wertungen, teile) : [] });
      return rest;
    };
    const nr = lauf;
    // Freies Üben: die Antwort zählt beim Auflösen (offen = keine Wertung; nur ein klares „falsch“ ist ein Fehler).
    if (!fertigMit) fortschritt.meldeAntwort?.({ kapitel: kapitelId(struktur), richtig: frageRichtig(wertungen) === false ? false : true });
    /** Runde: die Antwort zählt, einmal. Gibt zurück, ob sie richtig war und was noch offen ist. */
    const buche = () => {
      sichern = null;
      const note = aktuelleNote();
      const rest = merkeNote(note);
      const geschafft = frageRichtig(wertungen) === true && note !== "nochmal";
      fortschritt.meldeAntwort?.({ kapitel: kapitelId(struktur), richtig: geschafft });
      if (geschafft && !rest.length) fortschritt.merke(key); // geschafft erst, wenn nichts mehr offen ist
      return { geschafft, rest };
    };
    // Endet die Runde, während die Auflösung noch steht, zählt die Antwort trotzdem.
    if (fertigMit) sichern = () => (frageRichtig(wertungen) === null ? sichereTeile(key, struktur, ausgang, wertungen) : buche());
    atlas.quizZeige?.(null); // nach der Antwort ist die Isolierung wieder aufgehoben
    // Jetzt darf das Namensschild erscheinen.
    atlas.waehle(struktur.id, { fliegen: false, karte: false, schild: true, glimm: Boolean(fokus) });
    const zuerst = wertungen.filter((w) => w.richtig !== true).map((w) => w.feld); // was nicht saß, steht oben
    let erstes = true; // nur das erste Zeigen gleitet auf, nicht das Neuzeichnen nach einer Wahl
    const zeichne = () => {
      const richtig = frageRichtig(wertungen);
      // In der Runde klappt „Karte zeigen“ die Karte in der Wertung auf (die Infokarte wäre eine Sackgasse).
      const knoepfe = [
        {
          text: "Karte zeigen",
          aktion: ({ karte } = {}) => {
            if (fertigMit) {
              if (karte) {
                karte.open = true;
                karte.scrollIntoView?.({ block: "start" });
              }
              return;
            }
            ui.quizKarte.verberge(); // die Infokarte bekommt ein leeres Blatt ohne Quiz-Maße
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
            const { geschafft } = buche();
            zaehleTeile(wertungen.map((w) => w.richtig === true));
            fertigMit(geschafft);
          },
        });
      }
      const aufgleiten = erstes;
      erstes = false;
      ui.quizKarte.zeigeWertung(fragenDaten, wertungen, {
        aufgleiten,
        zuerst,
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
            if (!fertigMit) merkeNote(note);
            zeichne();
          },
        },
        karteZeilen: [...(struktur.kern ?? []), ...(struktur.mehr ?? [])],
        knoepfe,
        // In der Runde schließt Escape nichts.
        ...(fertigMit ? {} : { beiSchliessen: () => tipp(null) }),
      });
      if (aufgleiten) atlas.quizRahme?.(struktur); // das Blatt der Auflösung ist höher: das Gefragte darüber zeigen (auch im Fokus)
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
    arten.stelle({
      struktur,
      fragenDaten,
      offen: fortschritt.karte(schluessel(struktur))?.offen,
      runde: false,
      zeigeStruktur: () => atlas.waehle(struktur.id, { fliegen: false, karte: false, schild: false, ohneGebiet: true }),
      nachBlatt: () => atlas.quizZeige?.(struktur),
      // Rückmeldung (und „Mehr“) macht das Blatt höher: Knochen neu einpassen, alles andere darüber schieben, wenn es verdeckt ist
      nachAntwort: () => atlas.quizZeige?.(struktur) || atlas.quizRahme?.(struktur),
      beiErgebnis: (ergebnis) => {
        offenFrei = null;
        if (ergebnis.nurNote) {
          // Karteikarte im freien Üben: die Note zählt sofort, dann ist die Karte zu
          const key = fragenDaten.schluessel ?? schluessel(struktur);
          fortschritt.bewerte(key, ergebnis.nurNote, { ausgang: fortschritt.karte(key), offen: [] }); // das Urteil gilt für die ganze Karte
          fortschritt.meldeAntwort?.({ kapitel: kapitelId(struktur), richtig: ergebnis.nurNote !== "nochmal" });
          return tipp(null);
        }
        loeseAuf(struktur, fragenDaten, ergebnis.antworten, undefined, ergebnis);
      },
      beiSchliessen: () => tipp(null),
    });
  }

  /** Stapel (Zustand und Karte) und Auswahl weg; im freien Üben wählen Tipps wieder. */
  function raeume() {
    sichern?.();
    sichern = null;
    teilStand = 0;
    arten.abbrechen();
    atlas.quizZeige?.(null);
    lauf += 1;
    runden = null;
    rundenEnde = null;
    zurueckZumEnde = null;
    gefragt = new Map();
    if (fokus) {
      fokus = null;
      atlas.fokusAus?.();
    }
    runde = false;
    stapel = null;
    aktuell = null;
    offenFrei = null;
    ui.quizKarte.verberge();
    atlas.waehle(null, { karte: false });
  }

  /** Stapelende (oder „alles geschafft“, wenn es nichts Offenes gab): Bilanz, was noch nicht saß, und der nächste Schritt. */
  function zeigeEnde(alles) {
    lauf += 1;
    aktuell = null;
    zurueckZumEnde = null;
    atlas.waehle(null, { karte: false });
    const keys = bereichSchluessel();
    const fehler = stapel ? offene(stapel) : [];
    const zuEnde = rundenEnde;
    ui.quizKarte.zeigeStapelEnde(
      {
        ersterVersuchRichtig: stapel?.ersterVersuchRichtig ?? 0,
        anzahl: stapel?.anzahl ?? 0,
        teile: ersteTeile,
        geschafft: fortschritt.anzahlVon(keys),
        gesamt: keys.length,
        allesGeschafft: alles,
        fehler: fehler.map((key) => ({ key, text: (gefragt.get(key)?.text ?? key) + fehltZu(key) })),
        weitere: Math.min(groesse, offenIn(keys, fehler).length),
        zielErreicht: tagesStand(fortschritt.heute(), tagVon(fortschritt.jetzt())).erreicht,
        fokus: fokus?.titel ?? "",
        beendenText: zuEnde?.text ?? "",
      },
      {
        beiNaechste: () => starteRunde({ behalte: true, ohne: fehler }),
        beiFehler: () => starteRunde({ behalte: true, nur: fehler }),
        beiStruktur: (key) => zeigeKarteVomEnde(key, alles),
        beiFertig: () => {
          beendeRunde({ zurueck: false });
          ui.quizAus?.();
        },
        beiBeenden: () => beendeRunde(),
        beiSpiel: !alles && atlas.werbinich?.vorrat().length ? () => (atlas.heute?.uebe ? atlas.heute.uebe("werbinich") : atlas.werbinich.starte()) : null,
        beiVonVorn: async () => {
          await fortschritt.bereit;
          fortschritt.vergiss(keys);
          return starteRunde({ behalte: true });
        },
      },
    );
    zeigeStand();
  }

  /** „: Innervation“, wenn bei dieser Karte nur ein Teil offen ist; sonst "". */
  function fehltZu(key) {
    const struktur = kontext.nachId.get(gefragt.get(key)?.id);
    const offen = fortschritt.karte(key)?.offen ?? [];
    return struktur && offen.length && offen.length < teileZu(key, struktur).length ? `: ${offen.map((t) => TEIL_NAME[t]).join(", ")}` : "";
  }

  /** Fällige und neue Schlüssel, ohne die aus `ohne`. */
  const offenIn = (keys, ohne = []) => {
    const weg = new Set(ohne);
    return [...fortschritt.faellige(keys), ...fortschritt.neue(keys)].filter((key) => !weg.has(key));
  };

  /** Ein Name aus „Das saß noch nicht“: seine Karte öffnen; Schließen führt zurück zum Stapelende. */
  function zeigeKarteVomEnde(key, alles) {
    const id = gefragt.get(key)?.id;
    if (!id) return;
    ui.quizKarte.verberge();
    atlas.waehle(id, { quiz: true });
    zurueckZumEnde = () => zeigeEnde(alles);
  }

  /** Aktuelle Frage des Stapels stellen. Ist ihre Ebene aus, wird sie erst eingeschaltet. */
  async function stelleFrage() {
    const nr = ++lauf;
    const key = aktuelle(stapel);
    sichern = null;
    teilStand = 0;
    if (key === null) return zeigeEnde(false);
    let struktur;
    let fragenDaten;
    if (key.startsWith(FOKUS_PRAEFIX)) {
      ({ struktur, daten: fragenDaten } = fokusFrage(fokus, key, kontext.nachId));
    } else {
      // Im Fokus wird die Seite des Fokus gefragt (beide Körperseiten zählen als eine Struktur).
      const alleIds = idsVon.get(key);
      const ids = fokus ? alleIds.filter((id) => fokus.ids.has(id)) : alleIds;
      struktur = kontext.nachId.get((ids.length ? ids : alleIds)[Math.floor(zufall() * (ids.length || alleIds.length))]);
    }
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
    const ganz = fragenDaten ?? frage(struktur, kontext.nachId);
    const ausgang = fortschritt.karte(key);
    const teile = teileZu(key, struktur);
    let offen = ausgang?.offen ?? [];
    if (nurTeil && offen.includes(nurTeil)) offen = [nurTeil];
    else if (einTeil && teile.length) {
      // Neues beginnt mit dem Namen, Lückenhaftes mit der ersten Lücke, Bekanntes irgendwo
      if (!gewaehlterTeil.has(key)) gewaehlterTeil.set(key, offen[0] ?? teile[ausgang ? Math.floor(zufall() * teile.length) : 0]);
      offen = [gewaehlterTeil.get(key)];
    }
    fragenDaten = nurOffene(ganz, offen, teile, struktur.latein);
    sichern = () => sichereTeile(key, struktur, ausgang, arten.beantwortet());
    aktuell = struktur.id;
    gefragt.set(key, { id: struktur.id, text: fragenDaten.ueberschrift ?? struktur.latein });
    // Im Fokus fliegt die Kamera nicht zur Struktur, sondern bleibt auf dem Fokus-Bereich; die Struktur leuchtet.
    const zeigeStruktur = () => atlas.waehle(struktur.id, { fliegen: !fokus, karte: false, schild: false, ohneGebiet: true, glimm: Boolean(fokus) });
    const nachBlatt = () => {
      // Knochenfragen: der Knochen isoliert, im freien Bereich über dem Blatt gerahmt (nach dem Blatt steht dieser fest)
      const isoliert = atlas.quizZeige?.(struktur);
      if (!fokus) return isoliert;
      if (!isoliert) atlas.fokusRahmen?.(struktur);
      atlas.fokusRing?.(struktur);
      return true;
    };
    arten.stelle({
      struktur,
      fragenDaten,
      offen,
      runde: true,
      key,
      nurFrei: key.startsWith(FOKUS_PRAEFIX), // die Zusatzfragen des Fokus (Listen) bleiben Freitext
      zeigeStruktur,
      nachBlatt,
      nachAntwort: () => nachBlatt() || atlas.quizRahme?.(struktur),
      beiStand: (anteilDerFrage) => {
        teilStand = anteilDerFrage;
        zeigeStand();
      },
      beiErgebnis: (ergebnis) => {
        const weiter = (richtig) => {
          lauf += 1;
          stapel = beantworte(stapel, richtig, zufall);
          return fertig(stapel) ? zeigeEnde(false) : stelleFrage();
        };
        if (ergebnis.nurNote) {
          // Karteikarte: die Note ist die Wertung („Nochmal“ zählt wie falsch)
          fortschritt.bewerte(key, ergebnis.nurNote, { ausgang: fortschritt.karte(key), offen: [] }); // das Urteil gilt für die ganze Karte
          fortschritt.meldeAntwort?.({ kapitel: kapitelId(struktur), richtig: ergebnis.nurNote !== "nochmal" });
          sichern = null;
          if (ergebnis.nurNote !== "nochmal") fortschritt.merke(key);
          zaehleTeile([ergebnis.nurNote !== "nochmal"]);
          return weiter(ergebnis.nurNote !== "nochmal");
        }
        loeseAuf(struktur, fragenDaten, ergebnis.antworten, weiter, ergebnis);
      },
    });
    zeigeStand();
  }

  /** Neuer Stapel aus den offenen Strukturen der eingeschalteten Ebenen. Mit `{ schluessel: [...] }` nur aus diesen
   *  (Kapitel-Quiz, „Wiederholen“); `{ behalte: true }` führt eine solche Runde fort: „Weiter üben“ ohne die Schlüssel in
   *  `ohne`, „Noch mal die Fehler“ nur mit denen in `nur`. `groesse`: so viele Fragen je Runde („3 Fragen“).
   *  `einTeil`: je Karte nur einen Teil fragen (kurzer Einstieg); der Rest bleibt fällig.
   *  `teil`: nur diesen Teil fragen („I“), wo er offen ist. */
  async function starteRunde(optionen = {}) {
    if (!an || startet) return;
    if (!optionen.behalte) {
      runden = Array.isArray(optionen.schluessel) ? new Set(optionen.schluessel) : null;
      groesse = optionen.groesse ?? RUNDE;
      nurTeil = optionen.teil ?? null;
      einTeil = Boolean(optionen.einTeil);
    }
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
    const schluesselListe = bereichSchluessel();
    if (!schluesselListe.length) return zeigeStand();
    const weg = new Set(optionen.ohne ?? []);
    const faellig = optionen.nur ?? fortschritt.faellige(schluesselListe).filter((key) => !weg.has(key));
    const neue = optionen.nur ? [] : fortschritt.neue(schluesselListe).filter((key) => !weg.has(key));
    lauf += 1;
    meldung = "";
    if (fokus) {
      // Ebenen laden und die Ansicht auf den Fokus stellen, bevor die erste Frage kommt (der Knopf zeigt den Ladering).
      const nr = lauf;
      startet = true;
      zeigeStand();
      try {
        await atlas.fokusAn?.(fokus);
      } finally {
        startet = false;
      }
      if (!an || nr !== lauf) return;
    }
    runde = true;
    gefragt = new Map();
    gewaehlterTeil = new Map();
    ersteTeile = { richtig: 0, gesamt: 0 };
    zurueckZumEnde = null;
    ui.quizKarte.verberge();
    atlas.setzeTippZiel(() => {}); // Tipps wählen in der Runde nichts
    if (!faellig.length && !neue.length) {
      stapel = null;
      return zeigeEnde(true);
    }
    stapel = neuerStapelGeordnet(faellig, neue, zufall, groesse);
    return stelleFrage();
  }

  /** Runde zu einem Knochen oder Gelenk: nur Fragen aus dem Pool des Fokus. false, wenn es dazu nichts zu fragen gibt. */
  async function starteFokus(id) {
    if (!an || startet) return false;
    const pool = fokusDaten.pool(id);
    if (!pool || !pool.schluessel.length) return false;
    if (runde) raeume();
    fokus = pool;
    await starteRunde();
    if (!runde && fokus === pool) {
      fokus = null; // der Start kam nicht zustande (Speicher antwortet nicht): nichts bleibt im Fokus hängen
      atlas.fokusAus?.();
    }
    return runde;
  }

  /** Treffer für „Fokus wählen“: Knochen und Gelenke, die zum Text passen (ohne Text die ersten), mit ihrem Stand. */
  function fokusTreffer(text = "", max = 30) {
    const suche = normalisiere(text);
    const treffer = fokusDaten
      .liste()
      .map((e) => {
        const namen = e.suchen.filter(Boolean).map(normalisiere);
        const rang = !suche ? 2 : namen.some((n) => n.startsWith(suche)) ? 0 : namen.some((n) => n.includes(suche)) ? 1 : 3;
        return { e, rang };
      })
      .filter(({ rang }) => rang < 3)
      .sort((a, b) => a.rang - b.rang || (a.e.art === b.e.art ? 0 : a.e.art === "gelenk" ? -1 : 1))
      .slice(0, max);
    return treffer.map(({ e }) => {
      const pool = fokusDaten.pool(e.id);
      const gesamt = pool?.schluessel.length ?? 0;
      return { id: e.id, art: e.art, latein: e.latein, deutsch: e.deutsch, geschafft: pool ? fortschritt.anzahlVon(pool.schluessel) : 0, gesamt };
    });
  }

  /** Runde beenden: zurück ins freie Üben (oder dorthin, wo sie begann); Geschafftes bleibt. */
  function beendeRunde({ zurueck = true } = {}) {
    if (!runde) return;
    const danach = zurueck ? rundenEnde?.beiEnde : null;
    runden = null;
    raeume();
    if (an) atlas.setzeTippZiel((id) => tipp(id));
    zeigeStand();
    danach?.();
  }

  /** Alles Geschaffte vergessen (alle abfragbaren Strukturen aller Ebenen). Eine laufende Runde endet. Gibt die
   *  Momentaufnahme vor dem Löschen zurück (für `stelleWiederHer`). */
  async function setzeZurueck() {
    await fortschritt.bereit;
    const vorher = fortschritt.momentaufnahme();
    sichern = null; // alles wird vergessen, auch die halbe Frage
    beendeRunde();
    fortschritt.vergiss([...vorher.geschafft, ...Object.keys(vorher.karten)]); // auch Fokus, Tasten, Fälle, Bewegungen, Ansätze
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
    atlas.huellenRuhen?.("quiz", neu);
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
    /** Für „Heute“: Knopftext am Stapelende und Rückruf nach dem Ende der Runde ({ text, beiEnde }). */
    setzeRundenEnde: (ende) => (rundenEnde = ende),
    starteFokus,
    fokusTreffer,
    fokusDaten,
    fokusId: () => fokus?.id ?? null,
    /** Antwortart des Geräts („zeigen“, „chips“, „karte“, „frei“); gilt ab der nächsten Frage. */
    antwortart: () => arten.art(),
    setzeAntwortart: (art) => arten.setzeArt(art),
    beendeRunde: () => beendeRunde(),
    /** Die am Stapelende geöffnete Karte wird geschlossen: das Ende steht wieder da. false, wenn es keine war. */
    karteZu() {
      const zeige = zurueckZumEnde;
      zeige?.();
      return Boolean(zeige);
    },
    setzeZurueck,
    stelleWiederHer,
    /** Zahl der abfragbaren Strukturen (alle Ebenen): so viele löscht „Fortschritt zurücksetzen“. */
    anzahl: () => alleSchluessel.length,
    /** Stand der Leiste neu zeigen (nach einem Ebenenwechsel). */
    aktualisiere: zeigeStand,
  };
}
