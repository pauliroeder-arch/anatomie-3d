import { test } from "node:test";
import assert from "node:assert/strict";
import { normalisiereOrgane, organGewebe, ORGAN_SYSTEME } from "../app/js/organe.js";
import { baueIndex, suche } from "../app/js/suche.js";
import { karteModell } from "../app/js/karte.js";
import { sichtbarVon } from "../app/js/isolieren.js";
import { abfragbar } from "../app/js/quiz.js";

const ORGANE = [
  { id: "cor", typ: "organ", latein: "Cor", deutsch: "Herz", system: "Brustraum", karte: ["**Lage:** Mediastinum", "**Skeletotopie:** 2.–5. Rippe", "**Nachbarn:** Lunge", "**Funktion:** Pumpe"], mehr: ["Mehr zum Herz"], hinweis: "Hinweis", quellen: ["x"], suchbegriffe: ["Herzmuskel"] },
  { id: "ren-r", typ: "organ", latein: "Ren", deutsch: "Niere", seite: "rechts", system: "Harnorgane", karte: ["**Lage:** Retroperitoneum"], quellen: [], suchbegriffe: ["Nierchen"] },
  { id: "ren-l", typ: "organ", latein: "Ren", deutsch: "Niere", seite: "links", system: "Harnorgane", karte: [], quellen: [], suchbegriffe: [] },
];

test("normalisiereOrgane: Ebene und Kartenzeilen; andere Typen bleiben unverändert", () => {
  const muskel = { id: "m", typ: "muskel", ebene: "muskeln", latein: "M. x", kern: ["a"] };
  const [cor, , , m] = normalisiereOrgane([...ORGANE, muskel]);
  assert.equal(cor.ebene, "organe");
  assert.deepEqual(cor.kern, cor.karte);
  assert.equal(m, muskel);
  assert.equal(normalisiereOrgane([{ ...ORGANE[0], ebene: "x", kern: ["k"] }])[0].ebene, "x");
});

test("organGewebe: je System ein Schlüssel, Unbekanntes bekommt den Grundton", () => {
  assert.deepEqual(ORGAN_SYSTEME.map((s) => organGewebe(s)), [
    "organ-brustraum", "organ-oberbauch", "organ-darm", "organ-harnorgane", "organ-becken",
    "organ-gehirn", "organ-auge", "organ-zunge", "organ-speicheldrüsen", "organ-kehlkopf", "organ-rachen", "organ-schilddrüse",
    "organ-rückenmark", "organ-spinalnerven",
  ]);
  assert.equal(organGewebe("Nebenniere"), "organ");
  assert.equal(organGewebe(undefined), "organ");
});

test("Suche findet Organe über Latein, Deutsch und Suchbegriffe; Seite nur bei gleichem Namen", () => {
  const index = baueIndex(normalisiereOrgane(ORGANE));
  for (const q of ["cor", "Herz", "Herzmuskel"]) assert.equal(suche(index, q)[0].id, "cor", q);
  assert.equal(suche(index, "Herz")[0].ebene, "organe");
  const nieren = suche(index, "Niere");
  assert.deepEqual(nieren.map((t) => [t.id, t.seite]), [["ren-r", "rechts"], ["ren-l", "links"]]);
  assert.equal(suche(index, "Herz")[0].seite, undefined, "unpaariges Organ ohne Seite");
});

test("Karte: Latein zuerst, Deutsch, Kernzeilen, mehr, Hinweis; Isolieren zeigt das Organ selbst", () => {
  const [cor] = normalisiereOrgane(ORGANE);
  const karte = karteModell(cor, new Map([[cor.id, cor]]));
  assert.equal(karte.titel, "Cor");
  assert.equal(karte.untertitel, "Herz");
  assert.equal(karte.kern.length, 3);
  assert.equal(karte.mehr.length, 2, "vierte Zeile und `mehr`");
  assert.equal(karte.hinweis, "Hinweis");
  assert.deepEqual(sichtbarVon(cor), ["cor"]);
});

test("Quiz fragt Organe nicht ab", () => {
  assert.equal(abfragbar(ORGANE[0]), false);
});

test("organGewebe: durchsichtige Organe (Pleura) bekommen das durchscheinende Gewebe", () => {
  assert.equal(organGewebe("Brustraum", true), "organ-durchsichtig");
  assert.equal(organGewebe("Brustraum", false), "organ-brustraum");
});
