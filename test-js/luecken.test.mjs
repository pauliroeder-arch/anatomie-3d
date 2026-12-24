// „Deine häufigste Lücke“: zählen, begrenzen, erst mit genug Gesprächen etwas sagen (app/js/luecken.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { GESPRAECHE, haeufigsteLuecke, leseLuecken, mitGespraech, zaehleLuecken } from "../app/js/luecken.js";

const eintrag = (typ, ...felder) => ({ struktur: { typ }, eintraege: [{ felder: felder.map(([feld, sicher]) => ({ feld, sicher })) }] });

test("Zählen: nur Muskeln und nur Kartenfelder; ohne Muskel kein Eintrag", () => {
  const p = [eintrag("muskel", ["name", false], ["U", true], ["I", false]), eintrag("muskel", ["I", false], ["knochen", false]), eintrag("nerv", ["klinik", false])];
  assert.deepEqual(zaehleLuecken(p), { U: [0, 1], I: [2, 2] });
  assert.equal(zaehleLuecken([eintrag("knochen", ["name", false])]), null);
});

test("Merken: die letzten fünf; kaputter Speicher ergibt nichts", () => {
  let liste = [];
  for (let i = 0; i < 8; i++) liste = mitGespraech(liste, { I: [i, 9] });
  assert.deepEqual(liste.map((g) => g.I[0]), [3, 4, 5, 6, 7]);
  assert.equal(liste.length, GESPRAECHE);
  assert.equal(mitGespraech(liste, null), liste);
  assert.deepEqual(leseLuecken(JSON.stringify(liste)), liste);
  for (const roh of [null, "", "{", "7", '[{"I":["<b>",1]}]', '[{"x":[1,1]}]']) assert.deepEqual(leseLuecken(roh), []);
});

test("Aussage: ab drei Gesprächen und vier Lücken, nicht bei Gleichstand", () => {
  const g = { U: [1, 3], I: [2, 3] };
  assert.equal(haeufigsteLuecke([g, g]), null);
  assert.deepEqual(haeufigsteLuecke([g, g, g]), { feld: "I", name: "Innervation", satz: "In deinen letzten 3 Gesprächen fehlte am öftesten die Innervation." });
  assert.equal(haeufigsteLuecke([{ I: [1, 3] }, { I: [1, 3] }, { I: [1, 3] }]), null);
  assert.equal(haeufigsteLuecke([1, 2, 3].map(() => ({ U: [2, 3], A: [2, 3] }))), null);
});
