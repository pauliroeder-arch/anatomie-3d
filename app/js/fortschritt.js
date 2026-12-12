// Merkt, welche Strukturen geschafft sind: im privaten Datenbereich der Person
// (claude.use("db")), sonst nur im Speicher. Gespeicherte Daten sind nie Markup.

export const ZEITLIMIT = 10_000;
const MAX_LAENGE = 300;

const gueltig = (s) => typeof s === "string" && s.length <= MAX_LAENGE;

/** Nur Strings bis 300 Zeichen aus einem gelesenen Dokument. */
function gelesen(dok) {
  const liste = dok?.exists ? dok.data()?.geschafft : null;
  return Array.isArray(liste) ? liste.filter(gueltig) : [];
}

export function erstelleFortschritt({ claude, zeitlimit = ZEITLIMIT, seite = globalThis.document } = {}) {
  const geschafft = new Set();
  // „Grabsteine“: lokal Vergessenes, bis es geschrieben ist; beim Vereinigen mit dem Gespeicherten wird es abgezogen.
  const grab = new Set();
  const hoerer = [];
  let status = "laedt";
  let dokument = null;
  let bekannt = ""; // zuletzt gelesener/geschriebener Stand: nur echte Änderungen schreiben
  let schreibt = false;
  let nochmal = false;

  const stand = () => JSON.stringify([...geschafft].sort());
  const melden = () => hoerer.forEach((f) => f());
  const setzeStatus = (neu) => {
    if (status === neu) return;
    status = neu;
    melden();
  };

  /** Vereinigt den gelesenen Stand mit dem lokalen (ohne lokal Vergessenes). true, wenn sich lokal etwas änderte. */
  function vereinige(liste) {
    let geaendert = false;
    for (const s of liste) {
      if (grab.has(s) || geschafft.has(s)) continue;
      geschafft.add(s);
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
        const entfernt = frisch ? JSON.stringify([...new Set(frisch)].sort()) : bekannt;
        if (jetzt !== entfernt) await dokument.set({ version: 1, geschafft: JSON.parse(jetzt) });
        bekannt = jetzt;
        for (const s of mitgenommen) grab.delete(s);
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
      bekannt = JSON.stringify([...new Set(frisch)].sort());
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
          ergebnis.gelesen.forEach((s) => geschafft.add(s));
          bekannt = JSON.stringify([...new Set(ergebnis.gelesen)].sort());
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
      schreibe();
    },
    vergiss(schluessel) {
      let geaendert = false;
      for (const s of schluessel) {
        if (geschafft.delete(s)) {
          geaendert = true;
          grab.add(s);
        }
      }
      if (geaendert) schreibe();
    },
    status: () => status,
    beiAenderung: (rueckruf) => hoerer.push(rueckruf),
    aktualisiere,
    bereit,
  };
}
