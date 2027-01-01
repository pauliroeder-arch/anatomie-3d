// Lernzentrale „Heute“: reine Logik ohne DOM und ohne Uhr (der Zeitpunkt kommt von außen). Tagesziel, Serie, Kapitel,
// Schwächen und der Speicherstand `heute` { ziel, zielZ, log, zuletzt, pruefung, neu, auswahl, fragen }. Tage sind Lerntag-Nummern aus `tagVon`
// (Wechsel um 04:00 Uhr). Alles hier ist freundlich gemeint: nichts wird bestraft, Zahlen kommen nur aus echten Antworten.
import { tagVon } from "./leitner.js";
import { EBENE_DER_ART, wirdGefragt } from "./quiz.js";
import { schluessel } from "./pruefen.js";
import { normalisiereAuswahl } from "./lernauswahl.js";
import { normalisiereFragen, vereinigeFragen } from "./eigenefragen.js";

export const ZIELE = [5, 10, 20];
export const STANDARD_ZIEL = 10;
export const ZAEHLER_TAGE = 400; // Antwortzahl je Tag (für die Serie) so lange behalten
export const FEHLER_TAGE = 30; // Fehler je Kapitel nur so lange behalten
export const SCHWAECHE_TAGE = 14; // Fenster für „Hier lohnt sich Üben“
export const MIN_FEHLER = 2; // darunter ist es Zufall, keine Schwäche
export const MAX_SCHWAECHEN = 3;
const MAX_ID = 300;
const ARTEN = ["tour", "quiz", "struktur"];

const gueltigeId = (s) => typeof s === "string" && s.length > 0 && s.length <= MAX_ID;
const ganz = (x, min = 0) => Number.isInteger(x) && x >= min;

/** Vorgabe: Tagesziel 10, kein Log, nichts „zuletzt“. */
export function heuteLeer() {
  return { ziel: STANDARD_ZIEL, zielZ: 0, log: {}, zuletzt: null };
}

/** Aus gespeicherten Daten (auch aus alten ohne `heute`): ungültige Teile entfallen, fehlende gelten als Vorgabe. */
export function normalisiereHeute(roh) {
  const heute = heuteLeer();
  if (!roh || typeof roh !== "object" || Array.isArray(roh)) return heute;
  if (ZIELE.includes(roh.ziel)) heute.ziel = roh.ziel;
  if (Number.isFinite(roh.zielZ) && roh.zielZ > 0) heute.zielZ = roh.zielZ;
  if (roh.log && typeof roh.log === "object") {
    for (const [tag, e] of Object.entries(roh.log).slice(0, ZAEHLER_TAGE + 5)) {
      if (!ganz(Number(tag)) || !e || typeof e !== "object" || !ganz(e.a, 1)) continue;
      const eintrag = { a: e.a, z: ZIELE.includes(e.z) ? e.z : heute.ziel };
      if (e.f && typeof e.f === "object") {
        const f = {};
        for (const [kapitel, n] of Object.entries(e.f).slice(0, 200)) if (gueltigeId(kapitel) && ganz(n, 1)) f[kapitel] = n;
        if (Object.keys(f).length) eintrag.f = f;
      }
      heute.log[String(Number(tag))] = eintrag;
    }
  }
  const pruefung = normalisierePruefung(roh.pruefung);
  if (pruefung) heute.pruefung = pruefung;
  const auswahl = normalisiereAuswahl(roh.auswahl);
  if (auswahl) heute.auswahl = auswahl;
  const fragen = normalisiereFragen(roh.fragen);
  if (fragen.length) heute.fragen = fragen;
  if (ganz(roh.neu?.tag) && ganz(roh.neu.n, 1)) heute.neu = { tag: roh.neu.tag, n: roh.neu.n };
  const z = roh.zuletzt;
  if (z && typeof z === "object" && ARTEN.includes(z.art) && gueltigeId(z.id) && Number.isFinite(z.z)) heute.zuletzt = { art: z.art, id: z.id, z: z.z };
  return heute;
}

