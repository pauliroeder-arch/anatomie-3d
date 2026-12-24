import { test } from "node:test";
import assert from "node:assert/strict";
import { messeAnzeige } from "../app/js/anzeige.js";

test("Anzeige prüfen: liefert alle Werte, Standalone und Ausrichtung aus dem Fenster", () => {
  const el = () => ({ style: {}, getBoundingClientRect: () => ({ height: 100 }), remove() {} });
  const dokument = { documentElement: { clientHeight: 798 }, createElement: el, body: { append() {} } };
  const fenster = {
    navigator: { standalone: true }, matchMedia: () => ({ matches: true }),
    innerWidth: 393, innerHeight: 798, screen: { width: 393, height: 852 }, visualViewport: { height: 798 },
  };
  const w = Object.fromEntries(messeAnzeige(fenster, dokument));
  assert.equal(w["Standalone"], "ja");
  assert.equal(w["Ausrichtung"], "hoch");
  assert.equal(w["screen (B × H)"], "393 × 852");
  assert.equal(w["visualViewport.height"], "798");
  assert.equal(w["100vh / 100svh"], "100 / 100");
  assert.equal(w["safe-area oben / unten"], "100 / 100");
  assert.equal(w["Unterkante body / Bühne"], "– / –");
  assert.equal(Object.keys(w).length, 12);
});
