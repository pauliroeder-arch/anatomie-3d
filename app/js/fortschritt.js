// Merkt, welche Strukturen geschafft sind und in welchem Fach des Wiederholungsplans sie liegen: im privaten
// Datenbereich der Person (claude.use("db")), sonst nur im Speicher. Gespeicherte Daten sind nie Markup.
import { MAX_FACH, bewerteKarte, istFaellig, tagVon } from "./leitner.js";

export const ZEITLIMIT = 10_000;
const MAX_LAENGE = 300;

const gueltig = (s) => typeof s === "string" && s.length <= MAX_LAENGE;

const gueltigeKarte = (k) =>
  k && typeof k === "object" && Number.isInteger(k.fach) && k.fach >= 1 && k.fach <= MAX_FACH && Number.isFinite(k.faellig) && Number.isFinite(k.z);

export const LOKAL_SCHLUESSEL = "atlas.lernstand.v1"; // Version im Schlüssel: ein anderes Format bekommt einen neuen
export const LOKAL_MAX = 400_000; // Zeichen: größer wird nicht lokal gespeichert (Browser-Speicher ist knapp)
const MAX_EINTRAEGE = 5000;

/** Aus gespeicherten Daten (Datenbank oder lokal): Strings bis 300 Zeichen und Karten { fach, faellig, z } mit gültigen Zahlen. */
function bereinige(daten) {
  if (!daten || typeof daten !== "object" || Array.isArray(daten)) return { geschafft: [], karten: {} };
  const liste = daten.geschafft;
  const karten = {};
  if (daten.karten && typeof daten.karten === "object") {
    for (const [schluessel, k] of Object.entries(daten.karten).slice(0, MAX_EINTRAEGE)) {
      if (gueltig(schluessel) && gueltigeKarte(k)) karten[schluessel] = { fach: k.fach, faellig: k.faellig, z: k.z };
    }
  }
  return { geschafft: Array.isArray(liste) ? liste.filter(gueltig).slice(0, MAX_EINTRAEGE) : [], karten };
}

function gelesen(dok) {
  return bereinige(dok?.exists ? dok.data() : null);
}

/** Lokal gespeicherter Stand: kaputtes JSON, fremde Form oder andere Version ergeben einen leeren Stand. */
function lokalGelesen(roh) {
  try {
    const daten = JSON.parse(roh);
    if (daten?.version !== 1) return { geschafft: [], karten: {}, grab: [] };
    return { ...bereinige(daten), grab: Array.isArray(daten.grab) ? daten.grab.filter(gueltig).slice(0, MAX_EINTRAEGE) : [] };
  } catch {
    return { geschafft: [], karten: {}, grab: [] };
  }
}

/** Kanonische Form eines Standes (für den Vergleich „hat sich etwas geändert“). */
const standVon = (geschafft, karten) =>
  JSON.stringify([[...new Set(geschafft)].sort(), Object.entries(karten).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))]);