/** Kanonische Zeichenkette (Schlüssel sortiert) für „hat sich etwas geändert“. */
export function heuteKanon(heute) {
  const h = heute ?? heuteLeer();
  const tage = Object.keys(h.log ?? {}).sort((a, b) => a - b);
  return JSON.stringify([
    h.ziel,
    h.zielZ,
    tage.map((t) => [t, h.log[t].a, h.log[t].z, Object.entries(h.log[t].f ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))]),
    h.zuletzt ? [h.zuletzt.art, h.zuletzt.id, h.zuletzt.z] : null,
    h.pruefung ? [h.pruefung.tag, [...h.pruefung.stoff].sort(), h.pruefung.skript, h.pruefung.z] : null,
    h.neu ? [h.neu.tag, h.neu.n] : null,
    ...(h.auswahl ? [[[...h.auswahl.themen].sort(), [...h.auswahl.arten].sort(), h.auswahl.z]] : []),
    ...(h.fragen?.length ? [["fragen", h.fragen.map((f) => [f.id, f.weg ? null : [f.frage, f.antwort, f.bereich], f.z])]] : []),
  ]);
}

/** Zwei Stände (zwei Geräte) zusammenführen: je Tag und Kapitel der größere Zähler, Ziel und „zuletzt“ der jüngere. */
export function vereinigeHeute(a, b) {
  const heute = heuteLeer();
  const neuerZiel = (b?.zielZ ?? 0) > (a?.zielZ ?? 0) ? b : a;
  heute.ziel = neuerZiel?.ziel ?? STANDARD_ZIEL;
  heute.zielZ = neuerZiel?.zielZ ?? 0;
  for (const quelle of [a, b]) {
    for (const [tag, e] of Object.entries(quelle?.log ?? {})) {
      const da = heute.log[tag];
      if (!da) {
        heute.log[tag] = structuredClone(e);
        continue;
      }
      if (e.a > da.a) {
        da.a = e.a;
        da.z = e.z;
      }
      for (const [kapitel, n] of Object.entries(e.f ?? {})) {
        da.f ??= {};
        da.f[kapitel] = Math.max(da.f[kapitel] ?? 0, n);
      }
    }
  }
  const zuletzt = [a?.zuletzt, b?.zuletzt].filter(Boolean).sort((x, y) => y.z - x.z)[0];
  heute.zuletzt = zuletzt ? { ...zuletzt } : null;
  const pruefung = [a?.pruefung, b?.pruefung].filter(Boolean).sort((x, y) => y.z - x.z)[0];
  if (pruefung) heute.pruefung = structuredClone(pruefung);
  const auswahl = [a?.auswahl, b?.auswahl].filter(Boolean).sort((x, y) => y.z - x.z)[0];
  if (auswahl) heute.auswahl = structuredClone(auswahl);
  const fragen = vereinigeFragen(a?.fragen, b?.fragen);
  if (fragen.length) heute.fragen = fragen;
  const neu = [a?.neu, b?.neu].filter(Boolean).sort((x, y) => y.tag - x.tag || y.n - x.n)[0];
  if (neu) heute.neu = { ...neu };
  return heute;
}

/** Alte Einträge entfernen (Fehler nach FEHLER_TAGE, Zähler nach ZAEHLER_TAGE). */
function raeume(heute, tag) {
  for (const t of Object.keys(heute.log)) {
    if (Number(t) < tag - ZAEHLER_TAGE) delete heute.log[t];
    else if (Number(t) < tag - FEHLER_TAGE) delete heute.log[t].f;
  }
  return heute;
}

/** Stand nach einer Antwort zum Zeitpunkt `ms`: Zähler +1, bei `richtig === false` ein Fehler im Kapitel. Neues Objekt. */
export function meldeAntwort(heute, { ms, kapitel, richtig }) {
  const neu = structuredClone(heute);
  const tag = tagVon(ms);
  const e = (neu.log[tag] ??= { a: 0, z: neu.ziel });
  if (e.a < e.z) e.z = neu.ziel; // ein schon geschaffter Tag bleibt geschafft, auch wenn das Ziel danach steigt
  e.a += 1;
  if (richtig === false && gueltigeId(kapitel)) {
    e.f ??= {};
    e.f[kapitel] = (e.f[kapitel] ?? 0) + 1;
  }
  return raeume(neu, tag);
}

