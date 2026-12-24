// Faszien und Septen: Datendatei, Karte, Suche und Modellgröße, ohne Browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { FARBEN, faszienKarte, ladeFaszien } from "../app/js/faszien.js";
import { gewinnt, inGruppe, mitStichworten } from "../app/js/gefaesse.js";
import { baueIndex, suche, sucheZeilen, verbinde } from "../app/js/suche.js";
import { MODELLE } from "../app/js/modell.js";
import { MESSLISTE, fehlschlaege } from "./suche-messliste.mjs";

const lies = async (name) => JSON.parse(await readFile(new URL(`../app/data/${name}.json`, import.meta.url), "utf8")).strukturen;
const strukturen = await lies("faszien");
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const atlas = await lies("strukturen");
const gefaesse = await lies("gefaesse");
const ohne = verbinde(baueIndex(atlas), baueIndex(mitStichworten(gefaesse)));
const mit = verbinde(ohne, baueIndex(strukturen));

test("Datei: 16 Faszien je Seite, jede ID einmal im ganzen Atlas, Text und Quelle auf jeder Karte, nichts wird abgefragt", () => {
  assert.equal(strukturen.length, 32);
  assert.equal(nachId.size, 32);
  const fremd = new Set([...atlas, ...gefaesse].map((s) => s.id));
  for (const s of strukturen) {
    assert.ok(!fremd.has(s.id), `${s.id} gibt es schon`);
    assert.ok(nachId.has(s.id.replace(/-[rl]$/, s.id.endsWith("-r") ? "-l" : "-r")), `${s.id}: Gegenseite fehlt`);
    assert.ok(s.kern.length && s.quellen.length, s.id);
    assert.equal(s.abfragbar, false);
    assert.ok(s.art in FARBEN, s.id);
    for (const { ids } of s.listen) for (const id of ids) assert.equal(nachId.get(id)?.seite, s.seite, `${s.id} → ${id}`);
  }
});

test("Karte: Hüllen heißen „Faszie“, Septen „Muskelseptum“; das tiefe Blatt der Fascia cruris bleibt eine Faszie", () => {
  const wort = (id) => faszienKarte(nachId.get(id), nachId).artwort;
  assert.equal(wort("fascia-lata-r"), "Faszie");
  assert.equal(wort("septum-intermusculare-femoris-laterale-l"), "Muskelseptum");
  assert.equal(wort("fascia-cruris-tiefes-blatt-r"), "Faszie");
  assert.match(JSON.stringify(faszienKarte(nachId.get("fascia-lata-r"), nachId)), /septum-intermusculare-femoris-mediale-r/);
});

test("Regionsfilter: jede Faszie gehört zu genau einer Gruppe", () => {
  for (const s of strukturen) assert.equal(["obere", "untere", "rumpf", "kopf"].filter((g) => inGruppe(s, g)).length, 1, s.id);
  assert.ok(inGruppe(nachId.get("fascia-cruris-r"), "untere"));
  assert.ok(inGruppe(nachId.get("fascia-cervicalis-superficialis-r"), "kopf"));
});

test("Tipp: Muskeln stoßen bis 3 mm durch ihre Hülle; tiefer liegende Septen gewinnen nicht", () => {
  assert.ok(gewinnt(1.002, { abstand: 1, muskel: true }, 0.003));
  assert.ok(!gewinnt(1.01, { abstand: 1, muskel: true }, 0.003));
  assert.ok(!gewinnt(1.0025, { abstand: 1, muskel: false }, 0.003));
  assert.ok(gewinnt(1.01, { abstand: 1, muskel: true }), "bei den Gefäßen bleibt die alte Grenze");
});

test("Suche: Faszien nach Namen und nach den anderen Namen aus den Quellen", () => {
  for (const [eingabe, soll] of [
    ["Fascia lata", "Fascia lata"], ["Oberschenkelfaszie", "Fascia lata"], ["Unterarmfaszie", "Fascia antebrachii"], ["Fascia cruris", "Fascia cruris"],
    ["Halsfaszie", "Fascia cervicalis superficialis"], ["Fascia poplitea", "Fascia poplitea"],
    ["Septum intermusculare brachii mediale", "Septum intermusculare brachii mediale"],
  ]) assert.equal(suche(mit, eingabe)[0]?.latein, soll, eingabe);
  const blaetter = new Set(suche(mit, "Fascia thoracolumbalis").slice(0, 6).map((t) => t.latein.split("Lamina ")[1]));
  assert.deepEqual([...blaetter].sort(), ["anterior", "media", "posterior"]);
  assert.deepEqual(sucheZeilen(mit, "Fascia lata")[0].seiten, { rechts: "fascia-lata-r", links: "fascia-lata-l" });
  assert.equal(suche(mit, "Fascia lata")[0].typ, "faszie");
});

test("Suche: Faszien verdrängen nichts, jeder andere Name findet dasselbe zuerst wie vorher", () => {
  const finde = (index) => (text) => suche(index, text);
  assert.deepEqual(fehlschlaege(finde(mit), MESSLISTE), fehlschlaege(finde(ohne), MESSLISTE));
  for (const name of new Set([...atlas, ...gefaesse].flatMap((s) => [s.latein, s.deutsch]).filter(Boolean))) {
    assert.equal(suche(mit, name)[0]?.id, suche(ohne, name)[0]?.id, name);
  }
});

test("Das Modell bleibt unter 500 KB und steht in der Modell-Liste", async () => {
  assert.equal(MODELLE.faszien, "models/faszien.glb");
  assert.ok((await stat(new URL("../app/models/faszien.glb", import.meta.url))).size < 500_000);
});

test("Daten: eingebettet aus der Seite, sonst als Datei; ein Fehler kommt durch", async () => {
  const seite = (text) => ({ getElementById: (id) => (id === "daten-faszien" && text ? { textContent: text } : null) });
  const nie = () => assert.fail("holt trotz eingebetteter Daten");
  assert.deepEqual((await ladeFaszien(seite('{"strukturen":[{"id":"x-r"}]}'), nie)).map((s) => s.id), ["x-r"]);
  await assert.rejects(ladeFaszien(seite(null), async () => ({ ok: false, status: 404 })), /404/);
});
