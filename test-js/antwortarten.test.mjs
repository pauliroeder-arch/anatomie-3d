import { test } from "node:test";
import assert from "node:assert/strict";
import { ladeArt, speichereArt } from "../app/js/antwortarten.js";
import { ARTEN, VORGABE_ART } from "../app/js/schritte.js";

const attrappe = (inhalt = {}) => ({ getItem: (k) => inhalt[k] ?? null, setItem: (k, v) => (inhalt[k] = v), inhalt });

test("Antwortart: Vorgabe „Zeigen“, vier Arten, Freitext heißt „Text“", () => {
  assert.equal(VORGABE_ART, "zeigen");
  assert.deepEqual(ARTEN.map((a) => a.id), ["zeigen", "chips", "karte", "frei"]);
  assert.equal(ladeArt(attrappe()), "zeigen");
});

test("Antwortart wird gemerkt; Unbekanntes und gesperrter Speicher fallen auf die Vorgabe", () => {
  const s = attrappe();
  speichereArt(s, "chips");
  assert.equal(ladeArt(s), "chips");
  assert.equal(ladeArt(attrappe({ "lernatlas:antwortart": "gibt-es-nicht" })), "zeigen");
  const gesperrt = { getItem: () => { throw new Error("gesperrt"); }, setItem: () => { throw new Error("gesperrt"); } };
  assert.equal(ladeArt(gesperrt), "zeigen");
  assert.doesNotThrow(() => speichereArt(gesperrt, "karte"));
  assert.equal(ladeArt(null), "zeigen");
});
