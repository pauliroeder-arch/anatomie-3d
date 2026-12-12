import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { baueNamen, pruefeName, pruefeInnervation, pruefeMuskeln, genannteNerven, grenze, namensform, schluessel } from "../app/js/pruefen.js";

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const namen = baueNamen(strukturen);
const QUADRICEPS = ["muskel:M. rectus femoris", "muskel:M. vastus medialis", "muskel:M. vastus lateralis", "muskel:M. vastus intermedius"];

test("schluessel, namensform und grenze", () => {
  assert.equal(schluessel({ typ: "muskel", latein: "M. gluteus medius" }), "muskel:M. gluteus medius");
  assert.equal(namensform("Musculus Gluteus-Medius (rechts)"), "gluteus medius");
  assert.equal(namensform("Gluteus medius links"), "gluteus medius");
  assert.equal(grenze(8), 1);
  assert.equal(grenze(9), 2);
});

test("pruefeName: erwartbare Schreibweisen zählen als richtig", () => {
  const richtig = [
    ["M. gluteus medius", "muskel:M. gluteus medius"],
    ["gluteus medius", "muskel:M. gluteus medius"],
    ["Musculus Gluteus-Medius (rechts)", "muskel:M. gluteus medius"],
    ["GLUTEUS MEDIUS", "muskel:M. gluteus medius"],
    ["gluteus medis", "muskel:M. gluteus medius"],
    ["Mm. lumbricales", "muskel:Mm. lumbricales"],
    ["Oberschenkelknochen", "knochen:Femur"],
    ["Femur", "knochen:Femur"],
  ];
  for (const [antwort, key] of richtig) assert.equal(pruefeName(antwort, key, namen), true, antwort);
});

test("pruefeName: Falsches und Leeres zählt als falsch", () => {
  assert.equal(pruefeName("Spina iliaca posterior superior", "punkt:Spina iliaca anterior superior", namen), false);
  assert.equal(pruefeName("M. gemellus inferior", "muskel:M. gemellus superior", namen), false);
  assert.equal(pruefeName("Quadriceps", "muskel:M. rectus femoris", namen), false);
  for (const key of ["muskel:M. gluteus medius", "knochen:Femur"]) assert.equal(pruefeName("", key, namen), false);
});

test("baueNamen: Gruppen für geteilte Suchbegriffe", () => {
  assert.deepEqual([...namen.gruppen.get("quadriceps")].sort(), [...QUADRICEPS].sort());
});

test("genannteNerven", () => {
  assert.deepEqual(genannteNerven("N. fibularis profundus"), ["fibularis profundus"]);
  assert.deepEqual(genannteNerven("N. peroneus communis, Pl. sacralis"), ["fibularis communis", "plexus sacralis"]);
});

test("pruefeInnervation: jede Lösung der Muskeln ist mit sich selbst richtig", () => {
  const texte = new Set();
  for (const s of strukturen) if (s.typ === "muskel") for (const k of s.kern ?? []) if (k.startsWith("**I:** ")) texte.add(k);
  assert.equal(texte.size, 20);
  for (const k of texte) {
    const text = k.slice("**I:** ".length);
    assert.equal(pruefeInnervation(text, text), true, text);
  }
});

test("pruefeInnervation: Beispiele", () => {
  const wahr = [
    ["N. femoralis, Plexus lumbalis", "N. femoralis + direkte Äste Pl. lumbalis"],
    ["tibialis", "Pl. sacralis oder Tibialis-Äste"],
    ["Plexus sacralis", "Pl. sacralis oder Tibialis-Äste"],
    ["N. peroneus profundus", "N. fibularis profundus"],
    ["n. tibialis", "N. tibialis*"],
  ];
  for (const [antwort, loesung] of wahr) assert.equal(pruefeInnervation(antwort, loesung), true, antwort);
  const falsch = [
    ["N. femoralis", "N. femoralis + direkte Äste Pl. lumbalis"],
    ["N. obturatorius, N. femoralis", "N. femoralis"],
    ["Nervus fibularis prof.", "N. fibularis profundus"],
    ["", "N. femoralis"],
  ];
  for (const [antwort, loesung] of falsch) assert.equal(pruefeInnervation(antwort, loesung), false, antwort);
});

test("pruefeMuskeln: Muskeln an Knochenpunkten", () => {
  assert.equal(pruefeMuskeln("Quadriceps", QUADRICEPS, namen).richtig, true);
  assert.equal(pruefeMuskeln("Rectus femoris, Vastus medialis + Vastus lateralis und Vastus intermedius", QUADRICEPS, namen).richtig, true);
  assert.equal(pruefeMuskeln("Rectus femoris, Vastus medialis", QUADRICEPS, namen).fehlend.length, 2);
  assert.ok(pruefeMuskeln("Quadriceps, Sartorius", QUADRICEPS, namen).fremd.includes("Sartorius"));
  assert.equal(pruefeMuskeln("Quadriceps", ["muskel:M. rectus femoris"], namen).richtig, false);
});

test("pruefeMuskeln: Gruppenname mit Vorsatz, „femoris“ und Tippfehler", () => {
  for (const antwort of ["M. quadriceps femoris", "Quadriceps femoris", "Quadrizeps"]) {
    assert.equal(pruefeMuskeln(antwort, QUADRICEPS, namen).richtig, true, antwort);
  }
  assert.equal(pruefeMuskeln("Quadriceps femoris", ["muskel:M. rectus femoris"], namen).richtig, false);
});
