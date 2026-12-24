// Gefäßebene: Regeln ohne Browser, Suche und die Datendatei.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import * as modul from "../app/js/gefaesse.js";
import { gefaessKarte, gewinnt, inGruppe, ladeGefaesse, mitStichworten } from "../app/js/gefaesse.js";
import { sprechtext } from "../app/js/aussprache.js";
import { baueIndex, suche, sucheZeilen, verbinde } from "../app/js/suche.js";
import { MESSLISTE, fehlschlaege } from "./suche-messliste.mjs";
import { MODELLE } from "../app/js/modell.js";

const lies = async (pfad) => JSON.parse(await readFile(new URL(pfad, import.meta.url), "utf8"));
const { strukturen } = await lies("../app/data/gefaesse.json");
const nachId = new Map(strukturen.map((s) => [s.id, s]));

test("Keine Freischaltung mehr: weder ?gefaesse noch „(Entwurf)“", async () => {
  assert.equal(modul.freigeschaltet, undefined);
  for (const datei of ["gefaesse.js", "main.js"]) {
    const code = await readFile(new URL(`../app/js/${datei}`, import.meta.url), "utf8");
    assert.doesNotMatch(code, /\?gefaesse|Gefäße?[^\n]*(Entwurf|Prototyp)/, datei); // „(Entwurf)“ trägt noch die Physiologie-Lektion
  }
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

test("Das Modell bleibt klein und steht in der Modell-Liste, die Einzeldatei und Web-Ausgabe lesen", async () => {
  assert.ok((await stat(new URL("../app/models/gefaesse.glb", import.meta.url))).size < 1_000_000);
  assert.equal(MODELLE.gefaesse, "models/gefaesse.glb");
});

test("Daten: eingebettet aus der Seite, sonst als Datei; ein Fehler kommt durch", async () => {
  const seite = (text) => ({ getElementById: (id) => (id === "daten-gefaesse" && text ? { textContent: text } : null) });
  const nie = () => assert.fail("holt trotz eingebetteter Daten");
  assert.deepEqual((await ladeGefaesse(seite('{"strukturen":[{"id":"aorta"}]}'), nie)).map((s) => s.id), ["aorta"]);
  assert.equal((await ladeGefaesse(seite(null), async () => ({ ok: true, json: async () => ({ strukturen }) }))).length, strukturen.length);
  await assert.rejects(ladeGefaesse(seite(null), async () => ({ ok: false, status: 404 })), /404/);
});

// ---------- Suche ----------
const atlas = (await lies("../app/data/strukturen.json")).strukturen;
const beide = verbinde(baueIndex(atlas), baueIndex(mitStichworten(strukturen)));
const finde = (text) => suche(beide, text);
const ersteLat = (text) => finde(text)[0]?.latein;

test("Suche: Gefäße nach lateinischem und deutschem Namen, mit Art und Seite", () => {
  const femoralis = finde("A. femoralis");
  assert.deepEqual(femoralis.slice(0, 2).map((t) => [t.latein, t.typ, t.seite]), [["A. femoralis", "arterie", "rechts"], ["A. femoralis", "arterie", "links"]]);
  assert.equal(femoralis[0].ebene, "gefaesse");
  assert.deepEqual(finde("Aorta").map((t) => t.id).slice(0, 1), ["aorta"]);
  for (const [eingabe, soll] of [
    ["V. femoralis", "V. femoralis"], ["Arteria femoralis", "A. femoralis"], ["Vena saphena magna", "V. saphena magna"], ["Hauptschlagader", "Aorta"],
    ["Halsschlagader", "A. carotis communis"], ["Karotis", "A. carotis communis"], ["Oberarmarterie", "A. brachialis"], ["Speichenarterie", "A. radialis"],
    ["A. radialis", "A. radialis"], ["Hohlvene", "V. cava superior"], ["Vv. tibiales anteriores", "Vv. tibiales anteriores"], ["Oberschenkelschlagader", "A. femoralis"],
    ["Kniekehlenvene", "V. poplitea"], ["Rosenader", "V. saphena magna"], ["Arteria peronaea", "A. fibularis"], ["truncus brachio", "Truncus brachiocephalicus"],
    ["Halsschlagadr", "A. carotis communis"],
  ]) assert.equal(ersteLat(eingabe), soll, eingabe);
});

test("Suche: „Schlagader“ und „Pulsader“ (Wikipedia: Arterie) meinen Arterien, „Vene“ die Venen", () => {
  for (const wort of ["Pulsader", "Schlagader", "Arterie"]) {
    const treffer = finde(wort);
    assert.ok(treffer.length > 6, wort);
    assert.ok(treffer.every((t) => t.typ === "arterie"), wort);
  }
  assert.ok(finde("Vene").every((t) => t.typ === "vene"));
});

test("Suche: Gefäße verdrängen nichts – die Messliste und die Nerven stehen wie vorher", () => {
  assert.deepEqual(fehlschlaege(finde, MESSLISTE), fehlschlaege((text) => suche(baueIndexAtlas, text), MESSLISTE));
  for (const n of ["N. femoralis", "N. radialis", "femoralis", "radialis", "obturatorius", "axillaris"]) assert.equal(finde(n)[0].typ, "nerv", n);
  // Jeder Name des Atlas findet dasselbe zuerst wie ohne Gefäße.
  for (const name of new Set(atlas.flatMap((s) => [s.latein, s.deutsch]).filter(Boolean))) {
    assert.equal(finde(name)[0]?.id, suche(baueIndexAtlas, name)[0]?.id, name);
  }
});
const baueIndexAtlas = baueIndex(atlas);

test("Das Quiz nimmt „A.“ und „V.“ nicht als Vorsatz: A. femoralis ist keine Antwort auf N. femoralis", async () => {
  const { ohneVorsatz } = await import("../app/js/suche.js");
  assert.equal(ohneVorsatz("a femoralis"), "a femoralis");
  assert.equal(ohneVorsatz("n femoralis"), "femoralis");
});

test("Aussprache: Arteria, Vena und Venae werden ausgesprochen", () => {
  assert.equal(sprechtext("A. femoralis"), "Arteria femoralis");
  assert.equal(sprechtext("V. cava superior"), "Vena cava superior");
  assert.equal(sprechtext("Vv. tibiales anteriores"), "Venae tibiales anteriores");
});

test("Suchliste: ein Gefäß ist eine Zeile mit beiden Seiten, unpaarige haben keine Seitenknöpfe", () => {
  const zeilen = sucheZeilen(beide, "A. femoralis");
  assert.deepEqual(zeilen[0].seiten, { rechts: "a-femoralis-r", links: "a-femoralis-l" });
  assert.equal(new Set(zeilen.map((z) => z.latein)).size, zeilen.length);
  assert.equal(sucheZeilen(beide, "A. femoralis links")[0].id, "a-femoralis-l");
  assert.equal(sucheZeilen(beide, "Aorta")[0].seiten, undefined);
  // Zusammengesetzte Eingaben schauen im gemeinsamen Wortschatz nach, die beiden einzelnen Verzeichnisse bleiben, wie sie sind.
  assert.ok(sucheZeilen(beide, "Schulterkapsel").length > 0);
  assert.equal(suche(baueIndexAtlas, "A. femoralis").some((t) => t.id.startsWith("a-")), false);
});
