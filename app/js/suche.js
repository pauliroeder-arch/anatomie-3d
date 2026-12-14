// Suche über Latein, Deutsch und Suchbegriffe (Abkürzungen), mit Tippfehler-Toleranz. Rein, ohne DOM.
import { normalisiere } from "./text.js";

// „M.“, „Mm.“ vor Muskeln, „Lig.“, „Ligg.“ vor Bändern, „N.“, „Nn.“ vor Nerven fallen weg, wenn danach noch etwas kommt.
const VORSATZ = new Set(["m", "mm", "musculus", "musculi", "lig", "ligg", "ligamentum", "ligamenta", "n", "nn", "nervus", "nervi"]);
const TYPRANG = { muskel: 0, nerv: 1, organ: 2, band: 3, knochen: 4, knorpel: 5, teil: 6, punkt: 7 };
// Bei gleichem Rang: Treffer im lateinischen Namen vor Abkürzungen, diese vor dem deutschen Namen (Latein hat Vorrang).
const NERV_VORSATZ = new Set(["n", "nn", "nervus", "nervi"]);
const NERV_ZUSCHLAG = 25; // mehr als der Abstand zwischen „gleich“ (100) und „beginnt mit“ (80)
const SPRACHRANG = { latein: 0, begriff: 1, deutsch: 2 };

/** Damerau-Abstand (Optimal String Alignment). Liegt er über `max`, kommt `max + 1` zurück. */
export function damerau(a, b, max = Infinity) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let vorvorher = [];
  let vorher = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const jetzt = [i];
    let kleinster = i;
    for (let j = 1; j <= b.length; j++) {
      let wert = Math.min(vorher[j] + 1, jetzt[j - 1] + 1, vorher[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) wert = Math.min(wert, vorvorher[j - 2] + 1);
      jetzt[j] = wert;
      kleinster = Math.min(kleinster, wert);
    }
    if (kleinster > max) return max + 1;
    vorvorher = vorher;
    vorher = jetzt;
  }
  return Math.min(vorher[b.length], max + 1);
}

/** Vorsatz („M.“, „Musculus“, „Lig.“, „Ligamentum“ …) fällt weg, wenn danach noch etwas kommt. */
export function ohneVorsatz(text) {
  const woerter = text.split(" ");
  return woerter.length > 1 && VORSATZ.has(woerter[0]) ? woerter.slice(1).join(" ") : text;
}

/** Index über alle Strukturen; Teile und Punkte nur mit Ankern (ohne Anker erscheinen sie nirgends).
 *  Die Seite („rechts“, „links“) kommt nur mit, wenn der lateinische Name unter den sichtbaren mehrfach vorkommt. */
export function baueIndex(strukturen) {
  const sichtbar = strukturen.filter((struktur) => !["teil", "punkt"].includes(struktur.typ) || struktur.anker?.length);
  const haeufigkeit = new Map();
  for (const struktur of sichtbar) haeufigkeit.set(struktur.latein, (haeufigkeit.get(struktur.latein) ?? 0) + 1);
  const eintraege = sichtbar.map((struktur) => {
    const namen = [];
    const merke = (text, sprache) => {
      const norm = ohneVorsatz(normalisiere(text));
      if (norm) namen.push({ text: norm, woerter: norm.split(" "), sprache });
    };
    merke(struktur.latein, "latein");
    merke(struktur.deutsch, "deutsch");
    for (const begriff of struktur.suchbegriffe ?? []) merke(begriff, "begriff");
    const seite = haeufigkeit.get(struktur.latein) > 1 ? struktur.seite : undefined;
    return { id: struktur.id, latein: struktur.latein, deutsch: struktur.deutsch ?? "", typ: struktur.typ, ebene: struktur.ebene, seite, namen };
  });
  return { eintraege };
}

/** Rang eines Namens: gleich 100, beginnt mit 80, Wortanfänge 60, Tippfehler 40 − 5 × Abstand, sonst 0. */
function bewerte(name, eingabe, woerter) {
  if (name.text === eingabe) return 100;
  if (name.text.startsWith(eingabe)) return 80;
  if (woerter.every((wort) => name.woerter.some((namenswort) => namenswort.startsWith(wort)))) return 60;
  let summe = 0;
  for (const wort of woerter) {
    const erlaubt = wort.length <= 3 ? 0 : wort.length <= 6 ? 1 : 2;
    let bester = erlaubt + 1;
    for (const namenswort of name.woerter) {
      // Anfang des Namensworts in der Länge des Eingabeworts, ± erlaubte Fehler: eine fehlende Taste kostet 1, nicht 2.
      for (let laenge = wort.length - erlaubt; laenge <= wort.length + erlaubt; laenge++) {
        if (laenge < 1 || laenge > namenswort.length) continue;
        bester = Math.min(bester, damerau(wort, namenswort.slice(0, laenge), erlaubt));
      }
    }
    if (bester > erlaubt) return 0;
    summe += bester;
  }
  return 40 - 5 * summe;
}

/** Höchstens `max` Treffer {id, latein, deutsch, typ, ebene?, seite?}; Eingaben unter 2 Zeichen finden nichts.
 *  ebene steht nur da, wenn die Struktur eine hat (für das Ebenen-Symbol im Vorschlag). */
export function suche(index, eingabe, max = 6) {
  const roh = normalisiere(eingabe);
  const text = ohneVorsatz(roh);
  // Mit Vorsatz „N.“, „Nn.“, „Nervus“, „Nervi“ steht ein Nerv vor Treffern anderer Typen.
  const nervGesucht = text !== roh && NERV_VORSATZ.has(roh.split(" ")[0]);
  if (text.replaceAll(" ", "").length < 2) return [];
  const woerter = text.split(" ");
  const treffer = [];
  for (const eintrag of index.eintraege) {
    let bester = null;
    for (const name of eintrag.namen) {
      const wert = bewerte(name, text, woerter);
      if (wert <= 0) continue;
      const kandidat = { wert, sprache: SPRACHRANG[name.sprache], laenge: name.text.length };
      if (!bester || vergleiche(kandidat, bester) < 0) bester = kandidat;
    }
    // „N. plantaris“ meint den Nerv, auch wenn „M. plantaris“ genauer trifft: Nerven bekommen einen Zuschlag.
    if (bester && nervGesucht && eintrag.typ === "nerv") bester.wert += NERV_ZUSCHLAG;
    if (bester) treffer.push({ ...bester, typ: TYPRANG[eintrag.typ] ?? 9, eintrag });
  }
  treffer.sort((a, b) => vergleiche(a, b) || a.typ - b.typ || a.laenge - b.laenge || a.eintrag.latein.localeCompare(b.eintrag.latein, "de"));
  return treffer.slice(0, max).map(({ eintrag: { id, latein, deutsch, typ, ebene, seite } }) => ({
    id, latein, deutsch, typ, ...(ebene && { ebene }), ...(seite && { seite }),
  }));
}

/** Höherer Rang zuerst, bei Gleichstand die bessere Sprache. */
function vergleiche(a, b) {
  return b.wert - a.wert || a.sprache - b.sprache;
}
