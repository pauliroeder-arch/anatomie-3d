import { test } from "node:test";
import assert from "node:assert/strict";
import { karteninhalt, noteVonTaste, noteVonWischen } from "../app/js/karteikarte.js";
import { NOTEN, bewerteKarte, neuesFach } from "../app/js/leitner.js";

test("Tasten 1–4 geben die Noten in der Reihenfolge der Knöpfe", () => {
  assert.deepEqual(["1", "2", "3", "4"].map(noteVonTaste), ["nochmal", "schwer", "gut", "leicht"]);
  assert.deepEqual(["0", "5", "a", "12", "", " "].map(noteVonTaste), [null, null, null, null, null, null]);
});

test("Wischen: links Nochmal, rechts Gut, nur waagerecht und weit genug", () => {
  assert.equal(noteVonWischen(-100, 10), "nochmal");
  assert.equal(noteVonWischen(100, -10), "gut");
  assert.equal(noteVonWischen(30, 0), null);
  assert.equal(noteVonWischen(80, 90), null); // eher senkrecht: Scrollen
});

test("Noten wirken über Leitner: Nochmal → Fach 1, Gut +1, Leicht +2, Schwer bleibt", () => {
  assert.equal(neuesFach(3, "nochmal"), 1);
  assert.equal(neuesFach(3, "schwer"), 3);
  assert.equal(neuesFach(3, "gut"), 4);
  assert.equal(neuesFach(3, "leicht"), 5);
  assert.equal(bewerteKarte({ fach: 2 }, "gut", 100).fach, 3);
  assert.equal(NOTEN.length, 4);
});

test("Kartentext nennt auf der Vorderseite den Namen nie; Rückseite mit Quelle", () => {
  const s = { typ: "muskel", latein: "M. psoas major", deutsch: "", kern: ["**U:** a"], mehr: ["**Klinik:** b"], quellen: ["z", "z", "x"] };
  const k = karteninhalt(s, { z: { titel: "Zusammenfassung" } });
  assert.ok(!k.frage.includes("psoas"));
  assert.deepEqual([k.name, k.zeilen, k.quellen], ["M. psoas major", ["**U:** a", "**Klinik:** b"], ["Zusammenfassung"]]);
});
