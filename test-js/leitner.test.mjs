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

import { INTERVALLE, bewerteKarte, istFaellig, neuesFach, tagVon, zaehltFuerPlan } from "../app/js/leitner.js";

test("Intervalle: Fach 1–5 warten 0/1/3/7/16 Tage", () => {
  assert.deepEqual(INTERVALLE, [0, 1, 3, 7, 16]);
});

test("neuesFach: Nochmal → 1, Schwer gleich, Gut +1, Leicht +2, nie über 5", () => {
  assert.equal(neuesFach(4, "nochmal"), 1);
  assert.equal(neuesFach(3, "schwer"), 3);
  assert.equal(neuesFach(3, "gut"), 4);
  assert.equal(neuesFach(3, "leicht"), 5);
  assert.equal(neuesFach(5, "gut"), 5);
  assert.equal(neuesFach(5, "leicht"), 5);
  assert.throws(() => neuesFach(2, "egal"));
});

test("neuesFach: eine neue Karte startet in Fach 1", () => {
  assert.equal(neuesFach(undefined, "schwer"), 1);
  assert.equal(neuesFach(null, "gut"), 2);
  assert.equal(neuesFach(undefined, "leicht"), 3);
});

test("bewerteKarte: fällig am Tag + Intervall des neuen Fachs", () => {
  assert.deepEqual(bewerteKarte(null, "gut", 100), { fach: 2, faellig: 101 });
  assert.deepEqual(bewerteKarte({ fach: 2, faellig: 101 }, "leicht", 101), { fach: 4, faellig: 108 });
  assert.deepEqual(bewerteKarte({ fach: 4, faellig: 108 }, "leicht", 108), { fach: 5, faellig: 124 });
  assert.deepEqual(bewerteKarte({ fach: 4, faellig: 108 }, "nochmal", 108), { fach: 1, faellig: 108 });
});

test("istFaellig: ab dem Tag, nicht davor, ohne Karte nie", () => {
  assert.equal(istFaellig({ fach: 3, faellig: 50 }, 49), false);
  assert.equal(istFaellig({ fach: 3, faellig: 50 }, 50), true);
  assert.equal(istFaellig({ fach: 3, faellig: 50 }, 51), true);
  assert.equal(istFaellig(null, 50), false);
});

test("tagVon: gleicher Lerntag, nächster Tag +1; der Tag wechselt um 04:00", () => {
  const frueh = new Date(2026, 11, 14, 4, 0).getTime();
  const abends = new Date(2026, 11, 14, 23, 55).getTime();
  const nachts = new Date(2026, 11, 15, 3, 59).getTime();
  const naechster = new Date(2026, 11, 15, 4, 0).getTime();
  assert.equal(tagVon(frueh), tagVon(abends));
  assert.equal(tagVon(nachts), tagVon(abends), "Nachtlernen zählt zum Vortag");
  assert.equal(tagVon(naechster), tagVon(abends) + 1);
});

test("Richtiges vor der Fälligkeit rückt nicht weiter, Falsches zählt immer", () => {
  const karte = { fach: 3, faellig: 10 };
  assert.equal(zaehltFuerPlan(karte, true, 9), false);
  assert.equal(zaehltFuerPlan(karte, true, 10), true);
  assert.equal(zaehltFuerPlan(karte, false, 9), true);
  assert.equal(zaehltFuerPlan(null, true, 9), true);
});
