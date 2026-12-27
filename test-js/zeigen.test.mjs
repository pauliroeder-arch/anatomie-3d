import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_FEHL, SCHILD_MS, bewerteAlle, bewerteTipp, erstelleZeigen } from "../app/js/zeigen.js";

const strukturen = [
  { id: "bizeps-r", typ: "muskel", latein: "M. biceps brachii", deutsch: "", seite: "rechts" },
  { id: "bizeps-l", typ: "muskel", latein: "M. biceps brachii", deutsch: "", seite: "links" },
  { id: "supinator-r", typ: "muskel", latein: "M. supinator", deutsch: "", seite: "rechts" },
  { id: "extensor-r", typ: "muskel", latein: "M. extensor carpi radialis brevis", deutsch: "", seite: "rechts" },
  { id: "humerus-r", typ: "knochen", latein: "Humerus", deutsch: "Oberarmknochen", seite: "rechts" },
];
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const idsVon = (key) => strukturen.filter((s) => `${s.typ}:${s.latein}` === key).map((s) => s.id);

/** Atlas-Attrappe mit Tipp-Rückruf, Viewer-Markierung und Protokoll. */
function umgebung({ doppelMs = 0 } = {}) {
  const protokoll = { markierung: [], waehle: [], ebenen: [] };
  let tipp = "alt";
  let doppel = null;
  protokoll.weg = [];
  protokoll.zurueck = [];
  const uhr = { aufgaben: [], setze: (f, ms) => (uhr.aufgaben.push({ f, ms }), uhr.aufgaben.length), loesche: (t) => { if (t) uhr.aufgaben[t - 1].f = () => {}; } };
  const atlas = {
    viewer: { nimmWeg: (id) => (protokoll.weg.push(id), true), holeZurueck: (id) => protokoll.zurueck.push(id), zeigeMarkierung: (m) => protokoll.markierung.push(m), rahmenVonObjekten: () => ({ mitte: 0, radius: 1 }), fliegeZzu: () => {}, fliegeZu: () => protokoll.waehle.push("flug") },
    setzeTippZiel: (f) => (tipp = f),
    setzeDoppeltippZiel: (f) => (doppel = f),
    tippZiel: () => tipp,
    ebenenAn: () => ({ muskeln: false }),
    zeigeEbene: (e) => protokoll.ebenen.push(e),
    waehle: (id, o) => protokoll.waehle.push([id, o]),
  };
  const zeigen = erstelleZeigen({ atlas, nachId, idsVon, doppelMs, zeit: uhr, vibriere: (ms) => protokoll.vibration = ms });
  return { zeigen, atlas, protokoll, uhr, tipp: () => tipp, doppel: () => doppel };
}

test("bewerteTipp: Seite egal, Fehltipp nennt den Namen, Hintergrund zählt nicht", () => {
  const ziele = new Set(["muskel:M. biceps brachii"]);
  assert.equal(bewerteTipp("bizeps-r", { nachId, ziele }).art, "treffer");
  assert.equal(bewerteTipp("bizeps-l", { nachId, ziele }).art, "treffer");
  const fehl = bewerteTipp("humerus-r", { nachId, ziele });
  assert.deepEqual([fehl.art, fehl.name], ["fehl", "Humerus (Oberarmknochen)"]);
  assert.equal(bewerteTipp(null, { nachId, ziele }).art, "leer");
  assert.equal(bewerteTipp("gibt-es-nicht", { nachId, ziele }).art, "leer");
});

test("bewerteAlle: fehlend und überzählig getrennt", () => {
  const ziele = new Set(["a", "b", "c"]);
  assert.deepEqual(bewerteAlle(["a", "b", "c"], ziele), { richtig: true, treffer: ["a", "b", "c"], dazu: [], fehlend: [], ueberzaehlig: [] });
  const teil = bewerteAlle(["a", "x"], ziele);
  assert.deepEqual([teil.richtig, teil.treffer, teil.fehlend, teil.ueberzaehlig], [false, ["a"], ["b", "c"], ["x"]]);
  // Mindestzahl: die Hälfte reicht, Überzähliges nie
  assert.equal(bewerteAlle(["a", "b"], ziele, 2).richtig, true);
  assert.equal(bewerteAlle(["a", "b", "x"], ziele, 2).richtig, false);
  assert.equal(bewerteAlle([], ziele, 2).richtig, false);
  assert.equal(bewerteAlle([], new Set()).richtig, false);
});

