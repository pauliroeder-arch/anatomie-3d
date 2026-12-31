// Tast-Übung (P11), reine Logik ohne DOM: Abstand auf der Haut, Bewertung, Seitenregel, Auswahl einer Runde, Kapitel.
import { liesJson } from "./eingebettet.js";
import { faelligVon } from "./heute.js";

export const SEHR_GUT_CM = 2;
export const GUT_CM = 4;
export const RUNDE = 5;
// Pulsstellen: Der Finger muss auf der Arterie liegen, und wenige Zentimeter weiter ist schon der nächste Tastpunkt.
export const PULS_SEHR_GUT_CM = 1;
export const PULS_GUT_CM = 2;

/** Pulsstelle (art „Puls“): Sie gehört zu einem Gefäß (`gefaess`), nicht zu einer Struktur des Atlas. */
export const istPuls = (eintrag) => eintrag?.art === "Puls";

export const schluesselVon = (id) => `tasten:${id}`;
/** Gemeinsamer Stamm von rechts und links: „meniscus-medialis-r“, „acromion-l“ und „acromion“ ohne Seite. */
export const stamm = (id) => String(id).replace(/-[rl]$/, "");

/** Abstand in cm vom Tipp (Weltpunkt [x, y, z] in Metern) zum nächsten Ziel auf der Haut. `ziele` enthält beide
 *  Seiten: links und rechts gelten gleich. */
export function abstandCm(tipp, ziele) {
  let beste = Infinity;
  for (const z of ziele) beste = Math.min(beste, Math.hypot(tipp[0] - z[0], tipp[1] - z[1], tipp[2] - z[2]));
  return beste * 100;
}

/** Das Ziel, das dem Tipp am nächsten ist (seine Seite zählt für die Auflösung). */
export function naechstesZiel(tipp, ziele) {
  let beste = null;
  for (const z of ziele) {
    const d = abstandCm(tipp, [z]);
    if (!beste || d < beste.cm) beste = { ziel: z, cm: d };
  }
  return beste?.ziel ?? null;
}

/** „sehrgut“ (unter 2 cm), „gut“ (unter 4 cm), sonst „nochmal“; für Pulsstellen gilt jeweils die Hälfte. */
export function bewerte(cm, puls = false) {
  if (cm < (puls ? PULS_SEHR_GUT_CM : SEHR_GUT_CM)) return { id: "sehrgut", text: "Sehr gut", richtig: true };
  if (cm < (puls ? PULS_GUT_CM : GUT_CM)) return { id: "gut", text: "Gut", richtig: true };
  return { id: "nochmal", text: "Noch nicht", richtig: false };
}

/** Verwechslung mit dem Nachbarn: der andere Tastpunkt, der dem Tipp näher liegt als der gesuchte (Malleolus medialis
 *  und A. tibialis posterior), sonst null. Nur, wenn einer der beiden eine Pulsstelle ist. */
export function verwechselt(tipp, eintrag, tasten) {
  let grenze = abstandCm(tipp, eintrag.haut);
  let anderer = null;
  for (const t of tasten) {
    if (t.id === eintrag.id || (!istPuls(t) && !istPuls(eintrag))) continue;
    const cm = abstandCm(tipp, t.haut);
    if (cm < grenze) [grenze, anderer] = [cm, t];
  }
  return anderer;
}

/** Urteil zu einem Tipp: „Sehr gut“ bleibt, „Gut“ nur, wenn kein Nachbar gemeint sein kann. `statt`: dieser Nachbar. */
export function beurteile(tipp, eintrag, tasten) {
  const cm = abstandCm(tipp, eintrag.haut);
  const urteil = bewerte(cm, istPuls(eintrag));
  const statt = urteil.id === "sehrgut" ? null : verwechselt(tipp, eintrag, tasten);
  return { cm, statt, ...(statt ? bewerte(Infinity) : urteil) };
}

export const cmText = (cm) => (cm < 10 ? cm.toFixed(1).replace(".", ",") : String(Math.round(cm)));

/** Struktur-ID der Seite, auf die getippt wurde (rechts ist x < 0): Punkte ohne Endung / „-l“, Netze „-r“ / „-l“.
 *  `gibt(id)` sagt, ob es die ID in den Inhalten gibt. */
export function strukturDerSeite(id, x, gibt) {
  const s = stamm(id);
  const kandidaten = x > 0 ? [`${s}-l`, id] : [id, `${s}-r`];
  return kandidaten.find(gibt) ?? id;
}

/** Alle Tasteinträge zu einer Struktur oder einem Gefäß (die A. radialis hat zwei Pulsstellen). */
export function eintraegeFuer(tasten, id) {
  const s = stamm(id);
  return tasten.filter((t) => stamm(t.gefaess ?? t.id) === s);
}

/** Kapitel „Tasten · <Region>“ in Datenreihenfolge: [{ id, titel, region, schluessel }]. */
export function kapitelTasten(tasten) {
  const kapitel = new Map();
  for (const t of tasten) {
    const id = `tasten|${t.region}`;
    if (!kapitel.has(id)) kapitel.set(id, { id, region: t.region, titel: `Tasten: ${t.region}`, schluessel: [] });
    kapitel.get(id).schluessel.push(schluesselVon(t.id));
  }
  return [...kapitel.values()];
}

/** Eine Runde: erst Fällige, dann Neue (leichte zuerst), dann der Rest; innerhalb einer Stufe gemischt. */
export function waehleRunde(tasten, { karte, hat, tag, zufall = Math.random, anzahl = RUNDE }) {
  const faellig = new Set(faelligVon(tasten.map((t) => schluesselVon(t.id)), karte, tag));
  const rang = (t) => {
    const k = schluesselVon(t.id);
    return faellig.has(k) ? 0 : !karte(k) && !hat(k) ? t.schwierigkeit : 4;
  };
  return tasten
    .map((t) => ({ t, r: rang(t), z: zufall() }))
    .sort((a, b) => a.r - b.r || a.z - b.z)
    .slice(0, anzahl)
    .map(({ t }) => t);
}

/** Ungültige Einträge (ohne ID, Name oder Hautpunkte) fallen weg. */
export function normalisiereTasten(roh) {
  const punkt = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
  return (Array.isArray(roh?.tasten) ? roh.tasten : []).filter(
    (t) => typeof t?.id === "string" && typeof t.name === "string" && Array.isArray(t.haut) && t.haut.length && t.haut.every(punkt) && Array.isArray(t.anker),
  );
}

/** Inhalte der Tast-Übung: eingebettet (Einzeldatei, Web) oder als Datei (Entwicklungsfassung). */
export async function ladeTasten(dokument, holen = (adresse) => fetch(adresse)) {
  const eingebettet = dokument.getElementById("daten-tasten");
  if (eingebettet) return normalisiereTasten(liesJson(eingebettet.textContent));
  const antwort = await holen("data/tasten.json");
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return normalisiereTasten(await antwort.json());
}
