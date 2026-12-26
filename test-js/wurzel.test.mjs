// „Knochen einsetzen“: Hinweise zur Lage und Ablauf einer Runde.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { WURZELN, erstelleRunde, frageNach, hinweis, merksprueche, zuSehen } from "../app/js/wurzel.js";

const { strukturen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const zahlen = () => { let x = 7; return () => (x = (x * 16807) % 2147483647) / 2147483647; };

test("Alle acht Hand- und sieben Fußwurzelknochen gibt es im Modell, gefragt wird mit dem richtigen Artikel", () => {
  assert.equal(WURZELN.hand.knochen.length, 8);
  assert.equal(WURZELN.fuss.knochen.length, 7);
  for (const w of Object.values(WURZELN)) for (const id of [...w.knochen.map((k) => k.id), ...w.dazu]) assert.equal(nachId.get(id)?.typ, "knochen", id);
  assert.equal(frageNach(nachId.get("os-lunatum-r")).join(""), "Wo sitzt das Os lunatum?");
  assert.equal(frageNach(nachId.get("talus-r")).join(""), "Wo sitzt der Talus?");
  assert.equal(zuSehen("hand", strukturen).length, 29);
  assert.ok(zuSehen("fuss", strukturen).includes("phalanx-distalis-1-r") && !zuSehen("fuss", strukturen).includes("tibia-r") && zuSehen("fuss", strukturen).every((id) => id.endsWith("-r")));
});

test("Hinweise: erst die Reihe, dann die Seite; Nachbarn hintereinander eigens; nie der Name des Angetippten", () => {
  const h = (a, b) => hinweis("hand", `os-${a}-r`, `os-${b}-r`);
  assert.equal(h("lunatum", "capitatum"), "Weiter zum Unterarm.");
  assert.equal(h("hamatum", "triquetrum"), "Weiter zu den Fingern.");
  assert.equal(h("scaphoideum", "lunatum"), "Die Reihe stimmt. Weiter zum Daumen.");
  assert.equal(h("hamatum", "trapezium"), "Die Reihe stimmt. Weiter zum kleinen Finger.");
  assert.equal(h("pisiforme", "triquetrum"), "Fast. Davor, zur Handfläche hin.");
  assert.equal(h("triquetrum", "pisiforme"), "Fast. Dahinter, zum Handrücken hin.");
  const f = (a, b) => hinweis("fuss", a, b);
  assert.equal(f("talus-r", "calcaneus-r"), "Fast. Eins höher.");
  assert.equal(f("os-naviculare-r", "talus-r"), "Weiter zu den Zehen.");
  assert.equal(f("os-cuboideum-r", "os-cuneiforme-laterale-r"), "Weiter nach außen.");
  assert.equal(f("os-cuneiforme-mediale-r", "os-cuboideum-r"), "Weiter nach innen.");
  assert.equal(f("calcaneus-r", "os-cuboideum-r"), "Weiter zur Ferse.");
  assert.match(f("talus-r", "tibia-r"), /nicht die Fußwurzel/);
  for (const [teil, w] of Object.entries(WURZELN))
    for (const a of w.knochen) for (const b of w.knochen) if (a !== b) assert.ok(!hinweis(teil, a.id, b.id).includes(nachId.get(b.id).latein.split(" ").at(-1)));
});

test("Runde: Gewusstes sitzt, Verpatztes kommt am Ende genau einmal wieder", () => {
  const r = erstelleRunde("hand", { zufall: zahlen() });
  assert.deepEqual(r.stand(), { nr: 1, von: 8, gesamt: 8, gewusst: 8 });
  const erster = r.frage();
  const falsch = WURZELN.hand.knochen.map((k) => k.id).filter((id) => id !== erster);
  assert.equal(r.tippe("radius-r").art, "hinweis");
  assert.equal(r.tippe(falsch[0]).art, "hinweis");
  assert.deepEqual(r.tippe(falsch[1]), { art: "geloest", id: erster, erstes: true, gewusst: false }, "der Radius war kein Versuch");
  assert.ok(!r.blass().includes(erster));
  assert.deepEqual(r.tippe(erster), { art: "hinweis", id: erster, text: "Der sitzt schon richtig." });
  assert.deepEqual(r.stand(), { nr: 2, von: 9, gesamt: 8, gewusst: 7 });
  for (let i = 0; i < 7; i++) assert.deepEqual(r.tippe(r.frage()).gewusst, true);
  assert.equal(r.frage(), erster);
  assert.equal(r.nochmal(), true);
  assert.deepEqual(r.blass(), [erster], "zum zweiten Mal gefragt ist er wieder blass");
  assert.equal(r.stand().nr, 9);
  assert.equal(r.loese().erstes, false);
  assert.equal(r.frage(), null);
  assert.equal(r.tippe(erster).art, "leer");
  assert.deepEqual(r.verpatzt(), [erster]);
});

test("Nach einem Fehltipp richtig: sitzt, gilt aber nicht als auf Anhieb gewusst", () => {
  const r = erstelleRunde("fuss", { zufall: zahlen() });
  const [a, b] = [r.frage(), WURZELN.fuss.knochen.map((k) => k.id)];
  r.tippe(b.find((id) => id !== a));
  assert.deepEqual(r.tippe(a), { art: "da", id: a, erstes: true, gewusst: false });
  assert.equal(r.stand().gewusst, 6);
});

test("Merksprüche kommen wörtlich von den Karten der Hand, der Fuß hat keine", () => {
  assert.deepEqual(merksprueche("hand", nachId).map((z) => z.replace(/\*\*/g, "")), [
    "Proximale Reihe: „Ein Kahn, der fuhr im Mondenschein im Dreieck um das Erbsenbein.“",
    "Distale Reihe: „Vieleck groß, Vieleck klein, der Kopf der muss am Haken sein.“",
  ]);
  assert.deepEqual(merksprueche("fuss", nachId), []);
});