/** Neues Tagesziel (5, 10 oder 20); andere Werte ändern nichts. Es gilt auch für heute, nimmt einen geschafften Tag aber nicht zurück. */
export function setzeZiel(heute, ziel, ms) {
  if (!ZIELE.includes(ziel) || ziel === heute.ziel) return heute;
  const neu = { ...structuredClone(heute), ziel, zielZ: ms };
  const e = neu.log[tagVon(ms)];
  if (e && e.a < e.z) e.z = ziel;
  return neu;
}

/** Woran die Person zuletzt war: Art `tour`, `quiz` oder `struktur` mit ID. Ungültiges ändert nichts. */
export function merkeZuletzt(heute, { art, id }, ms) {
  if (!ARTEN.includes(art) || !gueltigeId(id)) return heute;
  return { ...structuredClone(heute), zuletzt: { art, id, z: ms } };
}

/** Tagesziel am Lerntag `tag`: Antworten, Ziel, Anteil 0…1, erreicht. */
export function tagesStand(heute, tag) {
  const antworten = heute.log[tag]?.a ?? 0;
  return { antworten, ziel: heute.ziel, anteil: Math.min(1, antworten / heute.ziel), erreicht: antworten >= heute.ziel };
}

/** Wochentag eines Lerntags, Montag = 0 (Tag 0 ist Donnerstag, der 1.1.1970). */
export const wochentag = (tag) => (((tag + 3) % 7) + 7) % 7;
const wocheVon = (tag) => Math.floor((tag + 3) / 7);

/** Serie: Tage in Folge mit erreichtem Tagesziel, bis einschließlich `tag`. Ein Tag ohne erreichtes Ziel je Woche (Mo–So)
 *  ist frei und bricht nichts ab; er zählt aber auch nicht mit. Der heutige Tag bricht nie ab, solange er noch läuft.
 *  Status: "laeuft" (Serie > 0), "neu" (es gab früher erreichte Tage, jetzt keine Serie) oder "keine" (noch nie). */
export function serie(heute, tag) {
  const erreicht = (t) => {
    const e = heute.log[t];
    return Boolean(e) && e.a >= (t === tag ? heute.ziel : e.z);
  };
  const tage = Object.keys(heute.log).map(Number);
  if (!tage.length) return { tage: 0, status: "keine", heuteErreicht: false };
  const frueh = Math.min(...tage);
  const heuteErreicht = erreicht(tag);
  let n = heuteErreicht ? 1 : 0;
  let freiInWoche = null;
  for (let t = tag - 1; t >= frueh; t--) {
    if (erreicht(t)) {
      n += 1;
    } else {
      const woche = wocheVon(t);
      if (freiInWoche === woche) break;
      freiInWoche = woche;
    }
  }
  const frueher = tage.some((t) => t <= tag && erreicht(t));
  return { tage: n, status: n > 0 ? "laeuft" : frueher ? "neu" : "keine", heuteErreicht };
}

/** Die laufende Serie in Worten; leer, solange keine läuft. */
export function serienText({ tage, status }) {
  if (status === "laeuft") return tage === 1 ? "1 Tag in Folge" : `${tage} Tage in Folge`;
  return "";
}

/** Satz zum Tagesziel. */
export function zielText({ antworten, ziel, erreicht }) {
  if (erreicht) return "Tagesziel geschafft";
  const rest = ziel - antworten;
  return rest === 1 ? "Noch 1 Antwort bis zum Ziel" : `Noch ${rest} Antworten bis zum Ziel`;
}

// ---------- Nächster Schritt ----------

export const RUNDE = 10; // Fragen je Runde (wie der Stapel der Abfrage)
export const KURZ = 3; // „Nur 3 Fragen“

