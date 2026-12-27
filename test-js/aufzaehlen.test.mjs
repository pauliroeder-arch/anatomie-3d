import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { baueMuskelnamen, erkenneMuskeln, muskelgruppen } from "../app/js/aufzaehlen.js";

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const gruppen = muskelgruppen(strukturen);
const namen = baueMuskelnamen(strukturen);
const g = (titel) => gruppen.find((x) => x.titel === titel);
const nenne = (titel, text) => erkenneMuskeln(text, g(titel), namen);

test("Gruppen: nur aus dem Skript, Teile zählen als ein Muskel, keine Sehnen, mindestens drei", () => {
  assert.equal(g("Adduktoren").muskeln.length, 6);
  assert.equal(g("Schultergelenkmuskeln").muskeln.length, 9); // Deltoideus einmal
  assert.equal(g("Schultergelenkmuskeln").muskeln[0].ids.length, 3);
  for (const x of gruppen) {
    assert.ok(x.muskeln.length >= 3, x.titel);
    assert.ok(!x.muskeln.some((m) => /Tendo|Tractus/.test(m.name)));
    for (const m of x.muskeln) for (const id of m.ids) assert.notEqual(strukturen.find((s) => s.id === id).im_skript, false, id);
  }
  assert.ok(!g("Mimische Muskeln"));
});

test("Jede Gruppe wird mit ihren eigenen Namen vollständig erkannt, mit und ohne Kommas", () => {
  for (const x of gruppen) {
    for (const trenner of [", ", " ", " und "]) {
      const r = erkenneMuskeln(x.muskeln.map((m) => m.name).join(trenner), x, namen);
      assert.deepEqual([r.fehlt, r.fremd], [[], []], `${x.titel} „${trenner}“`);
    }
    for (const m of x.muskeln) assert.deepEqual(erkenneMuskeln(m.name, x, namen).genannt, [m.name], x.titel);
  }
});

test("Kurzformen, Deutsch und Tippfehler", () => {
  assert.deepEqual(nenne("Adduktoren", "Adductor longus, brevis und magnus").genannt, ["M. adductor longus", "M. adductor brevis", "M. adductor magnus"]);
  assert.deepEqual(nenne("Adduktoren", "pectineus gracillis obturatorius externus").genannt, ["M. pectineus", "M. gracilis", "M. obturatorius externus"]);
  assert.equal(nenne("Kniegelenkmuskeln", "Quadrizeps").genannt.length, 4);
  assert.deepEqual(nenne("Kniegelenkmuskeln", "Vastus medialis, lateralis, intermedius").genannt.length, 3);
  assert.deepEqual(nenne("Oberarmmuskeln", "Bizeps, Trizeps").genannt, ["M. biceps brachii", "M. triceps brachii"]);
  assert.deepEqual(nenne("Bauchmuskeln", "obliquus externus und internus, rectus").genannt, ["M. obliquus externus abdominis", "M. obliquus internus abdominis", "M. rectus abdominis"]);
  assert.deepEqual(nenne("Handmuskeln, Hypothenar", "Abductor digiti minimi").genannt, ["M. abductor digiti minimi manus"]);
});

test("Fremdes wird genannt und zugeordnet, Halbes und Unbekanntes zählt nicht", () => {
  const r = nenne("Adduktoren", "Gracilis und Sartorius");
  assert.deepEqual(r.genannt, ["M. gracilis"]);
  assert.deepEqual(r.fremd, [{ name: "M. sartorius", gehoertZu: "Kniegelenkmuskeln" }]);
  assert.equal(r.fehlt.length, 5);
  const unterarm = nenne("Unterarmmuskeln (Flexoren)", "flexor carpi radialis, extensor digitorum, palmaris longus");
  assert.deepEqual(unterarm.genannt, ["M. flexor carpi radialis", "M. palmaris longus"]);
  assert.deepEqual(unterarm.fremd.map((f) => f.name), ["M. extensor digitorum"]);
  assert.deepEqual(nenne("Adduktoren", "Adductor").genannt, []);
  assert.deepEqual(nenne("Adduktoren", "weiß nicht mehr, irgendwas am Bein"), { genannt: [], fehlt: g("Adduktoren").muskeln.map((m) => m.name), fremd: [] });
  assert.deepEqual(nenne("Adduktoren", "").genannt, []);
});

test("Synonyme aus dem Unterricht: Peroneus, Deltamuskel, Triceps surae", () => {
  assert.deepEqual(nenne("Sprunggelenkmuskeln (Unterschenkel)", "Peroneus longus und Peroneus brevis").genannt, ["M. fibularis longus", "M. fibularis brevis"]);
  assert.deepEqual(nenne("Sprunggelenkmuskeln (Unterschenkel)", "Triceps surae").genannt, ["M. gastrocnemius", "M. soleus"]);
  assert.deepEqual(nenne("Oberarmmuskeln", "Triceps surae").genannt, [], "nicht der Triceps brachii");
  const arm = nenne("Oberarmmuskeln", "Bizeps, Trizeps, Deltamuskel");
  assert.deepEqual(arm.genannt, ["M. biceps brachii", "M. triceps brachii"]);
  assert.deepEqual(arm.fremd.map((f) => f.name), ["M. deltoideus"]);
  assert.deepEqual(nenne("Schultergürtelmuskeln", "Trapezmuskel").genannt, ["M. trapezius"]);
});

test("Deutsche Beiwörter teilen sich den Namen: „großer, mittlerer und kleiner Gesäßmuskel“", () => {
  const r = nenne("Hüft- und Gesäßmuskeln", "großer, mittlerer und kleiner Gesäßmuskel");
  assert.deepEqual([...r.genannt].sort(), ["M. gluteus maximus", "M. gluteus medius", "M. gluteus minimus"]);
  assert.deepEqual(r.fremd, []);
  assert.deepEqual(nenne("Hüft- und Gesäßmuskeln", "irgendein kleiner Gesäßmuskel").genannt, ["M. gluteus minimus"]);
});
