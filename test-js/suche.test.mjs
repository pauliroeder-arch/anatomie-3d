import { test } from "node:test";
import assert from "node:assert/strict";
import { damerau, baueIndex, suche } from "../app/js/suche.js";

const A = [[0, 0, 0]];
const punkt = (id, latein, deutsch = "", suchbegriffe = [], anker = A) => ({ id, typ: "punkt", latein, deutsch, suchbegriffe, anker });
const knochen = (id, latein, deutsch = "") => ({ id, typ: "knochen", latein, deutsch, suchbegriffe: [] });
const BEISPIEL = [
  punkt("tuber-ischiadicum", "Tuber ischiadicum", "Sitzbeinhöcker"),
  punkt("spina-iliaca-anterior-superior", "Spina iliaca anterior superior", "Oberer, vorderer Darmbeinstachel", ["SIAS"]),
  punkt("spina-iliaca-anterior-inferior", "Spina iliaca anterior inferior", "", ["SIAI"]),
  punkt("trochanter-major", "Trochanter major"),
  punkt("trochanter-major-spitze", "Trochanter major, Spitze"),
  punkt("trochanter-minor", "Trochanter minor"),
  knochen("os-naviculare-r", "Os naviculare", "Kahnbein"),
  knochen("os-cuboideum-r", "Os cuboideum", "Würfelbein"),
  knochen("os-coxae-r", "Os coxae", "Hüftbein"),
  knochen("os-sacrum", "Os sacrum", "Kreuzbein"),
  knochen("os-coccygis", "Os coccygis", "Steißbein"),
  { id: "os-ilium", typ: "teil", latein: "Os ilium", deutsch: "Darmbein", suchbegriffe: [], anker: A },
  { id: "os-pubis", typ: "teil", latein: "Os pubis", deutsch: "Schambein", suchbegriffe: [], anker: A },
  punkt("punkt-ungeprueft", "Ungeprüfter Punkt", "", [], []),
];
const i = baueIndex(BEISPIEL);
const erster = (eingabe, index = i) => suche(index, eingabe)[0]?.id;

test("damerau: Optimal String Alignment mit Obergrenze", () => {
  assert.equal(damerau("trochnter", "trochanter", 2), 1);
  assert.equal(damerau("ab", "ba", 2), 1);
  assert.equal(damerau("femur", "tibia", 2), 3);
  assert.equal(damerau("", "abc", 5), 3);
  assert.equal(damerau("tibia", "tibia", 0), 0);
});

test("Suche aus dem Plan", () => {
  for (const q of ["sitzbeinhöcker", "sitzbeinhoecker", "SITZBEIN", "tuber isch"]) assert.equal(erster(q), "tuber-ischiadicum", q);
  assert.equal(erster("sias"), "spina-iliaca-anterior-superior");
  assert.equal(erster("trochnter maj"), "trochanter-major");
  assert.equal(erster("os navic"), "os-naviculare-r");
  assert.equal(suche(i, "t").length, 0);
  assert.equal(suche(i, "ungeprüft").length, 0);
  assert.ok(suche(i, "os").length <= 6);
  assert.equal(suche(i, "os").length, 6);
});

test("Schreibweisen: Bindestrich, doppelte Leerzeichen, ohne „Os“, Großbuchstaben", () => {
  for (const q of ["Os-Naviculare", "os  naviculare", "naviculare", "KAHNBEIN", "kahnbein "]) assert.equal(erster(q), "os-naviculare-r", q);
});

test("Treffer tragen Latein, Deutsch und Typ", () => {
  assert.deepEqual(suche(i, "kahnbein")[0], { id: "os-naviculare-r", latein: "Os naviculare", deutsch: "Kahnbein", typ: "knochen" });
});

test("Gleichstand: Latein-Treffer vor Deutsch-Treffer, dann Typ, dann kürzerer Name", () => {
  const sprache = baueIndex([knochen("d", "Abcdefgh", "Rotor"), knochen("l", "Rotula", "Kniescheibe")]);
  assert.deepEqual(suche(sprache, "rot").map((t) => t.id), ["l", "d"]);
  const typ = baueIndex([punkt("p", "Tibix"), knochen("k", "Tibiaxy")]);
  assert.deepEqual(suche(typ, "tibi").map((t) => t.id), ["k", "p"]);
  const laenge = baueIndex([punkt("lang", "Trochanter major, Spitze"), punkt("kurz", "Trochanter major")]);
  assert.deepEqual(suche(laenge, "trochanter maj").map((t) => t.id), ["kurz", "lang"]);
});

test("Muskel-Vorsatz M., Mm., Musculus fällt weg", () => {
  const muskeln = baueIndex([{ id: "gluteus-medius", typ: "muskel", latein: "M. gluteus medius", deutsch: "mittlerer Gesäßmuskel", suchbegriffe: [] }]);
  for (const q of ["gluteus med", "M. glut", "musculus gluteus", "Mm. gluteus"]) assert.equal(erster(q, muskeln), "gluteus-medius", q);
  assert.equal(suche(muskeln, "m").length, 0);
});

test("Tippfehler: kurze Wörter exakt, längere mit 1 oder 2 Fehlern", () => {
  assert.equal(erster("calcanues", baueIndex([knochen("calcaneus-r", "Calcaneus", "Fersenbein")])), "calcaneus-r");
  assert.equal(erster("femr", baueIndex([knochen("femur-r", "Femur", "Oberschenkelknochen")])), "femur-r");
  assert.equal(erster("tib", baueIndex([knochen("fibula-r", "Fibula", "Wadenbein")])), undefined);
});

test("Seite aus dem Feld seite, rechts vor links; nur bei doppeltem Namen", () => {
  const index = baueIndex([
    { ...knochen("femur-r", "Femur", "Oberschenkelknochen"), seite: "rechts" },
    { ...knochen("femur-l", "Femur", "Oberschenkelknochen"), seite: "links" },
    { ...punkt("tuber-ischiadicum", "Tuber ischiadicum", "Sitzbeinhöcker"), seite: "rechts" },
  ]);
  assert.deepEqual(suche(index, "femur"), [
    { id: "femur-r", latein: "Femur", deutsch: "Oberschenkelknochen", typ: "knochen", seite: "rechts" },
    { id: "femur-l", latein: "Femur", deutsch: "Oberschenkelknochen", typ: "knochen", seite: "links" },
  ]);
  assert.ok(!("seite" in suche(index, "tuber isch")[0]), "einmaliger Name ohne Seite");
});

test("Seite auch bei IDs ohne Endung; ein Zwilling ohne Anker zählt nicht", () => {
  const paar = baueIndex([
    { ...punkt("trochanter-major", "Trochanter major"), seite: "rechts" },
    { ...punkt("trochanter-major-l", "Trochanter major"), seite: "links" },
  ]);
  assert.deepEqual(suche(paar, "trochanter major").map((t) => t.seite), ["rechts", "links"]);
  const allein = baueIndex([
    { ...punkt("trochanter-major", "Trochanter major"), seite: "rechts" },
    { ...punkt("trochanter-major-l", "Trochanter major", "", [], []), seite: "links" },
  ]);
  assert.deepEqual(suche(allein, "trochanter major"), [{ id: "trochanter-major", latein: "Trochanter major", deutsch: "", typ: "punkt" }]);
});
