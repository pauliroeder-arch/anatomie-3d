import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { falscheReihen, istZahl, zahlenGleich, zahlSchreibweisen } from "../app/js/zahlen.js";
import { baueNamen, pruefeName, schluessel } from "../app/js/pruefen.js";
import { baueBewertungskontext, bewerteAntwort } from "../app/js/bewertung.js";
import { baueTeile, baueVerzeichnis, erkenne } from "../app/js/puzzle.js";
import { baueIndex, suche } from "../app/js/suche.js";

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const rechts = strukturen.filter((s) => !s.id.endsWith("-l"));
const gleich = (text) => zahlenGleich(text).replace(/\s+/g, " ").trim();
const kontext = baueBewertungskontext(strukturen);
const bewerte = (id, feld, antwort) => bewerteAntwort({ antwort, feld, struktur: nachId.get(id), kontext });

test("zahlenGleich: Ziffern, Zahlwörter und Bereiche werden gleich, Segmente und Brüche bleiben", () => {
  for (const text of ["2–5", "2-5", "2 bis 5", "2. bis 5.", "II–V", "zwei bis fünf", "zweite bis fünfte", "2. (3.) bis 5."]) assert.equal(gleich(text), "ii iii iv v", text);
  assert.equal(gleich("Zwölfte Rippe"), "xii Rippe");
  assert.equal(gleich("zwoelfte Rippe"), "xii Rippe");
  assert.equal(gleich("Finger 2, 3 und 4"), "Finger ii , iii und iv");
  for (const text of ["C5", "Th12–L4", "V3", "obere 2/3 der Tibia", "60°", "eine Sehne", "zweiköpfig", "13 Rippen"]) assert.equal(gleich(text), text, text);
  assert.ok(istZahl("xii") && !istZahl("xiii") && !istZahl("5"));
});

test("falscheReihen und zahlSchreibweisen", () => {
  assert.deepEqual([...falscheReihen(["finger", "ii", "iii", "iv", "v"], new Set(["ii", "iii", "iv"]))], ["ii", "iii", "iv", "v"]);
  assert.equal(falscheReihen(["finger", "ii", "iii", "daumen", "i"], new Set(["ii", "iii"])).size, 0);
  assert.deepEqual(zahlSchreibweisen("fünfter Lendenwirbel"), ["lendenwirbel v", "5 lendenwirbel"]);
  assert.deepEqual(zahlSchreibweisen("Gracilis"), []);
});

test("Mündliche Prüfung: Finger- und Zehenzahlen gelten in jeder Schreibweise, falsche nie", () => {
  for (const zahl of ["II–V", "2–5", "2 bis 5", "zwei bis fünf", "2, 3, 4, 5"]) assert.equal(bewerte("flexor-digitorum-longus-r", "A", `Basen der Endphalangen ${zahl}`).sicher, true, zahl);
  for (const zahl of ["2–4", "3–5", "1–5", ""]) assert.equal(bewerte("flexor-digitorum-longus-r", "A", `Basen der Endphalangen ${zahl}`).sicher, false, zahl);
  assert.equal(bewerte("flexor-digitorum-longus-r", "A", "Basen der Mittelphalangen 2–5").sicher, false);
  assert.equal(bewerte("extensor-digitorum-brevis-r", "A", "Dorsalaponeurose der Zehen 2–5").fehlt[0].hinweis, "Zahlen stimmen nicht"); // Karte: II–IV
  assert.equal(bewerte("fibularis-tertius-r", "A", "Basis des fünften Os metatarsi").sicher, true);
  assert.equal(bewerte("fibularis-tertius-r", "A", "Basis des vierten Os metatarsi").sicher, false);
  assert.equal(bewerte("pectoralis-minor-r", "U", "dritte bis fünfte Rippe").sicher, true);
  assert.equal(bewerte("pectoralis-minor-r", "U", "zweite bis fünfte Rippe").sicher, false);
});

test("Mündliche Prüfung: Der eigene Kartentext ist immer eine sichere Antwort (Ursprung, Ansatz), auch als Satz", async () => {
  const { kernWerte } = await import("../app/js/quiz.js");
  for (const s of rechts.filter((x) => x.typ === "muskel")) {
    const werte = kernWerte(s.kern);
    for (const feld of ["U", "A"]) for (const vorn of ["", "der hat seinen "]) if (werte[feld]) assert.equal(bewerteAntwort({ antwort: vorn + werte[feld], feld, struktur: s, kontext }).sicher, true, `${s.latein} ${feld}: ${vorn}${werte[feld]}`);
  }
});

test("Namen mit Zahl: Quiz, Prüfung, Puzzle und Suche verstehen jede Schreibweise, eine andere Zahl gilt nie", () => {
  const namen = baueNamen(strukturen);
  const teile = baueTeile(strukturen);
  const verzeichnis = baueVerzeichnis(teile, strukturen);
  const index = baueIndex(strukturen);
  for (const [latein, formen, falsch] of [
    ["Vertebra lumbalis V", ["fünfter Lendenwirbel", "Lendenwirbel 5", "Vertebra lumbalis 5", "Vertebra lumbalis fünf"], ["vierter Lendenwirbel", "siebter Lendenwirbel"]],
    ["Os metacarpi II", ["Os metacarpi 2", "zweites Os metacarpi", "Os metacarpi zwei"], ["Os metacarpi 3"]],
  ]) {
    const s = strukturen.find((x) => x.latein === latein);
    assert.ok(s, latein);
    const teil = teile.find((t) => t.ids.includes(s.id));
    for (const text of formen) {
      assert.equal(pruefeName(text, schluessel(s), namen), true, `Quiz: ${text}`);
      assert.equal(bewerteAntwort({ antwort: text, feld: "name", struktur: s, kontext }).sicher, true, `Prüfung: ${text}`);
      assert.ok(erkenne(text, verzeichnis).teile.some((t) => t.teil === teil), `Puzzle: ${text}`);
      assert.equal(suche(index, text)[0]?.latein, s.latein, `Suche: ${text}`);
    }
    for (const text of falsch) {
      assert.equal(pruefeName(text, schluessel(s), namen), false, `Quiz: ${text}`);
      assert.equal(bewerteAntwort({ antwort: text, feld: "name", struktur: s, kontext }).sicher, false, `Prüfung: ${text}`);
    }
  }
  assert.ok(!erkenne("dritter Halswirbel", verzeichnis).teile.some((t) => t.teil.name === "Atlas"));
  assert.ok(erkenne("erster Halswirbel", verzeichnis).teile.some((t) => t.teil.name === "Atlas"));
});
