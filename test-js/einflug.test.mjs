import assert from "node:assert/strict";
import test from "node:test";
import { auslauf, EINFLUG, flugplan, leuchten, LICHT, RUHE, WENDE, wisch } from "../app/js/einflug.js";
import { readFileSync } from "node:fs";

const KNOCHEN = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const ids = (Array.isArray(KNOCHEN) ? KNOCHEN : KNOCHEN.strukturen ?? Object.entries(KNOCHEN).map(([id, s]) => ({ id, ...s }))).filter((s) => s.typ === "knochen").map((s) => s.id);
const hoehe = (id) => (/frontale|mandibula|parietale|maxilla/.test(id) ? 1.6 : /carpale|phalanx.*manus|scaphoideum/.test(id) ? 0.8 : 0.1);

test("Einflug: Jeder Knochen sitzt, bevor die Figur nachgibt, und keiner braucht länger als 0,6 s", () => {
  assert.ok(ids.length > 150, `nur ${ids.length} Knochen gefunden`);
  for (const id of ids) for (const y of [hoehe(id), 0.05, 0.8, 1.6]) {
    const f = flugplan(id, [0.1, y, 0]);
    assert.ok(f.ab >= 0 && f.dauer > 0.3 && f.dauer <= 0.6, `${id}: ${JSON.stringify(f)}`);
    assert.ok(f.ab + f.dauer <= EINFLUG, `${id} kommt zu spät`);
    assert.equal(f.um.length, 3);
  }
});

test("Einflug: Becken und Wirbelsäule zuerst, der Schädel zuletzt; links und rechts gespiegelt", () => {
  const ab = (id, y) => flugplan(id, [0, y, 0]).ab;
  const reihe = [ab("os-coxae-r", 0.95), ab("costa-5-r", 1.3), ab("humerus-r", 1.2), ab("radius-r", 1), ab("os-frontale", 1.65)];
  assert.deepEqual(reihe, [...reihe].sort((a, b) => a - b));
  for (const [id, y] of [["femur", 0.7], ["humerus", 1.2], ["clavicula", 1.4], ["costa-3", 1.3], ["ulna", 1]]) {
    const r = flugplan(`${id}-r`, [-0.1, y, 0]), l = flugplan(`${id}-l`, [0.1, y, 0]);
    assert.deepEqual([r.x, r.grad, r.ab, r.y], [-l.x, -l.grad, l.ab, l.y], id);
  }
});

test("Einflug: Das Blatt dreht sich erst, wenn alles sitzt, und steht am Ende still", () => {
  assert.ok(Math.abs(RUHE - (EINFLUG + WENDE.ab + WENDE.dauer)) < 1e-9);
  assert.equal(auslauf(0), 0);
  assert.equal(auslauf(1), 1);
  assert.equal(auslauf(5), 1);
});

test("Lichtwechsel: Die Linien flackern genau einmal, nie öfter", () => {
  let abwaerts = 0, faellt = false;
  for (let t = 0; t <= 1.2; t += 0.001) {
    const d = leuchten(t + 0.001) - leuchten(t);
    if (d < -1e-9 && !faellt) abwaerts += 1;
    if (Math.abs(d) > 1e-9) faellt = d < 0;
  }
  assert.equal(abwaerts, 1);
  assert.equal(leuchten(2), 1);
});

test("Lichtwechsel: Das Licht läuft nur vorwärts und ist an, bevor die Bedienung kommt; alles in gut einer Sekunde", () => {
  for (let t = 0; t < 1.2; t += 0.01) assert.ok(wisch(t + 0.01) >= wisch(t));
  assert.equal(wisch(0), -0.25);
  assert.ok(wisch(LICHT.wischAb + LICHT.wisch) >= 1.24);
  assert.ok(LICHT.bedienung >= LICHT.wischAb + LICHT.wisch - 0.05);
  assert.ok(LICHT.fahrtAb + LICHT.fahrt <= 1.1);
});
