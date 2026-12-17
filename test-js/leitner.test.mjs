import { test } from "node:test";
import assert from "node:assert/strict";
import { NOTEN, vorgabe } from "../app/js/leitner.js";

test("Noten: vier Knöpfe in fester Reihenfolge", () => {
  assert.deepEqual(NOTEN.map((n) => n.id), ["nochmal", "schwer", "gut", "leicht"]);
  assert.deepEqual(NOTEN.map((n) => n.text), ["Nochmal", "Schwer", "Gut", "Leicht"]);
});

test("vorgabe: falsch → Nochmal, richtig → Gut, offen → keine", () => {
  assert.equal(vorgabe(false), "nochmal");
  assert.equal(vorgabe(true), "gut");
  assert.equal(vorgabe(null), null);
});
