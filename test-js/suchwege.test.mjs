import test from "node:test";
import assert from "node:assert/strict";
import { baueIndex, passtGenau } from "../app/js/suche.js";
import { baueKartentext, kartenTreffer, ordneTreffer, wegTreffer } from "../app/js/suchwege.js";

const WEGE = [
  { id: "film:psr", art: "film", titel: "Patellarsehnenreflex", satz: "Film", gruppe: "Erklärungen", worte: "Muskeln und Nerven Reflexbogen" },
  { id: "film:atmung", art: "film", titel: "Wie du atmest", satz: "Film", gruppe: "Erklärungen", worte: "Atmung" },
  { id: "tour:pes", art: "tour", titel: "Pes anserinus", satz: "Sartorius, Gracilis, Semitendinosus", gruppe: "Touren" },
  { id: "uebung:kennmuskeln", art: "uebung", titel: "Kennmuskeln", satz: "Nervenwurzel, Muskel, Reflex", gruppe: "Üben" },
  { id: "uebung:puzzle", art: "uebung", titel: "Körper-Puzzle", satz: "Namen nennen, Körper aufbauen", gruppe: "Üben" },
];
const ids = (liste) => liste.map((t) => t.id);

test("Filme, Touren und Übungen: im Titel, im Satz, im Stichwort, auch mitten im Wort; die Gruppen bleiben beisammen", () => {
  assert.deepEqual(ids(wegTreffer(WEGE, "Reflex")), ["film:psr", "uebung:kennmuskeln"]);
  assert.deepEqual(ids(wegTreffer(WEGE, "puzzle")), ["uebung:puzzle"]);
  assert.deepEqual(ids(wegTreffer(WEGE, "Atmung")), ["film:atmung"]);
  assert.deepEqual(ids(wegTreffer(WEGE, "sartorius pes")), ["tour:pes"]);
  assert.deepEqual(wegTreffer(WEGE, "Re"), [], "unter drei Zeichen nichts");
  assert.deepEqual(wegTreffer(WEGE, "Femur"), []);
  const viele = Array.from({ length: 5 }, (_, i) => ({ id: `t${i}`, art: "tour", titel: `Nerv ${i}`, gruppe: "Touren" }));
  assert.equal(wegTreffer(viele, "Nerv").length, 3, "höchstens drei je Gruppe");
});

const STRUKTUREN = [
  { id: "glm-r", typ: "muskel", ebene: "muskeln", latein: "M. gluteus medius", deutsch: "", region: "Hüfte", seite: "rechts", kern: ["**I:** N. gluteus superior"], mehr: ["**Klinik:** Ausfall → Trendelenburg-Zeichen/Duchenne-Hinken, beidseits"] },
  { id: "glm-l", typ: "muskel", ebene: "muskeln", latein: "M. gluteus medius", deutsch: "", region: "Hüfte", seite: "links", kern: [], mehr: ["**Klinik:** Trendelenburg-Zeichen"] },
  { id: "femur-r", typ: "knochen", ebene: "knochen", latein: "Femur", deutsch: "Oberschenkelknochen", region: "Hüfte", kern: ["**Gelenke:** Hüftgelenk"], mehr: [] },
];
const index = baueIndex(STRUKTUREN);
const text = baueKartentext(index.eintraege, (id) => STRUKTUREN.find((s) => s.id === id));

test("Wörter auf den Karten: eine Zeile je Paar, mit dem Wort, das gepasst hat", () => {
  assert.deepEqual(kartenTreffer(text, "Trendelenburg"), [
    { id: "glm-r", latein: "M. gluteus medius", deutsch: "", typ: "muskel", ebene: "muskeln", seite: "rechts", seiten: { rechts: "glm-r", links: "glm-l" }, gruppe: "Steht auf der Karte", fund: "Trendelenburg-Zeichen" },
  ]);
  assert.equal(kartenTreffer(text, "trendelenburg klinik").length, 1, "alle Wörter in einer Zeile");
  assert.deepEqual(kartenTreffer(text, "Trendelenburg Femur"), []);
  assert.deepEqual(kartenTreffer(text, "bei"), [], "zu kurz");
});

test("Reihenfolge: Passt ein Name, steht er vorn; sonst erst Wege und Karten, dann ähnlich Geschriebenes unter eigener Überschrift", () => {
  assert.equal(passtGenau(index, "Femur"), true);
  assert.equal(passtGenau(index, "Femur rechts"), true);
  assert.equal(passtGenau(index, "Femru"), false);
  const strukturen = [{ id: "a" }], wege = [{ id: "w" }], karten = [{ id: "k" }];
  assert.deepEqual(ids(ordneTreffer({ strukturen, genau: true, wege, karten: [] })), ["a", "w"]);
  assert.deepEqual(ordneTreffer({ strukturen, genau: false, wege, karten }), [{ id: "w" }, { id: "k" }, { id: "a", gruppe: "Ähnlich geschrieben" }]);
  assert.deepEqual(ordneTreffer({ strukturen, genau: false, wege: [], karten: [] }), strukturen);
});
