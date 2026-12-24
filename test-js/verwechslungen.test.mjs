import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { erstelleVerwechslungen, vergleiche, FALSCHER_NAME, FEHLTIPP } from "../app/js/verwechslungen.js";

const speicher = (start = {}) => { const d = { ...start }; return { getItem: (k) => d[k] ?? null, setItem: (k, v) => { d[k] = v; }, d }; };
const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const von = (id) => strukturen.find((s) => s.id === id);

test("Ein Fehltipp allein reicht nicht, ein falscher Name oder zwei Fehltipps schon; die Richtung ist egal", () => {
  const v = erstelleVerwechslungen({ speicher: speicher() });
  v.merke("muskel:A", "muskel:B", FEHLTIPP);
  assert.deepEqual(v.liste(), []);
  v.merke("muskel:B", "muskel:A", FEHLTIPP);
  assert.deepEqual(v.liste(), [{ paar: ["muskel:A", "muskel:B"], anzahl: 2 }]);
  v.merke("muskel:C", "muskel:D", FALSCHER_NAME);
  assert.equal(v.liste().length, 2);
  v.merke("muskel:C", "muskel:C");
  v.merke("muskel:C", undefined);
  assert.equal(v.liste().length, 2);
});

test("Erledigt, sobald beide auf Anhieb erkannt sind; eine neue Verwechslung beginnt von vorn", () => {
  const s = speicher();
  const v = erstelleVerwechslungen({ speicher: s });
  v.merke("m:A", "m:B", FALSCHER_NAME);
  v.gewusst("m:A");
  v.gewusst("m:A");
  assert.equal(v.liste().length, 1, "zweimal dieselbe zählt nicht für beide");
  v.merke("m:A", "m:B", FEHLTIPP);
  v.gewusst("m:B");
  assert.equal(v.liste().length, 1);
  assert.equal(erstelleVerwechslungen({ speicher: s }).liste()[0].anzahl, 2, "bleibt gespeichert");
  v.gewusst("m:A");
  assert.deepEqual(v.liste(), []);
});

test("Kaputter oder gesperrter Speicher stört nicht; höchstens 60 Paare, die ältesten fallen weg", () => {
  for (const roh of ["{", "null", "[1]", '{"a|b":{"n":"x"},"nur-eins":{"n":1,"w":2,"z":3}}']) {
    assert.deepEqual(erstelleVerwechslungen({ speicher: speicher({ "atlas.verwechslungen.v1": roh }) }).liste(), []);
  }
  const zu = { getItem() { throw new Error("zu"); }, setItem() { throw new Error("zu"); } };
  const v = erstelleVerwechslungen({ speicher: zu });
  v.merke("a", "b", FALSCHER_NAME);
  assert.equal(v.liste().length, 1);
  let uhr = 0;
  const w = erstelleVerwechslungen({ speicher: speicher(), jetzt: () => ++uhr });
  for (let i = 0; i < 70; i++) w.merke(`x${i}`, "y", FALSCHER_NAME);
  assert.equal(w.liste().length, 60);
  assert.ok(!w.liste().some((p) => p.paar.includes("x0")));
});

test("Vergleich: Kartenzeilen nebeneinander, Unterschiede zuerst, Gleiches einmal, nichts erfunden", () => {
  const z = vergleiche(von("adductor-longus-r"), von("adductor-brevis-r"));
  assert.deepEqual(z.map((x) => x.titel).sort(), ["Ansatz", "Funktion", "Innervation", "Ursprung"]);
  assert.deepEqual(z.map((x) => x.gleich), [...z.map((x) => x.gleich)].sort());
  for (const x of z) assert.ok(von("adductor-longus-r").kern.some((k) => k.endsWith(x.a)));
  const knochen = vergleiche(von("femur-r"), von("tibia-r"));
  assert.match(knochen.find((x) => x.titel === "Merkmale").a, /CCD-Winkel/);
  const fremd = vergleiche({ kern: ["**Lage:** oben"] }, { kern: ["nicht im Skript"] });
  assert.deepEqual(fremd, [{ titel: "Lage", a: "oben", b: null, gleich: false }]);
});
