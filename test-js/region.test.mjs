import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gruppeVonRegion, gruppeVon, inRegion, ausgeblendeteIds, unklareRegionen } from "../app/js/region.js";

const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const strukturen = daten.strukturen ?? daten;

test("Regionen werden auf drei Gruppen abgebildet", () => {
  const erwartet = {
    Oberarm: "obere", "Unterarmmuskeln (Flexoren)": "obere", Handmuskeln: "obere", "Fingergrundgelenk II": "obere", "Mittelgelenk III": "obere",
    Schultergürtel: "obere", "Plexus brachialis": "obere", "distales Handgelenk": "obere", "proximales Radioulnargelenk": "obere",
    Fuß: "untere", Femur: "untere", Knie: "untere", "Hüft- und Gesäßmuskeln": "untere", "Zehenmittelgelenk II": "untere", Becken: "untere",
    "Plexus sacralis": "untere", "Unteres Sprunggelenk, hinterer Teil": "untere", "Lisfranc-Gelenklinie": "untere",
    Wirbelsäule: "rumpf", Brustkorb: "rumpf", Bauchmuskeln: "rumpf", "Rückenmuskeln (autochthon)": "rumpf", Darm: "rumpf", "Plexus cervicalis": "rumpf",
  };
  for (const [region, gruppe] of Object.entries(erwartet)) assert.equal(gruppeVonRegion(region), gruppe, region);
});

test("Unklares bleibt ohne Gruppe und damit sichtbar", () => {
  assert.equal(gruppeVonRegion("Schleimbeutel"), null);
  assert.equal(gruppeVonRegion(undefined), null);
  assert.equal(inRegion({ id: "x", region: "Schleimbeutel" }, "obere"), true);
});

test("Organe liegen im Rumpf, auch mit Region „Becken“", () => {
  assert.equal(gruppeVon({ typ: "organ", region: "Becken" }), "rumpf");
  assert.equal(gruppeVon({ typ: "knochen", region: "Becken" }), "untere");
});

test("Filter: alle zeigt alles, eine Gruppe nur sich und Unklares", () => {
  assert.deepEqual(ausgeblendeteIds(strukturen, "alle"), []);
  const nurObere = ausgeblendeteIds(strukturen, "obere");
  const byId = new Map(strukturen.map((s) => [s.id, s]));
  assert.ok(nurObere.length > 0 && nurObere.length < strukturen.length);
  assert.ok(nurObere.every((id) => ["untere", "rumpf", "kopf"].includes(gruppeVon(byId.get(id)))));
});

test("Alle echten Regionen der Daten sind abgebildet, bis auf wenige unklare", () => {
  assert.deepEqual(unklareRegionen(strukturen), ["Schleimbeutel"]);
});

test("Kopf und Hals bilden eine eigene Gruppe", () => {
  assert.equal(gruppeVonRegion("Kopf"), "kopf");
  assert.equal(gruppeVonRegion("Hals"), "kopf");
  assert.equal(inRegion({ region: "Kopf" }, "obere"), false);
  assert.equal(inRegion({ region: "Kopf" }, "kopf"), true);
});
