import { test } from "node:test";
import assert from "node:assert/strict";
import { eingebetteteDaten, eingebettetesModell } from "../app/js/eingebettet.js";

/** Attrappe eines Dokuments: nur getElementById, Elemente nur mit textContent. */
const dokument = (elemente) => ({ getElementById: (id) => (id in elemente ? { textContent: elemente[id] } : null) });

test("eingebettete Inhalte werden gelesen, auch mit maskiertem <", () => {
  const daten = { strukturen: [{ id: "femur-r", latein: "Femur </script> <!--" }] };
  const text = JSON.stringify(daten).replaceAll("<", "\\u003c");
  assert.deepEqual(eingebetteteDaten(dokument({ daten: text })), daten);
});

test("eingebettetes Modell kommt Byte für Byte zurück", () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
  const puffer = eingebettetesModell(dokument({ "modell-daten": Buffer.from(bytes).toString("base64") }));
  assert.ok(puffer instanceof ArrayBuffer);
  assert.deepEqual(new Uint8Array(puffer), bytes);
});

test("ohne eingebettete Teile: null", () => {
  assert.equal(eingebetteteDaten(dokument({})), null);
  assert.equal(eingebettetesModell(dokument({})), null);
});
