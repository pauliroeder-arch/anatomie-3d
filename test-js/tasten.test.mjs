// Tast-Übung (P11): Abstand, Bewertung, Seitenregel, Runde, Kapitel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  RUNDE, abstandCm, bewerte, cmText, eintragFuer, kapitelTasten, naechstesZiel, normalisiereTasten, schluesselVon,
  strukturDerSeite, waehleRunde,
} from "../app/js/tasten.js";
import { BLICK, GEGEND, blickFuer } from "../app/js/tastmodus.js";

const rechts = [-0.17, 0.84, 0];
const links = [0.17, 0.84, 0];

test("Abstand in cm zum nächsten Ziel; rechts und links gelten gleich", () => {
  assert.equal(Math.round(abstandCm([-0.17, 0.87, 0], [rechts, links]) * 10) / 10, 3);
  assert.equal(abstandCm(links, [rechts, links]), 0);
  assert.deepEqual(naechstesZiel([0.1, 0.84, 0], [rechts, links]), links);
  assert.deepEqual(naechstesZiel([-0.1, 0.84, 0], [rechts, links]), rechts);
});

test("Bewertung: unter 2 cm sehr gut, unter 4 cm gut, sonst nochmal", () => {
  assert.deepEqual([0, 1.99, 2, 3.99, 4, 30].map((cm) => bewerte(cm).id), ["sehrgut", "sehrgut", "gut", "gut", "nochmal", "nochmal"]);
  assert.deepEqual([1.9, 3, 5].map((cm) => bewerte(cm).richtig), [true, true, false]);
  assert.equal(cmText(3.14), "3,1");
  assert.equal(cmText(12.6), "13");
});

test("Seitenregel: die Struktur der getippten Seite (rechts ist x < 0)", () => {
  const gibt = (menge) => (id) => menge.includes(id);
  const punkte = gibt(["trochanter-major", "trochanter-major-l"]);
  assert.equal(strukturDerSeite("trochanter-major", -0.2, punkte), "trochanter-major");
  assert.equal(strukturDerSeite("trochanter-major", 0.2, punkte), "trochanter-major-l");
  const netze = gibt(["clavicula-r", "clavicula-l"]);
  assert.equal(strukturDerSeite("clavicula-r", 0.1, netze), "clavicula-l");
  assert.equal(strukturDerSeite("clavicula-r", -0.1, netze), "clavicula-r");
  assert.equal(strukturDerSeite("angulus-sterni", 0.1, gibt(["angulus-sterni"])), "angulus-sterni");
});

test("Daten: 51 Einträge mit Hautpunkten, je Region ein Kapitel, Karte findet beide Seiten", async () => {
  const roh = JSON.parse(await readFile(new URL("../app/data/tasten.json", import.meta.url), "utf8"));
  const liste = normalisiereTasten(roh);
  assert.equal(liste.length, 51);
  const kapitel = kapitelTasten(liste);
  assert.equal(kapitel.reduce((n, k) => n + k.schluessel.length, 0), 51);
  assert.ok(kapitel.every((k) => k.titel.startsWith("Tasten · ")));
  assert.equal(eintragFuer(liste, "clavicula-l").id, "clavicula-r");
  for (const id of ["malleolus-medialis", "malleolus-lateralis"]) {
    assert.equal(eintragFuer(liste, `${id}-l`).id, id);
    assert.ok(liste.find((t) => t.id === id).haut.every(([, y]) => y > 0.04 && y < 0.12), `${id} liegt auf Knöchelhöhe`);
  }
  assert.equal(eintragFuer(liste, "musculus-unbekannt-r"), null);
});

test("Runde: Fällige zuerst, dann Neue (leicht zuerst); höchstens fünf", () => {
  const liste = Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, schwierigkeit: i === 6 ? 1 : 3 }));
  const karten = { [schluesselVon("s7")]: { faellig: 10 } };
  const runde = waehleRunde(liste, { karte: (k) => karten[k] ?? null, hat: () => false, tag: 20, zufall: () => 0.5 });
  assert.equal(runde.length, RUNDE);
  assert.deepEqual(runde.slice(0, 2).map((t) => t.id), ["s7", "s6"]);
});

test("Blick je Eintrag: jede Region hat eine Gegend, und der Punkt liegt im Ausschnitt und auf der Kameraseite", async () => {
  const roh = JSON.parse(await readFile(new URL("../app/data/tasten.json", import.meta.url), "utf8"));
  const liste = normalisiereTasten(roh);
  for (const id of Object.keys(BLICK)) assert.ok(liste.some((t) => t.id === id), `${id} ist ein Tastpunkt`);
  for (const t of liste) {
    assert.ok(GEGEND[t.region], `Gegend für ${t.region}`);
    const { rahmen, aus } = blickFuer(t);
    const im = t.haut.filter((h) => Math.hypot(...h.map((v, i) => v - rahmen.mitte[i])) < rahmen.radius * 1.25);
    assert.ok(im.length, `${t.id} liegt im Ausschnitt`);
    if (!BLICK[t.id]) continue;
    // Vom Knochen zur Haut zeigt es bei mindestens einer Seite zur Kamera.
    const zurKamera = t.haut.some((h, n) => h.reduce((s, v, i) => s + (v - t.anker[n][i]) * aus[i], 0) > 0);
    assert.ok(zurKamera, `${t.id} ist der Kamera zugewandt`);
  }
  assert.deepEqual(blickFuer({ id: "trochanter-major", region: "Femur" }).aus, [-0.3, 0.08, 1]);
  assert.equal(blickFuer({ id: "vertebra-prominens", region: "Wirbelsäule" }).aus[2], -1);
});

test("Karten zeigen keine internen Verweise", async () => {
  const roh = await readFile(new URL("../app/data/tasten.json", import.meta.url), "utf8");
  assert.doesNotMatch(roh, /Ohne passende ID|\(siehe „/);
});
