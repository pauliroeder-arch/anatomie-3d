// Engstellen (P4): Daten laden, je Nerv filtern, Daten vollständig und in der Einzeldatei.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { engstellenFuer, ladeEngstellen, normalisiereEngstellen } from "../app/js/engstellen.js";
import { baueSeite } from "../scripts/einzeldatei.mjs";

const datei = (pfad) => readFile(new URL(pfad, import.meta.url), "utf8");
const ENGSTELLEN = JSON.parse(await datei("../app/data/engstellen.json"));
const STRUKTUREN = new Map(JSON.parse(await datei("../app/data/strukturen.json")).strukturen.map((s) => [s.id, s]));
const TEXT = await datei("../content/zusammenfassung.md");

test("zwölf Engstellen, je rechts und links", () => {
  const liste = normalisiereEngstellen(ENGSTELLEN);
  assert.equal(liste.length, 24);
  assert.equal(new Set(liste.map((e) => e.id.replace(/-[rl]$/, ""))).size, 12);
});

test("jede Engstelle: Nerv und Muskeln vorhanden, Ort gesetzt, Sätze wörtlich aus der Zusammenfassung", () => {
  for (const e of normalisiereEngstellen(ENGSTELLEN)) {
    assert.equal(STRUKTUREN.get(e.nerv)?.typ, "nerv", e.id);
    assert.ok(e.anker.length || e.knochen.length, `${e.id}: ohne Ort`);
    for (const knochen of e.knochen) assert.equal(STRUKTUREN.get(knochen)?.typ, "knochen", `${e.id}: ${knochen}`);
    assert.ok(e.saetze.length && e.saetze.every((s) => s.text && s.quelle), e.id);
    for (const satz of e.saetze) assert.ok(TEXT.includes(satz.text), `${e.id}: Satz nicht wörtlich`);
    assert.ok(e.bild.titel && e.bild.ausfall.length, e.id);
    for (const id of [...e.bild.ausfall, ...e.bild.schwach]) assert.equal(STRUKTUREN.get(id)?.typ, "muskel", `${e.id}: ${id}`);
  }
});

test("Nerv wählt seine Engstellen: N. ulnaris hat Sulcus und Loge de Guyon", () => {
  const liste = normalisiereEngstellen(ENGSTELLEN);
  assert.deepEqual(engstellenFuer(liste, "n-ulnaris-r").map((e) => e.name), ["Sulcus nervi ulnaris", "Loge de Guyon (Canalis ulnaris)"]);
  assert.deepEqual(engstellenFuer(liste, "n-fibularis-communis-l").map((e) => e.name), ["Collum fibulae"]);
  assert.deepEqual(engstellenFuer(liste, "n-musculocutaneus-r"), []);
});

test("Lähmungsbilder: Fallhand (Radialis), Fallfuß (Fibularis), Krallenhand (Ulnaris)", () => {
  const liste = normalisiereEngstellen(ENGSTELLEN);
  const radialis = engstellenFuer(liste, "n-radialis-r").find((e) => e.id.startsWith("sulcus"));
  assert.equal(radialis.bild.titel, "Fallhand");
  assert.ok(radialis.bild.ausfall.includes("extensor-digitorum-r") && !radialis.bild.ausfall.includes("triceps-brachii-caput-longum-r"));
  // DocCheck „Fallhand“: Die Ellenbogenstreckung fehlt nur bei proximaler Schädigung, im Sulcus also gar nicht.
  assert.deepEqual(radialis.bild.schwach, []);
  const fib = engstellenFuer(liste, "n-fibularis-communis-r")[0];
  assert.equal(fib.bild.titel, "Fallfuß / Steppergang");
  assert.deepEqual([...fib.bild.ausfall].sort(), ["extensor-digitorum-brevis-r", "extensor-digitorum-longus-r", "extensor-hallucis-brevis-r", "extensor-hallucis-longus-r", "fibularis-brevis-r", "fibularis-longus-r", "fibularis-tertius-r", "tibialis-anterior-r"]);
  const ulnaris = engstellenFuer(liste, "n-ulnaris-r").find((e) => e.id.startsWith("sulcus"));
  assert.equal(ulnaris.bild.titel, "Krallenhand");
  assert.ok(ulnaris.bild.ausfall.includes("flexor-carpi-ulnaris-r"));
  // Zwei Nerven versorgen sie, also nur teilweise gelähmt.
  assert.deepEqual([...ulnaris.bild.schwach].sort(), ["flexor-digitorum-profundus-r", "flexor-pollicis-brevis-r", "lumbricales-manus-r"]);
});

test("Unbrauchbare Einträge fallen weg, ohne Liste kommt []", () => {
  assert.deepEqual(normalisiereEngstellen(null), []);
  assert.deepEqual(normalisiereEngstellen({ engstellen: [{ id: "x" }, null] }), []);
});

test("ladeEngstellen: eingebettet oder per Datei, HTTP-Fehler werfen", async () => {
  const dokument = (inhalt) => ({ getElementById: (id) => (id === "daten-engstellen" && inhalt ? { textContent: inhalt } : null) });
  assert.equal((await ladeEngstellen(dokument(JSON.stringify(ENGSTELLEN)))).length, 24);
  const geholt = [];
  const holen = async (adresse) => (geholt.push(adresse), { ok: true, json: async () => ENGSTELLEN });
  assert.equal((await ladeEngstellen(dokument(null), holen)).length, 24);
  assert.deepEqual(geholt, ["data/engstellen.json"]);
  await assert.rejects(ladeEngstellen(dokument(null), async () => ({ ok: false, status: 404 })), /HTTP 404/);
});

test("Einzeldatei: Engstellen eingebettet, `<` geschützt, ohne Daten kein Element", () => {
  const teile = { html: "<html><body><script type=\"module\" src=\"js/main.js\"></script></body></html>", code: "1;", daten: {}, modellUrls: {} };
  assert.ok(!baueSeite(teile).includes("daten-engstellen"));
  const seite = baueSeite({ ...teile, engstellen: { engstellen: [{ name: "</script>" }] } });
  assert.match(seite, /id="daten-engstellen">\{"engstellen":\[\{"name":"\\u003c\/script>"\}\]\}<\/script>/);
});

test("Foramen infrapiriforme: Der doppelt versorgte Adductor magnus fällt nur teilweise aus; kein Muskel steht in beiden Listen", () => {
  const liste = normalisiereEngstellen(ENGSTELLEN);
  const e = liste.find((x) => x.id === "foramen-infrapiriforme-r");
  assert.deepEqual(e.bild.schwach, ["adductor-magnus-r"]);
  assert.ok(e.bild.ausfall.includes("semitendinosus-r"));
  for (const x of liste) assert.deepEqual(x.bild.ausfall.filter((id) => x.bild.schwach.includes(id)), [], x.id);
});
