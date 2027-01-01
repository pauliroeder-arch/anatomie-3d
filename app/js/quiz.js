// Quiz: Vorrat, Fragen und Wertung. Rein, ohne DOM.
import { normalisiere } from "./text.js";
import { baueNamen, schluessel, pruefeName, pruefeInnervation, pruefeMuskeln, pruefeGebiet, genannteNerven, namensform } from "./pruefen.js";
import { kernWert } from "./kernwert.js";

export const EBENE_DER_ART = { knochen: "knochen", teil: "knochen", punkt: "knochen", band: "baender", muskel: "muskeln", nerv: "nerven" };
export const ART_NAME = { muskel: "Muskel", punkt: "Knochenpunkt", knochen: "Knochen", teil: "Teil des Hüftbeins", band: "Ebene Bänder", nerv: "Nerv" };
const TITEL_MUSKEL = { U: "Ursprung", A: "Ansatz", I: "Innervation" };
const TITEL_PUNKT = { U: "Ursprung von", A: "Ansatz von" };

/** Knorpel, Organe und alles Unbekannte wird nicht abgefragt (Nerven schon: Name und Versorgungsgebiet). */
export function abfragbar(struktur) {
  return struktur.typ in EBENE_DER_ART;
}

/** Wird diese Struktur auch wirklich gefragt? Bänder, die nicht im Skript stehen (Kapseln, Schleimbeutel …), sind nur zum
 *  Ansehen. Gilt für Quiz, Kapitel und mündliche Prüfung gleich. */
export const wirdGefragt = (struktur) => abfragbar(struktur) && !(struktur.typ === "band" && struktur.im_skript === false);

/** Abfragbare Strukturen eingeschalteter Ebenen, ein Eintrag je Schlüssel (links/rechts zusammen), in Datenreihenfolge. */
export function vorrat(strukturen, ebenenAn) {
  const eintraege = new Map();
  for (const struktur of strukturen) {
    if (!wirdGefragt(struktur) || !ebenenAn[EBENE_DER_ART[struktur.typ]]) continue;
    const key = schluessel(struktur);
    if (!eintraege.has(key)) eintraege.set(key, { schluessel: key, ids: [] });
    eintraege.get(key).ids.push(struktur.id);
  }
  return [...eintraege.values()];
}

/** Text nach „**U:** “, „**A:** “, „**I:** “; eine Zeile darf mehrere enthalten („**A:** x; **U:** y“). */
export function kernWerte(kern) {
  const werte = {};
  for (const zeile of kern ?? []) {
    const marken = [...String(zeile).matchAll(/\*\*([^*]+?):\*\*\s*/g)];
    marken.forEach((marke, i) => {
      const ende = i + 1 < marken.length ? marken[i + 1].index : zeile.length;
      const text = zeile.slice(marke.index + marke[0].length, ende).trim().replace(/;$/, "").trim();
      if (["U", "A", "I"].includes(marke[1]) && text && !(marke[1] in werte)) werte[marke[1]] = text;
    });
  }
  return werte;
}

/** Die Muskeln im Gebiet eines Nervs: eindeutige Schlüssel (links/rechts zusammen) mit lateinischem Namen. */
export function gebietMuskeln(struktur, nachId) {
  const eindeutig = new Map();
  for (const id of struktur.gebiet ?? []) {
    const muskel = nachId.get(id);
    if (muskel && !eindeutig.has(schluessel(muskel))) eindeutig.set(schluessel(muskel), muskel.latein);
  }
  return [...eindeutig].map(([key, name]) => ({ schluessel: key, name }));
}

/** Was der Nerv auch versorgt, ohne dass man es nennen muss: über seine Äste, „oder“, oder nicht im Skript. Zählt als richtig. */
export function auchVersorgt(struktur, nachId) {
  return gebietMuskeln({ gebiet: struktur.gebiet_schwach }, nachId).filter((m) => !gebietMuskeln(struktur, nachId).some((g) => g.schluessel === m.schluessel));
}

/** Die Felder, die zu einer Struktur abgefragt werden. `nachId` (ID → Struktur) braucht nur die Nervenfrage nach Muskeln. */
export function frage(struktur, nachId = new Map()) {
  const art = struktur.typ;
  const kern = kernWerte(struktur.kern);
  const felder = [{
    name: "name",
    titel: "Name",
    loesung: struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein,
    pruefung: "auto",
  }];
  if (art === "muskel") {
    for (const name of ["U", "A", "I"]) {
      // Innervation: automatisch nur, wo die Lösung einen der bekannten Nerven nennt (Hirnnerven, Ansa cervicalis: selbst prüfen).
      const auto = name === "I" && genannteNerven(kern[name]).length > 0;
      if (kern[name]) felder.push({ name, titel: TITEL_MUSKEL[name], loesung: kern[name], pruefung: auto ? "auto" : "selbst" });
    }
  } else if (art === "punkt") {
    for (const name of ["U", "A"]) {
      if (kern[name]) {
        felder.push({ name, titel: TITEL_PUNKT[name], loesung: kern[name], pruefung: struktur.abfrage?.[name] ? "auto" : "selbst" });
      }
    }
  } else if (art === "nerv" && gebietMuskeln(struktur, nachId).length) {
    felder.push({
      name: "M",
      titel: "Welche Muskeln versorgt er?",
      hilfe: "Mehrere Muskeln, mit Komma getrennt",
      loesung: gebietMuskeln(struktur, nachId).map((m) => m.name).join(", "),
      pruefung: "gebiet",
    });
  }
  return { id: struktur.id, schluessel: schluessel(struktur), art, felder };
}