/** Den kurzen Einstieg gibt es nur, solange heute noch nichts beantwortet ist und der Hauptknopf mehr Fragen hätte. */
export const kurzerEinstieg = ({ art, antworten, faellig, neu }) => antworten === 0 && ({ faellig, neu }[art] ?? 0) > KURZ;

/** Was „Heute“ als Nächstes anbietet. `faellig` = Zahl der fälligen, `neu` = Zahl der neuen Strukturen, aus denen die
 *  Runde käme, `auffrischen` = Zahl der Karten, die kurz vor der Prüfung noch einmal kommen könnten,
 *  `mehr` = Neues, das erst an einem anderen Tag dran wäre (Prüfungstermin). `art` ist „faellig“, „neu“, „auffrischen“ oder „fertig“ (Blatt schließen); `noch` ist das leise Angebot nach dem
 *  erreichten Tagesziel. Zahlen sind die der Fragen, die dann wirklich kommen. */
export function naechsterSchritt({ faellig, neu, hatDaten, erreicht, auffrischen = 0, mehr = 0 }) {
  const art = faellig > 0 ? "faellig" : neu > 0 ? "neu" : auffrischen > 0 ? "auffrischen" : null;
  const anzahl = { faellig, neu, auffrischen }[art];
  const fertig = { art: "fertig", text: "Fertig für heute", hinweis: "", noch: null };
  if (erreicht) {
    const n = Math.min(RUNDE, anzahl);
    return art ? { ...fertig, noch: { art, text: n === 1 ? "Noch 1 Frage" : `Noch ${n} Fragen` } } : fertig;
  }
  if (!art && mehr > 0) return { ...fertig, noch: { art: "mehr", text: `${mehrzahl(Math.min(RUNDE, mehr), "neue Frage", "neue Fragen")} vorziehen` } };
  if (!art) return { ...fertig, hinweis: "Alles gelernt, heute ist nichts fällig." };
  const text = art === "auffrischen" ? `${mehrzahl(Math.min(RUNDE, auffrischen), "Frage", "Fragen")} auffrischen` : art === "neu" ? (hatDaten ? "Neue Fragen üben" : "Abfrage starten")
    : faellig > RUNDE ? `${RUNDE} von ${faellig} Fragen wiederholen` : `${mehrzahl(faellig, "Frage", "Fragen")} wiederholen`;
  return { art, text, hinweis: "", noch: null };
}

// ---------- Prüfungstermin (Entwurf docs/superpowers/specs/2026-12-24-pruefungstermin-design.md) ----------

export const STOFF = ["obere", "untere", "rumpf", "kopf"]; // Gruppen aus region.js; leer = alles
export const PUFFER_TAGE = 3; // die letzten Tage nur noch wiederholen
export const VIEL_NEUES = 20; // ab hier sagt die Auswahl ehrlich, dass es viel ist
const MAX_VORAUS = 1500; // Tage

/** Gespeicherter Termin { tag, stoff, skript, z }; `tag` null heißt: gelöscht. Unbrauchbares: null. */
export function normalisierePruefung(roh) {
  if (!roh || typeof roh !== "object" || !Number.isFinite(roh.z) || roh.z <= 0 || !(roh.tag === null || ganz(roh.tag, 1))) return null;
  const stoff = Array.isArray(roh.stoff) ? STOFF.filter((s) => roh.stoff.includes(s)) : [];
  return { tag: roh.tag, stoff: stoff.length === STOFF.length ? [] : stoff, skript: roh.skript !== false, z: roh.z };
}

/** Termin setzen ({ tag, stoff, skript }) oder mit null löschen. Vergangenes und Unbrauchbares ändert nichts. */
export function setzePruefung(heute, termin, ms) {
  if (termin && !(ganz(termin.tag) && termin.tag >= tagVon(ms) && termin.tag <= tagVon(ms) + MAX_VORAUS)) return heute;
  if (!termin && !heute.pruefung) return heute;
  return { ...structuredClone(heute), pruefung: normalisierePruefung({ stoff: [], ...termin, tag: termin?.tag ?? null, z: ms }) };
}

