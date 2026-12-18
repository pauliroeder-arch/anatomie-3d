import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FOKUS_PRAEFIX, erstelleFokus, fokusFrage } from "../app/js/fokus.js";
import { frage, bauePruefkontext, werte } from "../app/js/quiz.js";

const daten = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const fokus = erstelleFokus(daten);
const kontext = bauePruefkontext(daten.strukturen);
const nachId = kontext.nachId;
const namen = (pool, gruppe) => pool.gruppen[gruppe].map((id) => nachId.get(id).latein);

test("Liste: Knochen und Gelenke, je Name einmal, nur eine Seite", () => {
  const liste = fokus.liste();
  assert.ok(liste.some((e) => e.id === "femur-r" && e.art === "knochen"));
  assert.ok(liste.some((e) => e.id === "kniegelenk" && e.art === "gelenk"));
  assert.ok(!liste.some((e) => e.id === "femur-l" || e.id === "kniegelenk-l"));
  assert.equal(new Set(liste.map((e) => `${e.art}:${e.latein}:${e.deutsch}`)).size, liste.length);
});

test("Pool Femur: er selbst, Punkte, Muskeln, Bänder, Nerven, Gelenkpartner", () => {
  const pool = fokus.pool("femur-r");
  assert.equal(pool.art, "knochen");
  assert.deepEqual(pool.gruppen.knochen, ["femur-r"]);
  assert.ok(pool.gruppen.punkte.includes("trochanter-major"));
  assert.ok(pool.gruppen.punkte.every((id) => nachId.get(id).knochen.includes("femur-r")));
  assert.ok(namen(pool, "muskeln").includes("M. vastus medialis"));
  assert.ok(pool.gruppen.muskeln.every((id) => !id.endsWith("-l")));
  assert.ok(namen(pool, "baender").includes("Lig. iliofemorale") && namen(pool, "baender").includes("Lig. cruciatum anterius"));
  assert.ok(pool.gruppen.nerven.length > 0 && pool.gruppen.nerven.every((id) => nachId.get(id).typ === "nerv"));
  assert.deepEqual(namen(pool, "partner").sort(), ["Os coxae", "Patella", "Tibia"]);
  assert.ok(pool.schluessel.includes("knochen:Femur") && pool.schluessel.includes("knochen:Tibia"));
  // Knorpel gehört zum Fokus, wird aber nicht abgefragt
  assert.ok(pool.gruppen.knorpel.length > 0 && pool.schluessel.every((k) => !k.startsWith("knorpel:")));
});

test("Pool Kniegelenk: Partner, Bänder des Knies, Muskeln über das Gelenk", () => {
  const pool = fokus.pool("kniegelenk");
  assert.equal(pool.art, "gelenk");
  assert.deepEqual(namen(pool, "knochen").sort(), ["Femur", "Patella", "Tibia"]);
  assert.ok(namen(pool, "baender").includes("Lig. cruciatum posterius") && namen(pool, "baender").includes("Meniscus medialis"));
  assert.ok(pool.gruppen.baender.every((id) => !id.endsWith("-l")));
  assert.ok(pool.gruppen.muskeln.length > 0);
  // jeder Muskel hat U an einem und A am anderen Partner
  for (const id of pool.gruppen.muskeln) {
    const punkte = daten.strukturen.filter((s) => s.typ === "punkt" && (s.abfrage?.U?.includes(id) || s.abfrage?.A?.includes(id)));
    assert.ok(punkte.some((p) => p.abfrage?.U?.includes(id)) && punkte.some((p) => p.abfrage?.A?.includes(id)), id);
  }
  assert.ok(pool.schluessel.length > 10);
});

test("Pool Scapula: viele Muskeln und Nerven, beide Seiten nur als eine", () => {
  const pool = fokus.pool("scapula-r");
  assert.ok(pool.gruppen.muskeln.length >= 10);
  assert.ok(pool.gruppen.nerven.length >= 5);
  assert.ok(namen(pool, "partner").includes("Humerus") && namen(pool, "partner").includes("Clavicula"));
  assert.equal(new Set(pool.schluessel).size, pool.schluessel.length);
});

test("Pool Hüftgelenk: Teile, Gelenkfläche als Punkte, Bänder der Hüfte", () => {
  const pool = fokus.pool("hueftgelenk");
  assert.ok(pool.gruppen.teile.length === 3);
  assert.ok(namen(pool, "baender").includes("Lig. capitis femoris"));
  assert.ok(namen(pool, "punkte").includes("Facies lunata"));
});

test("Keine leeren Fragen: jeder Schlüssel liefert eine Frage mit Lösung", () => {
  for (const id of ["femur-r", "kniegelenk", "scapula-r", "os-coxae-r", "humerus-r", "hueftgelenk"]) {
    const pool = fokus.pool(id);
    assert.ok(pool.schluessel.length > 0, id);
    for (const key of pool.schluessel) {
      if (key.startsWith(FOKUS_PRAEFIX)) {
        const f = fokusFrage(pool, key, nachId);
        assert.ok(f.daten.ueberschrift && f.daten.felder.length === 1, key);
        assert.ok(f.daten.felder[0].erwartet.length > 0 && f.daten.felder[0].loesung, key);
        assert.equal(f.daten.schluessel, key);
      } else {
        const struktur = daten.strukturen.find((s) => `${s.typ}:${s.latein}` === key && pool.ids.has(s.id));
        assert.ok(struktur, key);
        const felder = frage(struktur, nachId).felder;
        assert.ok(felder.length > 0 && felder.every((feld) => feld.loesung), key);
      }
    }
  }
});

test("Fokus-Fragen werden mit der Namensprüfung gewertet", () => {
  const pool = fokus.pool("femur-r");
  const keyU = [...pool.extra.keys()].find((k) => k.startsWith("fokus:U:"));
  const f = fokusFrage(pool, keyU, nachId);
  const loesung = f.daten.felder[0].loesung;
  assert.equal(werte(f.daten, { M: loesung }, f.struktur, kontext)[0].richtig, true);
  assert.equal(werte(f.daten, { M: "M. biceps brachii" }, f.struktur, kontext)[0].richtig, false);
  assert.equal(werte(f.daten, {}, f.struktur, kontext)[0].richtig, false);
  const gelenk = fokusFrage(pool, "fokus:gelenk:knochen:Femur", nachId);
  assert.equal(werte(gelenk.daten, { K: "Os coxae, Tibia, Patella" }, gelenk.struktur, kontext)[0].richtig, true);
  assert.equal(werte(gelenk.daten, { K: "Os coxae, Tibia" }, gelenk.struktur, kontext)[0].richtig, false);
});

test("Gelenke eines Knochens und Knorpels für die Karten-Knöpfe", () => {
  assert.deepEqual(fokus.gelenkeDes("femur-r").map((g) => g.id).sort(), ["hueftgelenk", "kniegelenk"]);
  assert.deepEqual(fokus.gelenkeDes("femur-l").map((g) => g.id).sort(), ["hueftgelenk-l", "kniegelenk-l"]);
  assert.deepEqual(fokus.gelenkeDesKnorpels(nachId.get("knorpel-femur-tibia-r")).map((g) => g.id), ["kniegelenk"]);
});
