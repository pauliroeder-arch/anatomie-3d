// Suche über Latein, Deutsch und Suchbegriffe (Abkürzungen), mit Tippfehler-Toleranz. Rein, ohne DOM.
import { normalisiere } from "./text.js";

// „M.“, „Mm.“ vor Muskeln, „Lig.“, „Ligg.“ vor Bändern, „N.“, „Nn.“ vor Nerven fallen weg, wenn danach noch etwas kommt.
const VORSATZ = new Set(["m", "mm", "musculus", "musculi", "lig", "ligg", "ligamentum", "ligamenta", "n", "nn", "nervus", "nervi"]);
// „A.“, „V.“ vor Gefäßen zählen nur in der Suche: Das Quiz nutzt `ohneVorsatz` und darf „A. femoralis“ nicht für den
// N. femoralis gelten lassen.
const GEFAESS_VORSATZ = { a: "arterie", aa: "arterie", arteria: "arterie", arteriae: "arterie", v: "vene", vv: "vene", vena: "vene", venae: "vene" };
const TYPRANG = { muskel: 0, nerv: 1, organ: 2, band: 3, knochen: 4, knorpel: 5, teil: 6, punkt: 7, arterie: 8, vene: 9 };
// Bei gleichem Rang: Treffer im lateinischen Namen vor Abkürzungen, diese vor dem deutschen Namen (Latein hat Vorrang).
const NERV_VORSATZ = new Set(["n", "nn", "nervus", "nervi"]);
const VORSATZ_ZUSCHLAG = 25; // mehr als der Abstand zwischen „gleich“ (100) und „beginnt mit“ (80)
// Stichworte (content/suchbegriffe.toml) stehen hinter den Namen: „kreuz“ meint erst das Kreuzband, dann das Kreuzbeinnervengeflecht.
const SPRACHRANG = { latein: 0, begriff: 1, deutsch: 2, stichwort: 3 };
const GLEICH = 100;
const WORTANFANG = 60;
const ZUSAMMENGESETZT = 50; // unter den Wortanfängen (60), über den Tippfehlern (höchstens 36)
/** So viele gleich gute Treffer zeigt ein mehrdeutiger Begriff („Schleimbeutel“: 23 je Seite). */
const HOECHSTENS = 48;
// Wörter für die Art einer Struktur. Die Namen der Hüllen und Schleimbeutel sind oft nur lateinisch; ihre Art findet sie alle.
const ARTNAMEN = {
  kapsel: ["Kapsel", "Kapseln", "Gelenkkapsel", "Capsula"],
  schleimbeutel: ["Schleimbeutel", "Bursa", "Bursae"],
  sehnenscheide: ["Sehnenscheide", "Sehnenscheiden"],
};
const ARTWOERTER = {
  knochen: ["knochen"], muskel: ["muskel", "muskeln"], nerv: ["nerv", "nerven"], band: ["band", "baender", "ligament"], organ: ["organ", "organe"],
  arterie: ["arterie", "arterien", "arteria", "schlagader", "schlagadern", "pulsader", "pulsadern"], // WP Arterie: „auch Schlagader oder Pulsader genannt“
  vene: ["vene", "venen", "vena"],
};
const TEIL_MINDESTENS = 4; // kürzester Teil eines zusammengesetzten Worts („Knie“, „Hand“, „Band“)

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

/** Eingedeutschte und lateinische Schreibweise gleich machen: „Bizeps“ = „Biceps“, „Akromion“ = „Acromion“. */
function schreibweise(text) {
  return text.replace(/[kz]/g, "c");
}

/** Vorsatz („M.“, „Musculus“, „Lig.“, „Ligamentum“ …) fällt weg, wenn danach noch etwas kommt. */
export function ohneVorsatz(text) {
  const woerter = text.split(" ");
  return woerter.length > 1 && VORSATZ.has(woerter[0]) ? woerter.slice(1).join(" ") : text;
}

/** Wie `ohneVorsatz`, dazu die Vorsätze der Gefäße. `typ`: nach dieser Art ist damit gefragt („N.“ → nerv, „A.“ → arterie). */
function zerlege(text) {
  const [erstes, ...rest] = text.split(" ");
  const typ = NERV_VORSATZ.has(erstes) ? "nerv" : Object.hasOwn(GEFAESS_VORSATZ, erstes) ? GEFAESS_VORSATZ[erstes] : null;
  if (!rest.length || !(typ || VORSATZ.has(erstes))) return { ohne: text, typ: null };
  return { ohne: rest.join(" "), typ };
}

