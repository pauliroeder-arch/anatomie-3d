import { test } from "node:test";
import assert from "node:assert/strict";
import { normalisiere } from "../app/js/text.js";

test("normalisiere: klein, Umlaute, ß, Akzente, Satzzeichen, Leerraum", () => {
  assert.equal(normalisiere("  Sitzbeinhöcker "), "sitzbeinhoecker");
  assert.equal(normalisiere("Os  naviculare-Tuberositas"), "os naviculare tuberositas");
  assert.equal(normalisiere("Fußwurzel ÄÖÜ"), "fusswurzel aeoeue");
  assert.equal(normalisiere("Malléolus, lateralis."), "malleolus lateralis");
  assert.equal(normalisiere(""), "");
  assert.equal(normalisiere(undefined), "");
});
