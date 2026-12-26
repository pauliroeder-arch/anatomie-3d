import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { wortfugen } from "../app/js/wortfugen.js";

test("Wortfugen: lange Namen teilen sich an den Wortteilen", () => {
  assert.deepEqual(wortfugen("sternocleidomastoideus"), ["sterno", "cleido", "mastoideus"]);
  assert.deepEqual(wortfugen("metacarpophalangeales)"), ["meta", "carpo", "phalangeales)"]);
  assert.deepEqual(wortfugen("semimembranosus"), ["semi", "membranosus"]);
  assert.deepEqual(wortfugen("Protuberantia"), ["Protuberantia"]);
});

test("Wortfugen: Kein Name geht dabei verloren, und fast jedes sehr lange Wort hat eine Fuge", async () => {
  const { strukturen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  const woerter = new Set(strukturen.flatMap((s) => s.latein.split(/ +/)).filter((w) => w.length > 12));
  assert.ok(woerter.size > 80);
  for (const w of woerter) assert.equal(wortfugen(w).join(""), w);
  assert.deepEqual([...woerter].filter((w) => w.length > 14 && wortfugen(w).length === 1), []);
});
