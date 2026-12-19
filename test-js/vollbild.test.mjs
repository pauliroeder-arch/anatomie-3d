import { test } from "node:test";
import assert from "node:assert/strict";
import { ermittleAppHoehe, istStandalone, beobachteVollbild } from "../app/js/vollbild.js";

// iPhone 15: Bildschirm 393 × 852, Statusleiste 54 pt.
const iphone = { standalone: true, innerWidth: 393, innerHeight: 798, screenWidth: 393, screenHeight: 852 };

test("Standalone-iPhone hochkant: volle Bildschirmhöhe statt der um die Statusleiste zu kurzen", () => {
  assert.equal(ermittleAppHoehe(iphone), 852);
});

test("Standalone quer: kurze Bildschirmseite zählt (iOS dreht screen.width/height nicht)", () => {
  assert.equal(ermittleAppHoehe({ ...iphone, innerWidth: 852, innerHeight: 345 }), 393);
  assert.equal(ermittleAppHoehe({ ...iphone, innerWidth: 852, innerHeight: 393 }), null);
  // gedrehter Bildschirm (width/height vertauscht) ergibt dasselbe
  assert.equal(ermittleAppHoehe({ ...iphone, screenWidth: 852, screenHeight: 393 }), 852);
});

test("kein Standalone, keine Lücke oder zu große Lücke: nichts ändern", () => {
  assert.equal(ermittleAppHoehe({ ...iphone, standalone: false }), null);
  assert.equal(ermittleAppHoehe({ ...iphone, innerHeight: 852 }), null);
  assert.equal(ermittleAppHoehe({ ...iphone, innerHeight: 500 }), null); // Tastatur o. Ä.
  assert.equal(ermittleAppHoehe({ ...iphone, innerHeight: 900 }), null);
  assert.equal(ermittleAppHoehe({ ...iphone, screenHeight: 0 }), null);
});

test("istStandalone: nur wo navigator.standalone existiert (iOS)", () => {
  const f = (standalone, anzeige) => ({ navigator: { standalone }, matchMedia: () => ({ matches: anzeige }) });
  assert.equal(istStandalone(f(true, false)), true);
  assert.equal(istStandalone(f(false, true)), true);
  assert.equal(istStandalone(f(false, false)), false);
  assert.equal(istStandalone({ navigator: {}, matchMedia: () => ({ matches: true }) }), false); // Android/Desktop
});

function ersatz({ standalone, innerHeight }) {
  const stil = new Map();
  const attribute = new Map();
  const ereignisse = {};
  const fenster = {
    navigator: { standalone }, matchMedia: () => ({ matches: standalone }),
    innerWidth: 393, innerHeight, screen: { width: 393, height: 852 },
    addEventListener: (art, f) => (ereignisse[art] = f),
  };
  const wurzel = {
    style: { setProperty: (k, v) => stil.set(k, v), removeProperty: (k) => stil.delete(k) },
    setAttribute: (k, v) => attribute.set(k, v), removeAttribute: (k) => attribute.delete(k),
  };
  fenster.document = { defaultView: fenster, documentElement: wurzel };
  return { fenster, dokument: fenster.document, stil, attribute, ereignisse };
}

test("beobachteVollbild setzt --app-h und data-vollbild, nimmt sie bei Normalmaß zurück, hält sie bei Tastatur", () => {
  const e = ersatz({ standalone: true, innerHeight: 798 });
  beobachteVollbild(e.dokument);
  assert.equal(e.stil.get("--app-h"), "852px");
  assert.ok(e.attribute.has("data-vollbild"));
  e.fenster.innerHeight = 500; // Tastatur: Korrektur bleibt
  e.ereignisse.resize();
  assert.equal(e.stil.get("--app-h"), "852px");
  e.fenster.innerHeight = 852; // Fenster ist voll: nichts mehr zu tun
  e.ereignisse.resize();
  assert.equal(e.stil.has("--app-h"), false);
  assert.equal(e.attribute.has("data-vollbild"), false);
});

test("beobachteVollbild im normalen Browser: bleibt untätig", () => {
  const e = ersatz({ standalone: false, innerHeight: 798 });
  beobachteVollbild(e.dokument);
  assert.equal(e.stil.size, 0);
  assert.equal(e.attribute.size, 0);
});
