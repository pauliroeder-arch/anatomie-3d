import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { achseVon, achsSchritt, bewerteEbeneAchse, leseEbeneAchse } from "../app/js/achsen.js";
import { ebeneVon, normalisiereBewegungen } from "../app/js/bewegung.js";

const alle = normalisiereBewegungen(JSON.parse(readFileSync(new URL("../app/data/bewegungen.json", import.meta.url))));
const b = (id) => alle.find((x) => x.id === id);
const lies = (text) => { const { ebene, achse } = leseEbeneAchse(text); return `${ebene ?? "-"}/${achse ?? "-"}`; };

test("Achse: senkrecht auf der Ebene, je Grundrichtung ein Name", () => {
  assert.equal(achseVon(b("knie-flexion")).name, "Transversalachse");
  assert.equal(achseVon(b("huefte-abduktion")).name, "Sagittalachse");
  assert.equal(achseVon(b("schulter-innenrotation")).name, "Longitudinalachse");
  assert.equal(achseVon(b("handgelenk-radialabduktion")).name, "Sagittalachse");
  assert.equal(achseVon(b("osg-plantarflexion")).name, "Transversalachse");
  for (const x of alle) if (achseVon(x)) assert.deepEqual(achseVon(x).normale, ebeneVon(x).normale);
});

test("Keine Achse, wo keine der drei Hauptachsen belegt ist", () => {
  for (const id of ["usg-supination", "usg-eversion", "schultergurtel-elevation", "daumen-opposition", "finger-mcp-flexion", "zehe1-mtp-flexion", "ws-flexion"]) assert.equal(achseVon(b(id)), null, id);
});

test("Lesen: dieselben Wörter, anders verteilt", () => {
  assert.equal(lies("in der sagittalen Ebene um die transversale Achse"), "sagittal/transversal");
  assert.equal(lies("in der transversalen Ebene um die sagittale Achse"), "transversal/sagittal");
  assert.equal(lies("Sagittalebene, Transversalachse"), "sagittal/transversal");
  assert.equal(lies("um die Querachse in der Sagittalebene"), "sagittal/transversal");
  assert.equal(lies("Ebene sagittal Achse transversal"), "sagittal/transversal");
  assert.equal(lies("Die Achse ist transversal, die Ebene ist sagittal."), "sagittal/transversal");
});

test("Lesen: andere Namen derselben Achse, Tippfehler", () => {
  assert.equal(lies("Frontalebene, Pfeilachse"), "frontal/sagittal");
  assert.equal(lies("Frontalebene, sagittotransversale Achse"), "frontal/sagittal");
  assert.equal(lies("Sagittalebene, frontotransversale Achse"), "sagittal/transversal");
  assert.equal(lies("Transversalebene, frontosagittale Achse"), "transversal/longitudinal");
  assert.equal(lies("Horizontalebene, Längsachse"), "transversal/longitudinal");
  assert.equal(lies("Koronarebene um die dorsopalmare Achse"), "frontal/sagittal");
  assert.equal(lies("Sagittalebene, Links-Rechts-Achse"), "sagittal/transversal");
  assert.equal(lies("Sagitalebene, Transversallachse"), "sagittal/transversal");
  assert.equal(lies("transversale Ebene, Longitudialachse"), "transversal/longitudinal");
});

test("Lesen: ohne „Ebene“ und „Achse“ zählt die Reihenfolge der Frage", () => {
  assert.equal(lies("sagittal, transversal"), "sagittal/transversal");
  assert.equal(lies("frontal und sagittal"), "frontal/sagittal");
  assert.equal(lies("Sagittalebene und transversal"), "sagittal/transversal");
  assert.equal(lies("sagittal"), "-/-", "eines allein ist offen");
});

test("Lesen: Aufzählen zählt nicht, Verneintes und Zurückgenommenes auch nicht", () => {
  assert.equal(lies("Sagittalebene, Frontalebene, Transversalachse"), "-/transversal");
  assert.equal(lies("Frontalebene, nein, Sagittalebene, Transversalachse"), "sagittal/transversal");
  assert.equal(lies("nicht Frontalebene, sondern Sagittalebene"), "sagittal/-");
  assert.equal(lies("Sagittalebene, Querachse, also Transversalachse"), "sagittal/transversal", "zweimal dieselbe ist eine");
  assert.equal(lies(""), "-/-");
  assert.equal(lies("weiß ich nicht"), "-/-");
});

test("Lesen: Beim Nachhaken gilt, was zuletzt gesagt wurde", () => {
  assert.equal(lies("Sagittalebene, Längsachse | Transversalachse"), "sagittal/transversal");
  assert.equal(lies("Sagittalebene | die Querachse"), "sagittal/transversal");
  assert.equal(lies("Sagittalebene | transversal"), "sagittal/transversal", "das Fehlende, auch ohne „Achse“");
  assert.equal(lies("Transversalachse | sagittal"), "sagittal/transversal");
});

test("Schritt: Frage, Lösung, Rückfrage nach dem, was fehlt", () => {
  const s = achsSchritt(b("knie-flexion"));
  assert.equal(s.frage, "In welcher Ebene läuft die Flexion im Kniegelenk ab, und um welche Achse?");
  assert.deepEqual(s.erwartet.map((e) => e.name), ["Sagittalebene", "Transversalachse"]);
  const voll = bewerteEbeneAchse({ antwort: "Sagittalebene um die Transversalachse", erwartet: s.erwartet });
  assert.equal(voll.sicher, true);
  const halb = bewerteEbeneAchse({ antwort: "Sagittalebene um die Sagittalachse", erwartet: s.erwartet });
  assert.equal(halb.sicher, false);
  assert.deepEqual(halb.getroffen.map((x) => x.begriff), ["Sagittalebene"]);
  assert.deepEqual(halb.fehlt.map((x) => x.begriff), ["Transversalachse"]);
  assert.equal(halb.anteil, 0.5);
  assert.equal(achsSchritt(b("usg-supination")), null);
  assert.match(achsSchritt(b("knie-innenrotation")).notiz, /Längsachse/);
  assert.equal(s.notiz, undefined);
});
