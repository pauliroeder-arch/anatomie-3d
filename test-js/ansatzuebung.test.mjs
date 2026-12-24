// Übung „Am Knochen zeigen“: Fragen, Kapitel, Auswahl der Runde, Urteil.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GENAU_CM, NAH_CM, beurteile, fragenAus, gegendVon, kapitelAnsaetze, kartenStelle, schluesselVon, waehleRunde } from "../app/js/ansatzuebung.js";
import { ANSATZFRAGEN, ANSATZKNOCHEN } from "../app/js/ansatzknochen.js";
import { kartenText } from "../app/js/ansaetze.js";

const { strukturen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const FRAGEN = fragenAus(strukturen);

test("Jede Frage hat Fläche und Kartentext; unvollständige Flächen werden nicht gefragt", () => {
  assert.equal(FRAGEN.length, Object.values(ANSATZFRAGEN).join("").length);
  for (const { name, art, struktur } of FRAGEN) {
    assert.ok(ANSATZKNOCHEN[name][art]?.length, `${name} ${art}`);
    assert.ok(kartenText(struktur, art), `${name} ${art}`);
  }
  const da = new Set(FRAGEN.map(schluesselVon));
  assert.equal(da.size, FRAGEN.length);
  assert.ok(da.has("ansatz:u:iliacus") && da.has("ansatz:a:iliacus"));
  // Os sacrum, Os cuboideum bzw. 2. und 9. Rippe fehlen in der Vorlage
  for (const key of ["ansatz:u:gluteus-maximus", "ansatz:u:flexor-hallucis-brevis", "ansatz:u:serratus-anterior"]) assert.ok(!da.has(key), key);
});

test("Nennt die Kartenzeile einen dieser Knochen, zeigt die Fläche ihn auch", () => {
  const woerter = { "Os sacrum": "os-sacrum", Fibula: "fibula-r", Tibia: "tibia-r", Humerus: "humerus-r", Radius: "radius-r", Clavicula: "clavicula-r", Calcaneus: "calcaneus-r", "Os cuboideum": "os-cuboideum-r", Maxilla: "maxilla-r", "Os frontale": "os-frontale", "Os pisiforme": "os-pisiforme-r", "Os trapezium": "os-trapezium-r", Femur: "femur-r" };
  for (const { name, art, struktur } of FRAGEN) {
    for (const [wort, id] of Object.entries(woerter)) {
      if (new RegExp(`(?<![\\p{L}-])${wort}(?![\\p{L}])`, "u").test(kartenText(struktur, art))) assert.ok(ANSATZKNOCHEN[name][art].includes(id), `${name} ${art}: ${wort}`);
    }
  }
});

test("Kapitel je Region, jede Region hat ihren Ausschnitt", () => {
  const kapitel = kapitelAnsaetze(FRAGEN);
  assert.equal(kapitel.reduce((n, k) => n + k.schluessel.length, 0), FRAGEN.length);
  for (const k of kapitel) assert.ok(gegendVon(k.region)[1] < 0.5, k.region);
});

test("Runde: erst Fälliges, dann Neues aus dem Skript, dann Neues darüber hinaus", () => {
  const f = (name, im_skript) => ({ name, art: "u", struktur: { im_skript } });
  const alle = [f("spaeter"), f("extra", false), f("neu"), f("faellig")];
  const karten = { "ansatz:u:spaeter": { faellig: 99 }, "ansatz:u:faellig": { faellig: 5 } };
  const runde = waehleRunde(alle, { karte: (k) => karten[k] ?? null, tag: 10 });
  assert.deepEqual(runde.map((x) => x.name), ["faellig", "neu", "extra", "spaeter"]);
  assert.equal(waehleRunde(FRAGEN, { karte: () => null, tag: 1 }).length, 5);
});

test("Urteil: auf der Fläche, knapp daneben, falscher Knochen, Ursprung und Ansatz vertauscht", () => {
  assert.equal(beurteile({ cm: 0, richtigerKnochen: true }).text, "Sehr gut");
  assert.equal(beurteile({ cm: GENAU_CM, richtigerKnochen: false }).richtig, true, "Nachbarknochen direkt an der Fläche");
  assert.equal(beurteile({ cm: NAH_CM, richtigerKnochen: true }).text, "Gut");
  assert.equal(beurteile({ cm: NAH_CM, richtigerKnochen: false }).richtig, false);
  assert.equal(beurteile({ cm: 4, richtigerKnochen: true }).richtig, false);
  assert.deepEqual(beurteile({ cm: 30, andere: 0.2, richtigerKnochen: false }), { text: "Noch nicht", richtig: false, vertauscht: true });
  assert.equal(beurteile({ cm: 1, andere: 0.6, richtigerKnochen: true }).richtig, false);
});

test("Eine Stelle, die die Karte nennt und die Fläche nicht zeigt, gilt als richtig – beidseits, nur am passenden Knochen", () => {
  const an = (id) => strukturen.find((s) => s.id === id).anker[0];
  const fcu = { name: "flexor-carpi-ulnaris", art: "u" };
  assert.equal(kartenStelle(strukturen, fcu, { id: "ulna-r", punkt: an("olecranon") })?.latein, "Olecranon");
  assert.equal(kartenStelle(strukturen, fcu, { id: "ulna-l", punkt: an("olecranon-l") })?.latein, "Olecranon");
  assert.equal(kartenStelle(strukturen, fcu, { id: "humerus-r", punkt: an("olecranon") }), null, "anderer Knochen");
  assert.equal(kartenStelle(strukturen, { ...fcu, art: "a" }, { id: "ulna-r", punkt: an("olecranon") }), null, "andere Frage");
  const [x, y, z] = an("olecranon");
  assert.equal(kartenStelle(strukturen, fcu, { id: "ulna-r", punkt: [x, y - 0.03, z] }), null, "3 cm daneben");
  assert.equal(kartenStelle(strukturen, fcu, null), null);
  assert.equal(kartenStelle(strukturen, { name: "sternocleidomastoideus", art: "a" }, { id: "os-occipitale", punkt: an("linea-nuchae-superior") })?.id, "linea-nuchae-superior");
});

test("Nicht gefragt wird, wo ein richtiger Tipp als falsch gälte", () => {
  const da = new Set(FRAGEN.map(schluesselVon));
  for (const m of ["rectus-femoris", "vastus-medialis", "vastus-lateralis", "vastus-intermedius", "adductor-longus", "adductor-magnus"]) assert.ok(!da.has(`ansatz:a:${m}`), m);
  for (const m of ["vastus-medialis", "gastrocnemius", "popliteus", "extensor-hallucis-longus"]) assert.ok(!da.has(`ansatz:u:${m}`), m);
});
