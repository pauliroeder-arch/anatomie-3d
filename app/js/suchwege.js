// Was die Suche außer Strukturen findet: Filme, Touren und Übungen („Reflex“, „Puzzle“) und Wörter, die nur auf einer Karte
// stehen („Trendelenburg“). Rein, ohne DOM; `wegSymbol` zeichnet das Zeichen vor der Zeile.
import { normalisiere } from "./text.js";
import { wegpunktSymbol } from "./touren.js";

const JE_GRUPPE = 3;
const KARTEN_MAX = 5;
const IM_WORT = 5; // ab so vielen Zeichen zählt auch ein Treffer mitten im Wort („Reflex“ in „Patellarsehnenreflex“)
const SVG = "http://www.w3.org/2000/svg";

const woerterVon = (text) => normalisiere(text).split(" ").filter(Boolean);
const passt = (gesucht, worte) => worte.some((wort) => wort.startsWith(gesucht) || (gesucht.length >= IM_WORT && wort.includes(gesucht)));

/** Treffer unter `wege` ({ id, art, titel, satz, gruppe, worte }): alle Wörter der Eingabe in Titel, Satz oder Stichworten.
 *  Steht es im Titel, geht es vor; höchstens drei je Gruppe, die Gruppen in der Reihenfolge von `wege`. */
export function wegTreffer(wege, eingabe) {
  const gesucht = woerterVon(eingabe);
  if (gesucht.join("").length < 3) return [];
  const funde = wege.flatMap((weg) => {
    const titel = woerterVon(weg.titel), alles = [...titel, ...woerterVon(`${weg.satz ?? ""} ${weg.worte ?? ""}`)];
    return gesucht.every((w) => passt(w, alles)) ? [{ weg, imTitel: gesucht.every((w) => passt(w, titel)) }] : [];
  });
  return [...new Set(wege.map((weg) => weg.gruppe))].flatMap((gruppe) => {
    const hier = funde.filter((f) => f.weg.gruppe === gruppe);
    return [...hier.filter((f) => f.imTitel), ...hier.filter((f) => !f.imTitel)]
      .slice(0, JE_GRUPPE)
      .map(({ weg }) => ({ id: weg.id, latein: weg.titel, deutsch: weg.satz ?? "", gruppe, weg: weg.art }));
  });
}

/** Kartentexte zum Durchsuchen vorbereiten. `eintraege`: aus `baueIndex`; rechts und links teilen sich eine Zeile. */
export function baueKartentext(eintraege, struktur) {
  return eintraege.flatMap((eintrag) => {
    if (eintrag.seiten && eintrag.seiten.rechts !== eintrag.id) return [];
    const { kern = [], mehr = [] } = struktur(eintrag.id) ?? {};
    const zeilen = [...kern, ...mehr].map((zeile) => zeile.replaceAll("**", "").split(/[\s/]+/).map((wort) => ({ wort, teile: woerterVon(wort) })));
    return [{ eintrag, zeilen, kern: kern.length }];
  });
}

/** Strukturen, auf deren Karte alle Wörter in einer Zeile stehen; `fund` ist das erste davon, wie es dort steht. */
export function kartenTreffer(text, eingabe) {
  const gesucht = woerterVon(eingabe);
  if (!gesucht.some((w) => w.length >= IM_WORT)) return [];
  const funde = [];
  for (const { eintrag, zeilen, kern } of text) {
    const i = zeilen.findIndex((zeile) => gesucht.every((w) => zeile.some(({ teile }) => passt(w, teile))));
    if (i < 0) continue;
    const laengstes = [...gesucht].sort((a, b) => b.length - a.length)[0];
    const fund = zeilen[i].find(({ teile }) => passt(laengstes, teile)).wort.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "");
    funde.push({ eintrag, fund, rang: i < kern ? 0 : 1 });
  }
  return funde
    .sort((a, b) => a.rang - b.rang)
    .slice(0, KARTEN_MAX)
    .map(({ eintrag: { id, latein, deutsch, typ, ebene, seite, seiten }, fund }) => ({
      id, latein, deutsch, typ, ...(ebene && { ebene }), ...(seite && { seite }), ...(seiten && { seiten: { ...seiten } }), gruppe: "Steht auf der Karte", fund,
    }));
}

/** Alles in einer Liste. Passt ein Name, stehen die Strukturen vorn; sonst erst Filme, Touren, Übungen und Karten, dann ähnlich Geschriebenes. */
export function ordneTreffer({ strukturen, genau, wege, karten }) {
  if (genau) return [...strukturen, ...wege];
  if (!wege.length && !karten.length) return strukturen;
  return [...wege, ...karten, ...strukturen.map((s) => ({ ...s, gruppe: "Ähnlich geschrieben" }))];
}

/** Zeichen vor der Zeile: Film (Dreieck im Kreis), Übung (Karte mit Haken), Tour (Wegpunkt). */
export function wegSymbol(dokument, art) {
  if (art === "tour") return wegpunktSymbol(dokument);
  const symbol = dokument.createElementNS(SVG, "svg");
  for (const [name, wert] of Object.entries({ class: "ebene", "data-ebene": art, viewBox: "0 0 16 16", "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round" })) symbol.setAttribute(name, wert);
  const pfad = dokument.createElementNS(SVG, "path");
  pfad.setAttribute("d", art === "film" ? "M8 1.8a6.2 6.2 0 1 1 0 12.4A6.2 6.2 0 0 1 8 1.8ZM6.7 5.6v4.8L10.5 8Z" : "M4.2 1.8h7.6a1.6 1.6 0 0 1 1.6 1.6v9.2a1.6 1.6 0 0 1-1.6 1.6H4.2a1.6 1.6 0 0 1-1.6-1.6V3.4a1.6 1.6 0 0 1 1.6-1.6ZM5.6 8.2l1.8 1.8 3.2-3.8");
  symbol.append(pfad);
  return symbol;
}
