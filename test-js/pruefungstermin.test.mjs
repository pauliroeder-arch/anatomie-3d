// Prüfungstermin: Tagesportion, letzte Tage, Stoff, Speicher und Zusammenführen.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  heuteKanon, heuteLeer, imStoff, naechsterSchritt, normalisiereHeute, portion, setzePruefung, terminVon, vereinigeHeute, wackligste, zaehleNeues,
} from "../app/js/heute.js";
import { tagVon } from "../app/js/leitner.js";
import { erstelleFortschritt } from "../app/js/fortschritt.js";
import { liesSicherung, baueSicherung } from "../app/js/sicherung.js";

const TAG = 86_400_000;
const MS = new Date(2026, 11, 15, 12).getTime();
const HEUTE = tagVon(MS);
const mit = (tage, mehr = {}) => setzePruefung(heuteLeer(), { tag: HEUTE + tage, ...mehr }, MS);

test("Portion: Neues verteilt sich auf die Tage bis drei Tage vor der Prüfung; ohne Termin nichts", () => {
  assert.equal(portion(heuteLeer(), HEUTE, { neu: 100, faellig: 5 }), null);
  const p = portion(mit(41), HEUTE, { neu: 220, faellig: 12 });
  assert.deepEqual([p.tage, p.phase, p.neuJeTag, p.neuHeute], [41, "lernen", 6, 6]);
  assert.equal(p.text, "Noch 41 Tage · heute 12 Wiederholungen, 6 neue");
  assert.equal(portion(mit(41), HEUTE, { neu: 220, faellig: 1 }).text, "Noch 41 Tage · heute 1 Wiederholung, 6 neue");
  assert.equal(portion(mit(41), HEUTE, { neu: 0, faellig: 0 }).text, "Noch 41 Tage · die Portion für heute ist geschafft");
});

test("Portion: heute neu Gelerntes zählt mit, die Zahl wächst dabei nicht nach; morgen zählt neu", () => {
  let h = mit(13); // zehn Lerntage
  assert.equal(portion(h, HEUTE, { neu: 50, faellig: 0 }).neuHeute, 5);
  for (let i = 0; i < 3; i++) h = zaehleNeues(h, MS);
  assert.equal(portion(h, HEUTE, { neu: 47, faellig: 0 }).neuHeute, 2);
  for (let i = 0; i < 4; i++) h = zaehleNeues(h, MS);
  assert.equal(portion(h, HEUTE, { neu: 43, faellig: 0 }).neuHeute, 0);
  assert.equal(portion(h, HEUTE + 1, { neu: 43, faellig: 0 }).neuHeute, 5);
  assert.equal(portion(h, HEUTE + 5, { neu: 43, faellig: 0 }).neuHeute, 9, "Verpasstes verteilt sich auf die restlichen Tage");
});

test("Portion: letzte drei Tage nur wiederholen, Prüfungstag und danach", () => {
  assert.equal(portion(mit(4), HEUTE, { neu: 9, faellig: 0 }).neuHeute, 9);
  const p = portion(mit(3), HEUTE, { neu: 9, faellig: 2 });
  assert.deepEqual([p.phase, p.neuHeute, p.text], ["festigen", 0, "Noch 3 Tage · jetzt nur noch wiederholen"]);
  assert.equal(portion(mit(1), HEUTE, { neu: 9, faellig: 0 }).text, "Morgen ist deine Prüfung · jetzt nur noch wiederholen");
  assert.equal(portion(mit(0), HEUTE, { neu: 9, faellig: 0 }).text, "Heute ist deine Prüfung. Viel Erfolg!");
  assert.equal(portion(mit(1), HEUTE + 2, { neu: 9, faellig: 0 }), null);
  assert.equal(terminVon(mit(1), HEUTE + 2), null);
});

test("Nächster Schritt: ist nichts fällig, frischt er kurz vor der Prüfung die wackligsten Karten auf", () => {
  const s = naechsterSchritt({ faellig: 0, neu: 0, auffrischen: 30, hatDaten: true, erreicht: false });
  assert.deepEqual([s.art, s.text], ["auffrischen", "Auffrischen · 10 Fragen"]);
  assert.equal(naechsterSchritt({ faellig: 2, neu: 0, auffrischen: 30, hatDaten: true, erreicht: false }).art, "faellig");
  assert.equal(naechsterSchritt({ faellig: 0, neu: 0, auffrischen: 1, hatDaten: true, erreicht: true }).noch.text, "Noch 1 Frage");
  const k = { a: { fach: 3, faellig: 9 }, b: { fach: 1, faellig: 9 }, c: { fach: 1, faellig: 5 } };
  assert.deepEqual(wackligste(["a", "b", "neu", "c"], (x) => k[x] ?? null, 2), ["c", "b"]);
});

