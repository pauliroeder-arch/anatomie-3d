import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import {
  PRAEFIX, ebenenFuer, engstellenDes, filtere, kapitelFaelle, normalisiereFaelle, ordneFaelle, quellenTeile, schluesselVon, zieleVon,
} from "../app/js/faelle.js";
import { bewerteAlle, bewerteTipp } from "../app/js/zeigen.js";
import { schluessel } from "../app/js/pruefen.js";

const lies = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), "utf8"));
const { strukturen } = await lies("../app/data/strukturen.json");
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const faelle = normalisiereFaelle(await lies("../app/data/faelle.json"));
const fall = (anfang) => faelle.find((f) => f.id.startsWith(anfang));
const links = (id) => (id.endsWith("-r") ? id.slice(0, -2) : id) + "-l";

test("Daten: alle Fälle kommen an, jede Lösung gibt es, faelle.json ist aktuell", () => {
  assert.equal(faelle.length, 34);
  for (const f of faelle) for (const id of f.loesung) assert.ok(nachId.has(id), `${f.id}: ${id}`);
  execFileSync(".venv/bin/python", ["-I", "scripts/baue_faelle.py", "--pruefe"], { cwd: new URL("..", import.meta.url) });
});

test("Unbrauchbare Einträge fallen weg", () => {
  assert.deepEqual(normalisiereFaelle(null), []);
  assert.deepEqual(normalisiereFaelle({ faelle: [{ id: "x" }, { id: "y", titel: "t", fall: "f", frage: "?", loesung: [], modus: "eine" }] }), []);
});

test("Seitenregel: die linke Struktur zählt wie die rechte", () => {
  for (const f of faelle) {
    const ziele = zieleVon(f, nachId);
    for (const id of f.loesung) {
      if (nachId.get(id).seite !== "rechts") continue;
      assert.equal(bewerteTipp(links(id), { nachId, ziele }).art, "treffer", `${f.id}: ${links(id)}`);
    }
  }
});

test("Wertung „eine“: die Lösung zählt, ein Nachbar nicht", () => {
  const ziele = zieleVon(fall("oe-01"), nachId);
  assert.equal(bewerteTipp("n-radialis-l", { nachId, ziele }).art, "treffer");
  assert.equal(bewerteTipp("n-ulnaris-r", { nachId, ziele }).art, "fehl");
});

test("Wertung „alle“: erst alle Ziele ohne Überzählige sind richtig", () => {
  const ziele = zieleVon(fall("ue-06"), nachId);
  const keys = [...ziele];
  assert.equal(keys.length, 2);
  assert.equal(bewerteAlle(keys, ziele).richtig, true);
  assert.equal(bewerteAlle(keys.slice(0, 1), ziele).richtig, false);
  assert.equal(bewerteAlle([...keys, schluessel(nachId.get("n-femoralis-r"))], ziele).richtig, false);
});

test("Ebenen: nur die der Lösung, Knochen immer", () => {
  assert.deepEqual(ebenenFuer(fall("oe-01"), nachId), { knochen: true, baender: false, nerven: true, muskeln: false, organe: false });
  assert.deepEqual(ebenenFuer(fall("oe-07"), nachId), { knochen: true, baender: false, nerven: true, muskeln: true, organe: false });
  assert.deepEqual(ebenenFuer(fall("oe-04"), nachId), { knochen: true, baender: false, nerven: false, muskeln: false, organe: false });
});

test("Auswahl nach Region und Schwierigkeit", () => {
  assert.equal(filtere(faelle, {}).length, 34);
  assert.equal(filtere(faelle, { region: "Rumpf" }).length, 4);
  assert.equal(filtere(faelle, { region: "obere Extremität", schwierigkeit: 1 }).length, 1);
  assert.equal(filtere(faelle, { region: "Rumpf", schwierigkeit: 1 }).length, 0);
});

test("Reihenfolge: fällige, dann neue (leicht zuerst), dann der Rest", () => {
  const liste = [{ id: "a", schwierigkeit: 3 }, { id: "b", schwierigkeit: 2 }, { id: "c", schwierigkeit: 1 }, { id: "d", schwierigkeit: 1 }];
  const karten = { "fall:a": { fach: 2, faellig: 5 }, "fall:d": { fach: 3, faellig: 99 } };
  const ordnung = ordneFaelle(liste, (k) => karten[k] ?? null, 10).map((f) => f.id);
  assert.deepEqual(ordnung, ["a", "c", "b", "d"]);
});

test("Leitner-Schlüssel und Kapitel „Fälle · <Region>“", () => {
  assert.equal(PRAEFIX, "fall:");
  assert.equal(schluesselVon("x"), "fall:x");
  const kap = kapitelFaelle(faelle);
  assert.deepEqual(kap.map((k) => [k.titel, k.schluessel.length]), [["Fälle · obere Extremität", 12], ["Fälle · untere Extremität", 18], ["Fälle · Rumpf", 4]]);
});

test("Lähmungsbild: nur für Nerven mit Engstellen in den Daten", async () => {
  const { engstellen } = await lies("../app/data/engstellen.json");
  assert.deepEqual(engstellenDes(fall("oe-01"), engstellen).map((e) => e.nerv), ["n-radialis-r", "n-radialis-r"]);
  assert.deepEqual(engstellenDes(fall("oe-10"), engstellen), []);
});

test("Quellen: Links bleiben Links, die Zusammenfassung wird benannt", () => {
  assert.deepEqual(quellenTeile(["zusammenfassung 8a Fallhand", "https://flexikon.doccheck.com/de/Fallhand", "https://de.wikipedia.org/wiki/Trendelenburg-Zeichen", "javascript:alert(1)"]), [
    { titel: "Zusammenfassung, Abschnitt 8a: Fallhand", url: null },
    { titel: "DocCheck: Fallhand", url: "https://flexikon.doccheck.com/de/Fallhand" },
    { titel: "Wikipedia: Trendelenburg-Zeichen", url: "https://de.wikipedia.org/wiki/Trendelenburg-Zeichen" },
    { titel: "javascript:alert(1)", url: null },
  ]);
});
