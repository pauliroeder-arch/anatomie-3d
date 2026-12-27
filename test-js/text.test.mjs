import { test } from "node:test";
import assert from "node:assert/strict";
import { gleichesWort, lagewort, normalisiere } from "../app/js/text.js";

test("normalisiere: klein, Umlaute, ß, Akzente, Satzzeichen, Leerraum", () => {
  assert.equal(normalisiere("  Sitzbeinhöcker "), "sitzbeinhoecker");
  assert.equal(normalisiere("Os  naviculare-Tuberositas"), "os naviculare tuberositas");
  assert.equal(normalisiere("Fußwurzel ÄÖÜ"), "fusswurzel aeoeue");
  assert.equal(normalisiere("Malléolus, lateralis."), "malleolus lateralis");
  assert.equal(normalisiere(""), "");
  assert.equal(normalisiere(undefined), "");
});

test("lagewort: deutsch gebeugt und lateinisch sächlich meinen dasselbe Wort, anderes bleibt", () => {
  for (const w of ["medialer", "mediales", "mediale", "medialen", "medialis"]) assert.equal(lagewort(w), "medialis", w);
  assert.equal(lagewort("lateraler"), "lateralis");
  assert.equal(lagewort("anteriorer"), "anterior");
  assert.equal(lagewort("superioren"), "superior");
  for (const w of ["medianus", "medial", "anterior", "collaterale", "inferius", "meniskus"]) assert.equal(lagewort(w), w);
});

test("gleichesWort: andere Schreibweise oder Beugung ja, ein anderes Fachwort nein", () => {
  for (const [a, b] of [["meniskus", "meniscus"], ["adduktor", "adductor"], ["interossei", "interosseus"], ["rippe", "rippen"], ["elle", "ellen"], ["tuberositas", "tuberositatis"], ["subacromialis", "subakromiales"]]) assert.ok(gleichesWort(a, b), `${a}/${b}`);
  for (const [a, b] of [["karpaltunnel", "tarsaltunnel"], ["internus", "externus"], ["abductor", "adductor"], ["anterior", "inferior"], ["metatarsi", "metacarpi"], ["medialis", "radialis"], ["labium", "labrum"], ["nasenbein", "hakenbein"], ["hand", "wand"]]) assert.ok(!gleichesWort(a, b), `${a}/${b}`);
});
