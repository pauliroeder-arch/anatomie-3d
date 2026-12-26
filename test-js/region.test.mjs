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

test("Organe von Kopf und Hals (P5b) gehören zur Gruppe „Kopf & Hals“, Rumpforgane bleiben im Rumpf", () => {
  for (const region of ["Kopf", "Hals"]) {
    assert.equal(gruppeVon({ typ: "organ", region }), "kopf", region);
    assert.equal(inRegion({ typ: "organ", region }, "rumpf"), false, region);
    assert.equal(inRegion({ typ: "organ", region }, "kopf"), true, region);
  }
  assert.equal(inRegion({ typ: "organ", region: "Brustraum" }, "kopf"), false);
  const organe = strukturen.filter((s) => s.typ === "organ");
  const kopf = organe.filter((s) => gruppeVon(s) === "kopf").map((s) => s.id);
  assert.deepEqual(kopf.sort(), [
    "bulbus-oculi-l", "bulbus-oculi-r", "cerebellum", "cerebrum", "glandula-parotidea-l", "glandula-parotidea-r",
    "glandula-sublingualis-l", "glandula-sublingualis-r", "glandula-submandibularis-l", "glandula-submandibularis-r",
    "glandula-thyroidea", "larynx", "lingua", "pharynx", "truncus-encephali",
  ]);
  assert.ok(organe.filter((s) => gruppeVon(s) === "rumpf").length >= 31);
});

test("Filter: alle zeigt alles, eine Gruppe nur sich und Unklares", () => {
  assert.deepEqual(ausgeblendeteIds(strukturen, "alle"), []);
  const nurObere = ausgeblendeteIds(strukturen, "obere");
  const byId = new Map(strukturen.map((s) => [s.id, s]));
  assert.ok(nurObere.length > 0 && nurObere.length < strukturen.length);
  assert.ok(nurObere.every((id) => ["untere", "rumpf", "kopf"].includes(gruppeVon(byId.get(id)))));
});

test("Alle echten Regionen der Daten sind abgebildet, bis auf wenige unklare", () => {
  assert.deepEqual(unklareRegionen(strukturen), []);
});

test("Kopf und Hals bilden eine eigene Gruppe", () => {
  assert.equal(gruppeVonRegion("Kopf"), "kopf");
  assert.equal(gruppeVonRegion("Hals"), "kopf");
  assert.equal(inRegion({ region: "Kopf" }, "obere"), false);
  assert.equal(inRegion({ region: "Kopf" }, "kopf"), true);
});

test("Luft- und Speiseröhre: Halsteil zählt zu „Kopf & Hals“, im Rumpf bleiben sie auch", () => {
  const byId = new Map(strukturen.map((s) => [s.id, s]));
  for (const id of ["trachea", "oesophagus"]) {
    assert.equal(gruppeVon(byId.get(id)), "rumpf", id);
    for (const [gruppe, sichtbar] of [["kopf", true], ["rumpf", true], ["alle", true], ["obere", false], ["untere", false]])
      assert.equal(!ausgeblendeteIds(strukturen, gruppe).includes(id), sichtbar, `${id} bei „${gruppe}“`);
  }
  // sonst gehört nichts zu zwei Gruppen
  assert.deepEqual(strukturen.filter((s) => s.auch_region).map((s) => s.id).sort(), ["oesophagus", "trachea"]);
});

test("Muskeln außerhalb des Skripts: Beckenboden gehört zum Rumpf, mimische Muskeln zu „Kopf & Hals“", () => {
  assert.equal(gruppeVon({ typ: "muskel", region: "Beckenboden" }), "rumpf");
  for (const region of ["Mimische Muskeln", "Augenmuskeln", "Zunge und Rachen", "Kehlkopfmuskeln"]) assert.equal(gruppeVon({ typ: "muskel", region }), "kopf", region);
});
