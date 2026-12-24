// Lernzentrale „Heute“: Tagesziel, Serie (Ruhetag, Tageswechsel 04:00), Kapitel, Schwächen, Migration.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { vorrat } from "../app/js/quiz.js";
import {
  amLaengstenHer,  FEHLER_TAGE, MIN_FEHLER, ZAEHLER_TAGE, kurzerEinstieg, naechsterSchritt, faelligVon, heuteKanon, heuteLeer, kapitelAus, kapitelId, kapitelSortiert, kapitelStand,
  merkeZuletzt, meldeAntwort, normalisiereHeute, schwaechen, serie, serienText, setzeZiel, tagesStand, vereinigeHeute, wochentag, zielText,
} from "../app/js/heute.js";
import { tagVon } from "../app/js/leitner.js";
import { erstelleFortschritt } from "../app/js/fortschritt.js";

const um = (tag, stunde = 12) => new Date(2026, 11, tag, stunde, 0).getTime();
const antworte = (h, ms, n, extra = {}) => {
  for (let i = 0; i < n; i++) h = meldeAntwort(h, { ms, kapitel: extra.kapitel, richtig: extra.richtig ?? true });
  return h;
};
/** Stand mit `n` Antworten an den Lerntagen `tage` (Zahlen als Abstand vor `heute`). */
const mitTagen = (heuteTag, abstaende, n = 10) => {
  let h = heuteLeer();
  for (const a of abstaende) h = antworte(h, um(15 - a), n);
  return h;
};
const T = tagVon(um(15)); // Dienstag, 15.12.2026 (12 Uhr)

test("Vorgaben: Ziel 10, leeres Log", () => {
  assert.deepEqual(heuteLeer(), { ziel: 10, zielZ: 0, log: {}, zuletzt: null });
  assert.deepEqual(tagesStand(heuteLeer(), T), { antworten: 0, ziel: 10, anteil: 0, erreicht: false });
});

test("Tagesziel: zählt Antworten des Lerntags, erreicht ab dem Ziel, Anteil höchstens 1", () => {
  let h = antworte(heuteLeer(), um(15), 6);
  assert.deepEqual(tagesStand(h, T), { antworten: 6, ziel: 10, anteil: 0.6, erreicht: false });
  assert.equal(zielText(tagesStand(h, T)), "Noch 4 Antworten bis zum Ziel");
  h = antworte(h, um(15), 6);
  assert.equal(tagesStand(h, T).erreicht, true);
  assert.equal(tagesStand(h, T).anteil, 1);
  assert.equal(zielText(tagesStand(h, T)), "Tagesziel geschafft");
  h = setzeZiel(h, 20, 1);
  assert.equal(tagesStand(h, T).erreicht, false, "höheres Ziel: wieder offen");
  assert.equal(setzeZiel(h, 7, 2), h, "ungültiges Ziel ändert nichts");
  assert.equal(zielText({ antworten: 9, ziel: 10, erreicht: false }), "Noch 1 Antwort bis zum Ziel");
});

test("Tageswechsel 04:00: Nachtlernen zählt zum Vortag", () => {
  let h = antworte(heuteLeer(), new Date(2026, 11, 16, 3, 30).getTime(), 3);
  assert.equal(tagesStand(h, T).antworten, 3, "03:30 am 16. gehört zum 15.");
  assert.equal(tagesStand(h, T + 1).antworten, 0);
  h = antworte(h, new Date(2026, 11, 16, 4, 0).getTime(), 2);
  assert.equal(tagesStand(h, T + 1).antworten, 2, "ab 04:00 neuer Tag");
});

test("Antwort: Fehler zählen im Kapitel, richtige und offene nicht; Ziel des Tages wird festgehalten", () => {
  let h = meldeAntwort(heuteLeer(), { ms: um(15), kapitel: "muskeln|A", richtig: false });
  h = meldeAntwort(h, { ms: um(15), kapitel: "muskeln|A", richtig: true });
  h = meldeAntwort(h, { ms: um(15), kapitel: "muskeln|A", richtig: null });
  assert.deepEqual(h.log[T], { a: 3, z: 10, f: { "muskeln|A": 1 } });
});

