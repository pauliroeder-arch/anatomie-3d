// Verwechslungs-Trainer: welche zwei Strukturen wurden vertauscht? Gemerkt wird je Paar auf diesem Gerät, gezeigt wird es in
// „Heute“ und verglichen im Blatt „Vergleich“ (vergleichblatt.js). Ohne DOM.
import { normalisiere } from "./text.js";

const SCHLUESSEL = "atlas.verwechslungen.v1";
const HOECHSTENS = 60; // Paare; die ältesten fallen weg
export const AB_GEWICHT = 2; // ein einzelner Fehltipp im Modell reicht nicht: oft lag nur etwas davor
export const FEHLTIPP = 1;
export const FALSCHER_NAME = 2;

const paarName = (a, b) => [a, b].sort().join("|");

export function erstelleVerwechslungen({ speicher, jetzt = Date.now } = {}) {
  const holeSpeicher = () => {
    try {
      return speicher ?? localStorage;
    } catch {
      return null;
    }
  };
  let paare = {}; // „a|b“ → { n: wie oft, w: Gewicht, z: zuletzt (ms), g: seither richtig erkannte Schlüssel }
  try {
    const roh = JSON.parse(holeSpeicher()?.getItem(SCHLUESSEL) ?? "{}");
    for (const [k, p] of Object.entries(roh && typeof roh === "object" ? roh : {})) {
      if (k.split("|").length === 2 && Number.isFinite(p?.n) && Number.isFinite(p.w) && Number.isFinite(p.z)) paare[k] = { n: p.n, w: p.w, z: p.z, g: Array.isArray(p.g) ? p.g : [] };
    }
  } catch {
    /* kaputter oder fehlender Speicher: leer anfangen */
  }
  const sichere = () => {
    const alle = Object.entries(paare);
    if (alle.length > HOECHSTENS) paare = Object.fromEntries(alle.sort((x, y) => y[1].z - x[1].z).slice(0, HOECHSTENS));
    try {
      holeSpeicher()?.setItem(SCHLUESSEL, JSON.stringify(paare));
    } catch {
      /* ohne Speicher gilt es nur in dieser Sitzung */
    }
  };
  return {
    /** `gefragt` und `gewaehlt` (Schlüssel) wurden vertauscht. */
    merke(gefragt, gewaehlt, gewicht = FEHLTIPP) {
      if (!gefragt || !gewaehlt || gefragt === gewaehlt) return;
      const alt = paare[paarName(gefragt, gewaehlt)] ?? { n: 0, w: 0 };
      paare[paarName(gefragt, gewaehlt)] = { n: alt.n + 1, w: alt.w + gewicht, z: jetzt(), g: [] };
      sichere();
    },
    /** Auf Anhieb erkannt. Sind beide eines Paars seit der letzten Verwechslung erkannt, ist es erledigt. */
    gewusst(key) {
      let neu = false;
      for (const [name, p] of Object.entries(paare)) {
        if (!name.split("|").includes(key) || p.g.includes(key)) continue;
        neu = true;
        if (p.g.length) delete paare[name];
        else p.g = [key];
      }
      if (neu) sichere();
    },
    /** Paare, die sich zu üben lohnen: häufigste zuerst, dann die jüngsten. `[{ paar: [a, b], anzahl }]` */
    liste: () =>
      Object.entries(paare)
        .filter(([, p]) => p.w >= AB_GEWICHT)
        .sort((x, y) => y[1].w - x[1].w || y[1].z - x[1].z)
        .map(([name, p]) => ({ paar: name.split("|"), anzahl: p.n })),
  };
}

const TITEL = { U: "Ursprung", A: "Ansatz", I: "Innervation" };
const TITEL_PUNKT = { U: "Ursprung von", A: "Ansatz von" };
const REIHE = ["U", "A", "I", "Funktion"];
/** Reine Quellenvermerke: „(DC, WP)“, „(Abschnitt 4: …)“. Ein anderer Vermerk macht zwei Zeilen nicht verschieden. */
const VERMERK = /\s*\((?:(?:DC|WP)(?:\s*[,;/]\s*(?=DC|WP|Abschnitt)|(?=\))))*(?:Abschnitt \d[^)]*)?\)/g;
const ohneVermerk = (text) => normalisiere(text.replace(VERMERK, ""));

/** Kartenzeilen zweier Strukturen nebeneinander: `[{ titel, a, b, gleich }]`, Unterschiede zuerst. Nur Zeilen mit
 *  Text auf mindestens einer der beiden Karten; fehlt er der anderen, ist deren Text null. Zeilen ohne Überschrift
 *  stehen zusammen unter „Merkmale“. */
export function vergleiche(a, b) {
  const lies = (s) => {
    const zeilen = new Map();
    for (const z of s.kern ?? []) {
      const m = /^\*\*(.+?):\*\*\s*(.+)$/.exec(z);
      const [t, text] = m && !zeilen.has(m[1]) ? [m[1], m[2]] : ["Merkmale", zeilen.has("Merkmale") ? `${zeilen.get("Merkmale")} · ${z}` : z];
      if (z !== "nicht im Skript") zeilen.set(t, text);
    }
    return zeilen;
  };
  const x = lies(a), y = lies(b);
  const titel = [...new Set([...REIHE.filter((t) => x.has(t) || y.has(t)), ...x.keys(), ...y.keys()])];
  const zeilen = titel.map((t) => {
    const p = x.get(t) ?? null, q = y.get(t) ?? null;
    return { titel: (a.typ === "punkt" ? TITEL_PUNKT[t] : null) ?? TITEL[t] ?? t, a: p, b: q, gleich: p !== null && q !== null && ohneVermerk(p) === ohneVermerk(q) };
  });
  return [...zeilen.filter((z) => !z.gleich), ...zeilen.filter((z) => z.gleich)];
}
