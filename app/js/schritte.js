// Schritte einer Frage je Antwortart: aus den Feldern der Frage werden Zeig- und Chip-Schritte. Rein, ohne DOM.
// Was sich nicht sinnvoll als Chips oder Zeigen stellen lässt (zu wenige echte Ablenker), fällt weg; bleibt nichts,
// gibt es `[]` und die Frage wird zur Karteikarte.
import { auchVersorgt, EBENE_DER_ART, gebietMuskeln } from "./quiz.js";
import { EIGENES_NETZ } from "./isolieren.js";
import { schluessel } from "./pruefen.js";
import { baueChips, kernWert } from "./chips.js";
import { TEIL_NAME } from "./teile.js";

export const ARTEN = [
  { id: "zeigen", text: "Zeigen", lang: "Im 3D zeigen" },
  { id: "chips", text: "Chips", lang: "Aus Antworten wählen" },
  { id: "karte", text: "Karte", lang: "Karteikarte" },
  { id: "frei", text: "Text", lang: "Freitext (Profi)" },
];
export const VORGABE_ART = "zeigen";

const TITEL = { ...TEIL_NAME, M: "Welche Muskeln versorgt er?" };

/** Strukturen, die im 3D ein eigenes Netz haben (Muskel, Knochen, Band, Nerv): nur sie lassen sich anzeigen. */
export const istZeigbar = (struktur) => ["muskel", "knochen", "band", "nerv"].includes(struktur.typ) && EIGENES_NETZ.has(struktur.typ);

const nameVon = (s) => (s.deutsch ? `${s.latein} (${s.deutsch})` : s.latein);

/** Alle Teile, aus denen die Frage zu dieser Struktur besteht (die Funktion hat in quiz.js kein eigenes Feld). */
export const teileVon = (struktur, fragenDaten) => [
  ...fragenDaten.felder.map((f) => f.name),
  ...(struktur.typ === "muskel" && kernWert(struktur.kern, "Funktion") !== undefined ? ["Funktion"] : []),
];

/** Schritte zu einer Frage in der Antwortart `art` ("zeigen" oder "chips"). Jeder Schritt:
 *  `{ name, kurz, titel, typ: "chips" | "zeigen", loesung, … }`. */
export function baueSchritte({ art, struktur, fragenDaten, strukturen, kontext, zufall = Math.random }) {
  const felder = fragenDaten.teile ?? teileVon(struktur, fragenDaten); // `teile`: nur, was noch nicht saß
  const schritte = [];
  for (const name of felder) {
    const feld = fragenDaten.felder.find((f) => f.name === name);
    const loesung = feld?.loesung ?? kernWert(struktur.kern, name);
    const kopf = { name, kurz: TEIL_NAME[name] ?? name, titel: feld?.titel ?? TITEL[name] ?? name, loesung };
    if (art === "zeigen" && name === "name" && istZeigbar(struktur)) {
      schritte.push({
        ...kopf,
        kurz: "Lage",
        titel: "Lage", // der Name steht in der Aufgabe, gefragt ist die Stelle
        typ: "zeigen",
        modus: "eine",
        aufgabe: `Tippe auf: ${nameVon(struktur)}`,
        ziele: new Set([schluessel(struktur)]),
        ebenen: [EBENE_DER_ART[struktur.typ]],
        kandidaten: strukturen.filter((s) => s.typ === struktur.typ),
      });
      continue;
    }
    if (art === "zeigen" && name === "M") {
      const gebiet = gebietMuskeln(struktur, kontext.nachId);
      if (gebiet.length) {
        schritte.push({
          ...kopf,
          typ: "zeigen",
          modus: "alle",
          aufgabe: `Tippe auf die Muskeln, die der ${struktur.latein} versorgt`,
          ziele: new Set(gebiet.map((m) => m.schluessel)),
          auch: new Set(auchVersorgt(struktur, kontext.nachId).map((m) => m.schluessel)),
          mindestens: Math.max(1, Math.ceil(gebiet.length / 2)),
          ebenen: ["muskeln"],
          kandidaten: strukturen.filter((s) => s.typ === "muskel"),
        });
        continue;
      }
    }
    const chips = baueChips({ struktur, feld: name, strukturen, kontext, zufall });
    if (chips) schritte.push({ ...kopf, typ: "chips", ...chips, titel: kopf.titel });
    // Kein sauberer Kern oder zu wenige echte Ablenker (z. B. lange Fließtexte bei Kopf und Hals): dieses Feld wird zur
    // Karteikarte (aufdecken, selbst bewerten), statt abgeschnittene Prosa als Chips zu zeigen.
    else if (["U", "A", "I", "Funktion"].includes(name) && loesung) schritte.push({ ...kopf, typ: "selbst", frage: `${kopf.titel}?` });
  }
  return schritte;
}