/** Der Termin, solange er noch bevorsteht (der Prüfungstag zählt mit); sonst null. */
export const terminVon = (heute, tag) => (heute.pruefung && heute.pruefung.tag !== null && heute.pruefung.tag >= tag ? heute.pruefung : null);

/** Gehört eine Struktur (mit ihrer Gruppe aus region.js) zum Prüfungsstoff? Ohne Gruppe: ja. */
export const imStoff = (termin, struktur, gruppe) =>
  (!termin.skript || struktur.im_skript !== false) && (!termin.stoff.length || gruppe === null || termin.stoff.includes(gruppe));

const neuesVom = (heute, tag) => (heute.neu?.tag === tag ? heute.neu.n : 0);

/** Eine Struktur wurde zum ersten Mal beantwortet: zählt für die Tagesportion. */
export function zaehleNeues(heute, ms) {
  const tag = tagVon(ms);
  return { ...structuredClone(heute), neu: { tag, n: neuesVom(heute, tag) + 1 } };
}

const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

/** Portion für heute. `neu`: noch nie Gefragtes aus dem ganzen Prüfungsstoff (bestimmt das Tempo), `neuDa`: was davon in der
 *  Lernauswahl liegt (höchstens das kommt heute), `faellig`: Fälliges daraus. Null ohne Termin.
 *  { tage, phase: "lernen" | "festigen", neuJeTag, neuHeute, text } */
export function portion(heute, tag, { neu, faellig, neuDa = neu }) {
  const termin = terminVon(heute, tag);
  if (!termin) return null;
  const tage = termin.tag - tag;
  const phase = tage > PUFFER_TAGE ? "lernen" : "festigen";
  const schon = neuesVom(heute, tag);
  const neuJeTag = phase === "lernen" ? Math.ceil((neu + schon) / (tage - PUFFER_TAGE)) : 0;
  const neuHeute = Math.min(neuDa, Math.max(0, neuJeTag - schon));
  if (tage === 0) return { tage, phase, neuJeTag, neuHeute, text: "Heute ist deine Prüfung. Viel Erfolg!" };
  const wann = tage === 1 ? "Morgen ist deine Prüfung" : `Noch ${tage} Tage`;
  const teile = [faellig ? mehrzahl(faellig, "Wiederholung", "Wiederholungen") : "", neuHeute ? mehrzahl(neuHeute, "neue", "neue") : ""].filter(Boolean);
  const was = phase === "festigen" ? "jetzt nur noch wiederholen" : teile.length ? `heute ${teile.join(", ")}` : neu && !neuDa ? "in deiner Auswahl ist nichts Neues mehr" : "die Portion für heute ist geschafft";
  return { tage, phase, neuJeTag, neuHeute, text: `${wann}: ${was}` };
}

/** Die `n` wackligsten Karten: niedrigstes Fach zuerst, dann die früher fällige. */
export function wackligste(schluesselListe, karte, n = RUNDE) {
  return schluesselListe
    .map((key) => ({ key, k: karte(key) }))
    .filter(({ k }) => k)
    .sort((a, b) => a.k.fach - b.k.fach || a.k.faellig - b.k.faellig)
    .slice(0, n)
    .map(({ key }) => key);
}

/** Runde aus einer eigenen Liste: höchstens `n`, was am längsten nicht dran war (oder noch nie) zuerst. So kommt bei
 *  langen Listen mit jeder Runde anderes dran, auch wenn nichts fällig ist. */
export const amLaengstenHer = (schluesselListe, karte, n = RUNDE) =>
  [...schluesselListe].sort((a, b) => (karte(a)?.z ?? 0) - (karte(b)?.z ?? 0)).slice(0, n);

// ---------- Kapitel ----------

const EBENEN_ORDNUNG = ["knochen", "baender", "nerven", "muskeln"];
const EBENEN_TITEL = { knochen: "Knochen", baender: "Bänder", nerven: "Nerven", muskeln: "Muskeln" };

