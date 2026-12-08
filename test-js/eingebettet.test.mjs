import { test } from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { eingebetteteDaten, eingebettetesModell } from "../app/js/eingebettet.js";

/** Attrappe eines Dokuments: nur getElementById, Elemente nur mit textContent. */
const dokument = (elemente) => ({ getElementById: (id) => (id in elemente ? { textContent: elemente[id] } : null) });

test("eingebettete Inhalte werden gelesen, auch mit maskiertem <", () => {
  const daten = { strukturen: [{ id: "femur-r", latein: "Femur </script> <!--" }] };
  const text = JSON.stringify(daten).replaceAll("<", "\\u003c");
  assert.deepEqual(eingebetteteDaten(dokument({ daten: text })), daten);
});

test("eingebettetes Modell kommt entpackt Byte für Byte zurück", async () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
  const dok = dokument({ "modell-knochen": gzipSync(bytes).toString("base64") });
  const puffer = await eingebettetesModell(dok, "knochen");
  assert.ok(puffer instanceof ArrayBuffer);
  assert.deepEqual(new Uint8Array(puffer), bytes);
});

test("jedes Modell unter seinem Namen", async () => {
  const dok = dokument({
    "modell-knochen": gzipSync(Uint8Array.from([1])).toString("base64"),
    "modell-muskeln": gzipSync(Uint8Array.from([2, 3])).toString("base64"),
  });
  assert.deepEqual(new Uint8Array(await eingebettetesModell(dok, "muskeln")), Uint8Array.from([2, 3]));
});

test("ohne eingebettete Teile: null", async () => {
  assert.equal(eingebetteteDaten(dokument({})), null);
  assert.equal(await eingebettetesModell(dokument({}), "knochen"), null);
});

test("Browser ohne DecompressionStream: klare Fehlermeldung", async () => {
  const dok = dokument({ "modell-knochen": gzipSync(Uint8Array.from([1])).toString("base64") });
  const vorher = globalThis.DecompressionStream;
  delete globalThis.DecompressionStream;
  try {
    await assert.rejects(eingebettetesModell(dok, "knochen"), /Browser kann das Modell nicht entpacken/);
  } finally {
    globalThis.DecompressionStream = vorher;
  }
});

test("kaputte Modelldaten: Fehler statt Hängen", async () => {
  const dok = dokument({ "modell-knochen": Buffer.from("kein gzip").toString("base64") });
  await assert.rejects(eingebettetesModell(dok, "knochen"));
});
