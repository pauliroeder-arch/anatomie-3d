import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THEMEN, auswahlText, baueFilter, istAuswahl, normalisiereAuswahl, setzeAuswahl, themenVon } from "../app/js/lernauswahl.js";
import { wirdGefragt } from "../app/js/quiz.js";
import { heuteKanon, heuteLeer, normalisiereHeute, vereinigeHeute } from "../app/js/heute.js";

const lies = (n) => JSON.parse(readFileSync(new URL(`../app/data/${n}.json`, import.meta.url), "utf8"));
const strukturen = lies("strukturen").strukturen;
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const themen = (id) => themenVon(nachId.get(id), nachId);

test("Jede abfragbare Struktur gehört zu mindestens einem Thema, links wie rechts zu denselben", () => {
  const bekannt = new Set(THEMEN.map((t) => t.id));
  for (const s of strukturen.filter(wirdGefragt)) {
    const t = themenVon(s, nachId);
    assert.ok(t.length && t.every((x) => bekannt.has(x)), `${s.id} (${s.region}): ${t}`);
    const links = nachId.get(s.id.replace(/-r$/, "-l"));
    if (links) assert.deepEqual(themenVon(links, nachId), t, s.id);
  }
});
test("Jedes Thema hat Stoff", () => {
  for (const { id } of THEMEN) assert.ok(strukturen.filter((s) => wirdGefragt(s) && themenVon(s, nachId).includes(id)).length >= 8, id);
});
test("Hüfte: Hüftbein, Femurkopf, Gesäßmuskeln und N. femoralis; kein Kniepunkt, kein Fuß", () => {
  for (const id of ["os-coxae-r", "femur-r", "caput-femoris", "gluteus-maximus-r", "n-femoralis-r", "n-ischiadicus-r"]) assert.ok(themen(id).includes("huefte"), id);
  for (const id of ["epicondylus-medialis", "patella-r", "talus-r", "n-suralis-r", "humerus-r"]) assert.ok(!themen(id).includes("huefte"), id);
});
test("Tasten, Bewegungen und Fälle lassen sich Themen zuordnen", () => {
  const liste = (d) => (Array.isArray(d) ? d : Object.values(d).find(Array.isArray));
  for (const t of liste(lies("tasten"))) assert.ok(themenVon({ id: t.id, region: t.region }, nachId).length, t.id);
  for (const b of liste(lies("bewegungen"))) assert.ok(b.agonisten.some((id) => themen(id).length), b.id);
  for (const f of liste(lies("faelle"))) assert.ok(f.loesung.some((id) => themen(id).length), f.id);
});
test("Filter: Thema und „Was davon?“", () => {
  const f = baueFilter({ themen: ["huefte"], arten: ["muskeln"], z: 1 }, nachId);
  assert.ok(f.drin(nachId.get("gluteus-maximus-r")));
  assert.ok(!f.drin(nachId.get("os-coxae-r")));
  assert.ok(f.thema(nachId.get("os-coxae-r")));
  assert.ok(!f.thema(nachId.get("deltoideus-spinalis-r") ?? nachId.get("humerus-r")));
  const alles = baueFilter(null, nachId);
  assert.ok(!alles.aktiv && strukturen.every((s) => alles.drin(s)));
});
test("Auswahl speichern, lesen, aufheben; die jüngere gewinnt", () => {
  let h = setzeAuswahl(heuteLeer(), { themen: ["huefte", "quatsch"], arten: [] }, 100);
  assert.deepEqual(h.auswahl, { themen: ["huefte"], arten: [], z: 100 });
  assert.deepEqual(normalisiereHeute(JSON.parse(JSON.stringify(h))).auswahl, h.auswahl);
  assert.notEqual(heuteKanon(h), heuteKanon(heuteLeer()));
  const alt = h;
  h = setzeAuswahl(h, null, 200);
  assert.ok(!istAuswahl(h.auswahl) && h.auswahl.z === 200, "das Aufheben hat einen Zeitpunkt, sonst käme die alte Auswahl vom anderen Gerät zurück");
  assert.deepEqual(vereinigeHeute(alt, h).auswahl, h.auswahl);
  assert.deepEqual(vereinigeHeute(h, alt).auswahl, h.auswahl);
  const leer = heuteLeer();
  assert.equal(setzeAuswahl(leer, null, 5), leer);
  assert.equal(normalisiereAuswahl({ themen: ["huefte"] }), null);
  assert.deepEqual(normalisiereAuswahl({ themen: THEMEN.map((t) => t.id), arten: [], z: 1 }).themen, []);
});
test("Text der Auswahl", () => {
  assert.equal(auswahlText(null), "alles");
  assert.equal(auswahlText({ themen: ["huefte"], arten: [], z: 1 }), "Hüfte & Becken");
  assert.equal(auswahlText({ themen: ["huefte", "knie", "fuss", "hand"], arten: ["muskeln"], z: 1 }), "Hüfte & Becken, Oberschenkel & Knie und 2 weitere · nur Muskeln");
  assert.equal(auswahlText({ themen: [], arten: ["knochen"], z: 1 }), "nur Knochen");
});
