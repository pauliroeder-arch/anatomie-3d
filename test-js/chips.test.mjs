import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { abfragbar, bauePruefkontext, frage } from "../app/js/quiz.js";
import { baueChips, bewerteWahl, kernWert, kurzText, ueberlappt, ANZAHL_CHIPS, ANZAHL_CHIPS_MEHRFACH } from "../app/js/chips.js";
import { baueSchritte } from "../app/js/schritte.js";
import { genannteNerven, pruefeName, schluessel } from "../app/js/pruefen.js";
import { normalisiere } from "../app/js/text.js";

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const kontext = bauePruefkontext(strukturen);
const nachId = (id) => strukturen.find((s) => s.id === id);
const nachId2 = (id) => kontext.nachId.get(id);
/** Fester Zufall (mulberry32), damit die Tests wiederholbar sind. */
const saat = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const chipsZu = (id, feld, s = 1) => baueChips({ struktur: nachId(id), feld, strukturen, kontext, zufall: saat(s) });

test("kernWert und kurzText", () => {
  assert.equal(kernWert(["**U:** a; **A:** b"], "A"), "b");
  assert.equal(kernWert(["**U:** a"], "I"), undefined);
  assert.ok(kurzText("Hüfte: Flexion und Adduktion des Oberschenkels (DC, WP). Rest, der nicht mehr in den Chip soll") === "Hüfte: Flexion und Adduktion des Oberschenkels");
  assert.ok(kurzText("x ".repeat(200)).length <= 115);
  assert.ok(ueberlappt("Trochanter minor", "trochanter minor, Linea") && !ueberlappt("Fossa iliaca", "Trochanter minor"));
});

test("Name-Chips: vier, genau einer richtig, keine Doppelten, nie ein Synonym des Ziels", () => {
  for (const s of strukturen.filter((x) => abfragbar(x))) {
    const c = baueChips({ struktur: s, feld: "name", strukturen, kontext, zufall: saat(s.id.length) });
    if (!c) continue;
    assert.equal(c.chips.length, ANZAHL_CHIPS, s.id);
    assert.equal(c.chips.filter((k) => k.richtig).length, 1, s.id);
    const texte = c.chips.map((k) => normalisiere(k.text));
    assert.equal(new Set(texte).size, texte.length, `doppelt bei ${s.id}`);
    const key = schluessel(s);
    for (const chip of c.chips.filter((k) => !k.richtig)) {
      const latein = chip.text.replace(/ \(.*\)$/, "");
      assert.equal(pruefeName(latein, key, kontext.namen), false, `${chip.text} wäre auch richtig für ${s.id}`);
    }
  }
});

test("Werte-Chips (U, A, I, Funktion): nie ebenfalls richtig, nie doppelt", () => {
  let geprueft = 0;
  for (const s of strukturen.filter((x) => x.typ === "muskel" || x.typ === "punkt")) {
    for (const feld of ["U", "A", "I", "Funktion"]) {
      const c = baueChips({ struktur: s, feld, strukturen, kontext, zufall: saat(feld.length + s.id.length) });
      if (!c) continue;
      geprueft += 1;
      assert.equal(c.chips.length, ANZAHL_CHIPS);
      assert.equal(c.chips.filter((k) => k.richtig).length, 1);
      const richtig = c.chips.find((k) => k.richtig).text;
      const texte = c.chips.map((k) => normalisiere(k.text));
      assert.equal(new Set(texte).size, texte.length, `doppelt bei ${s.id}/${feld}`);
      for (const chip of c.chips.filter((k) => !k.richtig)) {
        assert.equal(ueberlappt(chip.text, richtig), false, `${s.id}/${feld}: ${chip.text} ~ ${richtig}`);
        if (feld === "I") {
          const gemeinsam = genannteNerven(chip.text).filter((n) => genannteNerven(richtig).includes(n));
          assert.deepEqual(gemeinsam, [], `${s.id}: gleicher Nerv in ${chip.text}`);
        }
      }
    }
  }
  assert.ok(geprueft > 500, `nur ${geprueft} Chip-Sätze geprüft`);
});

test("Punkt-Chips: kein Ablenker mit denselben Muskeln", () => {
  const punkte = strukturen.filter((s) => s.typ === "punkt" && s.abfrage?.U);
  let n = 0;
  for (const p of punkte) {
    const c = baueChips({ struktur: p, feld: "U", strukturen, kontext, zufall: saat(3) });
    if (!c) continue;
    const eigeneKeys = new Set(p.abfrage.U.map((id) => schluessel(nachId2(id))));
    for (const chip of c.chips.filter((k) => !k.richtig)) {
      // jede Quelle des Ablenkertexts (links und rechts) hat andere Muskeln als der gefragte Punkt
      for (const quelle of strukturen.filter((s) => s.typ === "punkt" && kernWert(s.kern, "U") === chip.text)) {
        const keys = (quelle.abfrage?.U ?? []).map((id) => schluessel(nachId2(id)));
        assert.ok(!keys.some((k) => eigeneKeys.has(k)), `${p.id}: ${chip.text}`);
      }
      n += 1;
    }
  }
  assert.ok(n > 50);
});

