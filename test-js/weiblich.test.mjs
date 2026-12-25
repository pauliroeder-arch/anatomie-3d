// Weiblicher Körper: Datendatei, Karten, Suche, Modellgröße und gemerkte Einstellung, ohne Browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { FARBEN, NUR_MANN, koerperSpeicher, weiblichKarte } from "../app/js/weiblich.js";
import { baueIndex, suche, sucheZeilen, verbinde } from "../app/js/suche.js";
import { MODELLE } from "../app/js/modell.js";
import { MESSLISTE, fehlschlaege } from "./suche-messliste.mjs";

const lies = async (name) => JSON.parse(await readFile(new URL(`../app/data/${name}.json`, import.meta.url), "utf8")).strukturen;
const strukturen = await lies("weiblich");
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const atlas = await lies("strukturen");
const ohne = verbinde(verbinde(baueIndex(atlas), baueIndex(await lies("gefaesse"))), baueIndex(await lies("faszien")));
const mit = verbinde(ohne, baueIndex(strukturen));

test("Datei: 20 Einträge mit Text und Quelle, eigene IDs, nichts wird abgefragt; was nur der Mann hat, gibt es", () => {
  assert.equal(strukturen.length, 20);
  assert.equal(nachId.size, 20);
  const fremd = new Set(atlas.map((s) => s.id));
  for (const s of strukturen) {
    assert.ok(!fremd.has(s.id), s.id);
    assert.ok(s.kern.length && s.quellen.length && s.deutsch, s.id);
    assert.equal(s.abfragbar, false);
    if (s.art === "knochen") assert.ok(s.knochen.length && s.knochen.every((id) => fremd.has(id)), `${s.id}: Knochen im Modell`);
    else assert.ok(s.art in FARBEN, s.id);
  }
  for (const id of [...NUR_MANN, "vesica-urinaria"]) assert.ok(fremd.has(id), id);
});

test("Karte sagt, ob es Beckenorgan oder Brust ist", () => {
  assert.equal(weiblichKarte(nachId.get("weiblich-uterus"), nachId).artwort, "Weibliches Organ");
  for (const id of ["mamma", "lobi-mammae", "ductus-lactiferi", "papilla-mammae"])
    assert.equal(weiblichKarte(nachId.get(`weiblich-${id}-r`), nachId).artwort, "Weibliche Brust", id);
});

test("Suche: Uterus, Eierstock, Brust, Vagina und „weibliches Becken“ stehen oben, sonst ändert sich nichts", () => {
  const erster = (text) => sucheZeilen(mit, text)[0]?.id ?? sucheZeilen(mit, text)[0]?.seiten?.rechts?.id;
  for (const [text, id] of [["Uterus", "uterus"], ["Gebärmutter", "uterus"], ["Eierstock", "ovar"], ["Eileiter", "tuba-uterina"], ["Mamma", "mamma"], ["Brustwarze", "papilla"], ["Vagina", "vagina"], ["weibliches Becken", ""]])
    assert.match(String(erster(text)), new RegExp(`^weiblich-${id}`), text);
  for (const text of ["Os coxae", "Os sacrum", "Kreuzbein", "Hüftbein", "Harnblase", "Brustbein", "Brustkorb", "Pectoralis"])
    assert.equal(suche(mit, text)[0]?.id, suche(ohne, text)[0]?.id, text);
  const finde = (index) => (eingabe) => sucheZeilen(index, eingabe);
  assert.deepEqual(fehlschlaege(finde(mit), MESSLISTE), fehlschlaege(finde(ohne), MESSLISTE));
});

test("Körper wird gemerkt; ohne oder mit gesperrtem Speicher bleibt es beim Mann, ohne Fehler", () => {
  const daten = new Map();
  const lager = koerperSpeicher({ getItem: (k) => daten.get(k) ?? null, setItem: (k, w) => daten.set(k, w) });
  assert.equal(lager.lies(), false);
  lager.schreibe(true);
  assert.equal(lager.lies(), true);
  lager.schreibe(false);
  assert.equal(lager.lies(), false);
  const gesperrt = () => { throw new Error("gesperrt"); };
  const ohneSpeicher = koerperSpeicher({ getItem: gesperrt, setItem: gesperrt });
  ohneSpeicher.schreibe(true);
  assert.equal(ohneSpeicher.lies(), false);
});

test("Modelle klein: Organe und Brust höchstens 0,5 MB, Körperform höchstens 0,7 MB", async () => {
  for (const [name, mb] of [["weiblich", 0.5], ["koerperform", 0.7]]) {
    const { size } = await stat(new URL(`../app/${MODELLE[name]}`, import.meta.url));
    assert.ok(size <= mb * 2 ** 20, `${name}: ${size} Bytes`);
  }
});