/** Index über alle Strukturen; Teile und Punkte nur mit Ankern (ohne Anker erscheinen sie nirgends).
 *  Die Seite („rechts“, „links“) kommt nur mit, wenn der lateinische Name unter den sichtbaren mehrfach vorkommt. */
export function baueIndex(strukturen) {
  const sichtbar = strukturen.filter((struktur) => !["teil", "punkt"].includes(struktur.typ) || struktur.anker?.length);
  const haeufigkeit = new Map();
  for (const struktur of sichtbar) haeufigkeit.set(struktur.latein, (haeufigkeit.get(struktur.latein) ?? 0) + 1);
  const eintraege = sichtbar.map((struktur) => {
    const namen = [];
    const merke = (text, sprache, laenge) => {
      const roh = zerlege(normalisiere(text)).ohne;
      const norm = schreibweise(roh);
      if (norm) namen.push({ text: norm, woerter: norm.split(" "), roh: roh.split(" "), sprache, laenge: laenge ?? norm.length });
    };
    merke(struktur.latein, "latein");
    merke(struktur.deutsch, "deutsch");
    for (const begriff of struktur.suchbegriffe ?? []) merke(begriff, "begriff");
    for (const begriff of struktur.stichworte ?? []) merke(begriff, "stichwort");
    // Bei „Kapsel“ sind alle gleich gut: kurze lateinische Namen (Hüfte, Knie, Schulter) zuerst.
    for (const begriff of ARTNAMEN[struktur.aussehen] ?? []) merke(begriff, "stichwort", struktur.latein.length);
    // Alle Wörter der Struktur samt Körperregion und Art: für „Schleimbeutel Knie“ und „Schulterkapsel“.
    const umfeld = schreibweise(normalisiere(struktur.region)).split(" ").filter(Boolean);
    const art = struktur.typ === "band" && struktur.aussehen && struktur.aussehen !== "band" ? [] : (ARTWOERTER[struktur.typ] ?? []).map(schreibweise);
    const wortschatz = [...new Set([...namen.flatMap((name) => name.woerter), ...umfeld, ...art])];
    const seite = haeufigkeit.get(struktur.latein) > 1 ? struktur.seite : undefined;
    return { id: struktur.id, latein: struktur.latein, deutsch: struktur.deutsch ?? "", typ: struktur.typ, ebene: struktur.ebene, seite, namen, wortschatz };
  });
  return { eintraege };
}

/** Steht das Wort am Anfang eines Worts der Struktur, ganz oder in zwei Teilen („schulter|kapsel“, auch mit Fugen-s)?
 *  Kürzere Wörter („ISG“) müssen ganz stimmen. */
function passtZusammen(wort, wortschatz) {
  const beginnt = (teil) => wortschatz.some((w) => (teil.length < TEIL_MINDESTENS ? w === teil : w.startsWith(teil)));
  if (beginnt(wort)) return true;
  for (let i = TEIL_MINDESTENS; i <= wort.length - TEIL_MINDESTENS; i++) {
    if (!beginnt(wort.slice(i))) continue;
    const vorn = wort.slice(0, i);
    if (beginnt(vorn) || (vorn.length > TEIL_MINDESTENS && vorn.endsWith("s") && beginnt(vorn.slice(0, -1)))) return true;
  }
  return false;
}

/** Rang eines Namens: gleich 100, beginnt mit 80, Wortanfänge 60, Tippfehler 40 − 5 × Abstand (+ 1, wenn der ganze
 *  Name etwa so lang ist wie die Eingabe), sonst 0. */
function bewerte(name, eingabe, woerter) {
  if (name.text === eingabe) return GLEICH;
  if (name.text.startsWith(eingabe)) return 80;
  if (woerter.every((wort) => name.woerter.some((namenswort) => namenswort.startsWith(wort)))) return WORTANFANG;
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
  return 40 - 5 * summe + (Math.abs(name.text.length - eingabe.length) <= 2 ? 1 : 0);
}

