import { test } from "node:test";
import assert from "node:assert/strict";
import { AUS, knochenVon, nachAuswahl } from "../app/js/isolieren.js";

const FEMUR = { id: "femur-r", typ: "knochen" };
const TEIL = { id: "os-ilium", typ: "teil", knochen: ["os-coxae-r"] };
const PUNKT = { id: "trochanter-major", typ: "punkt", knochen: ["femur-r"] };
const WIRBEL = ["vertebra-th12", "vertebra-l1", "vertebra-l2", "vertebra-l3", "vertebra-l4"];
const FLAECHE = { id: "seitenflaechen-wirbelkoerper-th12-l4", typ: "punkt", knochen: WIRBEL };

test("knochenVon: ein Knochen selbst, sonst sein Feld knochen", () => {
  assert.deepEqual(knochenVon(FEMUR), ["femur-r"]);
  assert.deepEqual(knochenVon(TEIL), ["os-coxae-r"]);
  assert.deepEqual(knochenVon(PUNKT), ["femur-r"]);
  assert.deepEqual(knochenVon(FLAECHE), WIRBEL);
  assert.notEqual(knochenVon(FLAECHE), FLAECHE.knochen, "eine Kopie, nicht die Liste der Daten");
  assert.deepEqual(knochenVon({ id: "probe", typ: "punkt" }), []);
  assert.deepEqual(knochenVon(null), []);
});

test("nachAuswahl: aus bleibt aus", () => {
  assert.equal(nachAuswahl(AUS, FEMUR), AUS);
  assert.equal(nachAuswahl(AUS, null), AUS);
});

test("nachAuswahl: aufgehobene Auswahl und Struktur ohne Knochen behalten die Isolierung", () => {
  const femur = { an: true, knochen: ["femur-r"] };
  assert.equal(nachAuswahl(femur, null), femur);
  assert.equal(nachAuswahl(femur, { id: "probe", typ: "punkt", knochen: [] }), femur);
});

test("nachAuswahl: eine neue Auswahl wechselt zu ihren Knochen", () => {
  const femur = { an: true, knochen: ["femur-r"] };
  assert.deepEqual(nachAuswahl(femur, { id: "tibia-r", typ: "knochen" }), { an: true, knochen: ["tibia-r"] });
  assert.deepEqual(nachAuswahl(femur, FLAECHE), { an: true, knochen: WIRBEL });
  assert.deepEqual(nachAuswahl(femur, TEIL), { an: true, knochen: ["os-coxae-r"] });
});
