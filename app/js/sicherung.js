// Lernstand als Datei: Format, strenge Prüfung, Vergleich und Zusammenführen. Reine Logik ohne DOM, Speicher und Uhr
// (der Zeitpunkt kommt von außen). In der Datei stehen nur Karten, Geschafftes, Tagesziel, Übungstage und eigene Fragen: kein Konto,
// kein „zuletzt angesehen“, keine Technik-Merker.
import { karteRein } from "./teile.js";
import { heuteKanon, normalisiereHeute, vereinigeHeute, ZAEHLER_TAGE, ZIELE } from "./heute.js";
import { INTERVALLE, MAX_FACH, tagVon } from "./leitner.js";
import { fragenVon, vereinigeFragen } from "./eigenefragen.js";

export const KENNUNG = "lernatlas-lernstand";
export const FORMAT = 1; // ein anderes Format bekommt eine höhere Zahl; ältere Fassungen der App lehnen es dann ab
export const MAX_ZEICHEN = 1_000_000; // ein voller Lernstand hat unter 100.000
const MAX_EINTRAEGE = 5000;
const MAX_SCHLUESSEL = 300;
const MAX_ANTWORTEN = 100_000; // je Tag

const MELDUNGEN = {
  kaputt: "Diese Datei ist beschädigt oder unvollständig. Es wurde nichts geändert.",
  fremd: "Das ist keine Lernstand-Datei aus dem Lernatlas. Es wurde nichts geändert.",
  neuer: "Diese Datei stammt aus einer neueren Fassung des Lernatlas. Lade die App neu und versuche es noch einmal.",
  riesig: "Diese Datei ist viel zu groß für einen Lernstand. Es wurde nichts geändert.",
  leer: "In dieser Datei steht noch kein Lernstand. Es wurde nichts geändert.",
};
export const abgelehnt = (grund) => ({ ok: false, grund, meldung: MELDUNGEN[grund] });

const istObjekt = (x) => Boolean(x) && typeof x === "object" && !Array.isArray(x);
const zaehler = (x, min) => Number.isInteger(x) && x >= min && x <= MAX_ANTWORTEN;
// Schlüssel wie „muskel:M. sartorius“: Text ohne Steuerzeichen; `__proto__` könnte Objekte verbiegen.
const schluesselGut = (s) => typeof s === "string" && s.length > 0 && s.length <= MAX_SCHLUESSEL && s !== "__proto__" && !/\p{Cc}/u.test(s);
const karteGut = (k) => istObjekt(k) && Number.isInteger(k.fach) && k.fach >= 1 && k.fach <= MAX_FACH && Number.isFinite(k.faellig) && Number.isFinite(k.z);
const tagGut = ([tag, e]) =>
  /^\d{1,6}$/.test(tag) && istObjekt(e) && zaehler(e.a, 1) && ZIELE.includes(e.z) &&
  (e.f === undefined || (istObjekt(e.f) && Object.entries(e.f).every(([k, n]) => schluesselGut(k) && zaehler(n, 1))));
const heuteGut = (h) =>
  istObjekt(h) && ZIELE.includes(h.ziel) && Number.isFinite(h.zielZ) && istObjekt(h.log) &&
  Object.keys(h.log).length <= ZAEHLER_TAGE + 5 && Object.entries(h.log).every(tagGut);

const zwei = (n) => String(n).padStart(2, "0");

/** Dateiname mit Datum (Ortszeit): „lernatlas-lernstand-2026-12-23.json“. */
export function dateiname(jetzt) {
  const d = new Date(jetzt);
  return `${KENNUNG}-${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}.json`;
}

/** Der Lernstand { geschafft, karten, heute } (ohne „zuletzt“) als Text für die Datei. */
export function baueSicherung({ geschafft, karten, heute }, jetzt) {
  return JSON.stringify({
    app: KENNUNG,
    format: FORMAT,
    gesichert: new Date(jetzt).toISOString(),
    stand: { geschafft: [...geschafft].sort(), karten, heute: { ziel: heute.ziel, zielZ: heute.zielZ, log: heute.log, pruefung: heute.pruefung, neu: heute.neu, auswahl: heute.auswahl, fragen: heute.fragen } }, // ohne Termin, Auswahl und eigene Fragen fallen sie weg
  });
}

/** Prüft den Text einer Datei. { ok: true, stand, gesichert (ms) } oder { ok: false, grund, meldung }.
 *  Ein einziger falscher Eintrag lehnt die ganze Datei ab: halb geladene Stände wären schwer zu bemerken. Zeiten in der
 *  Zukunft (falsch gestellte Uhr) werden auf jetzt gekappt, sonst gewänne so eine Karte jedes Zusammenführen. */
