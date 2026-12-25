// „Erklärungen“: Datenprüfung (Quelle je Schritt, höchstens zwei Sätze, jede ID mit Form
// im Modell), Ablauf, Übung und die Zeichnung als Funktion der Zeit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { davor, ebenenFuer, fettTeile, ladeLektionen, laenge, nachGruppen, nachher, normalisiere, werteWahl } from "../app/js/physiologie.js";
import { BESCHRIFTBAR, BEWEGUNGSNAMEN, zustand } from "../app/js/physiologie-schema.js";
import { leuchtet } from "../app/js/physiologie-signal.js";
import { DATEIEN_DER_EBENE, MODELLE } from "../app/js/modell.js";

const WURZEL = new URL("..", import.meta.url);
const lies = async (pfad) => JSON.parse(await readFile(new URL(pfad, WURZEL), "utf8"));
const roh = await lies("app/data/physiologie.json");
const lektionen = normalisiere(roh);
const { strukturen } = await lies("app/data/strukturen.json");
const nachId = new Map(strukturen.map((s) => [s.id, s]));

/** Knotennamen eines GLB (JSON-Teil am Anfang der Datei). */
async function knoten(name) {
  const bytes = await readFile(new URL(`app/${MODELLE[name]}`, WURZEL));
  return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString("utf8")).nodes.map((n) => n.name).filter(Boolean);
}

test("main.js lädt die Filme im Hintergrund, der Start wartet nicht darauf", async () => {
  const main = await readFile(new URL("app/js/main.js", WURZEL), "utf8");
  assert.ok(!/^import .*physiologie/m.test(main));
  assert.ok(!/await import\("\.\/physiologie\.js"\)/.test(main));
});

test("Übersicht: Gruppen in der Reihenfolge der Daten, Länge mit der Zeit zum Lesen", () => {
  assert.deepEqual(nachGruppen([{ id: "a", gruppe: "X" }, { id: "b", gruppe: "Y" }, { id: "c", gruppe: "X" }]).map(([g, l]) => [g, l.map((x) => x.id)]), [["X", ["a", "c"]], ["Y", ["b"]]]);
  assert.equal(laenge({ schritte: [{ dauer: 1000 }] }), "1 Schritte · etwa 1 Minute");
  assert.equal(laenge({ schritte: Array(16).fill({ dauer: 2000 }) }), "16 Schritte · etwa 2 Minuten");
  for (const l of lektionen) assert.ok(l.gruppe && l.ablauf && l.titel, l.id);
});

test("Daten: physiologie.json ist aktuell und vollständig", () => {
  execFileSync(".venv/bin/python", ["-I", "scripts/baue_physiologie.py", "--pruefe"], { cwd: WURZEL });
  assert.equal(lektionen.length, roh.lektionen.length);
  assert.deepEqual(lektionen.map((l) => [l.id, l.schritte.length, l.stationen.map((s) => s.name).join()]), [
    ["patellarsehnenreflex", 8, "Rezeptor,Afferenz,Synapse,Efferenz,Effektor"],
    ["muskelkontraktion", 8, "Befehl,Calcium,Greifen,Ziehen,Lösen"],
    ["herzschlag", 8, "Füllen,Vorhöfe,Druck,Auswurf,Lockern"],
  ]);
});

for (const l of lektionen) {
  for (const s of l.schritte) {
    test(`Daten „${s.titel}“: Quelle, Sätze, Zeichnung, IDs`, () => {
      assert.ok(s.quellen.length, "Schritt ohne Quelle");
      for (const q of s.quellen) {
        assert.match(q.url, /^https:\/\/(flexikon\.doccheck\.com\/de|de\.wikipedia\.org\/wiki)\/[^/\s]+$/);
        assert.ok(q.titel && q.abschnitt, "Quelle mit Seite und Abschnitt");
      }
      assert.ok((s.text.replace(/\b(M|N)\. /g, "$1 ").match(/[.!?](\s|$)/g) ?? []).length <= 2, `mehr als zwei Sätze: ${s.text}`);
      assert.equal(s.text.split("**").length % 2, 1, "Fett nicht geschlossen");
      assert.ok(s.station >= 0 && s.station <= l.stationen.length + 1);
      assert.ok(BEWEGUNGSNAMEN.includes(s.bewegung), s.bewegung);
      for (const name of Object.keys(s.namen)) assert.ok(BESCHRIFTBAR[s.schema]?.includes(name), `${s.schema}: ${name}`);
      assert.ok(s.bild.startsWith("Schema") && s.dauer > 0);
      assert.ok(s.richtung.length === 3 && s.rand > 0);
      for (const id of [...s.hervor, ...(s.ring ? [s.ring] : [])]) assert.ok(s.zeigen.includes(id), `${id} hervorgehoben, aber nicht zu sehen`);
      for (const id of s.zeigen) assert.ok(nachId.has(id.replace("__konstruiert", "")), `${id} fehlt in den Inhalten`);
      for (const id of s.zeigen) assert.ok(!id.includes("-l") || !id.endsWith("-l"), "nur rechte Seite");
    });
  }
  test(`Daten: Übung „${l.uebung.titel}“`, () => {
    const { folge, lage } = l.uebung;
    assert.equal(folge.length, l.stationen.length);
    assert.deepEqual([...lage].sort(), folge.map((_, i) => i));
    assert.notDeepEqual(lage, folge.map((_, i) => i), "gemischt");
  });
}

