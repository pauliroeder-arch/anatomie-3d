import { test } from "node:test";
import assert from "node:assert/strict";
import { erstelleMerken } from "../app/js/merken.js";
import { erstelleVerlauf, MAX } from "../app/js/verlauf.js";

const speicher = (start = {}) => {
  const daten = { ...start };
  return { getItem: (k) => daten[k] ?? null, setItem: (k, v) => void (daten[k] = String(v)), daten };
};

test("Merken: umschalten, Reihenfolge neu zuerst, bleibt im Speicher", () => {
  const s = speicher();
  const m = erstelleMerken({ speicher: s });
  assert.equal(m.umschalten("a"), true);
  assert.equal(m.umschalten("b"), true);
  assert.deepEqual(m.liste(), ["b", "a"]);
  assert.deepEqual(erstelleMerken({ speicher: s }).liste(), ["b", "a"]);
  assert.equal(m.umschalten("b"), false);
  assert.equal(m.gemerkt("b"), false);
});

test("Merken: kaputter oder werfender Speicher bricht nichts, es gilt die Sitzung", () => {
  assert.deepEqual(erstelleMerken({ speicher: speicher({ "atlas.gemerkt": "{kaputt" }) }).liste(), []);
  const wirft = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
  const m = erstelleMerken({ speicher: wirft });
  assert.equal(m.umschalten("a"), true);
  assert.equal(m.gemerkt("a"), true);
});

test("Verlauf: höchstens 20, keine Dopplung hintereinander, nimm entfernt", () => {
  const v = erstelleVerlauf();
  for (let i = 0; i < MAX + 5; i++) v.schiebe(`s${i}`);
  v.schiebe(`s${MAX + 4}`);
  assert.equal(v.laenge, MAX);
  assert.equal(v.nimm(), `s${MAX + 4}`);
  assert.equal(v.letzte(), `s${MAX + 3}`);
  v.leere();
  assert.equal(v.nimm(), null);
});