export function liesSicherung(text, jetzt) {
  if (typeof text !== "string") return abgelehnt("kaputt");
  if (text.length > MAX_ZEICHEN) return abgelehnt("riesig");
  let roh;
  try {
    roh = JSON.parse(text.trim()); // trim entfernt auch ein BOM
  } catch {
    return abgelehnt("kaputt");
  }
  if (!istObjekt(roh) || roh.app !== KENNUNG) return abgelehnt("fremd");
  if (!Number.isInteger(roh.format) || roh.format < 1) return abgelehnt("kaputt");
  if (roh.format > FORMAT) return abgelehnt("neuer");
  const gesichert = typeof roh.gesichert === "string" ? Date.parse(roh.gesichert) : NaN;
  const s = roh.stand;
  if (!Number.isFinite(gesichert) || !istObjekt(s) || !Array.isArray(s.geschafft) || !istObjekt(s.karten) || !heuteGut(s.heute)) return abgelehnt("kaputt");
  const paare = Object.entries(s.karten);
  if (s.geschafft.length > MAX_EINTRAEGE || paare.length > MAX_EINTRAEGE) return abgelehnt("kaputt");
  if (!s.geschafft.every(schluesselGut) || !paare.every(([k, karte]) => schluesselGut(k) && karteGut(karte))) return abgelehnt("kaputt");

  const heuteTag = tagVon(jetzt);
  const spaetestens = heuteTag + INTERVALLE.at(-1);
  const stand = {
    geschafft: [...new Set(s.geschafft)],
    karten: Object.fromEntries(paare.map(([k, { fach, faellig, z, offen }]) => [k, karteRein({ fach, faellig: Math.min(faellig, spaetestens), z: Math.min(z, jetzt), offen })])),
    heute: normalisiereHeute({
      ziel: s.heute.ziel,
      zielZ: Math.min(s.heute.zielZ, jetzt),
      ...(istObjekt(s.heute.pruefung) ? { pruefung: { ...s.heute.pruefung, z: Math.min(s.heute.pruefung.z, jetzt) } } : {}),
      ...(istObjekt(s.heute.auswahl) ? { auswahl: { ...s.heute.auswahl, z: Math.min(s.heute.auswahl.z, jetzt) } } : {}),
      ...(Array.isArray(s.heute.fragen) ? { fragen: s.heute.fragen.map((f) => (istObjekt(f) ? { ...f, z: Math.min(f.z, jetzt) } : f)) } : {}),
      neu: s.heute.neu,
      log: Object.fromEntries(Object.entries(s.heute.log).filter(([tag]) => Number(tag) <= heuteTag + 1)), // +1: Reise über die Datumsgrenze
    }),
  };
  if (istLeer(stand)) return abgelehnt("leer");
  return { ok: true, stand, gesichert };
}

const alleKarten = ({ geschafft, karten }) => new Set([...geschafft, ...Object.keys(karten)]);

/** Nichts gelernt und nichts aufgeschrieben: keine Karte, kein Übungstag, keine eigene Frage. */
export const istLeer = (stand) => alleKarten(stand).size === 0 && Object.keys(stand.heute.log).length === 0 && !fragenVon(stand.heute).length;

/** Zahlen für die Anzeige: Karten (bewertet oder geschafft), geschaffte, Übungstage. */
export function uebersicht(stand) {
  return { karten: alleKarten(stand).size, geschafft: new Set(stand.geschafft).size, tage: Object.keys(stand.heute.log).length };
}

/** Welche von zwei Karten gilt: die zuletzt bewertete. Ein späteres „Nochmal“ ist die ehrlichere Auskunft als ein
 *  früheres hohes Fach; so vereinigt die App auch zwei Geräte. Nur bei gleicher Zeit entscheidet das höhere Fach. */
const gewinnt = (neu, alt) => !alt || neu.z > alt.z || (neu.z === alt.z && neu.fach > alt.fach);

/** Zusammenführen ohne Verlust: Geschafftes von beiden, je Karte die jüngere Bewertung, je Übungstag die größere Zahl
 *  (nicht die Summe: derselbe Tag kann in beiden stehen), das zuletzt gewählte Tagesziel. */
export function vereinigeStand(da, datei) {
  const karten = structuredClone(da.karten);
  for (const [k, karte] of Object.entries(datei.karten)) if (gewinnt(karte, karten[k])) karten[k] = { ...karte };
  return { geschafft: [...new Set([...da.geschafft, ...datei.geschafft])], karten, heute: vereinigeHeute(da.heute, datei.heute) };
}

/** Was das Laden bewirkt, in Karten: `neu` und `aktualisiert` beim Zusammenführen; `nurHier` und `aelter` gingen beim
 *  Ersetzen verloren bzw. auf einen älteren Stand zurück. `fragenNeu` und `fragenNurHier` (nur wenn es welche gibt): dasselbe für
 *  eigene Fragen. `gleich`: beide Stände sind derselbe. */
export function vergleiche(da, datei) {
  const hier = alleKarten(da);
  const dort = alleKarten(datei);
  const hierGeschafft = new Set(da.geschafft);
  const dortGeschafft = new Set(datei.geschafft);
  const v = { neu: 0, aktualisiert: 0, nurHier: 0, aelter: 0 };
  for (const k of hier) if (!dort.has(k)) v.nurHier++;
  for (const k of dort) {
    if (!hier.has(k)) {
      v.neu++;
      continue;
    }
    const [a, b] = [da.karten[k], datei.karten[k]];
    if ((b && gewinnt(b, a)) || (dortGeschafft.has(k) && !hierGeschafft.has(k))) v.aktualisiert++;
    if ((a && gewinnt(a, b)) || (hierGeschafft.has(k) && !dortGeschafft.has(k))) v.aelter++;
  }
  const ids = (heute) => new Set(fragenVon(heute).map((f) => f.id));
  const [fragenHier, fragenDort] = [ids(da.heute), ids(datei.heute)];
  const zusammen = ids({ fragen: vereinigeFragen(da.heute.fragen, datei.heute.fragen) });
  const fragenNeu = [...zusammen].filter((id) => !fragenHier.has(id)).length;
  const fragenNurHier = [...fragenHier].filter((id) => !fragenDort.has(id)).length;
  if (fragenNeu) v.fragenNeu = fragenNeu;
  if (fragenNurHier) v.fragenNurHier = fragenNurHier;
  const ohneZuletzt = (h) => heuteKanon({ ...h, zuletzt: null });
  return { ...v, gleich: Object.values(v).every((n) => n === 0) && ohneZuletzt(da.heute) === ohneZuletzt(datei.heute) };
}
