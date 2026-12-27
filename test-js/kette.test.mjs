// „Bewegungskette“: Vorrat, Nervenfrage, Runde und Urteil an den echten Daten.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gelenkName, normalisiereBewegungen } from "../app/js/bewegung.js";
import { genannteNerven, schluessel } from "../app/js/pruefen.js";
import { RUNDE, ansatzVon, kettenTitel, nervFrage, nervVon, rechts, rolleBei, vorratAus, waehleKetten } from "../app/js/kette.js";

const lies = async (n) => JSON.parse(await readFile(new URL(`../app/data/${n}.json`, import.meta.url), "utf8"));
const { strukturen } = await lies("strukturen");
const BEWEGUNGEN = normalisiereBewegungen(await lies("bewegungen"));
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const VORRAT = vorratAus(BEWEGUNGEN, strukturen);
const folge = (start) => { let n = start; return () => (n = (n * 9301 + 49297) % 233280) / 233280; };
const b = (id) => BEWEGUNGEN.find((x) => x.id === id);

test("Vorrat: Hauptmuskeln mit Nervenfrage und geprüftem Ansatz, alle großen Gelenke dabei", () => {
  assert.ok(VORRAT.length >= 38, String(VORRAT.length));
  for (const e of VORRAT) for (const s of e.voll) assert.ok(ansatzVon(s) && nervVon(s) && !s.id.endsWith("-l"), `${e.b.id}: ${s.id}`);
  const gelenke = new Set(VORRAT.map((e) => gelenkName(e.b)));
  for (const g of ["Hüftgelenk", "Kniegelenk", "Oberes Sprunggelenk", "Schultergelenk", "Ellenbogengelenk", "Handgelenk"]) assert.ok(gelenke.has(g), g);
});

test("Nerv: ohne Klammern, nie gekürzt; Fließtext taugt nicht", () => {
  const n = (id) => nervVon(nachId.get(id));
  assert.equal(n("tibialis-anterior-r"), "N. fibularis profundus");
  assert.equal(n("pectoralis-major-r"), "Nn. pectorales medialis und lateralis");
  assert.equal(n("flexor-digitorum-profundus-r"), "N. interosseus anterior für Finger II und III; N. ulnaris für Finger IV und V");
  assert.equal(n("sternocleidomastoideus-r"), "N. accessorius, direkte Äste des Plexus cervicalis");
  assert.equal(nervVon({ kern: ["**I:** Die Innervation erfolgt durch den Nervus accessorius."] }), null);
  assert.equal(n("pronator-teres-r"), "N. medianus");
  assert.equal(n("quadratus-femoris-r"), "N. musculi quadrati femoris");
  assert.equal(n("popliteus-r"), "N. tibialis");
  assert.equal(n("infraspinatus-r"), "N. suprascapularis");
  assert.equal(n("triceps-brachii-caput-longum-r"), "N. radialis");
  for (const s of strukturen.filter((x) => x.typ === "muskel" && nervVon(x))) assert.ok(!/[()*]|selten|läuft|zieht|akzessorisch|häufig|durchbohrt/.test(nervVon(s)), `${s.id}: ${nervVon(s)}`);
});

test("Nervenfrage: vier verschiedene Antworten, genau eine stimmt, keine falsche nennt denselben Nerv, seinen Stamm oder Ast", () => {
  const STAEMME = [[/plantaris/, /tibialis|ischiadicus/], [/N\. tibialis/, /ischiadicus|plantaris/], [/fibularis/, /ischiadicus|fibularis communis/], [/interosseus anterior/, /medianus/], [/interosseus posterior/, /radialis/]];
  for (const m of new Set(VORRAT.flatMap((e) => e.b.agonisten.map((id) => rechts(id, nachId))))) {
    for (const start of [1, 77, 4711]) {
      const f = nervFrage(m, strukturen, folge(start));
      if (!nervVon(m)) { assert.equal(f, null, m.id); continue; }
      assert.ok(f, `${m.id}: keine vier Antworten`);
      assert.equal(new Set(f.wahl).size, 4, m.id);
      assert.equal(f.wahl.filter((x) => x === f.richtig).length, 1, m.id);
      const arm = /^(Schulter|Oberarm|Unterarm|Hand)/.test(m.region);
      const bein = /^(Hüft|Adduktoren|Knie|Sprung|Kurze Fuß)/.test(m.region);
      if (arm) assert.ok(f.wahl.every((x) => !/tibialis|fibularis|femoralis|obturator|glut|pteryg|facialis/.test(x)), `${m.id}: ${f.wahl}`);
      if (bein) assert.ok(f.wahl.every((x) => !/medianus|ulnaris|radialis|axillaris|pteryg|facialis/.test(x)), `${m.id}: ${f.wahl}`);
      const eigene = genannteNerven(f.richtig);
      for (const x of f.wahl.filter((w) => w !== f.richtig)) {
        assert.ok(!genannteNerven(x).some((n) => eigene.includes(n)), `${m.id}: ${x} neben ${f.richtig}`);
        assert.ok(!/Pl\. |Spinalnerven/.test(x), `${m.id}: ${x}`);
        for (const [ast, stamm] of STAEMME) assert.ok(!(ast.test(f.richtig) && stamm.test(x)) && !(ast.test(x) && stamm.test(f.richtig)), `${m.id}: ${x} neben ${f.richtig}`);
      }
    }
  }
});

test("Runde: drei Ketten an verschiedenen Gelenken, erst was nicht gerade dran war; wenige bleiben wenige", () => {
  for (const start of [3, 99, 2024]) {
    const runde = waehleKetten(VORRAT, { zufall: folge(start) });
    assert.equal(runde.length, RUNDE);
    assert.equal(new Set(runde.map((e) => gelenkName(e.b))).size, RUNDE);
    const naechste = waehleKetten(VORRAT, { zufall: folge(start), zuletzt: runde.map((e) => e.b.id) });
    assert.equal(naechste.filter((e) => runde.includes(e)).length, 0);
  }
  const knie = VORRAT.filter((e) => gelenkName(e.b) === "Kniegelenk");
  assert.equal(waehleKetten(knie, { zufall: folge(5) }).length, Math.min(RUNDE, knie.length));
  assert.equal(waehleKetten(knie.slice(0, 1), { zuletzt: [knie[0].b.id] }).length, 1, "lieber noch einmal als gar nicht");
  assert.deepEqual(waehleKetten([]), []);
});

test("Urteil: Hauptmuskel, Mitspieler, Gegenspieler, fremd; die Seite ist egal", () => {
  const key = (id) => schluessel(nachId.get(id));
  const knie = b("knie-flexion");
  assert.equal(rolleBei(knie, key("semitendinosus-r"), nachId), "haupt");
  assert.equal(rolleBei(knie, key("semitendinosus-l"), nachId), "haupt");
  assert.equal(rolleBei(knie, key("rectus-femoris-r"), nachId), "gegen");
  assert.equal(rolleBei(knie, key("deltoideus-acromialis-r"), nachId), "fremd");
  for (const id of knie.synergisten.filter((x) => !knie.agonisten.includes(x))) assert.equal(rolleBei(knie, key(id), nachId), "mit", id);
});

test("Überschrift: sagt Gelenk und Bewegung", () => {
  assert.equal(kettenTitel(b("knie-flexion")), "Flexion im Kniegelenk");
  const alle = VORRAT.map((e) => kettenTitel(e.b));
  assert.equal(new Set(alle).size, alle.length, "jede nur einmal");
  assert.ok(alle.includes("Schultergürtel: Elevation") && alle.includes("Großzehe: Abduktion"), alle.join(" | "));
});