test("Stoff: Region und „nur aus dem Skript“; Strukturen ohne Gruppe gehören immer dazu", () => {
  const arm = mit(10, { stoff: ["obere"] }).pruefung;
  assert.equal(imStoff(arm, { im_skript: true }, "obere"), true);
  assert.equal(imStoff(arm, { im_skript: true }, "untere"), false);
  assert.equal(imStoff(arm, {}, null), true);
  assert.equal(imStoff(arm, { im_skript: false }, "obere"), false);
  assert.equal(imStoff(mit(10, { skript: false }).pruefung, { im_skript: false }, "kopf"), true);
  assert.deepEqual(mit(10, { stoff: ["kopf", "obere", "untere", "rumpf"] }).pruefung.stoff, [], "alle vier = alles");
});

test("Termin: Vergangenes wird nicht angenommen, Löschen gewinnt beim Zusammenführen, Unbrauchbares fällt weg", () => {
  assert.equal(mit(-1).pruefung, undefined);
  assert.equal(setzePruefung(heuteLeer(), null, MS).pruefung, undefined);
  const gesetzt = mit(20);
  const geloescht = setzePruefung(gesetzt, null, MS + 5);
  assert.equal(terminVon(geloescht, HEUTE), null);
  assert.equal(terminVon(vereinigeHeute(gesetzt, geloescht), HEUTE), null);
  assert.equal(terminVon(vereinigeHeute(geloescht, gesetzt), HEUTE), null);
  assert.equal(heuteKanon(vereinigeHeute(gesetzt, heuteLeer())), heuteKanon(gesetzt));
  assert.deepEqual(vereinigeHeute(zaehleNeues(zaehleNeues(gesetzt, MS), MS), zaehleNeues(gesetzt, MS)).neu, { tag: HEUTE, n: 2 });
  assert.equal(normalisiereHeute({ pruefung: { tag: "morgen", z: 5 }, neu: { tag: 3, n: -1 } }).pruefung, undefined);
  assert.deepEqual(normalisiereHeute(JSON.parse(JSON.stringify(gesetzt))), gesetzt);
});

test("Fortschritt: neu zählt nur mit Termin, je Struktur einmal und nur für Fragen der Abfrage", async () => {
  const f = erstelleFortschritt({ seite: null, speicher: { getItem: () => null, setItem() {} }, uhr: () => MS });
  await f.bereit;
  f.bewerte("muskel:A", "gut");
  assert.equal(f.heute().neu, undefined, "ohne Termin bleibt der Speicher, wie er war");
  f.setzePruefung({ tag: HEUTE + 20 });
  f.bewerte("muskel:A", "gut");
  f.bewerte("muskel:B", "nochmal");
  f.merke("muskel:B");
  f.merke("nerv:C");
  f.bewerte("nerv:C", "gut");
  f.bewerte("fall:x", "gut");
  assert.deepEqual(f.heute().neu, { tag: HEUTE, n: 2 });
});

test("Sicherung nimmt Termin und Zähler mit", () => {
  const heute = { ...zaehleNeues(mit(20, { stoff: ["untere"] }), MS), log: { [HEUTE]: { a: 1, z: 10 } } };
  const datei = baueSicherung({ geschafft: ["muskel:A"], karten: {}, heute }, MS);
  const gelesen = liesSicherung(typeof datei === "string" ? datei : JSON.stringify(datei), MS + TAG);
  assert.equal(gelesen.ok, true);
  assert.deepEqual(gelesen.stand.heute.pruefung, heute.pruefung);
  assert.deepEqual(gelesen.stand.heute.neu, heute.neu);
});

test("Portion mit Lernauswahl: Das Tempo richtet sich nach dem ganzen Prüfungsstoff, heute kommt nur, was in der Auswahl liegt", () => {
  const TAG0 = 20000;
  const h = { ...heuteLeer(), pruefung: { tag: TAG0 + 13, stoff: [], skript: true, z: 1 } }; // 10 Lerntage vor den Puffertagen
  assert.equal(portion(h, TAG0, { neu: 100, faellig: 0, neuDa: 40 }).neuJeTag, 10);
  assert.equal(portion(h, TAG0, { neu: 100, faellig: 0, neuDa: 40 }).neuHeute, 10);
  assert.equal(portion(h, TAG0, { neu: 100, faellig: 0, neuDa: 3 }).neuHeute, 3);
  assert.match(portion(h, TAG0, { neu: 100, faellig: 0, neuDa: 0 }).text, /in deiner Auswahl ist nichts Neues mehr/);
  assert.match(portion(h, TAG0, { neu: 0, faellig: 0 }).text, /die Portion für heute ist geschafft/);
});