test("Aufräumen: Fehler nach 30 Tagen weg, Zähler bleiben, sehr alte Tage fallen heraus", () => {
  let h = meldeAntwort(heuteLeer(), { ms: um(1), kapitel: "k|x", richtig: false });
  const spaeter = new Date(2026, 11, 1 + FEHLER_TAGE + 5, 12).getTime();
  h = meldeAntwort(h, { ms: spaeter, kapitel: "k|x", richtig: true });
  const alt = tagVon(um(1));
  assert.equal(h.log[alt].a, 1);
  assert.equal(h.log[alt].f, undefined);
  const viel = new Date(2026, 11, 1 + ZAEHLER_TAGE + 5, 12).getTime();
  h = meldeAntwort(h, { ms: viel, kapitel: "k|x", richtig: true });
  assert.equal(h.log[alt], undefined);
});

test("Serie: ohne Daten keine; heute erreicht zählt; heute noch offen bricht nicht ab", () => {
  assert.deepEqual(serie(heuteLeer(), T), { tage: 0, status: "keine", heuteErreicht: false });
  const h = mitTagen(15, [1, 2, 3]); // Fr–Mo, heute (Di) noch nichts
  assert.deepEqual(serie(h, T), { tage: 3, status: "laeuft", heuteErreicht: false });
  const mitHeute = antworte(h, um(15), 10);
  assert.deepEqual(serie(mitHeute, T), { tage: 4, status: "laeuft", heuteErreicht: true });
  assert.equal(serienText({ tage: 4, status: "laeuft" }), "4 Tage in Folge");
  assert.equal(serienText({ tage: 1, status: "laeuft" }), "1 Tag in Folge");
});

test("Serie: ein Ruhetag pro Woche (Mo–So) zählt nicht als Abbruch und nicht mit", () => {
  assert.equal(wochentag(T), 1, "15.12.2026 ist ein Dienstag");
  // Heute Di; erreicht: Mo, (So fehlt = frei), Sa, Fr
  const h = mitTagen(15, [1, 3, 4]);
  assert.equal(serie(h, T).tage, 3);
  // Zwei Lücken in derselben Woche (Do–Sa der Vorwoche, Mo erreicht): Lücke So frei, Sa bricht ab
  const g = mitTagen(15, [1]);
  assert.equal(serie(g, T).tage, 1);
  const zwei = mitTagen(15, [1, 2, 5]); // Mo, So, Do erreicht; Sa und Fr fehlen
  assert.equal(serie(zwei, T).tage, 2, "Sa ist frei, Fr ist die zweite Lücke derselben Woche: Abbruch, Do zählt nicht mehr");
});

test("Serie: längere Pause beendet die Serie freundlich („Neue Serie“)", () => {
  const h = mitTagen(15, [6, 7, 8]);
  const s = serie(h, T);
  assert.equal(s.tage, 0);
  assert.equal(s.status, "neu");
  assert.equal(serienText(s), "Neue Serie – du schaffst das");
  assert.equal(serienText({ tage: 0, status: "keine" }), "Tagesziel schaffen, Serie starten");
});

test("Serie: Tage unter dem damaligen Ziel zählen nicht; Ziel des Tages gilt", () => {
  let h = mitTagen(15, [2, 3], 5); // gestern vorgestern je 5 Antworten bei Ziel 10 -> nicht erreicht
  assert.equal(serie(h, T).tage, 0);
  h = mitTagen(15, [1, 2], 5);
  h = setzeZiel(h, 5, 1);
  h = antworte(h, um(15), 5);
  // Ziel war damals 10 (festgehalten) -> frühere Tage nicht erreicht; heute mit Ziel 5 erreicht
  assert.deepEqual(serie(h, T), { tage: 1, status: "laeuft", heuteErreicht: true });
});

test("Serie hält lange Serien über die 30-Tage-Grenze der Fehler hinaus", () => {
  const h = mitTagen(15, Array.from({ length: 45 }, (_, i) => i + 1));
  assert.equal(serie(h, T).tage, 45);
});

// ---------- Kapitel ----------
const S = (id, typ, latein, region, ebene = typ === "muskel" ? "muskeln" : "knochen") => ({ id, typ, latein, region, ebene });
const STRUKTUREN = [
  S("a-r", "muskel", "M. a", "Arm"), S("a-l", "muskel", "M. a", "Arm"), S("b-r", "muskel", "M. b", "Arm"),
  S("f-r", "knochen", "Os f", "Fuß"), S("k1", "knorpel", "Knorpel", "Fuß"), S("o1", "organ", "Herz", "Brust"),
  S("p1", "punkt", "Punkt 1", "Fuß"), S("n1", "muskel", "M. n", undefined),
];

