import { test } from "node:test";
import assert from "node:assert/strict";
import { profil, umriss } from "../app/js/dock.js";

const wolbung = (mitte, hoehe = 12, halb = 28) => ({ mitte, halb, hoehe });

test("Profil: ohne Wölbung flach, auf dem Plateau volle Höhe, außerhalb der Schulter null", () => {
  assert.equal(profil([], 100), 0);
  const w = [wolbung(100)];
  assert.ok(Math.abs(profil(w, 100) - 12) < 0.5);
  assert.ok(Math.abs(profil(w, 120) - 12) < 0.5);
  assert.equal(profil(w, 100 + 28 + 16 + 1), 0);
  assert.equal(profil(w, 100 - 28 - 16 - 1), 0);
  const flanke = profil(w, 100 + 28 + 8);
  assert.ok(flanke > 2 && flanke < 10, `Flanke ${flanke}`);
});

test("Profil: benachbarte Wölbungen verschmelzen zu einer Kappe, getrennte bleiben getrennt", () => {
  const nachbarn = [wolbung(100), wolbung(160)];
  for (let u = 100; u <= 160; u += 2) assert.ok(profil(nachbarn, u) > 11, `Delle bei ${u}: ${profil(nachbarn, u)}`);
  assert.ok(Math.max(...Array.from({ length: 300 }, (_, i) => profil(nachbarn, i))) <= 13.3, "kaum über der Kappe");
  const getrennt = [wolbung(60), wolbung(260)];
  assert.equal(profil(getrennt, 160), 0);
});

test("Profil: Höhe 0 heißt keine Wölbung (auch bei federnden Werten knapp darüber stetig)", () => {
  assert.equal(profil([wolbung(50, 0)], 50), 0);
  assert.ok(profil([wolbung(50, 0.4)], 50) <= 0.41);
});

const rahmen = { laenge: 360, tiefe: 70, rund: 24, raum: 12 };
const koordinaten = (d) => [...d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]);

test("Umriss waagerecht: geschlossener Pfad, gerade ohne Wölbung, Wölbung ragt in den Platz darüber", () => {
  const flach = umriss({ ...rahmen, senkrecht: false, woelbungen: [] });
  assert.ok(flach.rahmen.startsWith("M") && flach.rahmen.endsWith("Z"));
  const yFlach = koordinaten(flach.rahmen).map(([, y]) => y);
  assert.equal(Math.min(...yFlach), 12, "Oberkante der Leiste bei y = Platz");
  assert.equal(Math.max(...yFlach), 82);
  const hoch = umriss({ ...rahmen, senkrecht: false, woelbungen: [wolbung(180)] });
  assert.ok(Math.abs(Math.min(...koordinaten(hoch.rahmen).map(([, y]) => y))) < 0.1, "Wölbung reicht bis y = 0");
  assert.notEqual(hoch.rahmen, flach.rahmen);
  assert.ok(hoch.rahmen.includes(hoch.grat.slice(0, 40)));
});

test("Umriss senkrecht: Wölbung nach rechts über die Leiste hinaus", () => {
  const { rahmen: d } = umriss({ laenge: 360, tiefe: 72, rund: 22, raum: 12, senkrecht: true, woelbungen: [wolbung(100)] });
  const xs = koordinaten(d).map(([x]) => x);
  assert.equal(Math.min(...xs), 0);
  assert.ok(Math.abs(Math.max(...xs) - 84) < 0.1, `rechts bei ${Math.max(...xs)}`);
  const ys = koordinaten(d).map(([, y]) => y);
  assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= 360);
});

test("Umriss: die Ecken sind rund, der Rand knickt nirgends stärker als 12 Grad", () => {
  for (const senkrecht of [true, false]) {
    const { grat } = umriss({ laenge: 372, tiefe: 72, rund: 22, raum: 12, senkrecht, woelbungen: [] });
    const p = koordinaten(grat);
    for (let i = 2; i < p.length; i++) {
      const [a, b, c] = [p[i - 2], p[i - 1], p[i]];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5 || Math.hypot(c[0] - b[0], c[1] - b[1]) < 0.5) continue; // Rundung der Zahlen
      let knick = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])) * (180 / Math.PI);
      if (knick > 180) knick = 360 - knick;
      assert.ok(knick < 12, `${knick.toFixed(1)}° bei ${b}`);
    }
  }
});

test("profil: nebeneinander aktive Ebenen ergeben einen geraden Rand ohne Dellen", () => {
  const breite = 60;
  const woelbungen = [0, 1, 2, 3, 4].map((i) => ({ mitte: breite * i + breite / 2, halb: breite / 2, hoehe: 10 }));
  for (let u = breite / 2; u <= breite * 4.5; u += 1) assert.equal(profil(woelbungen, u), 10, `bei u = ${u}`);
});
