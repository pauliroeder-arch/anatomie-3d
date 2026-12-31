// Lymphknoten: Datendatei, Karte, Suche und Modellgröße, ohne Browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { ladeLymphknoten, lymphknotenKarte } from "../app/js/lymphknoten.js";
import { inGruppe, mitStichworten } from "../app/js/gefaesse.js";
import { baueIndex, suche, sucheZeilen, verbinde } from "../app/js/suche.js";
import { MODELLE } from "../app/js/modell.js";
import { MESSLISTE, fehlschlaege } from "./suche-messliste.mjs";

const lies = async (name) => JSON.parse(await readFile(new URL(`../app/data/${name}.json`, import.meta.url), "utf8")).strukturen;
const strukturen = await lies("lymphknoten");
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const andere = [...(await lies("strukturen")), ...(await lies("gefaesse")), ...(await lies("faszien"))];
const ohne = [baueIndex(await lies("strukturen")), baueIndex(mitStichworten(await lies("gefaesse"))), baueIndex(await lies("faszien"))].reduce(verbinde);
const mit = verbinde(ohne, baueIndex(strukturen));

test("Datei: 16 paarige und 6 unpaare Gruppen, Text und Quelle auf jeder Karte, nichts wird abgefragt", () => {
  assert.equal(strukturen.length, 38);
  assert.equal(nachId.size, 38);
  assert.equal(strukturen.filter((s) => !s.seite).length, 6);
  const fremd = new Set(andere.map((s) => s.id));
  for (const s of strukturen) {
    assert.ok(!fremd.has(s.id), `${s.id} gibt es schon`);
    if (s.seite) assert.ok(nachId.has(s.id.replace(/-[rl]$/, s.id.endsWith("-r") ? "-l" : "-r")), `${s.id}: Gegenseite fehlt`);
    assert.ok(s.kern.length && s.quellen.length && s.deutsch, s.id);
    assert.equal(s.abfragbar, false);
    assert.equal(["obere", "untere", "rumpf", "kopf"].filter((g) => inGruppe(s, g)).length, 1, `${s.id}: genau eine Region`);
    for (const { ids } of s.listen) for (const id of ids) assert.ok(["", s.seite || nachId.get(id)?.seite].includes(nachId.get(id)?.seite), `${s.id} → ${id}`);
  }
});

test("Karte: Art „Lymphknoten“, der Abfluss ist auf beiden Karten ein Sprung", () => {
  assert.equal(lymphknotenKarte(nachId.get("nodi-axillares-r"), nachId).artwort, "Lymphknoten");
  assert.match(JSON.stringify(lymphknotenKarte(nachId.get("nodi-inguinales-l"), nachId)), /Fließt weiter zu.*nodi-iliaci-externi-l/);
  assert.match(JSON.stringify(lymphknotenKarte(nachId.get("nodi-iliaci-externi-l"), nachId)), /Bekommt Lymphe aus.*nodi-inguinales-l/);
});

test("Suche: nach lateinischem und deutschem Namen und nach den Namen aus der Klinik", () => {
  for (const [eingabe, soll] of [
    ["Achsellymphknoten", "axillares"], ["axilläre Lymphknoten", "axillares"], ["Nodi lymphatici axillares", "axillares"], ["Leistenlymphknoten", "inguinales"],
    ["Kniekehllymphknoten", "poplitei"], ["Virchow", "supraclaviculares"], ["Rosenmüller", "inguinales"], ["Rotter-Lymphknoten", "interpectorales"],
    ["Sorgius", "axillares"], ["paraaortale Lymphknoten", "lumbales"], ["Lendenlymphknoten", "lumbales"], ["jugulodigastricus", "cervicales profundi"],
  ]) assert.equal(suche(mit, eingabe)[0]?.latein, `Nodi lymphatici ${soll}`, eingabe);
  assert.ok(suche(mit, "Halslymphknoten").slice(0, 4).every((t) => t.latein.startsWith("Nodi lymphatici cervicales")));
  assert.ok(suche(mit, "Lymphknoten").every((t) => t.typ === "lymphknoten"), "das Wort allein zeigt nur Lymphknoten");
  assert.ok(suche(mit, "Lymphknoten").length > 0);
  assert.deepEqual(sucheZeilen(mit, "Leistenlymphknoten")[0].seiten, { rechts: "nodi-inguinales-r", links: "nodi-inguinales-l" });
});

test("Suche: Lymphknoten verdrängen nichts, jeder andere Name findet dasselbe zuerst wie vorher", () => {
  const finde = (index) => (text) => suche(index, text);
  assert.deepEqual(fehlschlaege(finde(mit), MESSLISTE), fehlschlaege(finde(ohne), MESSLISTE));
  for (const name of new Set(andere.flatMap((s) => [s.latein, s.deutsch]).filter(Boolean))) assert.equal(suche(mit, name)[0]?.id, suche(ohne, name)[0]?.id, name);
});

test("Das Modell bleibt unter 300 KB und steht in der Modell-Liste", async () => {
  assert.equal(MODELLE.lymphknoten, "models/lymphknoten.glb");
  assert.ok((await stat(new URL("../app/models/lymphknoten.glb", import.meta.url))).size < 300_000);
});

test("Daten: eingebettet aus der Seite, sonst als Datei; ein Fehler kommt durch", async () => {
  const seite = (text) => ({ getElementById: (id) => (id === "daten-lymphknoten" && text ? { textContent: text } : null) });
  assert.deepEqual((await ladeLymphknoten(seite('{"strukturen":[{"id":"nodi-x"}]}'), () => assert.fail("holt trotz eingebetteter Daten"))).map((s) => s.id), ["nodi-x"]);
  await assert.rejects(ladeLymphknoten(seite(null), async () => ({ ok: false, status: 404 })), /404/);
});
