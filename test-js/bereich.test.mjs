import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BEREICHE, baueBereiche, bereichVon, gruppeZu } from "../app/js/bereich.js";
import { THEMEN } from "../app/js/lernauswahl.js";

const lies = (n) => JSON.parse(readFileSync(new URL(`../app/data/${n}.json`, import.meta.url), "utf8"));
const { strukturen } = lies("strukturen");
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const bereiche = baueBereiche({ strukturen, bewegungen: lies("bewegungen").bewegungen });
const ids = (name) => bereiche.get(`bereich:${name}`).ids;
const GLIEDER = ["huefte", "knie", "unterschenkel", "fuss", "schulter", "ellenbogen", "unterarm", "hand"];

test("Bereiche: dieselben wie in der Lernauswahl, jeder kennt seine Region", () => {
  assert.deepEqual(BEREICHE.map((b) => b.id), THEMEN.map((t) => `bereich:${t.id}`));
  assert.equal(gruppeZu("bereich:knie"), "untere");
  assert.equal(gruppeZu("bereich:kopf"), "kopf");
  assert.equal(gruppeZu("obere"), "obere");
  assert.equal(gruppeZu("alle"), "alle");
  assert.equal(bereichVon("kopf"), null, "„kopf“ ist die Region, nicht der Bereich");
  assert.equal(bereichVon("bereich:knie").titel, "Knie");
});

test("Bereich Knie: auch die Muskeln, die von Hüfte und Wade her dort bewegen, samt Nerven, aber nichts von Gesäß und Fuß", () => {
  for (const id of ["femur-r", "patella-r", "tibia-r", "knorpel-femur-tibia-r", "vastus-medialis-r", "gastrocnemius-r", "gracilis-r", "sartorius-r", "popliteus-r", "n-obturatorius-r", "n-tibialis-r"]) assert.ok(ids("knie").has(id), id);
  for (const id of ["gluteus-maximus-r", "soleus-r", "talus-r", "abductor-hallucis-r", "knorpel-tibia-talus-r"]) assert.ok(!ids("knie").has(id), id);
});

test("Bereich Hand: die langen Beuger und Strecker gehören dazu, mit Unterarm und Humerus als Halt", () => {
  for (const id of ["flexor-digitorum-profundus-r", "extensor-pollicis-longus-r", "lumbricales-manus-r", "ulna-r", "humerus-r", "n-radialis-r"]) assert.ok(ids("hand").has(id), id);
  for (const id of ["biceps-brachii-caput-longum-r", "scapula-r"]) assert.ok(!ids("hand").has(id), id);
});

test("Arm und Bein zeigen nur die rechte Seite, Rumpf, Kopf und Hals beide", () => {
  for (const name of GLIEDER) assert.deepEqual([...ids(name)].filter((id) => nachId.get(id).seite === "links"), [], name);
  for (const name of ["ruecken", "brustkorb", "bauch", "kopf", "hals"]) assert.ok([...ids(name)].some((id) => nachId.get(id).seite === "links"), name);
});

test("Kein Muskel hängt in der Luft: An Arm und Bein ist mindestens einer seiner Knochen da", () => {
  const knochen = new Map();
  for (const p of strukturen) for (const m of [...(p.abfrage?.U ?? []), ...(p.abfrage?.A ?? [])]) knochen.set(m, [...(knochen.get(m) ?? []), ...(p.knochen ?? [])]);
  for (const name of GLIEDER) {
    const lose = [...ids(name)].filter((id) => nachId.get(id).typ === "muskel" && knochen.get(id)?.length && !knochen.get(id).some((k) => ids(name).has(k)));
    assert.deepEqual(lose, [], name);
  }
});

test("Knochen, die nur Halt geben, sind zu sehen, werden aber nicht abgefragt", () => {
  const halt = (name) => bereiche.get(`bereich:${name}`).halt;
  assert.ok(halt("knie").has("calcaneus-r") && !halt("knie").has("femur-r"));
  assert.ok(halt("hand").has("humerus-r") && halt("schulter").has("vertebra-c5") && halt("huefte").has("vertebra-l4"));
  for (const [name, b] of bereiche) assert.ok([...b.halt].every((id) => b.ids.has(id) && nachId.get(id).typ === "knochen" && !b.rahmen.includes(id)), name);
});

test("Jeder Bereich hat Knochen und Muskeln, jede Struktur kommt in einem Bereich vor", () => {
  const drin = new Set([...bereiche.values()].flatMap((b) => [...b.ids]));
  for (const [name, b] of bereiche) for (const typ of ["knochen", "muskel"]) assert.ok([...b.ids].some((id) => nachId.get(id).typ === typ), `${name}: ${typ}`);
  assert.deepEqual(strukturen.filter((s) => s.seite !== "links" && !drin.has(s.id)).map((s) => s.id), []);
});

test("Organe liegen im passenden Bereich", () => {
  assert.ok(ids("brustkorb").has("cor") && !ids("bauch").has("cor"));
  assert.ok(ids("bauch").has("hepar") && ids("bauch").has("prostata") && !ids("huefte").has("prostata"));
  assert.ok(ids("hals").has("larynx") && ids("hals").has("trachea") && ids("brustkorb").has("trachea"));
});

test("Die Kamera zielt auf das Gelenk: Zu jedem Rahmen gehören nur Knochen und Punkte mit Lage", () => {
  for (const name of GLIEDER) {
    const { rahmen } = bereiche.get(`bereich:${name}`);
    assert.ok(rahmen.length > 3, name);
    for (const id of rahmen) assert.ok(nachId.get(id).typ === "knochen" || nachId.get(id).anker?.length, id);
  }
});
