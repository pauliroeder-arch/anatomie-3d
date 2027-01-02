// Acht Schriftgrößen für die ganze App (:root in index.html, Stufen wie die Textstile von iOS), sonst keine.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const lies = (pfad) => readFileSync(new URL(`../app/${pfad}`, import.meta.url), "utf8");

test("Schriftgrößen: acht Stufen, überall sonst nur über ihre Namen", () => {
  const html = lies("index.html");
  const stufen = [...html.split("@media")[0].matchAll(/--s-([a-z]+\d?): (\d+)px/g)].map(([, name, px]) => [name, Number(px)]);
  assert.deepEqual(stufen.map(([, px]) => px), [11, 13, 15, 17, 20, 22, 28, 34]);
  const namen = new Set(stufen.map(([name]) => name));
  const dateien = ["index.html", ...readdirSync(new URL("../app/js/", import.meta.url)).filter((d) => d.endsWith(".js")).map((d) => `js/${d}`)];
  for (const datei of dateien) {
    const text = lies(datei);
    const fremd = [...text.matchAll(/(?<![\w-])(?:font-size|font):[^;}\n]*?(?<![\w.-])\d+(?:\.\d+)?px(?=[\s/;},)])/g)].map(([x]) => x).filter((x) => !/^font:[^;]*\/\s*[\d.]+px$/.test(x));
    assert.deepEqual(fremd, [], `${datei}: feste Schriftgröße`);
    for (const [, name] of text.matchAll(/var\(--s-([a-z]+\d?)\)/g)) assert.ok(namen.has(name), `${datei}: ${name} gibt es nicht`);
  }
});
