// „Fragen aus der Schule“: selbst aufgeschriebene Prüfungsfragen mit Stichworten. Rein, ohne DOM. Gespeichert als `heute.fragen`:
// { id, frage, antwort, bereich, z }, Gelöschtes als { id, weg: true, z }, sonst käme es vom anderen Gerät zurück.
export const MAX_FRAGEN = 60; // neu anlegen geht bis hier
export const MAX_FRAGE = 200;
export const MAX_ANTWORT = 500;
export const BEREICHE = ["obere", "untere", "rumpf", "kopf"];
/** Eigene Fragen je Gespräch nach Dauer in Minuten. */
export const ANZAHL = { 5: 1, 10: 2, 15: 3, 30: 5 };
const MAX_BEIDE = 2 * MAX_FRAGEN; // zwei volle Geräte zusammen: beim Abgleich geht nichts still verloren
const MAX_WEG = 100; // so viele Löschvermerke reichen für den Abgleich zweier Geräte

const idGut = (id) => typeof id === "string" && /^[a-z0-9-]{1,40}$/.test(id);
const alsFrage = (text) => (typeof text === "string" ? text.replace(/[\s\p{Cc}]+/gu, " ").trim().slice(0, MAX_FRAGE).trim() : "");
const alsAntwort = (text) => (typeof text === "string" ? text.replace(/\r\n?/g, "\n").replace(/[^\P{Cc}\n]/gu, " ").trim().slice(0, MAX_ANTWORT).trim() : "");

function eintrag(roh) {
  if (!roh || typeof roh !== "object" || !idGut(roh.id) || !Number.isFinite(roh.z) || roh.z <= 0) return null;
  if (roh.weg === true) return { id: roh.id, weg: true, z: roh.z };
  const frage = alsFrage(roh.frage);
  return frage ? { id: roh.id, frage, antwort: alsAntwort(roh.antwort), bereich: BEREICHE.includes(roh.bereich) ? roh.bereich : null, z: roh.z } : null;
}

/** Bei gleicher Zeit gewinnt das Löschen, sonst der Text: So kommt auf beiden Geräten dasselbe heraus. */
const gewinnt = (a, b) => a.z - b.z || Boolean(a.weg) - Boolean(b.weg) || (JSON.stringify(a) > JSON.stringify(b) ? 1 : -1);
const reihe = (a, b) => (a.id < b.id ? -1 : 1);

/** Liste aus dem Speicher oder einer Datei: Unbrauchbares fällt weg, je Kennung bleibt die jüngste Fassung. */
export function normalisiereFragen(roh) {
  if (!Array.isArray(roh)) return [];
  const je = new Map();
  for (const r of roh.slice(0, 2 * (MAX_BEIDE + MAX_WEG))) {
    const e = eintrag(r);
    if (e && (!je.has(e.id) || gewinnt(e, je.get(e.id)) > 0)) je.set(e.id, e);
  }
  const neueste = (liste, n) => liste.sort((a, b) => b.z - a.z || reihe(a, b)).slice(0, n);
  const alle = [...je.values()];
  return [...neueste(alle.filter((e) => !e.weg), MAX_BEIDE), ...neueste(alle.filter((e) => e.weg), MAX_WEG)].sort(reihe);
}
export const vereinigeFragen = (a, b) => normalisiereFragen([...(a ?? []), ...(b ?? [])]);

/** Die gesammelten Fragen, neueste zuerst. */
export const fragenVon = (heute) => (heute?.fragen ?? []).filter((f) => !f.weg).sort((a, b) => b.z - a.z || reihe(a, b));

const mitFragen = (heute, fragen) => ({ ...structuredClone(heute), fragen: normalisiereFragen(fragen) });

/** Jünger als die alte Fassung, auch wenn die auf einem Gerät mit vorgehender Uhr entstand: Sonst käme sie beim Abgleich zurück. */
const nach = (alt, id, ms) => Math.max(ms, (alt.find((f) => f.id === id)?.z ?? 0) + 1);

/** Frage anlegen (ohne `id`) oder ändern. Leere Fragen und neue bei voller Liste ändern nichts (dasselbe Objekt zurück). */
export function setzeFrage(heute, { id, frage, antwort = "", bereich = null }, ms) {
  const alt = heute.fragen ?? [];
  const da = alt.some((f) => f.id === id && !f.weg);
  if (!alsFrage(frage) || (!da && fragenVon(heute).length >= MAX_FRAGEN)) return heute;
  let neu = id;
  if (!da) for (let n = 0; !neu || alt.some((f) => f.id === neu); n++) neu = `${Math.round(ms).toString(36)}-${n}`;
  return mitFragen(heute, [...alt.filter((f) => f.id !== neu), { id: neu, frage, antwort, bereich, z: nach(alt, neu, ms) }]);
}

export function loescheFrage(heute, id, ms) {
  const alt = heute.fragen ?? [];
  if (!alt.some((f) => f.id === id && !f.weg)) return heute;
  return mitFragen(heute, [...alt.filter((f) => f.id !== id), { id, weg: true, z: nach(alt, id, ms) }]);
}

/** Gespräche für den Plan aus pruefung.js. `bereiche`: Menge der Bereiche im Stoff (null: alles); ohne Bereich passt eine Frage immer. */
export function eigeneGespraeche(fragen, { dauer, bereiche = null, zufall = Math.random }) {
  const rest = fragen.filter((f) => !bereiche || !f.bereich || bereiche.has(f.bereich));
  const da = [];
  while (rest.length && da.length < (ANZAHL[dauer] ?? 1)) da.push(rest.splice(Math.floor(zufall() * rest.length), 1)[0]);
  return da.map((f) => ({
    key: `eigen:${f.id}`,
    struktur: { id: `eigen-${f.id}`, typ: "eigen", latein: f.frage, region: "" },
    schritte: [{ id: "eigen", art: "eigen", feld: "eigen", felder: ["eigen"], frage: f.frage, antwort: f.antwort }],
  }));
}
