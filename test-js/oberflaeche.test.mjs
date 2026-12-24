import { test } from "node:test";
import assert from "node:assert/strict";
import { ladeText } from "../app/js/oberflaeche.js";

test("Ladetext ohne Fortschritt nennt keine Megabytes", () => {
  assert.equal(ladeText(0, 0), "Modell wird geladen …");
});

test("Ladetext mit Fortschritt", () => {
  assert.equal(ladeText(1.2e6, 0), "Modell wird geladen … 1,2 MB");
  assert.equal(ladeText(1.2e6, 2.7e6), "Modell wird geladen … 1,2 von 2,7 MB");
  assert.equal(ladeText(0, 2.7e6), "Modell wird geladen … 0,0 von 2,7 MB");
});

/** Kleines Ersatz-Dokument für SVG-Symbole: zählt Kinder nach Tag. */
function ersatzDokument() {
  const knoten = (tag) => ({
    tag, attribute: {}, kinder: [],
    setAttribute(name, wert) { this.attribute[name] = wert; },
    append(...neu) { this.kinder.push(...neu); },
  });
  return { createElementNS: (_, tag) => knoten(tag), createElement: (tag) => knoten(tag) };
}

test("Ebenen-Namen: Bänder heißen Bänder", async () => {
  const { EBENEN, EBENEN_NAMEN } = await import("../app/js/oberflaeche.js");
  assert.ok(EBENEN.includes("baender"));
  assert.equal(EBENEN_NAMEN.baender, "Bänder");
});

test("Ebenen-Symbol der Bänder: zwei parallele schräge Striche", async () => {
  const { ebenenSymbol } = await import("../app/js/oberflaeche.js");
  const symbol = ebenenSymbol(ersatzDokument(), "baender");
  assert.equal(symbol.attribute["data-ebene"], "baender");
  assert.equal(symbol.kinder.filter((k) => k.tag === "path").length, 2);
});

test("Ebenen: Knochen, Bänder, Nerven, Muskeln, Organe; Symbol der Nerven verzweigt sich", async () => {
  const { EBENEN, EBENEN_NAMEN, ebenenSymbol } = await import("../app/js/oberflaeche.js");
  assert.deepEqual(EBENEN, ["knochen", "baender", "nerven", "muskeln", "organe"]);
  assert.equal(EBENEN_NAMEN.nerven, "Nerven");
  const symbol = ebenenSymbol(ersatzDokument(), "nerven");
  assert.equal(symbol.attribute["data-ebene"], "nerven");
  assert.ok(symbol.kinder.filter((k) => k.tag === "path").length >= 2, "eine Linie mit Abzweig");
});

test("Ebene Organe: Name, Schalter und Symbol", async () => {
  const { EBENEN, EBENEN_NAMEN, ebenenSymbol } = await import("../app/js/oberflaeche.js");
  assert.ok(EBENEN.includes("organe"));
  assert.equal(EBENEN_NAMEN.organe, "Organe");
  const symbol = ebenenSymbol(ersatzDokument(), "organe");
  assert.equal(symbol.attribute["data-ebene"], "organe");
  assert.ok(symbol.kinder.some((k) => k.tag === "path"), "gefüllte Bohne");
});
