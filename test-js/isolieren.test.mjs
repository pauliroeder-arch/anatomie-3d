import { test } from "node:test";
import assert from "node:assert/strict";
import { AUS, sichtbarVon, nachAuswahl } from "../app/js/isolieren.js";

const FEMUR = { id: "femur-r", typ: "knochen" };
const MUSKEL = { id: "gluteus-maximus-r", typ: "muskel" };
const TEIL = { id: "os-ilium", typ: "teil", knochen: ["os-coxae-r"] };
const PUNKT = { id: "trochanter-major", typ: "punkt", knochen: ["femur-r"] };
const WIRBEL = ["vertebra-th12", "vertebra-l1", "vertebra-l2", "vertebra-l3", "vertebra-l4"];
const FLAECHE = { id: "seitenflaechen-wirbelkoerper-th12-l4", typ: "punkt", knochen: WIRBEL };

test("sichtbarVon: ein Knochen oder Muskel selbst, sonst sein Feld knochen", () => {
  assert.deepEqual(sichtbarVon(MUSKEL), ["gluteus-maximus-r"]);
  assert.deepEqual(sichtbarVon(FEMUR), ["femur-r"]);
  assert.deepEqual(sichtbarVon(TEIL), ["os-coxae-r"]);
  assert.deepEqual(sichtbarVon(PUNKT), ["femur-r"]);
  assert.deepEqual(sichtbarVon(FLAECHE), WIRBEL);
  assert.notEqual(sichtbarVon(FLAECHE), FLAECHE.knochen, "eine Kopie, nicht die Liste der Daten");
  assert.deepEqual(sichtbarVon({ id: "probe", typ: "punkt" }), []);
  assert.deepEqual(sichtbarVon(null), []);
});

test("nachAuswahl: aus bleibt aus", () => {
  assert.equal(nachAuswahl(AUS, FEMUR), AUS);
  assert.equal(nachAuswahl(AUS, null), AUS);
});

test("nachAuswahl: aufgehobene Auswahl und Struktur ohne Knochen behalten die Isolierung", () => {
  const femur = { an: true, ids: ["femur-r"] };
  assert.equal(nachAuswahl(femur, null), femur);
  assert.equal(nachAuswahl(femur, { id: "probe", typ: "punkt", knochen: [] }), femur);
});

test("nachAuswahl: eine neue Auswahl wechselt zu ihren Knochen", () => {
  const femur = { an: true, ids: ["femur-r"] };
  assert.deepEqual(nachAuswahl(femur, { id: "tibia-r", typ: "knochen" }), { an: true, ids: ["tibia-r"] });
  assert.deepEqual(nachAuswahl(femur, FLAECHE), { an: true, ids: WIRBEL });
  assert.deepEqual(nachAuswahl(femur, TEIL), { an: true, ids: ["os-coxae-r"] });
});

test("nachAuswahl: ein Muskel isoliert nur sich selbst", () => {
  assert.deepEqual(nachAuswahl({ an: true, ids: ["femur-r"] }, MUSKEL), { an: true, ids: ["gluteus-maximus-r"] });
});

test("sichtbarVon: Band und Gelenkknorpel haben ein eigenes Netz", async () => {
  const { EIGENES_NETZ } = await import("../app/js/isolieren.js");
  assert.deepEqual([...EIGENES_NETZ].sort(), ["band", "knochen", "knorpel", "muskel"]);
  assert.deepEqual(sichtbarVon({ id: "lig-patellae-r", typ: "band" }), ["lig-patellae-r"]);
  assert.deepEqual(sichtbarVon({ id: "knorpel-femur-tibia-r", typ: "knorpel" }), ["knorpel-femur-tibia-r"]);
});
