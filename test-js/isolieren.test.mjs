import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AUS, sichtbarVon, nachAuswahl, organZum } from "../app/js/isolieren.js";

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

test("Augen- und Kehlkopfmuskeln isolieren mit ihrem Organ, das es im Modell gibt", () => {
  const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
  const organe = new Set(strukturen.filter((s) => s.typ === "organ").map((s) => s.id));
  const mit = strukturen.filter((s) => organZum(s));
  assert.equal(mit.length, 7 * 2 + 5 * 2 + 1);
  for (const s of mit) assert.ok(organe.has(organZum(s)), s.id);
  const von = (id) => sichtbarVon(strukturen.find((s) => s.id === id));
  assert.deepEqual(von("rectus-lateralis-l"), ["rectus-lateralis-l", "bulbus-oculi-l"]);
  assert.deepEqual(von("arytenoideus-transversus"), ["arytenoideus-transversus", "larynx"]);
  assert.deepEqual(von("genioglossus-r"), ["genioglossus-r"]);
  assert.equal(organZum(null), null);
});

test("sichtbarVon: Band und Gelenkknorpel haben ein eigenes Netz", async () => {
  const { EIGENES_NETZ } = await import("../app/js/isolieren.js");
  assert.deepEqual([...EIGENES_NETZ].sort(), ["band", "knochen", "knorpel", "muskel", "nerv", "organ"]);
  assert.deepEqual(sichtbarVon({ id: "lig-patellae-r", typ: "band" }), ["lig-patellae-r"]);
  assert.deepEqual(sichtbarVon({ id: "knorpel-femur-tibia-r", typ: "knorpel" }), ["knorpel-femur-tibia-r"]);
});

test("sichtbarVon: ein Nerv zeigt sich, sein konstruierter Knoten und sein Versorgungsgebiet", () => {
  const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
  const nerv = strukturen.find((s) => s.id === "n-gluteus-superior-r");
  const ids = sichtbarVon(nerv);
  assert.equal(ids[0], "n-gluteus-superior-r");
  assert.ok(ids.includes("n-gluteus-superior-r__konstruiert"));
  assert.ok(ids.includes("gluteus-medius-r"));
  const plexus = sichtbarVon(strukturen.find((s) => s.id === "plexus-lumbalis-r"));
  assert.ok(plexus.includes("iliacus-r"), "auch das schwache Gebiet");
  assert.ok(sichtbarVon({ id: "n-x", typ: "nerv" }).every((id) => typeof id === "string"));
});