/** Der Freitext fragt die Funktion nur, wenn sie an der Karte offen ist (sonst würde sie dort nie erledigt), selbst bewertet
 *  wie Ursprung und Ansatz. `fragenDaten.teile` (teile.js): die Runde fragt nur diese. */
export function mitFunktion(fragenDaten, offen, struktur) {
  const loesung = struktur.typ === "muskel" ? kernWert(struktur.kern, "Funktion") : undefined;
  if (!loesung || !offen?.includes("Funktion") || (fragenDaten.teile && !fragenDaten.teile.includes("Funktion"))) return fragenDaten;
  return { ...fragenDaten, felder: [...fragenDaten.felder, { name: "Funktion", titel: "Funktion", loesung, pruefung: "selbst" }] };
}

/** Alles, was die Prüfregeln brauchen: Namen und Strukturen nach ID. */
export function bauePruefkontext(strukturen) {
  return { namen: baueNamen(strukturen), nachId: new Map(strukturen.map((s) => [s.id, s])) };
}

/** Was ein falscher Name tatsächlich meint: „Gluteus medius“ ist eine andere Struktur, „Trapezius“ der ganze Muskel statt des Teils. */
export function namensHinweis(antwort, key, { namen, nachId }) {
  const form = namensform(antwort), name = antwort.trim(), keys = [...((form && namen.meint.get(form)) || [])];
  // „Psoas“ oder „Epicondylus lateralis“: der Anfang des vollen Namens, nur ein Teil davon fehlt
  const kurz = form.length > 3 && (namen.nachSchluessel.get(key) ?? []).some((n) => n.startsWith(`${form} `));
  if (keys.includes(key) || kurz) return `„${name}“ stimmt, ist aber nicht genau genug`;
  const teil = form && [...nachId.values()].find((s) => schluessel(s) === key)?.teilnamen?.some((n) => namensform(n) === form);
  if (teil) return `„${name}“ ist nur ein ${key.startsWith("nerv:") ? "Ast" : "Teil"} davon`;
  if (keys.length > 1) return "";
  const andere = [...nachId.values()].find((s) => schluessel(s) === keys[0]);
  return andere ? `„${name}“ ist eine andere Struktur${normalisiere(andere.latein) === normalisiere(name) ? "" : `: ${andere.latein}`}` : "";
}

/** Was an einer Aufzählung nicht stimmte: nur zu grob benannt oder wirklich fremd. */
const danebenText = ({ ungenau, fremd }) =>
  `${ungenau.length ? `; nicht genau genug: ${ungenau.join(", ")}` : ""}${fremd.length ? `; gehört nicht hierher: ${fremd.join(", ")}` : ""}`;

/** Wertung je Feld. Selbstprüfung: leer ist falsch, sonst offen (`null`), bis die Person entscheidet. */
export function werte(frageDaten, antworten, struktur, kontext) {
  return frageDaten.felder.map((feld) => {
    const antwort = antworten?.[feld.name] ?? "";
    const wertung = { feld: feld.name, antwort, richtig: null, hinweis: "" };
    if (feld.pruefung === "selbst") {
      wertung.richtig = antwort.trim() ? null : false;
    } else if (feld.name === "name") {
      wertung.richtig = pruefeName(antwort, frageDaten.schluessel, kontext.namen);
      if (!wertung.richtig) wertung.hinweis = namensHinweis(antwort, frageDaten.schluessel, kontext);
    } else if (feld.pruefung === "liste") {
      // Fokus-Fragen: Liste von Muskeln oder Knochen, alle müssen genannt sein, nichts Fremdes.
      const ergebnis = pruefeMuskeln(antwort, feld.erwartet, kontext.namen, feld.praefix);
      wertung.richtig = ergebnis.richtig;
      wertung.hinweis = `${ergebnis.gefunden.length} von ${feld.erwartet.length} genannt`;
      wertung.hinweis += danebenText(ergebnis);
    } else if (feld.pruefung === "gebiet") {
      const erwartet = gebietMuskeln(struktur, kontext.nachId).map((m) => m.schluessel);
      const dazu = auchVersorgt(struktur, kontext.nachId);
      const ergebnis = pruefeGebiet(antwort, erwartet, kontext.namen, dazu.map((m) => m.schluessel));
      wertung.richtig = ergebnis.richtig;
      wertung.hinweis = `${ergebnis.gefunden.length} von ${erwartet.length} genannt (ab ${ergebnis.noetig} gilt als richtig)`;
      if (ergebnis.dazu.length) wertung.hinweis += `; stimmt auch: ${dazu.filter((m) => ergebnis.dazu.includes(m.schluessel)).map((m) => m.name).join(", ")}`;
      wertung.hinweis += danebenText(ergebnis);
    } else if (feld.name === "I") {
      wertung.richtig = pruefeInnervation(antwort, feld.loesung);
    } else {
      const erwartet = struktur.abfrage[feld.name].map((id) => schluessel(kontext.nachId.get(id)));
      const ergebnis = pruefeMuskeln(antwort, erwartet, kontext.namen);
      wertung.richtig = ergebnis.richtig;
      wertung.hinweis = `${ergebnis.gefunden.length} von ${erwartet.length} genannt`;
      wertung.hinweis += danebenText(ergebnis);
    }
    return wertung;
  });
}

/** `null`, solange eine Wertung offen ist, sonst „alle richtig“. */
export function frageRichtig(wertungen) {
  if (wertungen.some((w) => w.richtig === null)) return null;
  return wertungen.every((w) => w.richtig === true);
}