test("Jede gezeigte ID hat eine Form im Modell ihrer Ebene", async () => {
  const namen = new Map();
  for (const l of lektionen) {
    for (const s of l.schritte) {
      for (const ebene of ebenenFuer(s, (id) => nachId.get(id)?.ebene)) {
        if (namen.has(ebene)) continue;
        namen.set(ebene, new Set((await Promise.all((DATEIEN_DER_EBENE[ebene] ?? [ebene]).map(knoten))).flat()));
      }
      for (const id of [...s.zeigen, ...s.rahmen]) assert.ok(namen.get(nachId.get(id.replace("__konstruiert", "")).ebene).has(id), `${s.titel}: ${id} ohne Form`);
    }
  }
  assert.deepEqual([...namen.keys()].sort(), ["baender", "knochen", "muskeln", "nerven", "organe"]);
});

test("Ablauf: Weiter bis zur Übung und von vorn, Zurück bleibt am Anfang stehen", () => {
  let ort = 0;
  const weg = [];
  for (let i = 0; i < 9; i++) weg.push((ort = nachher(ort, 8)));
  assert.deepEqual(weg, [1, 2, 3, 4, 5, 6, 7, 8, 0]);
  assert.equal(davor(8), 7);
  assert.equal(davor(0), 0);
});

test("Übung: nur die nächste Station zählt, falsche Wahl ändert nichts", () => {
  assert.deepEqual(werteWahl(2, 0, 5), { richtig: false, stand: 0, fertig: false });
  assert.deepEqual(werteWahl(0, 0, 5), { richtig: true, stand: 1, fertig: false });
  assert.deepEqual(werteWahl(4, 4, 5), { richtig: true, stand: 5, fertig: true });
});

test("Zeichnung: Standbild am Ende jeder Bewegung zeigt das Ergebnis", () => {
  for (const name of BEWEGUNGSNAMEN) {
    for (const t of [-1, 0, 0.5, 1, 2]) {
      for (const [k, w] of Object.entries(zustand(name, t))) if (typeof w === "number") assert.ok(w >= 0 && w <= (k === "winkel" ? 30 : 1), `${name} ${t}: ${k} = ${w}`);
    }
  }
  assert.equal(zustand("reiz", 1).hammer, 1);
  assert.equal(zustand("hinauf", 1).auf, 1);
  assert.equal(zustand("streckung", 1).winkel, 30);
  assert.deepEqual([zustand("hemmung", 1).schlaff, zustand("hemmung", 0).schlaff], [true, false]);
  assert.deepEqual([zustand("ganz", 0).auf, zustand("ganz", 1).kraft], [0, 1]);
  assert.deepEqual([zustand("calcium", 1).mFrei, zustand("greifen", 0).mFrei], [1, 1], "die Stellen bleiben frei");
  assert.deepEqual([zustand("kraftschlag", 1).mZug, zustand("loesen", 0).mGriff, zustand("loesen", 1).mGriff, zustand("loesen", 1).mSpann], [1, 1, 0, 1]);
  assert.equal(zustand("gleiten", 1).mGleiten, 1);
});

test("Zeichnung Herz: Klappen, Füllung und Schritte passen aneinander", () => {
  const folge = ["fuellen", "vorhoefe", "anspannen", "auswerfen", "entspannen"];
  folge.forEach((name, i) => {
    const [ende, anfang] = [zustand(name, 1), zustand(folge[(i + 1) % 5], 0)];
    for (const k of ["hVoll", "hVorhof", "hTasche"]) assert.ok(Math.abs(ende[k] - anfang[k]) < 0.011, `${name} → nächster Schritt: ${k} springt von ${ende[k]} auf ${anfang[k]}`);
  });
  for (let t = 0; t <= 1; t += 0.01) for (const name of [...folge, "herzschlag"]) {
    const z = zustand(name, t);
    assert.ok(z.hSegel < 0.01 || z.hTasche < 0.01, `${name} ${t.toFixed(2)}: Segel- und Taschenklappen nie zugleich offen`);
  }
  const zu = (z) => z.hSegel === 0 && z.hTasche === 0;
  assert.ok(zu(zustand("anspannen", 1)) && zu(zustand("entspannen", 1)), "alle vier Klappen zu");
  assert.deepEqual([zustand("anspannen", 1).hVoll, zustand("anspannen", 0).hVoll], [1, 1], "Anspannung ohne Auswurf");
});

test("Text: Fett wird in Teile zerlegt", () => {
  assert.deepEqual(fettTeile("a **b** c"), [["a ", false], ["b", true], [" c", false]]);
  assert.deepEqual(fettTeile("**Fehlt er**, x"), [["Fehlt er", true], [", x", false]]);
});

test("Laden: eingebettet in der Seite, sonst aus data/; Unbrauchbares fällt weg", async () => {
  const seite = { getElementById: (id) => (id === "daten-physiologie" ? { textContent: JSON.stringify(roh) } : null) };
  assert.equal((await ladeLektionen(seite, () => assert.fail("kein Abruf"))).length, 3);
  let adresse = null;
  const holen = async (a) => ((adresse = a), { ok: true, json: async () => roh });
  assert.equal((await ladeLektionen({ getElementById: () => null }, holen)).length, 3);
  assert.equal(adresse, "data/physiologie.json");
  assert.deepEqual(normalisiere({ lektionen: [{ id: "x" }, null] }), []);
  assert.deepEqual(normalisiere(null), []);
});

test("Signal am Nerv: hinauf von unten, hinab von oben, die Front nur unterwegs", () => {
  assert.deepEqual(leuchtet(0.1, 0), [false, false]);
  assert.deepEqual([leuchtet(0.1, 0.5), leuchtet(0.48, 0.5), leuchtet(0.9, 0.5)], [[true, false], [true, true], [false, false]]);
  assert.deepEqual([leuchtet(0.1, 0.5, true), leuchtet(0.9, 0.5, true)], [[false, false], [true, false]]);
  assert.deepEqual(leuchtet(1, 1), [true, false]);
});
