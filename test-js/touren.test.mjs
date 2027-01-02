// Touren: Daten (jede ID gibt es, Texte stehen wörtlich in den Karten) und die reinen Teile von app/js/touren.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalisiereTouren, tourIdAus, tourTreffer } from "../app/js/touren.js";

const lies = async (name) => JSON.parse(await readFile(new URL(`../app/data/${name}`, import.meta.url), "utf8"));
const strukturen = new Map((await lies("strukturen.json")).strukturen.map((s) => [s.id, s]));
const roh = await lies("touren.json");
const touren = normalisiereTouren(roh);

test("Touren: mindestens die sechs vorgesehenen, mit Titel, Kurzsatz und Schritten", () => {
  assert.ok(touren.length >= 6);
  for (const wort of ["Hüftgelenk", "ischiadicus", "Pes anserinus", "Rotatorenmanschette", "Plexus brachialis", "Oberbauch"]) {
    assert.ok(touren.some((t) => t.titel.includes(wort)), wort);
  }
  assert.equal(new Set(touren.map((t) => t.id)).size, touren.length, "IDs der Touren sind eindeutig");
  for (const tour of touren) {
    assert.ok(tour.kurz.length > 10, `${tour.id}: Kurzsatz`);
    assert.ok(tour.schritte.length >= 3, `${tour.id}: Schritte`);
    // Der Rohbestand verliert beim Normalisieren nichts.
    assert.equal(tour.schritte.length, roh.touren.find((r) => r.id === tour.id).schritte.length);
  }
});

test("Touren: jede Struktur-ID gibt es, jede Ebene ist bekannt, Texte stehen wörtlich in der Karte", () => {
  const ebenen = new Set(["knochen", "baender", "nerven", "muskeln", "organe"]);
  for (const tour of roh.touren) {
    for (const schritt of tour.schritte) {
      const struktur = strukturen.get(schritt.id);
      assert.ok(struktur, `${tour.id}: Struktur ${schritt.id} fehlt`);
      assert.ok(schritt.ebenen.length > 0 && schritt.ebenen.every((e) => ebenen.has(e)), `${tour.id}/${schritt.id}: Ebenen`);
      // Die Ebene der Struktur selbst gehört zum Schritt (sonst wählte die Auswahl sie ohnehin zusätzlich an).
      assert.ok(schritt.ebenen.includes(struktur.ebene), `${tour.id}/${schritt.id}: Ebene ${struktur.ebene} fehlt im Schritt`);
      if (schritt.text !== undefined) {
        const karte = [...struktur.kern, ...struktur.mehr].join("\n").replaceAll("**", "");
        assert.ok(karte.includes(schritt.text), `${tour.id}/${schritt.id}: Text steht nicht wörtlich in der Karte: ${schritt.text}`);
      }
    }
  }
});

test("Touren: ein Nerv bringt sein Versorgungsgebiet, also steht die Muskelebene im Schritt", () => {
  for (const tour of touren) {
    for (const schritt of tour.schritte) {
      if (strukturen.get(schritt.id).typ === "nerv") assert.ok(schritt.ebenen.includes("muskeln"), `${tour.id}/${schritt.id}`);
    }
  }
});

test("normalisiereTouren: wirft Kaputtes weg, behält Brauchbares", () => {
  assert.deepEqual(normalisiereTouren(null), []);
  assert.deepEqual(normalisiereTouren({ touren: [{ id: "a", titel: "", schritte: [{ id: "x" }] }] }), []);
  assert.deepEqual(normalisiereTouren({ touren: [{ id: "a", titel: "A", schritte: [] }] }), []);
  const [tour] = normalisiereTouren({
    touren: [{ id: "a", titel: "A", kurz: "k", schritte: [{ id: "x", ebenen: ["knochen", "quatsch"], text: "t" }, { id: 5 }, { id: "y" }] }],
  });
  assert.deepEqual(tour.schritte, [{ id: "x", ebenen: ["knochen"], text: "t" }, { id: "y", ebenen: [] }]);
});

test("tourTreffer: Gruppe „Touren“, ID mit Präfix, Kurzsatz als zweite Zeile", () => {
  const [treffer] = tourTreffer([{ id: "a", titel: "Titel", kurz: "Kurz" }]);
  assert.deepEqual(treffer, { id: "tour:a", latein: "Titel", deutsch: "Kurz", gruppe: "Touren", weg: "tour" });
  assert.equal(tourIdAus(treffer.id), "a");
  assert.equal(tourIdAus("femur-r"), null);
  assert.equal(tourIdAus(undefined), null);
});
