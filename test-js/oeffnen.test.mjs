import assert from "node:assert/strict";
import test from "node:test";
import { imBlick, kartenflug } from "../app/js/oeffnen.js";

test("Karten starten alle am Stapel, reihum nach links und rechts gekippt, eine nach der anderen", () => {
  const plaetze = [{ x: 0, y: 100, w: 100, h: 40 }, { x: 100, y: 100, w: 100, h: 40 }, { x: 0, y: 140, w: 100, h: 40 }];
  const flug = kartenflug(plaetze, { x: 100, y: 300 });
  for (const [i, f] of flug.entries()) {
    assert.deepEqual([plaetze[i].x + 50 + f.x, plaetze[i].y + 20 + f.y], [100, 300]);
    assert.ok(Math.abs(f.schief) >= 7 && Math.abs(f.schief) <= 15);
    if (i) assert.ok(f.ab > flug[i - 1].ab && Math.sign(f.schief) !== Math.sign(flug[i - 1].schief));
  }
});

test("Ausgeteilt wird nur, was im Blatt zu sehen ist", () => {
  const rahmen = { x: 0, y: 100, w: 300, h: 200 };
  assert.equal(imBlick({ x: 0, y: 110, w: 90, h: 40 }, rahmen), true);
  assert.equal(imBlick({ x: 0, y: 280, w: 90, h: 40 }, rahmen), false, "ragt unten hinaus");
  assert.equal(imBlick({ x: 0, y: 60, w: 90, h: 40 }, rahmen), false, "weggerollt");
  assert.equal(imBlick({ x: 0, y: 110, w: 0, h: 40 }, rahmen), false, "gar nicht da");
});
