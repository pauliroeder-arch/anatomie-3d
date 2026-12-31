// Mündliche Prüfung: Kennmuskel und Reflex einer Nervenwurzel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { kennGespraech, kennGespraeche } from "../app/js/kennfragen.js";
import { WURZELN } from "../app/js/kennmuskeln.js";
import { bewerteMerkmale } from "../app/js/wirbelfragen.js";
import { karteModell } from "../app/js/karte.js";
import { schluessel } from "../app/js/pruefen.js";
import { erstellePruefung } from "../app/js/pruefung.js";

const { strukturen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const g = (id) => kennGespraech(WURZELN.find((w) => w.id === id), strukturen, nachId);
const pruefe = (id, schritt, antwort) => bewerteMerkmale({ antwort, ...g(id).schritte.find((s) => s.id === schritt) });

test("Neun Gespräche: jeder Muskel steht im Bild, hat Wortstämme und eine Quelle; das Zwerchfell fragt niemand", () => {
  assert.equal(g("C3/C4"), null);
  for (const w of WURZELN.filter((x) => x.reflexe.length)) {
    const x = g(w.id);
    assert.equal(x.schritte.length, 2, w.id);
    assert.ok(x.struktur.quellen.length, w.id);
    for (const s of x.schritte) for (const e of s.erwartet) {
      assert.ok(e.woerter?.length, `${w.id}: ${e.name}`);
      assert.deepEqual(e.ids.filter((id) => !s.sicht.includes(id)), [], `${w.id}: ${e.name} ist zu sehen`);
      assert.ok(bewerteMerkmale({ antwort: e.name, ...s }).sicher, `${w.id}: „${e.name}“ zählt`);
    }
  }
});

test("Kennmuskel: übliche Antworten zählen, die der Nachbarwurzel nicht", () => {
  for (const [id, ja, nein] of [
    ["C5", ["Deltoideus", "der Deltamuskel"], ["Bizeps", "Trizeps"]],
    ["C6", ["Bizeps", "M. biceps brachii", "Brachioradialis"], ["Trizeps", "Deltoideus", "Quadrizeps"]],
    ["C7", ["Trizeps", "Pronator teres"], ["Bizeps", "Pronator quadratus"]],
    ["C8", ["Hypothenar", "Kleinfingerballen", "Abductor digiti minimi", "Interossei"], ["Trizeps", "Thenar", "Extensor digiti minimi"]],
    ["L2", ["Iliopsoas", "Psoas"], ["Quadrizeps"]],
    ["L3", ["Quadrizeps", "M. quadriceps femoris"], ["Iliopsoas", "Bizeps femoris"]],
    ["L4", ["Tibialis anterior", "Vastus medialis"], ["Tibialis posterior", "Extensor hallucis longus"]],
    ["L5", ["Extensor hallucis longus", "Tibialis posterior"], ["Gastrocnemius", "Extensor digitorum longus", "Extensor hallucis brevis"]],
    ["S1", ["Gastrocnemius", "Triceps surae", "Soleus"], ["Tibialis anterior", "Trizeps brachii"]],
  ]) {
    for (const a of ja) assert.ok(pruefe(id, "kennmuskel", a).sicher, `${id}: ${a}`);
    for (const a of nein) assert.ok(!pruefe(id, "kennmuskel", a).sicher, `${id}: ${a} zählt nicht`);
  }
});

test("Reflex: Kürzel und ganze Namen zählen, der des Nachbarn nicht", () => {
  for (const [id, ja, nein] of [
    ["C6", ["BSR", "Bizepssehnenreflex", "Bicepssehnenreflex", "Radiusperiostreflex", "Pronator-teres-Reflex", "PTR"], ["Trizepssehnenreflex", "TSR", "PSR", "Trömner"]],
    ["C7", ["TSR", "Trizepssehnenreflex", "Trömner-Reflex", "Trömnerreflex", "Pronator teres Reflex"], ["Bizepssehnenreflex", "BSR", "TPR"]],
    ["C8", ["TSR", "Trömner", "FPLR", "Flexor-pollicis-longus-Reflex"], ["BSR", "Pronator-teres-Reflex"]],
    ["L2", ["PSR", "Kremasterreflex", "Cremasterreflex"], ["ASR", "BSR"]],
    ["L3", ["PSR", "Patellarsehnenreflex", "Adduktorenreflex"], ["ASR", "Achillessehnenreflex"]],
    ["L5", ["Tibialis-posterior-Reflex", "TPR"], ["PSR", "Patellarsehnenreflex", "TSR"]],
    ["S1", ["ASR", "Achillessehnenreflex"], ["PSR", "BSR", "Patellarsehnenreflex"]],
  ]) {
    for (const a of ja) assert.ok(pruefe(id, "reflex", a).sicher, `${id}: ${a}`);
    for (const a of nein) assert.ok(!pruefe(id, "reflex", a).sicher, `${id}: ${a} zählt nicht`);
  }
});

test("Nur, was zum Stoff gehört; höchstens eines je Prüfung", () => {
  const keys = (n) => new Set(strukturen.filter((s) => n.some((x) => s.latein.startsWith(x))).map(schluessel));
  assert.equal(kennGespraeche(strukturen).length, 1);
  assert.deepEqual(kennGespraeche(strukturen, keys(["M. gastrocnemius"])).map((x) => x.key), ["raum:kenn-S1"]);
  assert.deepEqual(kennGespraeche(strukturen, keys(["M. psoas major"])), [], "ohne M. iliacus kein Iliopsoas");
  assert.deepEqual(kennGespraeche(strukturen, keys(["Femur"])), []);
});

test("Muskelkarte: Kennmuskel und Reflex stehen unter „mehr“, sonst nichts Neues", () => {
  const mehr = (id) => karteModell(nachId.get(id), nachId).mehr.map((teile) => teile.map((t) => t.text ?? t).join("")).filter((z) => /^(Kennmuskel|Reflex):/.test(z));
  assert.deepEqual(mehr("gastrocnemius-l"), ["Kennmuskel: S1", "Reflex: Achillessehnenreflex, L5–S2"]);
  assert.deepEqual(mehr("iliacus-r"), ["Kennmuskel: L1 und L2"]);
  assert.deepEqual(mehr("brachioradialis-r"), ["Reflex: Radiusperiostreflex, C5–C6"]);
  assert.deepEqual(mehr("sartorius-r"), []);
});

test("Ein weiterer Kennmuskel ist nicht einfach falsch: Die Prüfung fragt nach dem wichtigsten", () => {
  const pruefung = (id, nachhaken = true) => erstellePruefung({ plan: [g(id)], dauer: 5, uhr: () => 0, kontext: {}, nachhaken });
  const p = pruefung("C5");
  assert.equal(p.antworte("Supinator").nachhaken, true);
  assert.equal(p.aktuell().schritt.frage, "M. supinator gehört auch zu C5. Welcher Muskel ist der wichtigste?");
  const r = p.antworte("Deltamuskel").felder[0];
  assert.equal(r.sicher && r.nachgehakt, true);
  const q = pruefung("L2");
  assert.equal(q.antworte("Quadriceps und Adduktoren").nachhaken, true);
  assert.match(q.aktuell().schritt.frage, /^M\. quadriceps femoris und Adduktoren gehören auch zu L2\./);
  const f = q.weissNicht().felder[0];
  assert.equal(f.sicher, false);
  assert.ok(f.zeilen.some((z) => z.text === "Richtig ist: M. iliopsoas"), JSON.stringify(f.zeilen));
  // zu zweit gibt es kein Nachhaken, die Auflösung sagt es trotzdem
  const z = pruefung("L5", false).antworte("Gluteus medius").felder[0];
  assert.equal(z.sicher, false);
  assert.ok(z.zeilen.some((x) => x.text === "M. gluteus medius gehört auch zu L5, gesucht ist der wichtigste."), JSON.stringify(z.zeilen));
  assert.equal(pruefung("C5").antworte("Gastrocnemius").nachhaken, undefined, "ein fremder Muskel bleibt falsch");
});

test("Weitere Kennmuskeln: jeder wird an seinem Namen erkannt und ist keiner der gesuchten", () => {
  for (const w of WURZELN.filter((x) => x.reflexe.length)) {
    const s = g(w.id).schritte[0];
    for (const m of s.auch.muskeln) {
      assert.ok(bewerteMerkmale({ antwort: m.name, erwartet: [m], mindestens: 1 }).sicher, `${w.id}: ${m.name}`);
      assert.ok(!s.erwartet.some((e) => e.name === m.name), `${w.id}: ${m.name} ist gesucht`);
    }
  }
});
