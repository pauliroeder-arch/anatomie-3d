// Merkt, welche Strukturen geschafft sind und in welchem Fach des Wiederholungsplans sie liegen: im privaten
// Datenbereich der Person (claude.use("db")), sonst nur im Speicher. Gespeicherte Daten sind nie Markup.
import { MAX_FACH, bewerteKarte, istFaellig, neuesFach, tagVon, zaehltFuerPlan } from "./leitner.js";
import { heuteKanon, heuteLeer, merkeZuletzt, meldeAntwort, normalisiereHeute, setzePruefung, setzeZiel, terminVon, vereinigeHeute, zaehleNeues } from "./heute.js";
import { setzeAuswahl } from "./lernauswahl.js";
import { loescheFrage, setzeFrage } from "./eigenefragen.js";
import { karteRein, leseOffen } from "./teile.js";

export const ZEITLIMIT = 3_000; // so lange wartet die App auf den gespeicherten Stand; danach gilt der lokale (spätere Antwort wird vereinigt)
export const LANGSAM_NACH = 2_000; // ab hier sagt ein Hinweis „Lernstand wird geladen …“
const MAX_LAENGE = 300;

const gueltig = (s) => typeof s === "string" && s.length <= MAX_LAENGE;

const gueltigeKarte = (k) =>
  k && typeof k === "object" && Number.isInteger(k.fach) && k.fach >= 1 && k.fach <= MAX_FACH && Number.isFinite(k.faellig) && Number.isFinite(k.z);

export const LOKAL_SCHLUESSEL = "atlas.lernstand.v1"; // Version im Schlüssel: ein anderes Format bekommt einen neuen
export const LOKAL_MAX = 400_000; // Zeichen: größer wird nicht lokal gespeichert (Browser-Speicher ist knapp)
const MAX_EINTRAEGE = 5000;
const MAX_ID = 200;
/** Diese Methoden ändern den Stand: Sie nehmen erst auf, was ein zweites Fenster inzwischen gespeichert hat. */
const AENDERND = ["merke", "vergiss", "stelleWiederHer", "setzeStand", "bewerte", "merkeTeile", "meldeAntwort", "setzePruefung", "setzeAuswahl", "setzeFrage", "loescheFrage", "setzeTagesziel", "merkeZuletzt"];

/** Aus gespeicherten Daten (Datenbank oder lokal): Strings bis 300 Zeichen und Karten { fach, faellig, z } mit gültigen Zahlen,
 *  dazu die offenen Teilfragen (teile.js). */
function bereinige(daten) {
  if (!daten || typeof daten !== "object" || Array.isArray(daten)) return { geschafft: [], karten: {}, heute: normalisiereHeute(null) };
  const liste = daten.geschafft;
  const karten = {};
  if (daten.karten && typeof daten.karten === "object") {
    for (const [schluessel, k] of Object.entries(daten.karten).slice(0, MAX_EINTRAEGE)) {
      if (gueltig(schluessel) && gueltigeKarte(k)) karten[schluessel] = karteRein(k);
    }
  }
  // `heute` (Tagesziel, Tageslog, zuletzt) ist neu: fehlt es in alten Daten, gelten die Vorgaben – nichts geht verloren.
  return { geschafft: Array.isArray(liste) ? liste.filter(gueltig).slice(0, MAX_EINTRAEGE) : [], karten, heute: normalisiereHeute(daten.heute) };
}

function gelesen(dok) {
  return bereinige(dok?.exists ? dok.data() : null);
}

const KAPUTT = () => ({ geschafft: [], karten: {}, heute: normalisiereHeute(null), grab: [], von: null, kaputt: true });
/** Lokal gespeicherter Stand: kaputtes JSON, fremde Form oder andere Version ergeben einen leeren Stand (`kaputt`). */
function lokalGelesen(roh) {
  try {
    const daten = JSON.parse(roh);
    if (daten?.version !== 1) return KAPUTT();
    return {
      ...bereinige(daten),
      grab: Array.isArray(daten.grab) ? daten.grab.filter(gueltig).slice(0, MAX_EINTRAEGE) : [],
      von: typeof daten.von === "string" && daten.von.length <= MAX_ID ? daten.von : null, // Person, von der der Stand stammt
    };
  } catch {
    return KAPUTT();
  }
}

