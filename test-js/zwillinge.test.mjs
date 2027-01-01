import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { packeZwillinge, entpackeZwillinge } from "../app/js/zwillinge.js";

test("Zwillinge: die echten Inhalte kommen Zeichen für Zeichen wieder heraus und sind mindestens ein Viertel kürzer", async () => {
  const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  const vorher = JSON.stringify(daten);
  const gepackt = JSON.stringify(packeZwillinge(daten));
  assert.equal(JSON.stringify(daten), vorher, "packen ändert die Vorlage nicht");
  assert.ok(gepackt.length < vorher.length * 0.75, `${gepackt.length} von ${vorher.length}`);
  assert.equal(JSON.stringify(entpackeZwillinge(JSON.parse(gepackt))), vorher);
});

test("Zwillinge: auch Knochenpunkte teilen sich ihre Texte, obwohl sie rechts ohne „-r“ heißen", async () => {
  const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  const linke = packeZwillinge(daten).strukturen.filter((s) => s.id.endsWith("-l") && daten.strukturen.find((x) => x.id === s.id).typ === "punkt");
  assert.ok(linke.length > 100);
  assert.deepEqual(linke.filter((s) => !s.zw).map((s) => s.id), []);
});

test("Zwillinge: abweichende, fehlende und zusätzliche Felder bleiben erhalten", () => {
  const lang = "Text, der auf beiden Seiten gleich ist. ".repeat(4);
  const daten = {
    version: 1,
    strukturen: [
      { id: "a-r", kern: [lang], nur_rechts: 1, listen: [{ ids: ["b-r", "mitte"] }] },
      { id: "a-l", kern: [lang], listen: [{ ids: ["b-l", "mitte"] }], eigen: "links" },
      { id: "c-l", kern: ["ohne rechten Partner"] },
      { id: "mitte", kern: [lang] },
    ],
  };
  const gepackt = packeZwillinge(daten);
  assert.deepEqual(gepackt.strukturen[1], { id: "a-l", zw: 1, ab: { eigen: "links" }, ohne: ["nur_rechts"] });
  assert.deepEqual(entpackeZwillinge(gepackt), daten);
});

test("Tafel: Wiederholtes steht einmal da, Zahlen und eigene Kopien bleiben", () => {
  const quellen = ["zusammenfassung", "eine lange Quelle"];
  const daten = { version: 1, strukturen: [{ id: "a", quellen, rang: 0 }, { id: "b", quellen, rang: 1 }, { id: "c", quellen: ["andere"], rang: 0 }, { id: "d", quellen, listen: [{ titel: "Teile", ids: ["a"] }] }] };
  const gepackt = packeZwillinge(daten);
  assert.deepEqual(gepackt.tafel, [quellen]);
  assert.deepEqual(gepackt.strukturen.map((s) => s.quellen), [0, 0, ["andere"], 0]);
  const zurueck = entpackeZwillinge(JSON.parse(JSON.stringify(gepackt)));
  assert.equal(JSON.stringify(zurueck), JSON.stringify(daten));
  assert.notEqual(zurueck.strukturen[0].quellen, zurueck.strukturen[1].quellen, "jede Struktur hat ihre eigene Liste");
});

test("Zwillinge: ungekürzte Inhalte bleiben dasselbe Objekt", () => {
  const daten = { strukturen: [{ id: "a-r" }, { id: "a-l" }] };
  assert.equal(entpackeZwillinge(daten), daten);
  assert.equal(entpackeZwillinge(null), null);
});
