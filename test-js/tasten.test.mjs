// Tast-Übung (P11): Abstand, Bewertung, Seitenregel, Runde, Kapitel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  RUNDE, abstandCm, bewerte, cmText, eintragFuer, kapitelTasten, naechstesZiel, normalisiereTasten, schluesselVon,
  strukturDerSeite, waehleRunde,
} from "../app/js/tasten.js";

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

test("Daten: 28 Einträge mit Hautpunkten, je Region ein Kapitel, Karte findet beide Seiten", async () => {
  const roh = JSON.parse(await readFile(new URL("../app/data/tasten.json", import.meta.url), "utf8"));
  const liste = normalisiereTasten(roh);
  assert.equal(liste.length, 28);
  const kapitel = kapitelTasten(liste);
  assert.equal(kapitel.reduce((n, k) => n + k.schluessel.length, 0), 28);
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
