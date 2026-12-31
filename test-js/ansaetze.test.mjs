// Ursprung und Ansatz am Knochen: Zuordnung je Seite, Legendentext, Blickwahl.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { FARBEN, besterBlick, flaechenVon, kartenText, sichtbare } from "../app/js/ansaetze.js";
import { ANSATZKNOCHEN } from "../app/js/ansatzknochen.js";
import { MODELLE } from "../app/js/modell.js";

const { strukturen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const nachId = new Map(strukturen.map((s) => [s.id, s]));

test("Flächen gelten je Seite; ein Muskel ohne Seite zeigt beide", () => {
  assert.deepEqual(flaechenVon("iliacus-r"), { name: "iliacus", seiten: ["r"], u: ["os-coxae-r"], a: ["femur-r"] });
  assert.deepEqual(flaechenVon("iliacus-l"), { name: "iliacus", seiten: ["l"], u: ["os-coxae-l"], a: ["femur-l"] });
  assert.deepEqual(flaechenVon("trapezius-descendens-l").u, ["os-occipitale"], "unpaare Knochen bleiben");
  const zwerchfell = flaechenVon("diaphragma");
  assert.deepEqual(zwerchfell.seiten, ["r", "l"]);
  assert.ok(zwerchfell.u.includes("costa-11-r") && zwerchfell.u.includes("costa-11-l"));
  assert.deepEqual(zwerchfell.a, []);
  assert.equal(flaechenVon("platysma-r"), null);
});

test("Jeder Muskel mit Flächen hat beide Seiten, bekannte Knochen und eine Kartenzeile dazu", () => {
  for (const name of Object.keys(ANSATZKNOCHEN)) {
    const ids = nachId.has(name) ? [name] : [`${name}-r`, `${name}-l`];
    for (const id of ids) {
      assert.equal(nachId.get(id)?.typ, "muskel", id);
      const f = flaechenVon(id);
      for (const art of ["u", "a"]) {
        for (const k of f[art]) assert.ok(nachId.get(k)?.typ === "knochen" || nachId.get(k)?.ebene === "knochen", `${id}: ${k}`);
        if (f[art].length) assert.ok(kartenText(nachId.get(id), art), `${id}: ${art}`);
      }
    }
  }
});

test("Legendentext ist die Kartenzeile ohne Marke und Sternchen", () => {
  assert.equal(kartenText({ kern: ["**U:** Fossa **iliaca**", "**A:** Trochanter minor"] }, "u"), "Fossa iliaca");
  assert.equal(kartenText({ kern: ["**I:** N. femoralis"] }, "a"), "");
});

test("Blickwahl: beide Flächen sichtbar schlägt eine große; verdeckte zählen nicht; sonst bleibt der Blick nah", () => {
  const von = (normale) => Array.from({ length: 4 }, () => ({ punkt: [0, 0, 0], normale }));
  const frei = () => false;
  const schraeg = besterBlick([von([1, 0, 0]), von([0, 0, 1])], frei, [0, 0, 1]);
  assert.ok(schraeg[0] > 0.5 && schraeg[2] > 0.5, String(schraeg));
  // Vorn verdeckt: dann lieber von der Seite
  const seite = besterBlick([von([0.7, 0, 0.7])], (_, r) => r[2] > 0.5, [0, 0, 1]);
  assert.ok(seite[2] <= 0.5 && seite[0] > 0.5, String(seite));
  assert.ok(besterBlick([von([0, 0, 1])], frei, [0, 0, 1])[2] > 0.9);
});

test("Modell klein genug für den Abruf bei Bedarf, Farben unterscheiden sich", async () => {
  const bytes = await readFile(new URL(`../app/${MODELLE.ansaetze}`, import.meta.url));
  assert.ok(bytes.length < 450_000, `${bytes.length}`);
  assert.notEqual(FARBEN.u, FARBEN.a);
  const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString("utf8"));
  const namen = new Set(json.nodes.map((n) => n.name));
  for (const [name, arten] of Object.entries(ANSATZKNOCHEN)) for (const art of Object.keys(arten)) assert.ok(namen.has(`${name}__${art}`), `${name}__${art}`);
});

test("sichtbare: zählt nur Punkte, die zur Kamera zeigen und vor denen kein Knochen liegt", () => {
  const p = (x, z) => ({ punkt: [x, 0, 0], normale: [0, 0, z] });
  const proben = [p(0, 1), p(1, 1), p(2, -1)];
  assert.equal(sichtbare(proben, [0, 0, 1], () => false), 2);
  assert.equal(sichtbare(proben, [0, 0, 1], (punkt) => punkt[0] === 1), 1);
  assert.equal(sichtbare(proben, [0, 0, -1], () => false), 1);
});