test("Nerv → Muskeln: sechs Chips, Mehrfachwahl, Ablenker gehören nicht ins Gebiet", () => {
  const nerv = nachId("n-femoralis-r");
  const gebiet = new Set([...nerv.gebiet, ...(nerv.gebiet_schwach ?? [])].map((id) => schluessel(nachId(id))));
  for (let s = 1; s <= 20; s++) {
    const c = chipsZu("n-femoralis-r", "M", s);
    assert.equal(c.chips.length, ANZAHL_CHIPS_MEHRFACH);
    assert.equal(c.mehrfach, true);
    assert.ok(c.anzahlRichtig === 2 || c.anzahlRichtig === 3);
    assert.equal(c.chips.filter((k) => k.richtig).length, c.anzahlRichtig);
    for (const chip of c.chips.filter((k) => !k.richtig)) {
      const muskel = strukturen.find((x) => x.typ === "muskel" && x.latein === chip.text);
      assert.ok(muskel && !gebiet.has(schluessel(muskel)), chip.text);
    }
  }
});

test("Reihenfolge ist geseedet (gleiche Saat → gleiche Chips) und gemischt", () => {
  const a = chipsZu("psoas-major-r", "A", 5).chips.map((c) => c.text);
  assert.deepEqual(a, chipsZu("psoas-major-r", "A", 5).chips.map((c) => c.text));
  const positionen = new Set();
  for (let s = 1; s <= 40; s++) positionen.add(chipsZu("psoas-major-r", "A", s).chips.findIndex((c) => c.richtig));
  assert.ok(positionen.size >= 3, `Richtige steht immer an ${[...positionen]}`);
});

test("zu wenige Kandidaten → null (Rückfall auf die Karteikarte)", () => {
  const wenige = strukturen.filter((s) => s.id === "psoas-major-r" || s.id === "iliacus-r");
  assert.equal(baueChips({ struktur: nachId("psoas-major-r"), feld: "A", strukturen: wenige, kontext, zufall: saat(1) }), null);
  assert.equal(baueChips({ struktur: nachId("psoas-major-r"), feld: "name", strukturen: wenige, kontext, zufall: saat(1) }), null);
  assert.equal(baueChips({ struktur: nachId("psoas-major-r"), feld: "gibt-es-nicht", strukturen, kontext }), null);
  // ohne Chips-Schritte → leere Liste, die Steuerung nimmt die Karteikarte
  const s = nachId("psoas-major-r");
  assert.deepEqual(baueSchritte({ art: "chips", struktur: s, fragenDaten: frage(s, kontext.nachId), strukturen: wenige, kontext }), []);
});

test("Wertung einer Wahl: Einzel- und Mehrfachwahl", () => {
  const schritt = { chips: [{ text: "a", richtig: false }, { text: "b", richtig: true }, { text: "c", richtig: true }] };
  assert.deepEqual(bewerteWahl(schritt, [1, 2]), { richtig: true, antwort: "b, c" });
  assert.equal(bewerteWahl(schritt, [1]).richtig, false);
  assert.equal(bewerteWahl(schritt, [0, 1, 2]).richtig, false);
});

test("Schritte: Zeigen für den Namen (Muskel, Nerv-Muskeln), Chips für den Rest; Punkte ohne eigenes Netz per Chips", () => {
  const schritte = (id, art) => baueSchritte({ art, struktur: nachId(id), fragenDaten: frage(nachId(id), kontext.nachId), strukturen, kontext, zufall: saat(2) });
  assert.deepEqual(schritte("psoas-major-r", "zeigen").map((s) => `${s.name}:${s.typ}`), ["name:zeigen", "U:chips", "A:chips", "I:chips", "Funktion:chips"]);
  assert.deepEqual(schritte("psoas-major-r", "chips").map((s) => s.typ), ["chips", "chips", "chips", "chips", "chips"]);
  const nerv = schritte("n-femoralis-r", "zeigen");
  assert.deepEqual(nerv.map((s) => `${s.name}:${s.typ}:${s.modus ?? ""}`), ["name:zeigen:eine", "M:zeigen:alle"]);
  assert.ok(nerv[1].ziele.size >= 2 && nerv[1].mindestens >= 1);
  assert.equal(schritte("tuberositas-tibiae", "zeigen")[0].typ, "chips");
});