test("Modus „eine“: Treffer links wie rechts, leuchtet, vibriert, meldet fertig; Tippziel wird zurückgegeben", () => {
  const u = umgebung();
  const ergebnisse = [];
  u.zeigen.zeigeAuf({ ziele: new Set(["muskel:M. biceps brachii"]), modus: "eine", ebenen: ["muskeln"], beiFertig: (e) => ergebnisse.push(e) });
  assert.equal(typeof u.tipp(), "function");
  assert.deepEqual(u.protokoll.ebenen, ["muskeln"]);
  u.tipp()(null); // Hintergrund
  u.tipp()("bizeps-l"); // die andere Seite
  assert.deepEqual(ergebnisse.map((e) => [e.richtig, e.versuche, e.fehl]), [[true, 1, 0]]);
  assert.deepEqual(u.protokoll.markierung.at(-1), { eis: ["bizeps-l"], warm: [] });
  assert.equal(u.protokoll.vibration, 12);
  u.tipp()("bizeps-r"); // nach dem Ende wirkt nichts mehr
  assert.equal(ergebnisse.length, 1);
  u.zeigen.abbrechen();
  assert.equal(u.tipp(), "alt");
  assert.deepEqual(u.protokoll.markierung.at(-1), { eis: [], warm: [] });
});

test("Fehltipps: Schild-Name, warm für 1,5 s, nach 3 Fehltipps Hilfe; „Ziel zeigen“ wertet falsch", () => {
  const u = umgebung();
  const fehl = [];
  const fertig = [];
  u.zeigen.zeigeAuf({ ziele: new Set(["muskel:M. supinator"]), beiFehl: (f) => fehl.push(f), beiFertig: (e) => fertig.push(e) });
  u.tipp()("extensor-r");
  assert.deepEqual(u.protokoll.markierung.at(-1), { eis: [], warm: ["extensor-r"] });
  assert.equal(u.uhr.aufgaben.at(-1).ms, SCHILD_MS);
  u.uhr.aufgaben.at(-1).f();
  assert.deepEqual(u.protokoll.markierung.at(-1), { eis: [], warm: [] });
  u.tipp()("bizeps-r");
  assert.deepEqual(fehl.map((f) => [f.name, f.fehl, f.hilfe]), [["M. extensor carpi radialis brevis", 1, false], ["M. biceps brachii", 2, false]]);
  u.tipp()("humerus-r");
  assert.equal(fehl.at(-1).hilfe, true);
  assert.equal(fehl.at(-1).fehl, MAX_FEHL);
  u.zeigen.zielZeigen();
  assert.deepEqual(fertig.map((e) => [e.richtig, e.hilfe, e.fehl]), [[false, true, 3]]);
  assert.deepEqual(u.protokoll.waehle.at(-1)[0], "supinator-r"); // Kamera fährt erst jetzt hin
});

test("Treffer nach Fehltipps zählt, meldet aber die Zahl der Fehltipps", () => {
  const u = umgebung();
  const fertig = [];
  u.zeigen.zeigeAuf({ ziele: new Set(["muskel:M. supinator"]), beiFertig: (e) => fertig.push(e) });
  u.tipp()("humerus-r");
  u.tipp()("supinator-r");
  assert.deepEqual(fertig.map((e) => [e.richtig, e.fehl, e.versuche]), [[true, 1, 2]]);
});

test("Kamera verrät nichts: Zeigen ruft waehle/Flug nicht von selbst auf", () => {
  const u = umgebung();
  u.zeigen.zeigeAuf({ ziele: new Set(["muskel:M. supinator"]) });
  u.tipp()("humerus-r");
  u.tipp()("extensor-r");
  assert.deepEqual(u.protokoll.waehle, []);
});

test("Modus „alle“: Antippen schaltet an/aus, Fertig wertet, Ersatzweg per Schlüssel", () => {
  const u = umgebung();
  const auswahl = [];
  const fertig = [];
  u.zeigen.zeigeAuf({ ziele: new Set(["muskel:M. supinator", "muskel:M. biceps brachii"]), modus: "alle", mindestens: 1, beiAuswahl: (a) => auswahl.push(a), beiFertig: (e) => fertig.push(e) });
  u.tipp()("supinator-r");
  u.tipp()("humerus-r");
  u.tipp()("humerus-r"); // wieder ab
  assert.deepEqual(auswahl.map((a) => a.anzahl), [1, 2, 1]);
  assert.deepEqual(u.protokoll.markierung.at(-1).eis, ["supinator-r"]);
  u.zeigen.tippeSchluessel("muskel:M. biceps brachii"); // aus der Liste
  assert.deepEqual(auswahl.at(-1).schluessel, ["muskel:M. supinator", "muskel:M. biceps brachii"]);
  const w = u.zeigen.fertig();
  assert.equal(w.richtig, true);
  assert.equal(fertig.length, 1);
  assert.deepEqual([fertig[0].fehlend, fertig[0].ueberzaehlig], [[], []]);
});

