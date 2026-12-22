// Gefäßebene (Prototyp): Regeln ohne Browser und die Datendatei.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { freigeschaltet, gefaessKarte, gewinnt, inGruppe } from "../app/js/gefaesse.js";
import { MODELLE } from "../app/js/modell.js";

const lies = async (pfad) => JSON.parse(await readFile(new URL(pfad, import.meta.url), "utf8"));
const { strukturen } = await lies("../app/data/gefaesse.json");
const nachId = new Map(strukturen.map((s) => [s.id, s]));

test("Die Ebene erscheint nur mit ?gefaesse in der Adresse", () => {
  assert.equal(freigeschaltet(""), false);
  assert.equal(freigeschaltet(undefined), false);
  assert.equal(freigeschaltet("?x=gefaesse"), false);
  assert.equal(freigeschaltet("?gefaesse"), true);
  assert.equal(freigeschaltet("?a=1&gefaesse=1"), true);
});

test("Regionsfilter: Hals gehört zu Kopf und Hals, die Aorta zum Rumpf", () => {
  assert.ok(inGruppe(nachId.get("a-vertebralis-r"), "kopf"));
  assert.ok(inGruppe(nachId.get("aorta"), "rumpf"));
  assert.ok(!inGruppe(nachId.get("aorta"), "untere"));
  for (const s of strukturen) {
    assert.ok(inGruppe(s, "alle"));
    assert.equal(["obere", "untere", "rumpf", "kopf"].filter((g) => inGruppe(s, g)).length, 1, s.id);
  }
});

test("Tipp: vor dem Knochen oder knapp hinter einem Muskel gewinnt das Gefäß, sonst nicht", () => {
  assert.ok(gewinnt(1, null));
  assert.ok(gewinnt(1, { abstand: 1.05, muskel: false }));
  assert.ok(!gewinnt(1.01, { abstand: 1, muskel: false }));
  assert.ok(gewinnt(1.01, { abstand: 1, muskel: true }));
  assert.ok(!gewinnt(1.05, { abstand: 1, muskel: true }));
});

test("Datei: jede ID einmal, alle Verweise gibt es, jede Karte hat Text und Quelle, nichts wird abgefragt", async () => {
  assert.equal(nachId.size, strukturen.length);
  const atlas = new Set((await lies("../app/data/strukturen.json")).strukturen.map((s) => s.id));
  for (const s of strukturen) {
    assert.ok(!atlas.has(s.id), `${s.id} steht auch im Atlas`);
    assert.ok(s.kern.length && s.quellen.length, s.id);
    assert.equal(s.abfragbar, false);
    for (const { ids } of s.listen) for (const id of ids) assert.equal(nachId.get(id)?.art, s.art, `${s.id} → ${id}`);
  }
});

test("Die Karte nennt die Art als Wort und verweist auf Ursprung und Äste", () => {
  const karte = gefaessKarte(nachId.get("a-femoralis-r"), nachId);
  assert.equal(karte.artwort, "Arterie");
  assert.equal(gefaessKarte(nachId.get("v-femoralis-r"), nachId).artwort, "Vene");
  assert.match(JSON.stringify(karte), /a-iliaca-externa-r/);
});

test("Das Modell bleibt klein und gehört noch nicht zur ausgelieferten App", async () => {
  assert.ok((await stat(new URL("../app/models/gefaesse.glb", import.meta.url))).size < 1_000_000);
  assert.ok(!JSON.stringify(MODELLE).includes("gefaesse"));
});
