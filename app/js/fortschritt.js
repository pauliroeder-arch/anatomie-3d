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

export function erstelleFortschritt({ claude, zeitlimit = ZEITLIMIT } = {}) {
  const geschafft = new Set();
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
        const jetzt = stand();
        if (jetzt === bekannt) continue;
        await dokument.set({ version: 1, geschafft: JSON.parse(jetzt) });
        bekannt = jetzt;
      } while (nochmal);
    } catch {
      setzeStatus("nur-sitzung");
    } finally {
      schreibt = false;
    }
  }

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
      schreibe();
    },
    vergiss(schluessel) {
      let geaendert = false;
      for (const s of schluessel) geaendert = geschafft.delete(s) || geaendert;
      if (geaendert) schreibe();
    },
    status: () => status,
    beiAenderung: (rueckruf) => hoerer.push(rueckruf),
    bereit,
  };
}
