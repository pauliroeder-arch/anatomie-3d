// Sechs Abstände für die ganze App (:root in index.html, 4er-Raster), sonst keine. Dazu ein einziger Rand zum Bildschirm.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const lies = (pfad) => readFileSync(new URL(`../app/${pfad}`, import.meta.url), "utf8");
const dateien = ["index.html", ...readdirSync(new URL("../app/js/", import.meta.url)).filter((d) => d.endsWith(".js")).map((d) => `js/${d}`)];
const ohneKommentar = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "");

// Kein Abstand, sondern Maß: Platz für ein Symbol oder einen Knopf, halbe Größe eines Zeichens (Mitte), Griff am kleinen Handy
const MASSE = new Map([
  ["index.html", ["44px", "-19px", "30px", "82px", "-4px", "39px", "-3px", "-36px", "52px"]],
  ["js/engstellen.js", ["-22px"]],
  ["js/physiologie.js", ["-4px", "30px"]],
  ["js/puzzleblatt.js", ["56px"]],
]);

test("Abstände: sechs Stufen im 4er-Raster, überall sonst nur über ihre Namen", () => {
  const wurzel = lies("index.html").split("@media")[0];
  const stufen = [...wurzel.matchAll(/--a(\d): (\d+)px/g)].map(([, name, px]) => [Number(name), Number(px)]);
  assert.deepEqual(stufen, [[1, 4], [2, 8], [3, 12], [4, 16], [6, 24], [8, 32]], "--a1 … --a8: Name mal vier");
  const namen = new Set(stufen.map(([name]) => String(name)));
  for (const datei of dateien) {
    const text = ohneKommentar(lies(datei)), erlaubt = new Set(["1px", "2px", "-1px", "-2px", ...(MASSE.get(datei) ?? [])]);
    const fremd = [];
    for (const [alles, , wert] of text.matchAll(/(?<![\w-])((?:row-|column-)?gap|(?:padding|margin)(?:-(?:top|right|bottom|left|inline|block))?)\s*:\s*([^;{}`"]+)/g)) {
      let fest = wert;
      while (/\([^()]*\)/.test(fest)) fest = fest.replace(/[\w-]*\([^()]*\)/g, ""); // env(), max(), calc(): eigene Rechnung mit dem Bildschirmrand
      for (const [zahl] of fest.matchAll(/-?[\d.]+(?:px|rem)\b/g)) if (!erlaubt.has(zahl)) fremd.push(alles.trim());
    }
    assert.deepEqual(fremd, [], `${datei}: fester Abstand`);
    for (const [, name] of text.matchAll(/var\(--a(\d)\)/g)) assert.ok(namen.has(name), `${datei}: --a${name} gibt es nicht`);
  }
});

test("Rand zum Bildschirm: Leiste, Knöpfe und Blätter stehen auf einer Linie", () => {
  for (const datei of dateien) {
    const text = ohneKommentar(lies(datei));
    assert.deepEqual([...text.matchAll(/(?:left|right): (?:[6-9]|1\d)px; (?:left|right): (?:[6-9]|1\d)px/g)].map(([x]) => x), [], `${datei}: fester Seitenrand statt var(--saum)`);
  }
});
