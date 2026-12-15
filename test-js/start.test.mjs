import { test } from "node:test";
import assert from "node:assert/strict";
import { ladeAnteil, naechsterStand, zeitplan } from "../app/js/start.js";

test("ladeAnteil: Anteil 0…1, ohne Gesamtgröße null", () => {
  assert.equal(ladeAnteil(0, 0), null);
  assert.equal(ladeAnteil(1, 4), 0.25);
  assert.equal(ladeAnteil(9, 4), 1);
});

test("naechsterStand: läuft geglättet auf den Ladestand zu, nie rückwärts, nie über das Ziel", () => {
  let p = 0;
  for (let t = 16; t <= 3000; t += 16) {
    const neu = naechsterStand({ p, ziel: 0.5, dt: 16, abgelaufen: t });
    assert.ok(neu >= p && neu <= 0.5 + 1e-9);
    p = neu;
  }
  assert.ok(p > 0.49 && p <= 0.5);
  assert.equal(naechsterStand({ p: 0.4, ziel: 0.2, dt: 16, abgelaufen: 3000 }), 0.4);
});

test("naechsterStand: Mindestdauer 1,2 s auch bei sofort geladenem Modell, danach höchstens 300 ms Rest", () => {
  assert.ok(naechsterStand({ p: 0, ziel: 1, dt: 16, abgelaufen: 600 }) <= 0.5);
  assert.equal(naechsterStand({ p: 0.9, ziel: 1, dt: 16, abgelaufen: 1400, fertigSeit: 0, pFertig: 0.9 }) >= 0.9, true);
  assert.ok(naechsterStand({ p: 0.5, ziel: 1, dt: 16, abgelaufen: 500, fertigSeit: 300, pFertig: 0.5 }) < 1); // Mindestdauer
  assert.equal(naechsterStand({ p: 0.5, ziel: 1, dt: 16, abgelaufen: 5300, fertigSeit: 300, pFertig: 0.5 }), 1);
});

test("zeitplan: nacheinander nach Länge, deckt 0…1 lückenlos ab", () => {
  const plan = zeitplan([1, 3, 6]);
  assert.deepEqual(plan.map((s) => s.von), [0, 0.1, 0.4]);
  assert.equal(plan.at(-1).bis, 1);
});
