import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { MODELL } from "../app/js/modell.js";

test("das hochgeladene Modell ist die Datei im Repo", async () => {
  const datei = await readFile(new URL(`../app/${MODELL.datei}`, import.meta.url));
  assert.equal(createHash("sha256").update(datei).digest("hex"), MODELL.sha256, "Modell neu hochladen (upload_asset) und app/js/modell.js anpassen");
  assert.match(MODELL.url, /^\/_blob\/[0-9a-f]{32}$/);
});
