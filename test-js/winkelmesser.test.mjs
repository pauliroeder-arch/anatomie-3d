import { test } from "node:test";
import assert from "node:assert/strict";
import { R, abbildung, achsEnde, aufBildschirm, bogenPfad, punktAuf, teilstriche, winkelmesserGeometrie } from "../app/js/winkelmesser.js";

test("Punkte auf dem Bogen: 0° ist (R,0), 90° ist (0,R)", () => {
  assert.deepEqual(punktAuf(0), { x: R, y: 0 });
  const p = punktAuf(90);
  assert.ok(Math.abs(p.x) < 1e-6 && p.y === R);
});

test("Bogenpfad: Endpunkt, Flag für große Bögen", () => {
  assert.match(bogenPfad(0, 90), /^M100 0A100 100 0 0 1 [-0.]+ 100$/);
  assert.match(bogenPfad(0, 200), /A100 100 0 1 1 /);
  assert.equal(bogenPfad(0, 0), "M100 0");
});

test("Teilstriche: alle 10°, lang bei 30°", () => {
  const t = teilstriche(125);
  assert.equal(t[0].grad, 0);
  assert.equal(t.at(-1).grad, 130);
  assert.deepEqual(t.filter((s) => s.lang).map((s) => s.grad), [0, 30, 60, 90, 120]);
});

test("Geometrie: Spanne nur, wenn sie etwas hergibt; Zeiger am Normwert", () => {
  const g = winkelmesserGeometrie({ grad: 140, spanne: [130, 160] });
  assert.ok(g.spanne);
  assert.deepEqual(g.zeigerEnde, punktAuf(140));
  assert.equal(winkelmesserGeometrie({ grad: 30, spanne: [30, 30] }).spanne, null);
  assert.equal(winkelmesserGeometrie({ grad: 30 }).spanne, null);
});

test("Abbildung: Einheitsebene → Bildschirm (Drehung, Maßstab)", () => {
  // Nullrichtung zeigt auf dem Bildschirm nach unten, Bewegungsrichtung nach links, 150 px je R
  const m = abbildung({ x: 200, y: 100 }, { x: 200, y: 250 }, { x: 50, y: 100 });
  assert.ok(Math.abs(m.massstab - 1.5) < 1e-9);
  assert.deepEqual(aufBildschirm(m, { x: 0, y: 0 }), { x: 200, y: 100 });
  const ende = aufBildschirm(m, { x: R, y: 0 });
  assert.ok(Math.abs(ende.x - 200) < 1e-9 && Math.abs(ende.y - 250) < 1e-9);
  const ende90 = aufBildschirm(m, punktAuf(90));
  assert.ok(Math.abs(ende90.x - 50) < 1e-6 && Math.abs(ende90.y - 100) < 1e-6);
  assert.match(m.text, /^matrix\(/);
});

test("Achse: Name am freieren Ende, springt nicht bei kleinen Drehungen, fehlt beim Blick genau entlang", () => {
  const enden = [{ x: 0, y: 0 }, { x: 200, y: 0 }];
  assert.equal(achsEnde(enden, [{ x: 180, y: 40 }]), 0);
  assert.equal(achsEnde(enden, [{ x: 20, y: 40 }]), 1);
  assert.equal(achsEnde(enden, [{ x: 110, y: 0 }], 1), 1, "kaum besser: bleibt");
  assert.equal(achsEnde(enden, [{ x: 190, y: 0 }], 1), 0, "deutlich besser: wechselt");
  assert.equal(achsEnde([{ x: 100, y: 100 }, { x: 110, y: 104 }], [{ x: 0, y: 0 }]), null);
});
