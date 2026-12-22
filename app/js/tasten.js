// Tast-Übung (P11), reine Logik ohne DOM: Abstand auf der Haut, Bewertung, Seitenregel, Auswahl einer Runde, Kapitel.
import { faelligVon } from "./heute.js";

export const SEHR_GUT_CM = 2;
export const GUT_CM = 4;
export const RUNDE = 5;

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

/** „sehrgut“ (unter 2 cm), „gut“ (unter 4 cm), sonst „nochmal“. */
export function bewerte(cm) {
  if (cm < SEHR_GUT_CM) return { id: "sehrgut", text: "Sehr gut", richtig: true };
  if (cm < GUT_CM) return { id: "gut", text: "Gut", richtig: true };
  return { id: "nochmal", text: "Noch nicht", richtig: false };
}

export const cmText = (cm) => (cm < 10 ? cm.toFixed(1).replace(".", ",") : String(Math.round(cm)));

/** Struktur-ID der Seite, auf die getippt wurde (rechts ist x < 0): Punkte ohne Endung / „-l“, Netze „-r“ / „-l“.
 *  `gibt(id)` sagt, ob es die ID in den Inhalten gibt. */
export function strukturDerSeite(id, x, gibt) {
  const s = stamm(id);
  const kandidaten = x > 0 ? [`${s}-l`, id] : [id, `${s}-r`];
  return kandidaten.find(gibt) ?? id;
}

/** Der Tasteintrag zu einer Struktur (egal welche Seite); null, wenn sie nicht tastbar ist. */
export function eintragFuer(tasten, strukturId) {
  const s = stamm(strukturId);
  return tasten.find((t) => stamm(t.id) === s) ?? null;
}

/** Kapitel „Tasten · <Region>“ in Datenreihenfolge: [{ id, titel, region, schluessel }]. */
export function kapitelTasten(tasten) {
  const kapitel = new Map();
  for (const t of tasten) {
    const id = `tasten|${t.region}`;
    if (!kapitel.has(id)) kapitel.set(id, { id, region: t.region, titel: `Tasten · ${t.region}`, schluessel: [] });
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
  if (eingebettet) return normalisiereTasten(JSON.parse(eingebettet.textContent));
  const antwort = await holen("data/tasten.json");
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return normalisiereTasten(await antwort.json());
}