/** Kanonische Form eines Standes (für den Vergleich „hat sich etwas geändert“). */
const standVon = (geschafft, karten, heute) =>
  JSON.stringify([[...new Set(geschafft)].sort(), Object.entries(karten).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)), heuteKanon(heute)]);

export function erstelleFortschritt({ claude, zeitlimit = ZEITLIMIT, langsamNach = LANGSAM_NACH, seite = globalThis.document, uhr = () => Date.now(), speicher } = {}) {
  const geschafft = new Set();
  const karten = new Map(); // Schlüssel → { fach, faellig (Tagesnummer), z (Zeitpunkt der Bewertung, ms) }
  // „Grabsteine“: lokal Vergessenes, bis es geschrieben ist; beim Vereinigen mit dem Gespeicherten wird es abgezogen.
  const grab = new Set();
  const hoerer = [];
  const langsamHoerer = []; // f(true) = das Laden dauert (Hinweis zeigen), f(false) = fertig oder aufgegeben
  let langsam = false;
  let langsamUhr;
  const meldeLangsam = (an) => {
    if (langsam === an) return;
    langsam = an;
    langsamHoerer.forEach((f) => f(an));
  };
  let heuteDaten = normalisiereHeute(null); // Tagesziel, Tageslog, zuletzt (siehe heute.js)
  let status = "laedt";
  let dokument = null;
  let bekannt = ""; // zuletzt gelesener/geschriebener Stand: nur echte Änderungen schreiben
  let schreibt = false;
  let nochmal = false;
  let laufend = null; // das laufende Schreiben
  let ersatz = false; // ein bewusst ersetzter Stand: das nächste Schreiben überschreibt, statt zu vereinigen
  let ersetzungen = 0; // zählt setzeStand: ein Lesen von davor gilt danach nicht mehr

  // Lokaler Speicher (localStorage, try/catch): Rückfall ohne Datenbank und Zwischenspeicher; die Datenbank wird wie
  // bisher damit vereinigt. Ist er gesperrt oder voll, gilt der Stand für diese Sitzung.
  const holeSpeicher = () => {
    try {
      return speicher ?? globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  };
  // Schlüssel: ohne bekannte Person der allgemeine; sobald die Nutzer-ID da ist, `<allgemein>.<id>` (geteilte Geräte).
  // Der allgemeine Stand geht nie automatisch in ein Konto über – nur, wenn er von genau dieser ID stammt (`von`).
  let lokalGeht = false;
  let gesehen = null; // der Speicher, wie dieses Fenster ihn zuletzt las oder schrieb: Steht etwas anderes da, war ein zweites Fenster dran
  let ungesichert = false; // das letzte Schreiben scheiterte (Speicher voll): Der Stand hier ist weiter als der gespeicherte
  let lokalId = null;
  let allgemeinVon = null;
  const ausAllgemein = { geschafft: new Set(), karten: new Map(), grab: new Set(), heute: false };
  const lokalSchluessel = () => (lokalId ? `${LOKAL_SCHLUESSEL}.${lokalId}` : LOKAL_SCHLUESSEL);
  const holeLokal = (schluessel) => {
    const roh = holeSpeicher()?.getItem(schluessel);
    gesehen = roh ?? null;
    return roh ? lokalGelesen(roh) : null;
  };
  try {
    lokalGeht = holeSpeicher() !== null;
    const lokal = holeLokal(LOKAL_SCHLUESSEL);
    if (lokal) {
      allgemeinVon = lokal.von;
      lokal.geschafft.forEach((s) => (geschafft.add(s), ausAllgemein.geschafft.add(s)));
      for (const [s, k] of Object.entries(lokal.karten)) (karten.set(s, k), ausAllgemein.karten.set(s, k.z));
      lokal.grab.forEach((s) => (grab.add(s), ausAllgemein.grab.add(s)));
      heuteDaten = lokal.heute;
      ausAllgemein.heute = true;
    }
  } catch {
    lokalGeht = false;
  }
  /** Das Feld `heute` fürs Speichern; ohne Inhalt (alle Vorgaben) fehlt es, damit alte Formate gleich bleiben. */
  const heuteFeld = () => (heuteKanon(heuteDaten) === heuteKanon(heuteLeer()) ? {} : { heute: heuteDaten });
  /** true, wenn der Stand jetzt im Browser-Speicher steht. */
  function sichereLokal() {
    ungesichert = !schreibeLokal();
    return !ungesichert;
  }
  function schreibeLokal() {
    try {
      const roh = JSON.stringify({ version: 1, ...(lokalId ? { von: lokalId } : {}), geschafft: [...geschafft].sort(), ...(karten.size ? { karten: Object.fromEntries(karten) } : {}), ...(grab.size ? { grab: [...grab] } : {}), ...heuteFeld() });
      const ziel = holeSpeicher();
      if (!ziel || roh.length > LOKAL_MAX) return false;
      ziel.setItem(lokalSchluessel(), roh);
      gesehen = roh;
      return true;
    } catch {
      return false; // gesperrt oder voll: der Stand gilt dann nur für diese Sitzung
    }
  }
  /** Die Person ist bekannt: Stand aus dem allgemeinen Schlüssel nur behalten, wenn er von ihr stammt; dazu ihr eigener Stand. */
  function zuPerson(id) {
    if (!id || typeof id !== "string" || id.length > MAX_ID || lokalId === id) return;
    lokalId = id;
    try {
      if (allgemeinVon !== id) {
        for (const s of ausAllgemein.geschafft) geschafft.delete(s);
        for (const [s, z] of ausAllgemein.karten) if (karten.get(s)?.z === z) karten.delete(s);
        for (const s of ausAllgemein.grab) grab.delete(s);
        if (ausAllgemein.heute) heuteDaten = normalisiereHeute(null);
      }
      const eigen = holeLokal(lokalSchluessel());
      if (eigen) {
        eigen.geschafft.forEach((s) => !grab.has(s) && geschafft.add(s));
        for (const [s, k] of Object.entries(eigen.karten)) if (!grab.has(s) && !(karten.get(s)?.z >= k.z)) karten.set(s, k);
        eigen.grab.forEach((s) => grab.add(s));
        heuteDaten = vereinigeHeute(heuteDaten, eigen.heute);
      }
    } catch {
      /* gesperrt: der Stand bleibt, wie er ist */
    }
    sichereLokal();
  }

  /** Was ein zweites Fenster inzwischen gespeichert hat, übernehmen: vor jeder Änderung, sonst überschriebe sie es. Der eigene
   *  Stand ist dann schon gespeichert (jede Änderung schreibt sofort), also gilt der fremde ganz, auch was dort gelöscht wurde.
   *  Nur wenn das eigene Schreiben zuletzt scheiterte, wird vereinigt. true, wenn sich etwas änderte. */
  function hole() {
    if (!lokalGeht || (typeof claude?.use === "function" && !lokalId)) return false; // ohne bekannte Person nichts Fremdes annehmen
    const vorher = stand();
    try {
      const roh = holeSpeicher()?.getItem(lokalSchluessel());
      if (!roh || roh === gesehen) return false;
      gesehen = roh;
      const fremd = lokalGelesen(roh);
      if (fremd.kaputt) return false;
      if (ungesichert) vereinige(fremd);
      else {
        geschafft.clear();
        fremd.geschafft.forEach((s) => geschafft.add(s));
        karten.clear();
        for (const [s, k] of Object.entries(fremd.karten)) karten.set(s, k);
        grab.clear();
        fremd.grab.forEach((s) => grab.add(s));
        heuteDaten = fremd.heute;
      }
    } catch {
      return false; // gesperrt: der eigene Stand gilt
    }
    if (stand() === vorher) return false;
    hoerer.forEach((f) => f());
    return true;
  }

  const stand = () => standVon(geschafft, Object.fromEntries(karten), heuteDaten);
  const melden = () => {
    sichereLokal();
    hoerer.forEach((f) => f());
  };
  const setzeStatus = (neu) => {
    if (status === neu) return;
    status = neu;
    melden();
  };

  /** Vereinigt den gelesenen Stand mit dem lokalen (ohne lokal Vergessenes); bei einer Karte gewinnt die jüngere
   *  Bewertung. true, wenn sich lokal etwas änderte. */
  function vereinige({ geschafft: liste, karten: fremde, heute: fremdHeute }) {
    let geaendert = false;
    if (fremdHeute) {
      const neu = vereinigeHeute(heuteDaten, fremdHeute);
      if (heuteKanon(neu) !== heuteKanon(heuteDaten)) {
        heuteDaten = neu;
        geaendert = true;
      }
    }
    for (const s of liste) {
      if (grab.has(s) || geschafft.has(s)) continue;
      geschafft.add(s);
      geaendert = true;
    }
    for (const [s, k] of Object.entries(fremde)) {
      if (grab.has(s)) continue;
      const eigene = karten.get(s);
      if (eigene && eigene.z >= k.z) continue;
      karten.set(s, k);
      geaendert = true;
    }
    return geaendert;
  }

  /** Liest den Stand neu; null, wenn das nicht geht (dann gilt der lokale Stand). */
  async function lies() {
    try {
      return gelesen(await dokument.get());
    } catch {
      return null;
    }
  }

  async function schreibe() {
    if (status !== "gespeichert" || !dokument) return;
    if (schreibt) {
      nochmal = true; // der laufende set ist schon unterwegs; der nächste nimmt die Änderung mit
      return laufend;
    }
    laufend = schreibeJetzt();
    return laufend;
  }

  async function schreibeJetzt() {
    schreibt = true;
    try {
      do {
        nochmal = false;
        if (stand() === bekannt && !grab.size && !ersatz) continue;
        // Vor jedem set neu lesen: Was ein anderes Gerät merkte, geht nicht verloren.
        const frisch = await lies();
        hole();
        const mitgenommen = new Set(grab);
        const ueberschreiben = ersatz;
        ersatz = false;
        if (frisch && !ueberschreiben && vereinige(frisch)) melden();
        const jetzt = stand();
        const entfernt = frisch ? standVon(frisch.geschafft, frisch.karten, frisch.heute) : bekannt;
        if (jetzt !== entfernt) await dokument.set({ version: 1, geschafft: [...geschafft].sort(), ...(karten.size ? { karten: Object.fromEntries(karten) } : {}), ...heuteFeld() });
        bekannt = jetzt;
        for (const s of mitgenommen) grab.delete(s);
        sichereLokal();
      } while (nochmal);
    } catch {
      setzeStatus("nur-sitzung");
    } finally {
      schreibt = false;
    }
  }

  /** Stand neu laden und vereinigen (Fenster wieder sichtbar); während eines Schreibens übernimmt das der set. */
  async function aktualisiere() {
    if (status !== "gespeichert" || !dokument || schreibt) return;
    const vorher = ersetzungen;
    const frisch = await lies();
    if (!frisch || schreibt || vorher !== ersetzungen) return;
    hole();
    if (vereinige(frisch)) {
      bekannt = standVon(frisch.geschafft, frisch.karten, frisch.heute);
      melden();
    }
  }
  seite?.addEventListener?.("visibilitychange", () => {
    if (seite.visibilityState !== "visible") return;
    hole();
    aktualisiere();
  });
  seite?.defaultView?.addEventListener?.("storage", (e) => e.key === lokalSchluessel() && hole()); // ein zweites Fenster hat geschrieben

  async function lade() {
    const db = await claude?.use?.("db");
    const user = await claude?.use?.("user");
    const id = await user?.id();
    zuPerson(id);
    if (!db || !id) return null;
    const doc = db.doc(`data/users/${id}/quiz`);
    return { doc, gelesen: gelesen(await doc.get()) };
  }

  let fertig;
  let zeitUm;
  const bereit = new Promise((r) => (fertig = r));

  if (typeof claude?.use !== "function") {
    status = "nur-sitzung";
    fertig();
  } else {
    zeitUm = setTimeout(() => {
      meldeLangsam(false);
      setzeStatus("nur-sitzung"); // lokal weitermachen; antwortet der Speicher später, wird vereinigt
      fertig();
    }, zeitlimit);
    langsamUhr = setTimeout(() => status === "laedt" && meldeLangsam(true), Math.min(langsamNach, zeitlimit));
    lade().then(
      (ergebnis) => {
        clearTimeout(zeitUm);
        clearTimeout(langsamUhr);
        meldeLangsam(false);
        if (ergebnis) {
          dokument = ergebnis.doc;
          hole();
          vereinige(ergebnis.gelesen); // Lokales und Gespeichertes: die jüngere Bewertung gewinnt, Vergessenes bleibt weg
          bekannt = standVon(ergebnis.gelesen.geschafft, ergebnis.gelesen.karten, ergebnis.gelesen.heute);
          status = "gespeichert";
          melden();
          schreibe();
        } else {
          setzeStatus("nur-sitzung");
        }
        fertig();
      },
      () => {
        clearTimeout(zeitUm);
        clearTimeout(langsamUhr);
        meldeLangsam(false);
        setzeStatus("nur-sitzung");
        fertig();
      },
    );
  }

  /** Der ganze Lernstand als Kopie: { geschafft, karten, heute }. */
  const auszug = () => ({ geschafft: [...geschafft], karten: structuredClone(Object.fromEntries(karten)), heute: structuredClone(heuteDaten) });
  /** Vergleichsform ohne „zuletzt angesehen“ (das ist kein Lernfortschritt). */
  const lernKanon = () => standVon(geschafft, Object.fromEntries(karten), { ...heuteDaten, zuletzt: null });
  function belege(neu) {
    geschafft.clear();
    neu.geschafft.forEach((s) => geschafft.add(s));
    karten.clear();
    for (const [s, k] of Object.entries(neu.karten)) karten.set(s, { ...k });
    heuteDaten = { ...structuredClone(neu.heute), zuletzt: heuteDaten.zuletzt };
  }

  /** Zum ersten Mal beantwortet? Zählt für die Tagesportion bis zur Prüfung. Nur Fragen der Abfrage, nicht Fälle, Tasten,
   *  Bewegungen und Fokus; ohne Termin bleibt der Speicher, wie er war. Gespeichert und gemeldet wird vom Aufrufer. */
  function zaehleWennNeu(schluessel) {
    if (karten.has(schluessel) || geschafft.has(schluessel) || !/^(knochen|teil|punkt|band|muskel|nerv):/.test(schluessel)) return;
    if (terminVon(heuteDaten, tagVon(uhr()))) heuteDaten = zaehleNeues(heuteDaten, uhr());
  }

  /** Neuen Heute-Stand übernehmen (nur bei echter Änderung), speichern und melden. */
  function aendereHeute(neu, { schreiben = true } = {}) {
    if (heuteKanon(neu) === heuteKanon(heuteDaten)) return;
    heuteDaten = neu;
    melden();
    if (schreiben) schreibe();
  }

  const speicherstand = {
    hat: (schluessel) => geschafft.has(schluessel),
    anzahlVon: (schluessel) => schluessel.filter((s) => geschafft.has(s)).length,
    merke(schluessel) {
      if (!gueltig(schluessel) || geschafft.has(schluessel)) return;
      zaehleWennNeu(schluessel);
      geschafft.add(schluessel);
      grab.delete(schluessel);
      sichereLokal();
      schreibe();
    },
    vergiss(schluessel) {
      let geaendert = false;
      for (const s of schluessel) {
        const hatteGeschafft = geschafft.delete(s);
        const hatteKarte = karten.delete(s);
        if (hatteGeschafft || hatteKarte) {
          geaendert = true;
          grab.add(s);
        }
      }
      if (geaendert) {
        sichereLokal();
        schreibe();
      }
    },
    /** Kopie des ganzen Standes (für „Rückgängig“ nach dem Zurücksetzen). */
    momentaufnahme: () => ({ geschafft: [...geschafft], karten: Object.fromEntries(karten) }),
    /** Stellt eine Momentaufnahme wieder her: Geschafftes kommt zurück, bei einer Karte gewinnt die jüngere Bewertung. */
    stelleWiederHer({ geschafft: liste = [], karten: alte = {} } = {}) {
      for (const s of liste) {
        if (!gueltig(s)) continue;
        geschafft.add(s);
        grab.delete(s);
      }
      for (const [s, k] of Object.entries(alte)) {
        if (!gueltig(s) || !gueltigeKarte(k)) continue;
        const eigene = karten.get(s);
        if (!eigene || eigene.z < k.z) karten.set(s, karteRein(k));
        grab.delete(s);
      }
      melden();
      schreibe();
    },
    auszug,
    /** Setzt den ganzen Lernstand auf `neu` (geprüft, siehe sicherung.js); „zuletzt angesehen“ bleibt. Mit `ersetzen`
     *  überschreibt er auch die Datenbank, sonst wird er dort wie immer vereinigt. Ergebnis: { ok: false, grund: "zu-gross" }
     *  (nichts geändert) oder { ok: true, lokal (im Browser gespeichert), geschrieben (Promise: nichts blieb ungeschrieben),
     *  gilt() (Rückgängig noch möglich: seither wurde nicht weitergelernt), zurueck() (macht es einmal rückgängig) }. */
    setzeStand(neu, { ersetzen = false } = {}) {
      const vorher = auszug();
      const vorherGrab = [...grab];
      if (JSON.stringify({ ...neu, grab: vorherGrab }).length + 2 * MAX_ID > LOKAL_MAX) return { ok: false, grund: "zu-gross" }; // Reserve für Person und Version
      const uebernimm = (stand, ueberschreiben) => {
        ersetzungen++;
        if (ueberschreiben) ersatz = status === "gespeichert" && Boolean(dokument);
        belege(stand);
        for (const s of [...stand.geschafft, ...Object.keys(stand.karten)]) {
          grab.delete(s);
          ausAllgemein.geschafft.delete(s); // bewusst geladen: gehört jetzt der Person, die lädt
          ausAllgemein.karten.delete(s);
        }
        ausAllgemein.heute = false;
      };
      uebernimm(neu, ersetzen);
      const lokal = sichereLokal();
      const danach = lernKanon();
      melden();
      const geschrieben = schreibe().then(() => status === "gespeichert" || !dokument);
      let verbraucht = false;
      const gilt = () => !verbraucht && lernKanon() === danach;
      return {
        ok: true,
        lokal,
        geschrieben,
        gilt,
        zurueck() {
          hole(); // im zweiten Fenster weitergelernt? Dann gilt es nicht mehr
          if (!gilt()) return false;
          verbraucht = true;
          uebernimm(vorher, true);
          vorherGrab.forEach((s) => grab.add(s));
          melden();
          schreibe();
          return true;
        },
      };
    },
    /** Die Karte im Wiederholungsplan ({ fach, faellig, z, offen? }) oder null, wenn noch nie bewertet. */
    karte: (schluessel) => {
      const k = karten.get(schluessel);
      return k ? karteRein(k) : null;
    },
    /** Bewertung merken: Fach nach `bewerteKarte`, ausgehend von `ausgang` (Standard: die jetzige Karte). Wer
     *  dieselbe Frage mehrfach bewertet, übergibt dieselbe `ausgang` – die Bewertung rückt dann nicht doppelt vor.
     *  `offen`: die Teile, die nicht saßen; ohne Angabe bleiben die bisherigen stehen. */
    bewerte(schluessel, note, { ausgang, offen = leseOffen(karten.get(schluessel)?.offen) } = {}) {
      if (!gueltig(schluessel)) return;
      const zeit = uhr();
      const von = ausgang === undefined ? karten.get(schluessel) : ausgang;
      // Richtiges vor der Fälligkeit rückt nicht weiter, egal in welcher Übung: Sonst hieße es nach vier Runden am selben Tag „in 16 Tagen“.
      const neu = zaehltFuerPlan(von, note !== "nochmal", tagVon(zeit)) ? bewerteKarte(von, note, tagVon(zeit)) : { fach: von.fach, faellig: von.faellig };
      zaehleWennNeu(schluessel);
      karten.set(schluessel, karteRein({ ...neu, z: zeit, offen }));
      grab.delete(schluessel);
      melden();
      schreibe();
    },
    /** Nur ein Teil der Karte wurde gefragt (kurze Runde, mittendrin beendet): Sie bleibt fällig, `offen` sind die
     *  übrigen Teile. Das Fach bleibt; war etwas falsch, ist es Fach 1. */
    merkeTeile(schluessel, offen, { ausgang, falsch = false } = {}) {
      if (!gueltig(schluessel)) return;
      const zeit = uhr();
      const von = ausgang === undefined ? karten.get(schluessel) : ausgang;
      zaehleWennNeu(schluessel);
      karten.set(schluessel, karteRein({ fach: neuesFach(von?.fach, falsch ? "nochmal" : "schwer"), faellig: tagVon(zeit), z: zeit, offen }));
      grab.delete(schluessel);
      melden();
      schreibe();
    },
    /** Heute (oder früher) fällige Schlüssel aus `schluessel`, in der Reihenfolge der Eingabe. */
    faellige: (schluessel) => schluessel.filter((s) => istFaellig(karten.get(s), tagVon(uhr()))),
    /** Noch nie bewertet und nicht als geschafft vermerkt. */
    neue: (schluessel) => schluessel.filter((s) => !karten.has(s) && !geschafft.has(s)),
    /** Jetzt in ms (die Uhr des Speichers; Tests speisen sie ein). */
    jetzt: () => uhr(),
    /** Tagesziel, Tageslog und „zuletzt“ (nur lesen; Änderungen über die Methoden darunter). */
    heute: () => heuteDaten,
    /** Eine Antwort ins Tageslog: `kapitel` (Kennung) und `richtig` (false zählt als Fehler im Kapitel). */
    meldeAntwort({ kapitel, richtig }) {
      aendereHeute(meldeAntwort(heuteDaten, { ms: uhr(), kapitel, richtig }));
    },
    /** Prüfungstermin { tag, stoff, skript } oder null (löschen). */
    setzePruefung(termin) {
      aendereHeute(setzePruefung(heuteDaten, termin, uhr()));
    },
    /** Lernauswahl { themen, arten } oder null (wieder alles). */
    setzeAuswahl(auswahl) {
      aendereHeute(setzeAuswahl(heuteDaten, auswahl, uhr()));
    },
    /** Eigene Prüfungsfrage { id?, frage, antwort, bereich } anlegen oder ändern. */
    setzeFrage(frage) {
      aendereHeute(setzeFrage(heuteDaten, frage, uhr()));
    },
    loescheFrage(id) {
      aendereHeute(loescheFrage(heuteDaten, id, uhr()));
    },
    setzeTagesziel(ziel) {
      aendereHeute(setzeZiel(heuteDaten, ziel, uhr()));
    },
    /** „Zuletzt“ bleibt lokal und geht mit dem nächsten echten Schreiben in die Datenbank (kein eigener Schreibvorgang). */
    merkeZuletzt(art, id) {
      aendereHeute(merkeZuletzt(heuteDaten, { art, id }, uhr()), { schreiben: false });
    },
    status: () => status,
    /** Bleibt der Stand ohne Datenbank in diesem Browser (lokaler Speicher da und nicht voll)? */
    lokal: () => lokalGeht && !ungesichert,
    beiAenderung: (rueckruf) => hoerer.push(rueckruf),
    /** `rueckruf(true)`, wenn das Laden des gespeicherten Standes länger als ~2 s dauert; `rueckruf(false)`, sobald es vorbei ist. */
    beiLangsamerLadung: (rueckruf) => langsamHoerer.push(rueckruf),
    aktualisiere,
    bereit,
  };
  for (const name of AENDERND) {
    const aendere = speicherstand[name];
    speicherstand[name] = (...angaben) => (hole(), aendere(...angaben));
  }
  return speicherstand;
}