export function erstelleFortschritt({ claude, zeitlimit = ZEITLIMIT, seite = globalThis.document, uhr = () => Date.now(), speicher } = {}) {
  const geschafft = new Set();
  const karten = new Map(); // Schlüssel → { fach, faellig (Tagesnummer), z (Zeitpunkt der Bewertung, ms) }
  // „Grabsteine“: lokal Vergessenes, bis es geschrieben ist; beim Vereinigen mit dem Gespeicherten wird es abgezogen.
  const grab = new Set();
  const hoerer = [];
  let status = "laedt";
  let dokument = null;
  let bekannt = ""; // zuletzt gelesener/geschriebener Stand: nur echte Änderungen schreiben
  let schreibt = false;
  let nochmal = false;

  // Lokaler Speicher (localStorage, try/catch): Rückfall ohne Datenbank und Zwischenspeicher; die Datenbank wird wie
  // bisher damit vereinigt. Ist er gesperrt oder voll, gilt der Stand für diese Sitzung.
  const holeSpeicher = () => {
    try {
      return speicher ?? globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  };
  let lokalGeht = false;
  try {
    const roh = holeSpeicher()?.getItem(LOKAL_SCHLUESSEL);
    lokalGeht = holeSpeicher() !== null;
    if (roh) {
      const lokal = lokalGelesen(roh);
      lokal.geschafft.forEach((s) => geschafft.add(s));
      for (const [s, k] of Object.entries(lokal.karten)) karten.set(s, k);
      lokal.grab.forEach((s) => grab.add(s));
    }
  } catch {
    lokalGeht = false;
  }
  function sichereLokal() {
    try {
      const roh = JSON.stringify({ version: 1, geschafft: [...geschafft].sort(), ...(karten.size ? { karten: Object.fromEntries(karten) } : {}), ...(grab.size ? { grab: [...grab] } : {}) });
      if (roh.length > LOKAL_MAX) return;
      holeSpeicher()?.setItem(LOKAL_SCHLUESSEL, roh);
    } catch {
      /* gesperrt oder voll: der Stand gilt dann nur für diese Sitzung */
    }
  }

  const stand = () => standVon(geschafft, Object.fromEntries(karten));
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
  function vereinige({ geschafft: liste, karten: fremde }) {
    let geaendert = false;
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
      return;
    }
    schreibt = true;
    try {
      do {
        nochmal = false;
        if (stand() === bekannt && !grab.size) continue;
        // Vor jedem set neu lesen: Was ein anderes Gerät merkte, geht nicht verloren.
        const frisch = await lies();
        const mitgenommen = new Set(grab);
        if (frisch && vereinige(frisch)) melden();
        const jetzt = stand();
        const entfernt = frisch ? standVon(frisch.geschafft, frisch.karten) : bekannt;
        if (jetzt !== entfernt) await dokument.set({ version: 1, geschafft: [...geschafft].sort(), ...(karten.size ? { karten: Object.fromEntries(karten) } : {}) });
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
    const frisch = await lies();
    if (!frisch || schreibt) return;
    if (vereinige(frisch)) {
      bekannt = standVon(frisch.geschafft, frisch.karten);
      melden();
    }
  }
  seite?.addEventListener?.("visibilitychange", () => {
    if (seite.visibilityState === "visible") aktualisiere();
  });

  async function lade() {
    const db = await claude?.use?.("db");
    const user = await claude?.use?.("user");
    const id = await user?.id();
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
      setzeStatus("nur-sitzung");
      fertig();
    }, zeitlimit);
    lade().then(
      (ergebnis) => {
        clearTimeout(zeitUm);
        if (ergebnis) {
          dokument = ergebnis.doc;
          vereinige(ergebnis.gelesen); // Lokales und Gespeichertes: die jüngere Bewertung gewinnt, Vergessenes bleibt weg
          bekannt = standVon(ergebnis.gelesen.geschafft, ergebnis.gelesen.karten);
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
        setzeStatus("nur-sitzung");
        fertig();
      },
    );
  }

  return {
    hat: (schluessel) => geschafft.has(schluessel),
    anzahlVon: (schluessel) => schluessel.filter((s) => geschafft.has(s)).length,
    merke(schluessel) {
      if (!gueltig(schluessel) || geschafft.has(schluessel)) return;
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
        if (!eigene || eigene.z < k.z) karten.set(s, { fach: k.fach, faellig: k.faellig, z: k.z });
        grab.delete(s);
      }
      melden();
      schreibe();
    },
    /** Die Karte im Wiederholungsplan ({ fach, faellig }) oder null, wenn noch nie bewertet. */
    karte: (schluessel) => {
      const k = karten.get(schluessel);
      return k ? { fach: k.fach, faellig: k.faellig, z: k.z } : null;
    },
    /** Bewertung merken: Fach nach `bewerteKarte`, ausgehend von `ausgang` (Standard: die jetzige Karte). Wer
     *  dieselbe Frage mehrfach bewertet, übergibt dieselbe `ausgang` – die Bewertung rückt dann nicht doppelt vor. */
    bewerte(schluessel, note, { ausgang } = {}) {
      if (!gueltig(schluessel)) return;
      const zeit = uhr();
      const von = ausgang === undefined ? karten.get(schluessel) : ausgang;
      const neu = bewerteKarte(von, note, tagVon(zeit));
      karten.set(schluessel, { ...neu, z: zeit });
      grab.delete(schluessel);
      melden();
      schreibe();
    },
    /** Heute (oder früher) fällige Schlüssel aus `schluessel`, in der Reihenfolge der Eingabe. */
    faellige: (schluessel) => schluessel.filter((s) => istFaellig(karten.get(s), tagVon(uhr()))),
    /** Noch nie bewertet und nicht als geschafft vermerkt. */
    neue: (schluessel) => schluessel.filter((s) => !karten.has(s) && !geschafft.has(s)),
    status: () => status,
    /** Bleibt der Stand ohne Datenbank in diesem Browser (lokaler Speicher da)? */
    lokal: () => lokalGeht,
    beiAenderung: (rueckruf) => hoerer.push(rueckruf),
    aktualisiere,
    bereit,
  };
}