test("Kapitel: Ebene × Region, Seiten zählen einmal, Knorpel und Organe nicht", () => {
  const kapitel = kapitelAus(STRUKTUREN);
  assert.deepEqual(kapitel.map((k) => [k.id, k.schluessel.length]), [["muskeln|Arm", 2], ["knochen|Fuß", 2], ["muskeln|Weitere", 1]]);
  assert.equal(kapitel[0].titel, "Muskeln · Arm");
  assert.equal(kapitelId(STRUKTUREN[0]), "muskeln|Arm");
});

test("Kapitel zählen nur, was das Quiz auch fragt: Bänder außerhalb des Skripts nicht, leere Kapitel entfallen", () => {
  const { strukturen } = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  const gefragt = new Set(vorrat(strukturen, { knochen: true, baender: true, muskeln: true, nerven: true }).map((e) => e.schluessel));
  const kapitel = kapitelAus(strukturen);
  for (const k of kapitel) assert.deepEqual(k.schluessel.filter((key) => !gefragt.has(key)), [], k.titel);
  assert.equal(kapitel.some((k) => k.id === "baender|Kopf"), false);
  assert.ok(kapitel.some((k) => k.id === "baender|Knie"));
});

test("Kapitelstand: sicher gewusst = geschafft und nicht zuletzt „Nochmal“; Sortierung angefangen zuerst", () => {
  const kapitel = kapitelAus(STRUKTUREN);
  const hat = new Set(["muskel:M. a", "muskel:M. b", "knochen:Os f"]);
  const karten = { "muskel:M. b": { fach: 1 }, "knochen:Os f": { fach: 3 } };
  const ctx = { hat: (k) => hat.has(k), karte: (k) => karten[k] ?? null };
  assert.deepEqual(kapitelStand(kapitel[0], ctx), { sicher: 1, gesamt: 2, anteil: 0.5, angefangen: true });
  assert.deepEqual(kapitelStand(kapitel[1], ctx), { sicher: 1, gesamt: 2, anteil: 0.5, angefangen: true });
  assert.deepEqual(kapitelStand(kapitel[2], ctx), { sicher: 0, gesamt: 1, anteil: 0, angefangen: false });
  const ohne = { hat: () => false, karte: () => null };
  assert.deepEqual(kapitelSortiert(kapitel, (k) => kapitelStand(k, ohne)).map((k) => k.id), ["knochen|Fuß", "muskeln|Arm", "muskeln|Weitere"], "nur nach Ebene");
  assert.deepEqual(kapitelSortiert(kapitel, (k) => kapitelStand(k, ctx)).map((k) => k.id), ["knochen|Fuß", "muskeln|Arm", "muskeln|Weitere"]);
  const nurMuskel = { hat: (k) => k === "muskel:M. n", karte: () => null };
  assert.equal(kapitelSortiert(kapitel, (k) => kapitelStand(k, nurMuskel))[2].id, "muskeln|Weitere", "fertige Kapitel zuletzt");
  const angefangen = { hat: (k) => k === "muskel:M. a", karte: () => null };
  assert.equal(kapitelSortiert(kapitel, (k) => kapitelStand(k, angefangen))[0].id, "muskeln|Arm", "angefangene zuerst");
});

test("fällig: nur bewertete Karten mit erreichtem Tag", () => {
  const karten = { x: { faellig: T }, y: { faellig: T + 1 }, z: { faellig: T - 3 } };
  assert.deepEqual(faelligVon(["x", "y", "z", "w"], (k) => karten[k] ?? null, T), ["x", "z"]);
});

// ---------- Schwächen ----------
test("Schwächen: nur aus echten Fehlern der letzten 14 Tage, höchstens 3, mindestens 2", () => {
  const kapitel = ["a", "b", "c", "d"].map((x) => ({ id: `k|${x}`, titel: x.toUpperCase() }));
  assert.deepEqual(schwaechen(heuteLeer(), kapitel, T), [], "ohne Daten leer");
  let h = heuteLeer();
  h = antworte(h, um(15), 5, { kapitel: "k|a", richtig: false });
  h = antworte(h, um(14), 3, { kapitel: "k|b", richtig: false });
  h = antworte(h, um(13), 1, { kapitel: "k|c", richtig: false });
  h = antworte(h, um(12), 2, { kapitel: "k|d", richtig: false });
  h = antworte(h, um(11), 4, { kapitel: "k|c", richtig: false }); // c gesamt 5
  assert.deepEqual(schwaechen(h, kapitel, T).map((s) => [s.kapitel.id, s.fehler]), [["k|a", 5], ["k|c", 5], ["k|b", 3]]);
  const alt = antworte(heuteLeer(), um(15 - 14), 9, { kapitel: "k|a", richtig: false });
  assert.deepEqual(schwaechen(alt, kapitel, T), [], "älter als 14 Tage zählt nicht");
  assert.equal(MIN_FEHLER, 2);
  assert.deepEqual(schwaechen(antworte(heuteLeer(), um(15), 5, { kapitel: "k|a", richtig: true }), kapitel, T), [], "richtige Antworten sind keine Schwäche");
});

