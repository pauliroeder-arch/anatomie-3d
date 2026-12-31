// Fall-Modus (Logik): klinische Fälle aus data/faelle.json – Ziele, Ebenen, Auswahl und Reihenfolge. Rein, ohne DOM.
// Die Lösung steht als IDs der rechten Seite in den Daten; gewertet wird über Schlüssel (`typ:latein`), also seitenlos.
import { liesJson } from "./eingebettet.js";
import { schluessel } from "./pruefen.js";
import { EBENE_DER_ART } from "./quiz.js";
import { istFaellig } from "./leitner.js";

export const PRAEFIX = "fall:";
export const REGIONEN = ["obere Extremität", "untere Extremität", "Rumpf"];
export const STUFEN = [1, 2, 3];
/** Gruppe aus region.js zur Region eines Falls (für Punkt-Marker und den Regions-Filter). */
export const GRUPPE_DER_REGION = { "obere Extremität": "obere", "untere Extremität": "untere", Rumpf: "rumpf" };

export const schluesselVon = (id) => `${PRAEFIX}${id}`;

const text = (x) => typeof x === "string" && x.length > 0;

/** Inhalt von faelle.json → Liste; Unvollständiges fällt weg. */
export function normalisiereFaelle(daten) {
  const roh = Array.isArray(daten) ? daten : daten?.faelle;
  if (!Array.isArray(roh)) return [];
  return roh
    .filter((f) => f && [f.id, f.titel, f.fall, f.frage].every(text) && Array.isArray(f.loesung) && f.loesung.length && (f.modus === "eine" || f.modus === "alle"))
    .map((f) => ({ ...f, quellen: f.quellen ?? [], erklaerung: f.erklaerung ?? "", hinweis: f.hinweis ?? "" }));
}

/** Fälle aus der Einzeldatei (<script id="daten-faelle">) oder, in der Entwicklungsfassung, aus data/faelle.json. */
export async function ladeFaelle(dokument, holen = (adresse) => fetch(adresse)) {
  const eingebettet = dokument.getElementById("daten-faelle");
  if (eingebettet) return normalisiereFaelle(liesJson(eingebettet.textContent));
  const antwort = await holen("data/faelle.json");
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return normalisiereFaelle(await antwort.json());
}

const strukturenVon = (fall, nachId) => fall.loesung.map((id) => nachId.get(id)).filter(Boolean);

/** Gesuchte Schlüssel eines Falls. */
export const zieleVon = (fall, nachId) => new Set(strukturenVon(fall, nachId).map(schluessel));

/** Ebenen-Stand zum Zeigen: Knochen und die Ebenen der Lösung an, alle anderen aus (sie verdeckten die Lösung). */
export function ebenenFuer(fall, nachId) {
  const an = new Set(strukturenVon(fall, nachId).map((s) => EBENE_DER_ART[s.typ] ?? s.ebene));
  return { knochen: true, baender: an.has("baender"), nerven: an.has("nerven"), muskeln: an.has("muskeln"), organe: false };
}

/** Fälle nach Region und Schwierigkeit; leere Angabe: alle. */
export const filtere = (faelle, { region = null, schwierigkeit = null } = {}) =>
  faelle.filter((f) => (!region || f.region === region) && (!schwierigkeit || f.schwierigkeit === schwierigkeit));

/** Fällige zuerst, dann neue, dann der Rest; innerhalb leicht vor schwer, sonst Datenreihenfolge. `karte(key)` wie
 *  `fortschritt.karte`, `tag` = Lerntag. */
export function ordneFaelle(faelle, karte, tag) {
  const rang = (f) => {
    const k = karte(schluesselVon(f.id));
    return !k ? 1 : istFaellig(k, tag) ? 0 : 2;
  };
  return faelle
    .map((f, i) => ({ f, i, r: rang(f) }))
    .sort((a, b) => a.r - b.r || a.f.schwierigkeit - b.f.schwierigkeit || a.i - b.i)
    .map(({ f }) => f);
}

/** Kapitel „Fälle · <Region>“ für „Heute“ (Form wie die Kapitel aus heute.js). */
export function kapitelFaelle(faelle) {
  return REGIONEN.map((region) => ({ id: `faelle|${region}`, region, titel: `Fälle: ${region}`, schluessel: faelle.filter((f) => f.region === region).map((f) => schluesselVon(f.id)) })).filter((k) => k.schluessel.length);
}

/** Engstellen (mit Lähmungsbild) der gesuchten Nerven. */
export const engstellenDes = (fall, engstellen) => fall.loesung.flatMap((id) => engstellen.filter((e) => e.nerv === id));

/** Quellenangaben lesbar: Links zu DocCheck und Wikipedia bleiben Links, alles andere ist nur Text. */
export function quellenTeile(quellen) {
  return quellen.map((q) => {
    const m = /^https:\/\/(flexikon\.doccheck\.com|de\.wikipedia\.org)\/(?:.*\/)?([^/?#]+)/.exec(q);
    if (m) {
      let name = m[2];
      try {
        name = decodeURIComponent(name);
      } catch {
        /* dann wie in der Adresse */
      }
      return { titel: `${m[1].startsWith("de.") ? "Wikipedia" : "DocCheck"}: ${name.replaceAll("_", " ")}`, url: q };
    }
    return { titel: q.replace(/^zusammenfassung\s+(\d+\w?)\s+/, "Zusammenfassung, Abschnitt $1: "), url: null };
  });
}
