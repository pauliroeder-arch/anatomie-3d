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