test("Modus „alle“: überzählige und fehlende werden getrennt gemeldet", () => {
  const u = umgebung();
  const fertig = [];
  u.zeigen.zeigeAuf({ ziele: new Set(["muskel:M. supinator", "muskel:M. biceps brachii"]), modus: "alle", beiFertig: (e) => fertig.push(e) });
  u.tipp()("supinator-r");
  u.tipp()("extensor-r");
  u.zeigen.fertig();
  assert.deepEqual([fertig[0].richtig, fertig[0].fehlend, fertig[0].ueberzaehlig], [false, ["muskel:M. biceps brachii"], ["muskel:M. extensor carpi radialis brevis"]]);
});

test("Eine neue Aufgabe ersetzt die laufende; ihre Rückrufe tun nichts mehr", () => {
  const u = umgebung();
  const alt = [];
  const a = u.zeigen.zeigeAuf({ ziele: new Set(["muskel:M. supinator"]), beiFertig: (e) => alt.push(e) });
  u.zeigen.zeigeAuf({ ziele: new Set(["muskel:M. biceps brachii"]) });
  a.tippe("supinator-r");
  assert.deepEqual(alt, []);
  u.zeigen.abbrechen();
  assert.equal(u.tipp(), "alt"); // beim Ersetzen bleibt das ursprüngliche Tippziel erhalten
});

test("Doppeltipp: der Fehltipp wartet 300 ms; ein Doppeltipp nimmt die Struktur weg, ohne zu werten; am Ende kommt sie zurück", () => {
  const u = umgebung({ doppelMs: 300 });
  const fehl = [];
  const fertig = [];
  u.zeigen.zeigeAuf({ ziele: new Set(["muskel:M. supinator"]), beiFehl: (f) => fehl.push(f), beiFertig: (e) => fertig.push(e) });
  u.tipp()("extensor-r"); // erster Tipp des Doppeltipps: wartet
  assert.deepEqual(fehl, []);
  assert.equal(u.uhr.aufgaben[0].ms, 300);
  assert.equal(u.doppel()("extensor-r"), true); // der Viewer meldet den Doppeltipp
  assert.deepEqual(u.protokoll.weg, ["extensor-r"]);
  u.uhr.aufgaben[0].f(); // die Wartezeit läuft ab: nichts wird gewertet
  assert.deepEqual(fehl, []);
  // ein einzelner Tipp zählt nach Ablauf
  u.tipp()("humerus-r");
  u.uhr.aufgaben.at(-1).f();
  assert.deepEqual(fehl.map((f) => [f.name, f.fehl]), [["Humerus (Oberarmknochen)", 1]]);
  // ein weiterer Tipp wertet den wartenden sofort
  u.tipp()("extensor-r");
  u.tipp()("bizeps-r");
  u.uhr.aufgaben.at(-1).f();
  assert.deepEqual(fehl.map((f) => f.fehl), [1, 2, 3]);
  u.tipp()("supinator-r");
  assert.deepEqual(fertig.map((e) => [e.richtig, e.fehl, e.versuche]), [[true, 3, 4]]);
  u.zeigen.abbrechen();
  assert.deepEqual(u.protokoll.zurueck, ["extensor-r"]);
  assert.equal(u.doppel(), null);
});

test("Treffer während eines wartenden Fehltipps: der Fehltipp zählt zuerst", () => {
  const u = umgebung({ doppelMs: 300 });
  const fertig = [];
  u.zeigen.zeigeAuf({ ziele: new Set(["muskel:M. supinator"]), beiFertig: (e) => fertig.push(e) });
  u.tipp()("humerus-r");
  u.tipp()("supinator-r");
  assert.deepEqual(fertig.map((e) => [e.richtig, e.fehl]), [[true, 1]]);
});

test("bewerteAlle: was auch stimmt, aber nicht verlangt ist, zählt mit und macht nichts falsch", () => {
  const ziele = new Set(["a", "b", "c", "d"]);
  const auch = new Set(["x"]);
  assert.deepEqual(bewerteAlle(["a", "x"], ziele, 2, auch), { richtig: true, treffer: ["a"], dazu: ["x"], fehlend: ["b", "c", "d"], ueberzaehlig: [] });
  assert.equal(bewerteAlle(["a", "x", "y"], ziele, 2, auch).richtig, false);
  assert.equal(bewerteAlle(["x"], ziele, 2, auch).richtig, false);
  assert.deepEqual(bewerteAlle(["a", "x"], ziele, 2).ueberzaehlig, ["x"]);
});
