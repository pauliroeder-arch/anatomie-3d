// Weibliches Becken: Datendatei, Karte, Suche und Modellgröße, ohne Browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { FARBEN, MANN, weiblichKarte } from "../app/js/weiblich.js";
import { baueIndex, suche, sucheZeilen, verbinde } from "../app/js/suche.js";
import { MODELLE } from "../app/js/modell.js";
import { MESSLISTE, fehlschlaege } from "./suche-messliste.mjs";

const lies = async (name) => JSON.parse(await readFile(new URL(`../app/data/${name}.json`, import.meta.url), "utf8")).strukturen;
const strukturen = await lies("weiblich");
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const atlas = await lies("strukturen");
const ohne = verbinde(verbinde(baueIndex(atlas), baueIndex(await lies("gefaesse"))), baueIndex(await lies("faszien")));
const mit = verbinde(ohne, baueIndex(strukturen));

test("Datei: elf Teile mit Text und Quelle, eigene IDs, nichts wird abgefragt; das männliche Gegenstück gibt es", () => {
  assert.equal(strukturen.length, 11);
  assert.equal(nachId.size, 11);
  const fremd = new Set(atlas.map((s) => s.id));
  for (const s of strukturen) {
    assert.ok(!fremd.has(s.id), s.id);
    assert.ok(s.kern.length && s.quellen.length && s.deutsch, s.id);
    assert.equal(s.abfragbar, false);
    assert.ok(s.art in FARBEN, s.id);
  }
  for (const id of MANN) assert.ok(fremd.has(id), id);
});

test("Karte sagt, ob es Knochen oder Organ ist", () => {
  assert.equal(weiblichKarte(nachId.get("weiblich-os-sacrum"), nachId).artwort, "Weibliches Becken");
  assert.equal(weiblichKarte(nachId.get("weiblich-uterus"), nachId).artwort, "Weibliches Organ");
});

test("Suche: Uterus, Gebärmutter, Eierstock, Eileiter und „weibliches Becken“ stehen oben, sonst ändert sich nichts", () => {
  const erster = (text) => sucheZeilen(mit, text)[0]?.id ?? sucheZeilen(mit, text)[0]?.seiten?.rechts?.id;
  for (const [text, id] of [["Uterus", "uterus"], ["Gebärmutter", "uterus"], ["Eierstock", "ovar"], ["Eileiter", "tuba-uterina"], ["weibliches Becken", ""]])
    assert.match(String(erster(text)), new RegExp(`^weiblich-${id}`), text);
  for (const text of ["Os coxae", "Os sacrum", "Kreuzbein", "Hüftbein", "Harnblase"]) assert.equal(suche(mit, text)[0].id, suche(ohne, text)[0].id, text);
  const finde = (index) => (eingabe) => sucheZeilen(index, eingabe);
  assert.deepEqual(fehlschlaege(finde(mit), MESSLISTE), fehlschlaege(finde(ohne), MESSLISTE));
});

test("Modell höchstens 0,5 MB", async () => {
  const { size } = await stat(new URL(`../app/${MODELLE.weiblich}`, import.meta.url));
  assert.ok(size <= 0.5 * 2 ** 20, `${size} Bytes`);
});
