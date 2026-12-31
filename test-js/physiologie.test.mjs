// „Erklärungen“: Datenprüfung (Quelle je Schritt, höchstens zwei Sätze, jede ID mit Form
// im Modell), Ablauf, Übung und die Zeichnung als Funktion der Zeit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { lunge, rippen, zwerchfell } from "../app/js/physiologie-koerper.js";
import * as nerv from "../app/js/physiologie-nerv.js";
import * as protein from "../app/js/physiologie-protein.js";
import { davor, ebenenFuer, fettTeile, ladeLektionen, nachGruppen, nachher, normalisiere, werteWahl } from "../app/js/physiologie.js";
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

test("Übersicht: Gruppen in der Reihenfolge der Daten", () => {
  assert.deepEqual(nachGruppen([{ id: "a", gruppe: "X" }, { id: "b", gruppe: "Y" }, { id: "c", gruppe: "X" }]).map(([g, l]) => [g, l.map((x) => x.id)]), [["X", ["a", "c"]], ["Y", ["b"]]]);
  for (const l of lektionen) assert.ok(l.gruppe && l.ablauf && l.titel, l.id);
});

test("Daten: physiologie.json ist aktuell und vollständig", () => {
  execFileSync(".venv/bin/python", ["-I", "scripts/baue_physiologie.py", "--pruefe"], { cwd: WURZEL });
  assert.equal(lektionen.length, roh.lektionen.length);
  assert.deepEqual(lektionen.map((l) => [l.id, l.schritte.length, l.stationen.map((s) => s.name).join()]), [
    ["patellarsehnenreflex", 8, "Rezeptor,Afferenz,Synapse,Efferenz,Effektor"],
    ["muskelkontraktion", 8, "Befehl,Calcium,Greifen,Ziehen,Lösen"],
    ["knochenheilung", 8, "Bruch,Entzündung,Weich,Hart,Umbau"],
    ["nerv", 8, "Ruhe,Schwelle,Zünden,Erholen,Springen"],
    ["herzschlag", 8, "Füllen,Vorhöfe,Druck,Auswurf,Lockern"],
    ["atmung", 8, "Senken,Heben,Einatmen,Tauschen,Ausatmen"],
    ["verdauung", 8, "Mund,Magen,Duodenum,Dünndarm,Dickdarm"],
    ["niere", 8, "Filtern,Rückholen,Entziehen,Nachregeln,Ableiten"],
    ["proteine", 8, "Abschrift,Reifen,Start,Kette,Stopp"],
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
      for (const id of s.zeigen) if (id.endsWith("-l")) assert.ok(s.zeigen.includes(id.replace(/-l$/, "-r")), `${id}: links nur zusammen mit rechts`);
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

test("Zeichnung Nerv: Die Kurve läuft ohne Sprung durch, ihre Werte stehen so im Text", () => {
  const folge = ["ruhen", "anstossen", "zuenden", "erholen", "sperren"];
  folge.slice(1).forEach((name, i) => assert.ok(Math.abs(zustand(folge[i], 1).nZeit - zustand(name, 0).nZeit) < 1e-9, `${folge[i]} → ${name}`));
  const mv = (name) => Math.round(nerv.spannung(zustand(name, 1).nZeit));
  assert.deepEqual([mv("ruhen"), mv("anstossen"), mv("zuenden"), mv("sperren")], [-70, -50, 30, -70]);
  assert.ok(mv("erholen") < -70, "kurz unter dem Ruhewert");
  const texte = lektionen.find((x) => x.id === "nerv").schritte.map((s) => s.text).join(" ");
  for (const wert of ["−70", "−50", "+30"]) assert.ok(texte.includes(`${wert}\u00a0mV`), wert);
});

test("Zeichnung Niere: Die Schritte am Nephron schließen aneinander an", () => {
  const folge = ["durchlaufen", "zurueckholen", "entziehen", "nachregeln"];
  folge.slice(1).forEach((name, i) => {
    const [ende, anfang] = [zustand(folge[i], 1), zustand(name, 0)];
    for (const k of ["pFuell", "pHolen", "pSalz", "pZieh", "pHormon", "pPoren"]) assert.ok(Math.abs(ende[k] - anfang[k]) < 1e-9, `${folge[i]} → ${name}: ${k}`);
  });
  const l = lektionen.find((x) => x.id === "niere");
  assert.deepEqual(l.schritte.filter((s) => s.schema === "nephron").map((s) => s.bewegung), folge);
});

test("Zeichnung Proteine: Die Schritte am Ribosom schließen aneinander an, das Beispiel stimmt mit dem Text überein", () => {
  const folge = ["starten", "bringen", "wachsen", "stoppen"];
  folge.slice(1).forEach((name, i) => {
    const [ende, anfang] = [zustand(folge[i], 1), zustand(name, 0)];
    for (const k of ["pStart", "pKette", "pEnde"]) assert.ok(Math.abs(ende[k] - anfang[k]) < 1e-9, `${folge[i]} → ${name}: ${k}`);
  });
  assert.equal(protein.CODONS[0], "AUG", "Startcodon");
  assert.deepEqual(protein.CODONS.map((c) => c in protein.SAEURE), [true, true, true, true, true, false], "nur das Stoppcodon hat keine Aminosäure");
  assert.ok(["UAA", "UAG", "UGA"].includes(protein.CODONS.at(-1)));
  assert.ok([...protein.FOLGE].map((b) => protein.ABSCHRIFT[b]).join("").startsWith("AUGACGUUU"), "die Abschrift beginnt mit dem Beispiel vom Ribosom");
  const l = lektionen.find((x) => x.id === "proteine");
  const namen = Object.assign({}, ...l.schritte.map((s) => s.namen));
  assert.deepEqual([namen.start, namen.codon, namen.stopp], [protein.CODONS[0], protein.CODONS[1], protein.CODONS.at(-1)], "Beschriftung = gezeichnetes Codon");
});

test("Zeichnung Knochen: Jeder Schritt beginnt mit dem Bild, mit dem der vorige endet, und der letzte zeigt alles am Stück", () => {
  const folge = ["brechen", "bluten", "einwandern", "ersetzen", "raeumen", "haerten", "umbauen"];
  const werte = (name, t) => Object.entries(zustand(name, t)).filter(([k]) => /^b[A-Z]/.test(k));
  folge.slice(1).forEach((name, i) => assert.deepEqual(werte(name, 0), werte(folge[i], 1), `${folge[i]} → ${name}`));
  assert.ok(werte("brechen", 0).every(([, w]) => w === 0) && werte("umbauen", 1).every(([, w]) => w === 1));
  assert.deepEqual([werte("heilen", 0), werte("heilen", 1)], [werte("brechen", 0), werte("umbauen", 1)]);
  let vorher = 0;
  for (let t = 0; t <= 1; t += 0.005) { const s = werte("heilen", t).reduce((a, [, w]) => a + w, 0); assert.ok(s >= vorher - 1e-9 && s - vorher < 0.1, `Sprung bei ${t}`); vorher = s; }
  assert.deepEqual(lektionen.find((l) => l.id === "knochenheilung").schritte.map((s) => s.bewegung), [...folge, "heilen"]);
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

test("Zeichnung Atmung: Die Schritte schließen aneinander an, Luft strömt nie zugleich ein und aus", () => {
  const folge = ["zwerchfell", "rippen", "einatmen", "tausch", "ausatmen", "atemzug"];
  folge.slice(1).forEach((name, i) => {
    const [ende, anfang] = [zustand(folge[i], 1), zustand(name, 0)];
    for (const k of ["aZwerch", "aRippe"]) assert.ok(Math.abs(ende[k] - anfang[k]) < 0.011, `${folge[i]} → ${name}: ${k} springt von ${ende[k]} auf ${anfang[k]}`);
  });
  for (let t = 0; t <= 1; t += 0.01) for (const name of folge) {
    const z = zustand(name, t);
    const [ein, aus] = [z.aEin > 0 && z.aEin < 1, z.aAus > 0 && z.aAus < 1];
    assert.ok(!(ein && aus), `${name} ${t.toFixed(2)}`);
    if (name === "atemzug" && (ein || aus)) assert.equal(z.aPhase, ein ? 1 : 0, `${name} ${t.toFixed(2)}: Beschriftung passt zur Luft`);
  }
});

test("Brustkorb am Modell: Rippen steigen vorn und bleiben hinten, die Zwerchfellkuppel sinkt, ihr Rand bleibt an den Rippen", () => {
  const wende = (z9, [x, y, z]) => [0, 4, 8].map((i) => z9[i] * x + z9[i + 1] * y + z9[i + 2] * z + z9[i + 3]);
  const [ruhe, voll, nurZwerch] = [{ aRippe: 0, aZwerch: 0 }, { aRippe: 1, aZwerch: 1 }, { aRippe: 0, aZwerch: 1 }];
  const nah = (a, b, m) => a.forEach((w, i) => assert.ok(Math.abs(w - b[i]) < 0.004, `${m}: ${a} statt ${b}`));
  for (const lage of [rippen, zwerchfell, lunge]) assert.deepEqual(wende(lage(ruhe), [0.1, 1.2, 0.05]).map((w) => w.toFixed(9)), ["0.100000000", "1.200000000", "0.050000000"]);
  const [brustbein, wirbel, kuppel, rand, spitze] = [[0, 1.3, 0.09], [0.02, 1.25, -0.05], [0.06, 1.26, 0.02], [0.02, 1.17, 0.098], [0.04, 1.43, -0.05]];
  const steigt = wende(rippen(voll), brustbein);
  assert.ok(steigt[1] - brustbein[1] > 0.01 && steigt[2] > brustbein[2], "das Brustbein geht nach oben und vorn");
  nah(wende(rippen(voll), wirbel), wirbel, "an der Wirbelsäule");
  const sinkt = kuppel[1] - wende(zwerchfell(nurZwerch), kuppel)[1];
  assert.ok(sinkt > 0.025 && sinkt < 0.04, `Kuppel sinkt ${sinkt} m`);
  nah(wende(zwerchfell(voll), rand), wende(rippen(voll), rand), "Rand des Zwerchfells vorn");
  nah(wende(lunge(nurZwerch), spitze), spitze, "Lungenspitze");
  const unten = [0.06, 1.24, 0.02];
  assert.ok(Math.abs(unten[1] - wende(lunge(nurZwerch), unten)[1] - sinkt) < 0.01, "die Lunge folgt der Kuppel");
});

test("Text: Fett wird in Teile zerlegt", () => {
  assert.deepEqual(fettTeile("a **b** c"), [["a ", false], ["b", true], [" c", false]]);
  assert.deepEqual(fettTeile("**Fehlt er**, x"), [["Fehlt er", true], [", x", false]]);
});

test("Laden: eingebettet in der Seite, sonst aus data/; Unbrauchbares fällt weg", async () => {
  const seite = { getElementById: (id) => (id === "daten-physiologie" ? { textContent: JSON.stringify(roh) } : null) };
  assert.equal((await ladeLektionen(seite, () => assert.fail("kein Abruf"))).length, 9);
  let adresse = null;
  const holen = async (a) => ((adresse = a), { ok: true, json: async () => roh });
  assert.equal((await ladeLektionen({ getElementById: () => null }, holen)).length, 9);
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
