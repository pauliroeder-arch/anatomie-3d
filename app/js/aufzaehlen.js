// „Zählen Sie auf: Adduktoren.“ Muskelgruppen aus dem Skript frei aufzählen (Idee 8 der Recherche). Rein, ohne DOM.
// Erkannt wird Wort für Wort, damit auch Diktiertes ohne Kommas zählt, dazu Kurzformen wie „Adductor longus, brevis, magnus“.
import { achsSchritt } from "./achsen.js";
import { normalisiere } from "./text.js";
import { damerau } from "./suche.js";
import { grenze, schluessel } from "./pruefen.js";
import { bewegungName, frageText, ortVon } from "./bewegung.js";

export const MINDEST_MUSKELN = 3; // kleinere Gruppen lohnen keine Aufzählung
const UEBERFLUESSIG = new Set(["m", "mm", "musculus", "musculi", "muskel", "und", "dann", "noch", "der", "die", "das", "aeh", "auch", "sowie"]);
/** Ortsangaben am Namensende, die in ihrer Gruppe niemand mitsagen muss („Obliquus externus“, „Biceps“). */
const ORT = new Set(["abdominis", "femoris", "brachii", "manus", "pedis", "lumborum", "dorsi", "latae"]);

/** Vergleichswörter; „Bizeps“ = „Biceps“. */
const woerterAus = (text) => normalisiere(text).split(" ").filter((w) => w && !UEBERFLUESSIG.has(w)).map((w) => w.replace(/[kz]/g, "c"));
/** „M. deltoideus, Pars spinalis“ → „M. deltoideus“: Aufgezählt wird der Muskel, nicht seine Teile. */
export const stammname = (latein) => latein.split(",")[0].trim();
const hatOrt = (b) => Boolean(ortVon(b));
const gruppeVonMuskel = (s) => (s.mehr ?? []).map((z) => /^\*\*Gruppe:\*\*\s*(.+)$/.exec(z)?.[1]?.trim()).find(Boolean) ?? null;

/** Muskelgruppen aus dem Skript mit mindestens drei Muskeln, in Datenreihenfolge:
 *  [{ id, titel, region, muskeln: [{ name, ids }], schluessel }] (`ids`: rechte oder unpaare Teile). */
export function muskelgruppen(strukturen) {
  const gruppen = new Map();
  for (const s of strukturen) {
    const titel = s.typ === "muskel" && s.im_skript !== false && s.seite !== "links" ? gruppeVonMuskel(s) : null;
    if (!titel) continue;
    if (!gruppen.has(titel)) gruppen.set(titel, { id: `gruppe:${titel}`, titel, region: s.region, muskeln: new Map(), schluessel: [] });
    const g = gruppen.get(titel), name = stammname(s.latein);
    if (!g.muskeln.has(name)) g.muskeln.set(name, { name, ids: [] });
    g.muskeln.get(name).ids.push(s.id);
    g.schluessel.push(schluessel(s));
  }
  return [...gruppen.values()].map((g) => ({ ...g, muskeln: [...g.muskeln.values()] })).filter((g) => g.muskeln.length >= MINDEST_MUSKELN);
}

/** „Welche Muskeln arbeiten bei der Flexion im Kniegelenk?“ als Gruppe: Aufgezählt werden die Hauptmuskeln, Mitspieler sind
 *  Bonus, Gegenspieler falsch (wie im Bewegungs-Modus, siehe bewerteMuskeln). Nur Bewegungen mit mindestens zwei Hauptmuskeln
 *  und einem Gelenk in der Frage; „Flexion im Grundgelenk (MCP)“ allein wäre mehrdeutig. */
export function bewegungsgruppen(bewegungen, strukturen) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const aus = [];
  for (const b of bewegungen) {
    if (!hatOrt(b)) continue;
    const haupt = b.agonisten.map((id) => nachId.get(id));
    if (haupt.some((s) => !s || s.im_skript === false)) continue; // nur, was ganz zu sehen und im Stoff ist
    const muskeln = new Map();
    for (const s of haupt) {
      const name = stammname(s.latein);
      if (!muskeln.has(name)) muskeln.set(name, { name, ids: [] });
      muskeln.get(name).ids.push(s.id);
    }
    if (muskeln.size < 2) continue;
    // Teile eines Muskels können verschieden arbeiten: Hauptmuskel geht vor Mitspieler vor Gegenspieler.
    const staemme = (ids) => ids.map((id) => nachId.get(id)).filter(Boolean).map((s) => stammname(s.latein));
    const mit = new Set(staemme(b.synergisten).filter((n) => !muskeln.has(n)));
    const gegen = new Set(staemme(b.antagonisten).filter((n) => !muskeln.has(n) && !mit.has(n)));
    aus.push({ id: `gruppe:${b.id}`, titel: `${bewegungName(b)} ${ortVon(b)}`, frage: frageText(b), gelenk: b.gelenk, region: haupt[0].region, muskeln: [...muskeln.values()], mit, gegen, schluessel: haupt.map((s) => schluessel(s)), danach: achsSchritt(b) });
  }
  return aus;
}

