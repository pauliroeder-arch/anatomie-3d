import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { abfragbar, vorrat, kernWerte, frage, bauePruefkontext, werte, frageRichtig } from "../app/js/quiz.js";

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const nachId = (id) => strukturen.find((s) => s.id === id);
const kontext = bauePruefkontext(strukturen);
const feldnamen = (id) => frage(nachId(id)).felder.map((f) => f.name);
const pruefungen = (id) => frage(nachId(id), kontext.nachId).felder.map((f) => f.pruefung);

test("abfragbar: Knorpel nicht", () => {
  assert.equal(abfragbar({ typ: "muskel" }), true);
  assert.equal(abfragbar({ typ: "band" }), true);
  assert.equal(abfragbar({ typ: "knorpel" }), false);
});

test("vorrat: nur eingeschaltete Ebenen, ein Eintrag je Schlüssel", () => {
  const knochen = vorrat(strukturen, { knochen: true, baender: false, muskeln: false });
  assert.ok(knochen.length > 131); // Stufe 6a: mit Arm und Rumpf
  const alle = vorrat(strukturen, { knochen: true, baender: true, muskeln: true });
  assert.ok(alle.length > 227);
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

test("frage: Innervation der Hals- und Kaumuskeln (Hirnnerven) wird automatisch geprüft, wie beim SCM", () => {
  assert.deepEqual(feldnamen("masseter-r"), ["name", "U", "A", "I"]);
  assert.deepEqual(pruefungen("masseter-r"), ["auto", "selbst", "selbst", "auto"]);
  assert.deepEqual(pruefungen("sternocleidomastoideus-r"), ["auto", "selbst", "selbst", "auto"]);
});

test("frage: Knochenpunkt am Schädel mit Muskeln aus der Zeile „A:“ wird automatisch geprüft", () => {
  assert.deepEqual(feldnamen("processus-mastoideus"), ["name", "A"]);
  assert.deepEqual(pruefungen("processus-mastoideus"), ["auto", "auto"]);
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

test("vorrat: Nerven werden abgefragt, wenn ihre Ebene an ist", () => {
  assert.equal(abfragbar({ typ: "nerv" }), true);
  assert.equal(vorrat(strukturen, { knochen: false, baender: false, muskeln: false, nerven: true }).length, 56);
  const an = { knochen: true, baender: true, muskeln: true };
  assert.equal(vorrat(strukturen, { ...an, nerven: true }).length, vorrat(strukturen, { ...an, nerven: false }).length + 56);
});

test("frage: Nerv fragt Name und, wenn er ein Gebiet hat, die Muskeln", () => {
  const f = frage(nachId("n-femoralis-r"), kontext.nachId);
  assert.deepEqual(f.felder.map((x) => [x.name, x.pruefung]), [["name", "auto"], ["M", "gebiet"]]);
  assert.equal(f.felder[1].titel, "Welche Muskeln versorgt er?");
  assert.match(f.felder[1].loesung, /M\. sartorius/);
  assert.equal(f.felder[1].loesung.split(", ").length, 8); // links und rechts zusammen, nicht doppelt
  // N. saphenus hat kein Gebiet: nur der Name
  assert.deepEqual(frage(nachId("n-saphenus-r"), kontext.nachId).felder.map((x) => x.name), ["name"]);
});

test("werte: Nerv, Muskeln ab der Hälfte richtig, Rest nur beim Auflösen", () => {
  const struktur = nachId("n-femoralis-r"); // 8 Muskeln: Psoas major, Iliacus, Pectineus, Sartorius, Rectus femoris, 3 Vasti
  const f = frage(struktur, kontext.nachId);
  const mit = (antwort) => werte(f, { name: "N. femoralis", M: antwort }, struktur, kontext).find((w) => w.feld === "M");
  const vier = mit("Sartorius, Pectineus, Iliacus, Rectus femoris");
  assert.equal(vier.richtig, true);
  assert.match(vier.hinweis, /4 von 8 genannt/);
  assert.equal(mit("Sartorius, Pectineus, Iliacus").richtig, false);
  assert.equal(mit("Quadriceps, Sartorius").richtig, true); // Gruppenname zählt alle seine Muskeln
  assert.equal(mit("").richtig, false);
  assert.match(mit("Sartorius, Pectineus, Iliacus, Rectus femoris, Gracilis").hinweis, /gehört nicht hierher: Gracilis/);
  assert.equal(werte(f, { name: "femoralis" }, struktur, kontext)[0].richtig, true);
});

test("vorrat: Bänder, die nicht im Skript stehen (Kapseln, Schleimbeutel aus 2e), werden nicht abgefragt", () => {
  const schluessel = new Set(vorrat(strukturen, { baender: true }).map((e) => e.schluessel));
  const nicht = strukturen.filter((s) => s.typ === "band" && s.im_skript === false);
  assert.ok(nicht.some((s) => s.aussehen === "kapsel") && nicht.some((s) => s.aussehen === "schleimbeutel"));
  for (const s of nicht) assert.ok(!schluessel.has(`band:${s.latein}`), s.id);
  assert.ok(schluessel.has("band:Lig. cruciatum anterius"));
});

test("werte: Bei einem falschen Namen steht da, was er meint", () => {
  const name = (id, antwort) => werte(frage(nachId(id), kontext.nachId), { name: antwort }, nachId(id), kontext)[0];
  assert.deepEqual([name("trapezius-descendens-r", "oberer Trapezius").richtig, name("trapezius-descendens-r", "oberer Trapezius").hinweis], [true, ""]);
  for (const [id, antwort] of [["biceps-brachii-caput-longum-r", "Bizeps"], ["psoas-major-r", "Psoas"], ["epicondylus-lateralis-humeri", "Epicondylus lateralis"]])
    assert.deepEqual([name(id, antwort).richtig, name(id, antwort).hinweis], [false, `„${antwort}“ stimmt, ist aber nicht genau genug`]);
  assert.equal(name("gluteus-medius-r", "kleiner Gesäßmuskel").hinweis, "„kleiner Gesäßmuskel“ ist eine andere Struktur: M. gluteus minimus");
  assert.equal(name("tibia-r", "Fibula").hinweis, "„Fibula“ ist eine andere Struktur");
  assert.equal(name("tibia-r", "keine Ahnung").hinweis, "");
});
