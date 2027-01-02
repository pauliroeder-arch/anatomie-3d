// Nervenkarten des Beins, Funktion der Bänder und Lage der Knochenpunkte: vollständig, in sich stimmig und im Prüfungsgespräch fragbar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { baueBewertungskontext } from "../app/js/bewertung.js";
import { schritteFuer, verlaufVon } from "../app/js/pruefung.js";

const { strukturen } = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const kontext = baueBewertungskontext(strukturen);
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const s = (id) => nachId.get(id);
const wert = (x, feld) => [...x.kern, ...(x.mehr ?? [])].filter((z) => z.startsWith(`**${feld}:**`)).map((z) => z.slice(feld.length + 5).trim());

const REIHE = [["C", 8], ["Th", 12], ["L", 5], ["S", 5]].flatMap(([b, n]) => Array.from({ length: n }, (_, i) => `${b}${i + 1}`));
/** „L4–S1“ → L4, L5, S1 */
function segmente(text) {
  const raus = new Set();
  for (const [, b, von, b2, bis] of text.matchAll(/(Th|[CLS])(\d+)(?:\s*[–-]\s*(Th|[CLS])?(\d+))?/g)) {
    const i = REIHE.indexOf(b + von), j = REIHE.indexOf((b2 ?? b) + (bis ?? von));
    for (let k = i; k <= j; k++) raus.add(REIHE[k]);
  }
  return raus;
}

const BEIN = ["n-femoralis", "n-obturatorius", "n-ischiadicus", "n-tibialis", "n-fibularis-communis", "n-fibularis-superficialis", "n-fibularis-profundus"];

test("Jeder große Beinnerv nennt Segmente und Verlauf, ab dem Knie auch das Hautgebiet", () => {
  for (const seite of ["r", "l"]) for (const id of BEIN) {
    const n = s(`${id}-${seite}`);
    assert.equal(wert(n, "Segmente").length, 1, n.id);
    assert.ok(wert(n, "Verlauf").length >= 1, n.id);
    if (/tibialis|fibularis/.test(id)) assert.equal(wert(n, "Haut").length, 1, n.id);
  }
  for (const id of ["n-plantaris-medialis-r", "n-plantaris-lateralis-r", "n-suralis-r", "n-saphenus-r", "n-cutaneus-femoris-posterior-r"]) assert.equal(wert(s(id), "Haut").length, 1, id);
});

test("Die Segmente am Muskel liegen in den Segmenten seines Beinnervs", () => {
  let geprueft = 0;
  for (const id of BEIN) {
    const n = s(`${id}-r`), erlaubt = segmente(wert(n, "Segmente")[0]);
    const name = n.latein.replace("N. ", "");
    for (const m of n.gebiet.map(s)) for (const teil of (wert(m, "I")[0] ?? "").split(";")) {
      if (!teil.includes(name)) continue;
      for (const seg of segmente(teil)) assert.ok(erlaubt.has(seg), `${m.latein}: ${teil.trim()}, aber ${n.latein} hat ${wert(n, "Segmente")[0]}`);
      geprueft++;
    }
  }
  assert.ok(geprueft >= 30, `nur ${geprueft} Muskeln geprüft`);
});

test("Äste liegen in den Segmenten ihres Stamms", () => {
  const stamm = (id) => segmente(wert(s(id), "Segmente")[0]);
  for (const [ast, von] of [["n-tibialis-r", "n-ischiadicus-r"], ["n-fibularis-communis-r", "n-ischiadicus-r"], ["n-fibularis-superficialis-r", "n-fibularis-communis-r"], ["n-fibularis-profundus-r", "n-fibularis-communis-r"]]) {
    for (const seg of stamm(ast)) assert.ok(stamm(von).has(seg), `${ast}: ${seg} fehlt bei ${von}`);
  }
});

test("Prüfungsgespräch: Verlauf der Fibularis-Äste, der Nn. tibialis und suralis wird gefragt", () => {
  for (const id of ["n-tibialis-r", "n-fibularis-superficialis-r", "n-fibularis-profundus-r", "n-suralis-r"]) {
    assert.ok(verlaufVon(s(id)).length, id);
    const schritte = schritteFuer(s(id), { kontext, nachId, verlauf: true, zufall: () => 0 });
    assert.ok(schritte.some((x) => x.id === "verlauf"), id);
  }
  assert.ok(schritteFuer(s("n-fibularis-profundus-r"), { kontext, nachId, zufall: () => 0 }).some((x) => x.id === "klinik"));
});

test("Wichtige Bänder haben eine Funktion, und das Gespräch fragt danach", () => {
  for (const id of ["lig-talofibulare-anterius", "lig-calcaneofibulare", "lig-capitis-femoris", "labrum-acetabuli", "ligg-sacroiliaca-anteriora", "lig-talocalcaneum-laterale",
    "lig-coracoacromiale", "lig-coracohumerale", "labrum-glenoidale", "lig-sternoclaviculare-anterius", "lig-sternoclaviculare-posterius"]) for (const seite of ["r", "l"]) {
    const b = s(`${id}-${seite}`);
    assert.equal(wert({ kern: b.kern }, "Funktion").length, 1, b.id);
    assert.ok(schritteFuer(b, { kontext, nachId, verlauf: true, zufall: () => 0 }).some((x) => x.id === "funktion"), `${b.id}: keine Frage nach der Funktion`);
  }
});

test("Knochenpunkte ohne Muskeln: das Gespräch lässt Lage und Form beschreiben, sonst fragt es nach den Muskeln", () => {
  const punkte = strukturen.filter((x) => x.typ === "punkt" && wert(x, "Beschreibung").length);
  assert.ok(punkte.length >= 140, `${punkte.length} Punkte mit Beschreibung`);
  let beschreiben = 0;
  for (const p of punkte) {
    const ids = schritteFuer(p, { kontext, nachId, verlauf: true, zufall: () => 0 }).map((x) => x.id);
    assert.equal(ids.includes("beschreibung"), !ids.includes("U") && !ids.includes("A"), `${p.id}: ${ids}`);
    beschreiben += ids.includes("beschreibung");
  }
  assert.ok(beschreiben >= 60, `nur ${beschreiben}`);
  const dens = schritteFuer(s("dens-axis"), { kontext, nachId, verlauf: true, zufall: () => 0 }).at(-1);
  assert.deepEqual([dens.frage, dens.zeilen], ["Beschreiben Sie Lage und Form.", ["Zapfenförmiger Fortsatz, senkrecht nach oben"]]);
});
