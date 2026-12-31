// Fachliche Korrekturen vom 31.12., jede an DocCheck nachgelesen: Sie sollen nicht unbemerkt zurückfallen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const lies = (name) => JSON.parse(readFileSync(new URL(`../app/data/${name}.json`, import.meta.url), "utf8"));
const bewegung = new Map(lies("bewegungen").bewegungen.map((b) => [b.id, b]));

test("Os pisiforme: liegt ulnar und begrenzt die Guyon-Loge ulnar", () => {
  const e = lies("tasten").tasten.find((t) => t.id === "os-pisiforme-r");
  assert.match(e.orientierung, /ulnar und volar vom Os triquetrum/);
  assert.match(e.klinik, /Guyon-Loge \(Canalis ulnaris\) ulnar/);
});

test("Bewegungen: belegte Mitspieler sind dabei, auf der Gegenseite als Gegenspieler", () => {
  for (const [id, ...muskeln] of [
    ["kleinfinger-mcp-flexion", "flexor-digitorum-profundus-r", "flexor-digitorum-superficialis-r", "lumbricales-manus-r", "interossei-palmares-r"],
    ["zehen2-5-abduktion", "abductor-digiti-minimi-r"], ["zehen2-5-mtp-flexion", "flexor-digiti-minimi-brevis-r", "abductor-digiti-minimi-r"], ["zehen2-5-pip-flexion", "quadratus-plantae-r"],
    ["osg-plantarflexion", "plantaris-r"], ["knie-flexion", "plantaris-r"], ["ws-rotation", "semispinalis-thoracis-l", "transversus-abdominis-r"], ["ws-extension-hws", "semispinalis-cervicis-r", "trapezius-descendens-r"],
    ["schulter-adduktion", "deltoideus-clavicularis-r", "deltoideus-spinalis-r"],
  ]) for (const m of muskeln) assert.ok(bewegung.get(id).synergisten.includes(m), `${id}: ${m}`);
  assert.ok(bewegung.get("ws-rotation").agonisten.includes("rotatores-l"));
  for (const id of ["osg-dorsalextension", "knie-extension"]) assert.ok(bewegung.get(id).antagonisten.includes("plantaris-r"), id);
});

test("Normwerte: Was eine Quelle nennt, liegt in der Spanne", () => {
  for (const [id, wert] of [["huefte-innenrotation", 25], ["huefte-aussenrotation", 30], ["huefte-aussenrotation", 40], ["handgelenk-radialabduktion", 30], ["handgelenk-palmarflexion", 50], ["knie-aussenrotation", 40]]) {
    const [von, bis] = bewegung.get(id).spanne;
    assert.ok(von <= wert && wert <= bis, `${id}: ${wert}° nicht in ${von}–${bis}°`);
  }
  assert.equal(bewegung.get("huefte-innenrotation").normwert, 40);
});
