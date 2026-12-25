// Übung „Rechts oder links?“: Knochen auf beiden Seiten, Kapitel, zufällige Lage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { kapitelSeiten, KNOCHEN, RUNDE, vorratAus, zufallsLage, zufallsSeite } from "../app/js/seiten.js";
import { wirdGefragt } from "../app/js/quiz.js";

const { strukturen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const VORRAT = vorratAus(strukturen);
/** Zufall aus einer festen Folge. */
function wuerfel(saat) {
  let x = saat;
  return () => ((x = (x * 16807) % 2147483647) / 2147483647);
}

test("Vorrat: alle zehn Knochen, je mit rechter und linker ID, deutsch benannt und im Stoff", () => {
  assert.deepEqual(VORRAT.map((e) => e.struktur.latein), Object.values(KNOCHEN).flat());
  for (const e of VORRAT) {
    const [r, l] = [e.rechts, e.links].map((id) => strukturen.find((s) => s.id === id));
    assert.deepEqual([r.seite, l.seite, r.latein === l.latein], ["rechts", "links", true]);
    assert.ok(r.deutsch && wirdGefragt(r), e.schluessel);
    assert.match(e.schluessel, /^seite:/);
  }
});

test("Kapitel: alle, Arm, Bein; jedes reicht für eine Runde", () => {
  const k = kapitelSeiten(VORRAT);
  assert.deepEqual(k.map((x) => [x.id, x.schluessel.length]), [["seiten|alle", 10], ["seiten|Arm", 5], ["seiten|Bein", 5]]);
  assert.ok(k.every((x) => x.schluessel.length >= RUNDE));
  assert.deepEqual(kapitelSeiten([]), []);
});

test("Lage: immer eine reine Drehung, über alle Richtungen gestreut; beide Seiten kommen etwa gleich oft vor", () => {
  const zufall = wuerfel(7);
  const summe = [0, 0, 0];
  let links = 0;
  for (let i = 0; i < 4000; i += 1) {
    const [x, y, z, w] = zufallsLage(zufall);
    assert.ok(Math.abs(Math.hypot(x, y, z, w) - 1) < 1e-9);
    // wohin die Längsachse (0, 1, 0) zeigt
    [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)].forEach((v, n) => (summe[n] += v));
    if (zufallsSeite(zufall) === "links") links += 1;
  }
  assert.ok(summe.every((s) => Math.abs(s / 4000) < 0.05), "keine Richtung ist bevorzugt");
  assert.ok(links > 1800 && links < 2200, String(links));
});
