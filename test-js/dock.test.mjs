import { test } from "node:test";
import assert from "node:assert/strict";
import { oberkante, umriss, KREIS } from "../app/js/dock.js";

const wolbung = (mitte, hoehe = 12) => ({ mitte, hoehe });
const kante = (woelbungen, laenge = 360, rund = 24) => oberkante({ laenge, rund, woelbungen }).hoehe;

test("Oberkante: ohne Ebene gerade, über der Ebene ein Kreis, daneben wieder gerade", () => {
  assert.equal(kante([])(180), 0);
  const h = kante([wolbung(180)]);
  assert.ok(Math.abs(h(180) - 12) < 1e-9, "volle Höhe in der Mitte");
  for (const d of [3, 8, 12]) {
    assert.ok(Math.abs(Math.hypot(d, h(180 + d) - (12 - KREIS)) - KREIS) < 1e-9, `auf dem Kreis bei ${d}`);
    assert.ok(Math.abs(h(180 + d) - h(180 - d)) < 1e-9, "links wie rechts");
  }
  assert.equal(h(180 + 24), 0);
  assert.equal(h(180 - 24), 0);
});

test("Oberkante: jede Ebene behält ihren eigenen Kreis, auch neben einer anderen", () => {
  const h = kante([60, 120, 180, 240].map((u) => wolbung(u)));
  for (const u of [60, 120, 180, 240]) assert.ok(Math.abs(h(u) - 12) < 1e-9);
  for (const u of [90, 150, 210]) assert.equal(h(u), 0, `gerade zwischen zwei Kreisen bei ${u}`);
  const eng = kante([wolbung(160), wolbung(196)]); // zu nah für ein gerades Stück: ein Gegenbogen verbindet beide
  assert.ok(eng(178) > 0 && eng(178) < 9, `Tal ${eng(178)}`);
});

test("Oberkante: Höhe 0 heißt kein Kreis, knapp darüber wächst er stetig aus der Kante", () => {
  assert.equal(kante([wolbung(180, 0)])(180), 0);
  assert.ok(Math.abs(kante([wolbung(180, 0.4)])(180) - 0.4) < 1e-9);
  let vorher = 0;
  for (let hoehe = 0; hoehe <= 12.5; hoehe += 0.25) {
    const jetzt = kante([wolbung(33, hoehe)])(16); // in der Eckenrundung, neben dem ersten Kreis
    assert.ok(Math.abs(jetzt - vorher) < 1.2 || hoehe === 0, `Sprung bei Höhe ${hoehe}: ${vorher} → ${jetzt}`);
    vorher = jetzt;
  }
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

test("Umriss: nirgends eine Kante, der Rand knickt nie stärker als 16 Grad (Ecken, Kreise, Nachbarn, halb aufgegangen)", () => {
  const reihe = (abstand, n, hoehe) => Array.from({ length: n }, (_, i) => wolbung(abstand * (i + 0.5) + 3, hoehe));
  const faelle = [[], [wolbung(33)], [wolbung(30, 6)], [wolbung(200, 3)], reihe(61, 5), reihe(50, 5), reihe(61, 5, 12.5), [wolbung(339)], [wolbung(160), wolbung(196, 7)]];
  for (const senkrecht of [true, false]) for (const [nr, woelbungen] of faelle.entries()) {
    const { grat } = umriss({ laenge: 372, tiefe: 72, rund: 22, raum: 12, senkrecht, woelbungen });
    const p = koordinaten(grat).filter(([x, y], i, alle) => i === 0 || Math.hypot(x - alle[i - 1][0], y - alle[i - 1][1]) > 0.3); // Rundung der Zahlen
    for (let i = 2; i < p.length; i++) {
      const [a, b, c] = [p[i - 2], p[i - 1], p[i]];
      let knick = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])) * (180 / Math.PI);
      if (knick > 180) knick = 360 - knick;
      assert.ok(knick < 16, `Fall ${nr}: ${knick.toFixed(1)}° bei ${b}`);
    }
  }
});