/** Alle Muskelnamen mit den Stämmen, die sie meinen: Latein, Deutsch und Gruppennamen („Quadriceps“ meint vier), dazu Synonyme
 *  („Peroneus longus“, „Deltamuskel“), soweit nicht schon ein anderer Muskel so heißt. */
export function baueMuskelnamen(strukturen) {
  const namen = new Map(); // Vergleichsform → Set der Stämme
  const heimat = new Map(); // Stamm → Gruppe, für „gehört zu …“
  const merke = (text, stamm) => {
    const form = woerterAus(text).join(" ");
    if (form.length < 4) return;
    if (!namen.has(form)) namen.set(form, new Set());
    namen.get(form).add(stamm);
  };
  for (const s of strukturen) {
    if (s.typ !== "muskel" || s.seite === "links") continue;
    const stamm = stammname(s.latein);
    merke(stamm, stamm);
    if (s.latein === stamm && s.deutsch) merke(s.deutsch, stamm);
    for (const b of s.suchbegriffe ?? []) merke(b, stamm);
    if (!heimat.has(stamm)) heimat.set(stamm, gruppeVonMuskel(s) ?? s.region ?? "");
  }
  const vergeben = new Set(namen.keys());
  for (const s of strukturen) {
    if (s.typ !== "muskel" || s.seite === "links") continue;
    for (const b of [...(s.stichworte ?? []), ...(s.jede ?? [])]) if (!vergeben.has(woerterAus(b).join(" "))) merke(b, stammname(s.latein));
  }
  return { namen: [...namen].map(([form, staemme]) => ({ form, laenge: form.split(" ").length, staemme: [...staemme] })), heimat };
}

/** Namen, die nur innerhalb dieser Gruppe eindeutig sind: ohne Ortsangabe am Ende. */
function kurznamen(gruppe) {
  const zahl = new Map();
  for (const { name } of gruppe.muskeln) {
    const w = woerterAus(name);
    if (w.length < 2 || !ORT.has(w.at(-1))) continue;
    const form = w.slice(0, -1).join(" ");
    zahl.set(form, [...(zahl.get(form) ?? []), name]);
  }
  return [...zahl].filter(([, s]) => s.length === 1).map(([form, staemme]) => ({ form, laenge: form.split(" ").length, staemme }));
}

/** Was wurde genannt? `{ genannt, fehlt, fremd: [{ name, gehoertZu }] }`, Namen als Stämme, in der Reihenfolge des Nennens. */
export function erkenneMuskeln(text, gruppe, muskelnamen) {
  const erwartet = new Set(gruppe.muskeln.map((m) => m.name));
  const namen = [...kurznamen(gruppe), ...muskelnamen.namen];
  const w = woerterAus(text);
  const alle = new Set();
  /** Bester Name, der bei diesen Wörtern beginnt: viele Wörter und wenig Tippfehler; bei Gleichstand der aus der Gruppe. */
  const beste = (ab) => {
    let bester = null;
    for (const n of namen) {
      if (n.laenge > ab.length) continue;
      const g = grenze(n.form.length);
      const d = damerau(ab.slice(0, n.laenge).join(" "), n.form, g);
      if (d > g) continue;
      const wert = d - 2 * n.laenge - (n.staemme.every((s) => erwartet.has(s)) ? 0.5 : 0);
      if (!bester || wert < bester.wert) bester = { ...n, wert };
    }
    return bester;
  };
  let vorher = null; // Wörter des zuletzt erkannten Namens, für „… longus, brevis“
  let davor = []; // noch nicht verstandene Wörter, für „großer, mittlerer und kleiner Gesäßmuskel“
  for (let i = 0; i < w.length; ) {
    const kurz = vorher?.length > 1 ? beste([...vorher.slice(0, -1), w[i]]) : null;
    const treffer = beste(w.slice(i));
    if (treffer) {
      vorher = treffer.form.split(" ");
      for (const x of vorher.length > 1 ? davor : []) {
        const auch = beste([x, ...vorher.slice(1)]);
        if (auch?.laenge === vorher.length) auch.staemme.forEach((s) => alle.add(s));
      }
      davor = [];
      treffer.staemme.forEach((s) => alle.add(s));
      i += treffer.laenge;
    } else if (kurz && kurz.laenge === vorher.length) {
      kurz.staemme.forEach((s) => alle.add(s));
      vorher = kurz.form.split(" ");
      i += 1;
    } else davor.push(w[i++]);
  }
  const genannt = [...alle].filter((s) => erwartet.has(s));
  return {
    genannt,
    ...(gruppe.mit ? { mit: [...alle].filter((s) => gruppe.mit.has(s)) } : {}),
    fehlt: gruppe.muskeln.map((m) => m.name).filter((s) => !alle.has(s)),
    fremd: [...alle].filter((s) => !erwartet.has(s) && !gruppe.mit?.has(s)).map((name) => ({ name, gehoertZu: muskelnamen.heimat.get(name) ?? "", ...(gruppe.gegen?.has(name) ? { gegen: true } : {}) })),
  };
}
