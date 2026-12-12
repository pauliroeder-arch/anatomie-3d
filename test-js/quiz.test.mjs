import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { abfragbar, vorrat, kernWerte, frage, bauePruefkontext, werte, frageRichtig } from "../app/js/quiz.js";

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const nachId = (id) => strukturen.find((s) => s.id === id);
const kontext = bauePruefkontext(strukturen);
const feldnamen = (id) => frage(nachId(id)).felder.map((f) => f.name);
const pruefungen = (id) => frage(nachId(id)).felder.map((f) => f.pruefung);

test("abfragbar: Knorpel nicht", () => {
  assert.equal(abfragbar({ typ: "muskel" }), true);
  assert.equal(abfragbar({ typ: "band" }), true);
  assert.equal(abfragbar({ typ: "knorpel" }), false);
});

test("vorrat: nur eingeschaltete Ebenen, ein Eintrag je Schlüssel", () => {
  const knochen = vorrat(strukturen, { knochen: true, baender: false, muskeln: false });
  assert.equal(knochen.length, 131); // 40 Knochen + 3 Teile + 88 Punkte
  const alle = vorrat(strukturen, { knochen: true, baender: true, muskeln: true });
  assert.equal(alle.length, 227);
  const femur = alle.find((e) => e.schluessel === "knochen:Femur");
  assert.deepEqual([...femur.ids].sort(), ["femur-l", "femur-r"]);
  assert.ok(alle.every((e) => !e.schluessel.startsWith("knorpel:")));
  assert.equal(vorrat(strukturen, { knochen: false, baender: false, muskeln: false }).length, 0);
});

test("kernWerte: eine Zeile mit mehreren Werten", () => {
  assert.deepEqual(kernWerte(["**A:** Adductor longus; **U:** Vastus medialis"]), { A: "Adductor longus", U: "Vastus medialis" });
  assert.deepEqual(kernWerte(["**A:** Iliopsoas", "**Knochen:** Femur"]), { A: "Iliopsoas" });
  assert.deepEqual(kernWerte(["**Gruppe:** ISG"]), {});
});

test("frage: Felder je Art", () => {
  assert.deepEqual(feldnamen("gluteus-medius-r"), ["name", "U", "A", "I"]);
  assert.deepEqual(pruefungen("gluteus-medius-r"), ["auto", "selbst", "selbst", "auto"]);
  assert.deepEqual(feldnamen("tendo-calcaneus-r"), ["name"]);
  assert.deepEqual(feldnamen("tuberositas-tibiae"), ["name", "A"]);
  assert.deepEqual(pruefungen("tuberositas-tibiae"), ["auto", "auto"]);
  assert.deepEqual(feldnamen("trochanter-minor"), ["name", "A"]);
  assert.deepEqual(pruefungen("trochanter-minor"), ["auto", "selbst"]);
  assert.deepEqual(feldnamen("ligg-sacroiliaca-anteriora-r"), ["name"]);
});

test("frage: Name der Lösung mit und ohne Deutsch", () => {
  assert.equal(frage(nachId("trochanter-minor")).felder[0].loesung, "Trochanter minor (kleiner Rollhügel)");
  assert.equal(frage(nachId("gluteus-medius-r")).felder[0].loesung, "M. gluteus medius");
  assert.equal(frage(nachId("gluteus-medius-r")).schluessel, "muskel:M. gluteus medius");
});

test("werte: Gluteus medius", () => {
  const struktur = nachId("gluteus-medius-r");
  const f = frage(struktur);
  const w = werte(f, { name: "M. gluteus medius", U: "x", A: "", I: "N. gluteus superior" }, struktur, kontext);
  assert.deepEqual(w.map((x) => x.richtig), [true, null, false, true]);
  assert.equal(frageRichtig(w), null);
  w[1].richtig = true;
  assert.equal(frageRichtig(w), false);
  w[2].richtig = true;
  assert.equal(frageRichtig(w), true);
});

test("werte: Muskeln am Knochenpunkt mit Hinweis", () => {
  const struktur = nachId("tuberositas-tibiae");
  const f = frage(struktur);
  const teil = werte(f, { name: "Tuberositas tibiae", A: "Rectus femoris, Vastus medialis, Vastus lateralis" }, struktur, kontext);
  assert.equal(teil[1].richtig, false);
  assert.equal(teil[1].hinweis, "3 von 4 genannt");
  const fremd = werte(f, { name: "x", A: "Quadriceps, Gluteus medius" }, struktur, kontext);
  assert.equal(fremd[0].richtig, false);
  assert.equal(fremd[1].richtig, false);
  assert.match(fremd[1].hinweis, /^4 von 4 genannt; gehört nicht hierher: Gluteus medius$/);
  const ganz = werte(f, { name: "Tuberositas tibiae", A: "Quadriceps" }, struktur, kontext);
  assert.deepEqual(ganz.map((x) => x.richtig), [true, true]);
  assert.equal(frageRichtig(ganz), true);
});

test("werte: Selbstprüfung ohne Antwort ist falsch", () => {
  const struktur = nachId("trochanter-minor");
  const w = werte(frage(struktur), { name: "Trochanter minor", A: "  " }, struktur, kontext);
  assert.deepEqual(w.map((x) => x.richtig), [true, false]);
  assert.equal(frageRichtig(w), false);
});

test("vorrat: Nerven werden nicht abgefragt, auch wenn ihre Ebene an ist", () => {
  assert.equal(abfragbar({ typ: "nerv" }), false);
  assert.equal(vorrat(strukturen, { knochen: false, baender: false, muskeln: false, nerven: true }).length, 0);
  const an = { knochen: true, baender: true, muskeln: true };
  assert.equal(vorrat(strukturen, { ...an, nerven: true }).length, vorrat(strukturen, { ...an, nerven: false }).length);
});
