// Meldungen und Rückmeldungen: anonym in die gemeinsame Sammlung „meldungen“ der Artifact-Datenbank (nicht in den
// privaten Bereich einer Person). Gespeichert wird nur { art, id | daumen, text, zeit, version }: kein Name, keine Konto-ID.
export const SAMMLUNG = "meldungen";
export const MAX_TEXT = 500;
const MAX_ID = 100;

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

export function erstelleMeldungen({ claude, version = "", uhr = () => Date.now(), zeitlimit = 10_000 } = {}) {
  let dbVersprechen = null;
  const holeDb = () =>
    (dbVersprechen ??= (async () => {
      if (typeof claude?.use !== "function") return null;
      try {
        const db = await Promise.race([claude.use("db"), warte(zeitlimit).then(() => null)]);
        return typeof db?.collection === "function" ? db : null;
      } catch {
        return null;
      }
    })());

  /** "ok" | "leer" (kein Text) | "fehler" (keine Datenbank oder Schreiben verweigert). */
  async function schreibe(eintrag, text) {
    const sauber = String(text ?? "").trim().slice(0, MAX_TEXT);
    if (!sauber && !eintrag.daumen) return "leer";
    if (!sauber && eintrag.art === "fehler") return "leer";
    const db = await holeDb();
    if (!db) return "fehler";
    try {
      await db.collection(SAMMLUNG).add({ ...eintrag, text: sauber, zeit: uhr(), version });
      return "ok";
    } catch {
      return "fehler";
    }
  }

  return {
    /** Gibt es eine Datenbank zum Schreiben? */
    verfuegbar: async () => Boolean(await holeDb()),
    meldeFehler: ({ id, text }) => schreibe({ art: "fehler", id: String(id ?? "").slice(0, MAX_ID) }, text),
    /** daumen: "hoch" | "runter" */
    rueckmeldung: ({ daumen, text }) =>
      daumen === "hoch" || daumen === "runter" ? schreibe({ art: "rueckmeldung", daumen }, text) : Promise.resolve("leer"),
  };
}