/** Treffer {id, latein, deutsch, typ, ebene?, seite?}, der beste zuerst; Eingaben unter 2 Zeichen finden nichts.
 *  Höchstens `max`; nur wenn die Eingabe genau ein Name oder eine Zusammensetzung ist, die mehreren Strukturen gehört
 *  („Rotatorenmanschette“, „Schleimbeutel Knie“), kommen alle gleich guten, höchstens `HOECHSTENS`.
 *  ebene steht nur da, wenn die Struktur eine hat (für das Ebenen-Symbol im Vorschlag). */
export function suche(index, eingabe, max = 6) {
  // Mit Vorsatz „N.“, „Nervus“ steht ein Nerv vor Treffern anderer Typen, mit „A.“ eine Arterie, mit „V.“ eine Vene.
  const { ohne, typ: gesucht } = zerlege(normalisiere(eingabe));
  if (ohne.replaceAll(" ", "").length < 2) return [];
  const text = schreibweise(ohne);
  const woerter = text.split(" ");
  const rohWoerter = ohne.split(" ");
  let treffer = [];
  for (const eintrag of index.eintraege) {
    let bester = null;
    let benannt = 1; // 0, wenn der lateinische oder deutsche Name selbst passt, nicht nur ein Suchbegriff
    for (const name of eintrag.namen) {
      const wert = bewerte(name, text, woerter);
      if (wert <= 0) continue;
      if ((name.sprache === "latein" || name.sprache === "deutsch") && wert >= WORTANFANG) benannt = 0;
      // „kap“ meint eher die Kapsel als das Caput: Wer buchstabengleich passt, geht vor k/c- und z/c-Tausch.
      const getauscht = wert >= WORTANFANG && !rohWoerter.every((wort) => name.roh.some((w) => w.startsWith(wort))) ? 1 : 0;
      const kandidat = { wert, getauscht, sprache: SPRACHRANG[name.sprache], laenge: name.laenge };
      if (!bester || vergleiche(kandidat, bester) < 0) bester = kandidat;
    }
    if (bester) treffer.push({ ...bester, benannt, eintrag });
  }
  // Beginnt kein Name so, zählen auch zusammengesetzte Wörter, Körperregion und Art; sie gehen vor Tippfehlern.
  const hoechster = treffer.reduce((wert, t) => Math.max(wert, t.wert), 0);
  let alleBis = GLEICH; // ab diesem Rang kommen alle Treffer, auch über `max` hinaus
  if (hoechster <= WORTANFANG) {
    const schon = new Set(treffer.filter((t) => t.wert === WORTANFANG).map((t) => t.eintrag));
    const dazu = index.eintraege.filter((eintrag) => !schon.has(eintrag) && woerter.every((wort) => passtZusammen(wort, eintrag.wortschatz)));
    if (dazu.length) {
      const neu = new Set(dazu);
      treffer = [...treffer.filter((t) => !neu.has(t.eintrag)), ...dazu.map((eintrag) => ({ wert: ZUSAMMENGESETZT, getauscht: 0, sprache: 0, laenge: eintrag.latein.length, benannt: 1, eintrag }))];
      alleBis = ZUSAMMENGESETZT;
    }
  }
  const alle = treffer.filter((t) => t.wert >= alleBis).length;
  for (const t of treffer) {
    t.typ = TYPRANG[t.eintrag.typ] ?? 9;
    // „N. plantaris“ meint den Nerv, auch wenn „M. plantaris“ genauer trifft: Die gesuchte Art bekommt einen Zuschlag.
    if (gesucht && t.eintrag.typ === gesucht) t.wert += VORSATZ_ZUSCHLAG;
  }
  treffer.sort((a, b) => vergleiche(a, b) || a.typ - b.typ || a.benannt - b.benannt || a.laenge - b.laenge || a.eintrag.latein.localeCompare(b.eintrag.latein, "de"));
  return treffer.slice(0, Math.max(max, Math.min(alle, HOECHSTENS))).map(({ eintrag: { id, latein, deutsch, typ, ebene, seite } }) => ({
    id, latein, deutsch, typ, ...(ebene && { ebene }), ...(seite && { seite }),
  }));
}

/** Höherer Rang zuerst, bei Gleichstand die genaue Schreibweise, dann die bessere Sprache. */
function vergleiche(a, b) {
  return b.wert - a.wert || a.getauscht - b.getauscht || a.sprache - b.sprache;
}