// ---------- Migration und Vereinigen ----------
test("Migration: alte Daten ohne `heute` bleiben lesbar, fehlende Felder sind Vorgaben", () => {
  assert.deepEqual(normalisiereHeute(undefined), heuteLeer());
  assert.deepEqual(normalisiereHeute({ geschafft: ["x"] }), heuteLeer());
  assert.deepEqual(normalisiereHeute("müll"), heuteLeer());
  const roh = { ziel: 20, zielZ: 5, log: { 100: { a: 4, z: 5, f: { "k|a": 2, leer: 0 } }, kaputt: { a: 1 }, 101: { a: -2 } }, zuletzt: { art: "tour", id: "t1", z: 9 } };
  const h = normalisiereHeute(roh);
  assert.equal(h.ziel, 20);
  assert.deepEqual(h.log, { 100: { a: 4, z: 5, f: { "k|a": 2 } } });
  assert.deepEqual(h.zuletzt, { art: "tour", id: "t1", z: 9 });
  assert.equal(normalisiereHeute({ ziel: 7 }).ziel, 10);
  assert.equal(normalisiereHeute({ zuletzt: { art: "x", id: "a", z: 1 } }).zuletzt, null);
});

test("Fortschritt: alter Datenbankstand ohne `heute` geht ohne Verlust durch und wird nicht um Leeres ergänzt", async () => {
  const gespeichert = { version: 1, geschafft: ["knochen:Femur"], karten: { "knochen:Tibia": { fach: 2, faellig: 9, z: 1 } } };
  const protokoll = [];
  let doc = gespeichert;
  const db = { doc: () => ({ get: async () => ({ exists: true, data: () => doc }), set: async (o) => (protokoll.push(structuredClone(o)), (doc = o)) }) };
  const f = erstelleFortschritt({ claude: { use: async (n) => (n === "db" ? db : { id: async () => "u1" }) }, speicher: { getItem: () => null, setItem() {} }, seite: null });
  await f.bereit;
  assert.equal(f.hat("knochen:Femur"), true);
  assert.equal(f.karte("knochen:Tibia").fach, 2);
  assert.deepEqual(f.heute(), heuteLeer());
  f.merke("knochen:Patella");
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(protokoll.at(-1).heute, undefined, "ohne Heute-Daten bleibt das Format unverändert");
  f.meldeAntwort({ kapitel: "knochen|Fuß", richtig: false });
  await new Promise((r) => setTimeout(r, 20));
  const letzte = protokoll.at(-1);
  assert.deepEqual(letzte.geschafft, ["knochen:Femur", "knochen:Patella"]);
  assert.equal(letzte.karten["knochen:Tibia"].fach, 2);
  assert.equal(Object.values(letzte.heute.log)[0].f["knochen|Fuß"], 1);
});

test("Fortschritt: Heute-Daten kommen aus dem Speicher zurück (Neustart) und vereinigen sich mit dem Gerät", async () => {
  const speicher = new Map();
  const mock = { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v) };
  const a = erstelleFortschritt({ speicher: mock, seite: null, uhr: () => um(15) });
  a.meldeAntwort({ kapitel: "k|a", richtig: false });
  a.setzeTagesziel(5);
  a.merkeZuletzt("quiz", "faellig");
  const b = erstelleFortschritt({ speicher: mock, seite: null, uhr: () => um(15) });
  assert.equal(b.heute().ziel, 5);
  assert.equal(b.heute().log[T].a, 1);
  assert.deepEqual(b.heute().zuletzt.id, "faellig");
  assert.equal(b.jetzt(), um(15));
});

test("Vereinigen: je Tag der größere Zähler, Ziel und zuletzt der jüngere", () => {
  const a = { ...heuteLeer(), ziel: 5, zielZ: 10, log: { 1: { a: 3, z: 5, f: { "k|a": 1 } } }, zuletzt: { art: "tour", id: "t", z: 1 } };
  const b = { ...heuteLeer(), ziel: 20, zielZ: 20, log: { 1: { a: 2, z: 10, f: { "k|a": 4 } }, 2: { a: 1, z: 10 } }, zuletzt: { art: "quiz", id: "q", z: 2 } };
  const v = vereinigeHeute(a, b);
  assert.equal(v.ziel, 20);
  assert.deepEqual(v.log[1], { a: 3, z: 5, f: { "k|a": 4 } });
  assert.equal(v.log[2].a, 1);
  assert.equal(v.zuletzt.id, "q");
  assert.equal(heuteKanon(vereinigeHeute(v, v)), heuteKanon(v));
});