/** Kennung des Kapitels einer Struktur: Ebene und Feinregion („muskeln|Oberarmmuskeln“). */
export function kapitelId(struktur) {
  return `${EBENE_DER_ART[struktur.typ] ?? struktur.ebene}|${struktur.region || "Weitere"}`;
}

/** Kapitel aus den Strukturen: eine Struktur je Schlüssel (links und rechts zählen einmal), nur Abfragbares, in
 *  Datenreihenfolge. [{ id, ebene, region, titel, schluessel }] */
export function kapitelAus(strukturen) {
  const kapitel = new Map();
  for (const s of strukturen) {
    if (!wirdGefragt(s)) continue;
    const id = kapitelId(s);
    if (!kapitel.has(id)) {
      const ebene = EBENE_DER_ART[s.typ];
      const region = s.region || "Weitere";
      kapitel.set(id, { id, ebene, region, titel: `${EBENEN_TITEL[ebene]}: ${region}`, schluessel: [] });
    }
    const liste = kapitel.get(id).schluessel;
    const key = schluessel(s);
    if (!liste.includes(key)) liste.push(key);
  }
  return [...kapitel.values()];
}

/** Sicher gewusst: als geschafft vermerkt und – falls bewertet – nicht zuletzt „Nochmal“ (Fach 1). */
export const sicherGewusst = (key, { hat, karte }) => hat(key) && (karte(key)?.fach ?? 2) >= 2;

/** Stand eines Kapitels: sicher gewusst, gesamt, Anteil 0…1, angefangen (mindestens eine Antwort gespeichert). */
export function kapitelStand(kapitel, { hat, karte }) {
  const gesamt = kapitel.schluessel.length;
  const sicher = kapitel.schluessel.filter((key) => sicherGewusst(key, { hat, karte })).length;
  const angefangen = kapitel.schluessel.some((key) => hat(key) || karte(key));
  return { sicher, gesamt, anteil: gesamt ? sicher / gesamt : 0, angefangen };
}

/** Reihenfolge: angefangene (unfertige) zuerst, dann unberührte, fertige zuletzt; innerhalb nach Ebene, dann Datenreihenfolge. */
export function kapitelSortiert(kapitel, standVon) {
  const rang = (k) => {
    const s = standVon(k);
    return s.angefangen && s.sicher < s.gesamt ? 0 : s.angefangen ? 2 : 1;
  };
  return kapitel
    .map((k, i) => ({ k, i }))
    .sort((a, b) => rang(a.k) - rang(b.k) || EBENEN_ORDNUNG.indexOf(a.k.ebene) - EBENEN_ORDNUNG.indexOf(b.k.ebene) || a.i - b.i)
    .map(({ k }) => k);
}

/** Heute fällige Schlüssel (Reihenfolge der Eingabe). `karte(key)` liefert { faellig } oder null. */
export const faelligVon = (schluesselListe, karte, tag) => schluesselListe.filter((key) => (karte(key)?.faellig ?? Infinity) <= tag);

/** Die Kapitel mit den meisten Fehlern der letzten 14 Tage (höchstens 3, mindestens MIN_FEHLER); ohne Daten leer. */
export function schwaechen(heute, kapitel, tag) {
  const summe = new Map();
  for (const [t, e] of Object.entries(heute.log)) {
    if (Number(t) <= tag - SCHWAECHE_TAGE || Number(t) > tag) continue;
    for (const [id, n] of Object.entries(e.f ?? {})) summe.set(id, (summe.get(id) ?? 0) + n);
  }
  return kapitel
    .filter((k) => (summe.get(k.id) ?? 0) >= MIN_FEHLER)
    .map((k) => ({ kapitel: k, fehler: summe.get(k.id) }))
    .sort((a, b) => b.fehler - a.fehler || a.kapitel.titel.localeCompare(b.kapitel.titel, "de"))
    .slice(0, MAX_SCHWAECHEN);
}
