import { test } from "node:test";
import assert from "node:assert/strict";
import { ladeAnteil } from "../app/js/start.js";

test("ladeAnteil: Anteil 0…1, ohne Gesamtgröße null", () => {
  assert.equal(ladeAnteil(0, 0), null);
  assert.equal(ladeAnteil(5, 0), null);
  assert.equal(ladeAnteil(1, 4), 0.25);
  assert.equal(ladeAnteil(9, 4), 1);
  assert.equal(ladeAnteil(-1, 4), 0);
});