test("zuletzt: nur gültige Arten und IDs", () => {
  const h = heuteLeer();
  assert.equal(merkeZuletzt(h, { art: "nix", id: "a" }, 1), h);
  assert.equal(merkeZuletzt(h, { art: "tour", id: "" }, 1), h);
  assert.deepEqual(merkeZuletzt(h, { art: "struktur", id: "femur" }, 7).zuletzt, { art: "struktur", id: "femur", z: 7 });
});

test("Nächster Schritt: Fälliges, nur Neues, ganz neu; die Zahl ist die der Fragen, die wirklich kommen", () => {
  const offen = { hatDaten: true, erreicht: false };
  const hinweis = "Je 10 Fragen, zuerst die Fälligen.";
  assert.deepEqual(naechsterSchritt({ ...offen, faellig: 1, neu: 50 }), { art: "faellig", text: "Wiederholen · 1 fällig", hinweis, noch: null });
  assert.equal(naechsterSchritt({ ...offen, faellig: 10, neu: 0 }).text, "Wiederholen · 10 fällig");
  assert.equal(naechsterSchritt({ ...offen, faellig: 25, neu: 0 }).text, "Wiederholen · 10 von 25");
  assert.deepEqual(naechsterSchritt({ ...offen, faellig: 0, neu: 7 }), { art: "neu", text: "Neue Fragen üben", hinweis, noch: null });
  assert.deepEqual(naechsterSchritt({ faellig: 0, neu: 7, hatDaten: false, erreicht: false }), { art: "neu", text: "Abfrage starten", hinweis, noch: null });
});

test("Nächster Schritt: Tagesziel erreicht → fertig, darunter „Noch n Fragen“ mit echter Anzahl", () => {
  const da = { hatDaten: true, erreicht: true };
  assert.deepEqual(naechsterSchritt({ ...da, faellig: 25, neu: 3 }), { art: "fertig", text: "Fertig für heute", hinweis: "", noch: { art: "faellig", text: "Noch 10 Fragen" } });
  assert.deepEqual(naechsterSchritt({ ...da, faellig: 1, neu: 3 }).noch, { art: "faellig", text: "Noch 1 Frage" });
  assert.deepEqual(naechsterSchritt({ ...da, faellig: 0, neu: 3 }).noch, { art: "neu", text: "Noch 3 Fragen" });
  assert.equal(naechsterSchritt({ ...da, faellig: 0, neu: 0 }).noch, null);
});

test("Nächster Schritt: alles gelernt und nichts fällig → ehrlich „Fertig für heute“", () => {
  assert.deepEqual(naechsterSchritt({ faellig: 0, neu: 0, hatDaten: true, erreicht: false }), { art: "fertig", text: "Fertig für heute", hinweis: "Alles gelernt, heute ist nichts fällig.", noch: null });
});

test("Runde aus der Merkliste: nie Gefragtes und am längsten Zurückliegendes zuerst, höchstens zehn; die Liste bleibt unverändert", () => {
  const z = { a: 30, b: 10, c: 20 };
  const liste = ["a", "b", "neu", "c"];
  assert.deepEqual(amLaengstenHer(liste, (k) => (z[k] ? { z: z[k] } : null), 3), ["neu", "b", "c"]);
  assert.deepEqual(liste, ["a", "b", "neu", "c"]);
  assert.equal(amLaengstenHer(Array.from({ length: 14 }, (_, i) => `k${i}`), () => null).length, 10);
});

test("Kurzer Einstieg: nur vor der ersten Antwort des Tages und nur, wenn der Hauptknopf mehr als drei Fragen hätte", () => {
  assert.equal(kurzerEinstieg({ art: "faellig", antworten: 0, faellig: 12, neu: 0 }), true);
  assert.equal(kurzerEinstieg({ art: "neu", antworten: 0, faellig: 0, neu: 4 }), true);
  assert.equal(kurzerEinstieg({ art: "faellig", antworten: 0, faellig: 3, neu: 50 }), false);
  assert.equal(kurzerEinstieg({ art: "faellig", antworten: 1, faellig: 12, neu: 0 }), false);
  assert.equal(kurzerEinstieg({ art: "auffrischen", antworten: 0, faellig: 0, neu: 9 }), false);
});
