import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEILE, einpassung, knochenVon } from "../app/js/ueberblick.js";

const knochen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen.filter((s) => s.typ === "knochen");

test("Körperteile: feste Reihenfolge, zusammen decken sie jeden Knochen ab (Arm: rechte Seite)", () => {
  assert.deepEqual(TEILE.map((t) => t.text), ["Kopf", "Arm", "Rumpf", "Bein"]);
  const drin = new Set(TEILE.flatMap((t) => knochenVon(t, knochen)));
  const fehlt = knochen.map((s) => s.id).filter((id) => !drin.has(id) && !drin.has(id.replace(/-l$/, "-r")));
  assert.deepEqual(fehlt, []);
  assert.ok(knochenVon(TEILE[1], knochen).every((id) => id.endsWith("-r")));
});

/** Bild eines Punkts als Tangens, gesehen von der Kamera der Einpassung. */
const bild = (p, { ziel, entfernung }) => {
  const tiefe = ziel[2] + entfernung - p[2];
  return [(p[0] - ziel[0]) / tiefe, (p[1] - ziel[1]) / tiefe];
};

test("Einpassung: alle Punkte im freien Fenster, so nah wie möglich, auch bei schiefem Fenster", () => {
  const punkte = [[-0.3, 0, 0.1], [0.3, 0.2, -0.1], [0, 1.7, 0], [0.05, 0, 0.2], [0, 0.9, -0.2]];
  for (const offen of [
    { links: 0.2, rechts: 0.2, oben: 0.3, unten: 0.3 },
    { links: 0.25, rechts: 0.1, oben: 0.2, unten: 0.35 },
    { links: 0.05, rechts: 0.05, oben: 0.5, unten: 0.4 },
  ]) {
    const e = einpassung(punkte, offen);
    const b = punkte.map((p) => bild(p, e));
    const spiel = [offen.rechts - Math.max(...b.map((x) => x[0])), offen.links + Math.min(...b.map((x) => x[0])), offen.oben - Math.max(...b.map((x) => x[1])), offen.unten + Math.min(...b.map((x) => x[1]))];
    assert.ok(spiel.every((s) => s > -1e-9), `außerhalb: ${spiel}`);
    assert.ok(Math.max(spiel[0], spiel[1]) < 1e-9 || Math.max(spiel[2], spiel[3]) < 1e-9, `nicht so nah wie möglich: ${spiel}`);
  }
});
