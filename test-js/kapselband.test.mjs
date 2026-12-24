// Mit der Gelenkkapsel verwachsene Bänder: welche violett werden und wann die Färbung ruht.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KAPSELBAND, faerbung, verwachsene } from "../app/js/kapselband.js";

const { strukturen } = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const zuordnung = verwachsene(strukturen);

test("Nur verwachsene Strukturen kommen in Frage: Innenband ja, Außenband und Kreuzbänder nein", () => {
  assert.deepEqual(zuordnung.get("lig-collaterale-tibiale-r"), ["capsula-genus-r"]);
  assert.deepEqual(zuordnung.get("lig-deltoideum-l"), []); // Sprunggelenk: ohne Kapsel im Modell
  for (const id of ["lig-collaterale-fibulare-r", "lig-cruciatum-anterius-r", "capsula-genus-r", "labrum-glenoidale-r"]) assert.equal(zuordnung.has(id), false, id);
});

test("Schalter aus und keine Kapsel gewählt: nichts gefärbt", () => {
  for (const gewaehlt of [null, "femur-r", "lig-collaterale-tibiale-r"]) {
    const { violett, mit } = faerbung(zuordnung, { an: false, ruhen: false, gewaehlt });
    assert.deepEqual([violett.size, mit.size], [0, 0]);
  }
});

test("Schalter an: alle verwachsenen, auch an Gelenken ohne Kapsel im Modell; keines wird hervorgehoben", () => {
  const { violett, mit } = faerbung(zuordnung, { an: true, ruhen: false, gewaehlt: null });
  assert.equal(violett.size, zuordnung.size);
  assert.ok(violett.has("lig-deltoideum-r"));
  assert.equal(mit.size, 0);
});

test("Kapsel gewählt: nur ihre Bänder, auf ihrer Seite; sie bleiben mit ihr im Blick", () => {
  const { violett, mit } = faerbung(zuordnung, { an: false, ruhen: false, gewaehlt: "capsula-genus-r" });
  assert.ok(violett.has("lig-collaterale-tibiale-r") && violett.has("meniscus-medialis-r"));
  assert.equal(violett.has("lig-collaterale-tibiale-l"), false);
  assert.equal(violett.has("lig-iliofemorale-r"), false);
  assert.deepEqual([...mit], [...violett]);
});

test("In Übungen ruht die Färbung, auch bei gewählter Kapsel", () => {
  const { violett, mit } = faerbung(zuordnung, { an: true, ruhen: true, gewaehlt: "capsula-genus-r" });
  assert.deepEqual([violett.size, mit.size], [0, 0]);
});

test("Der Ton ist violett wie die Kapsel, aber deutlich von ihr und vom Band getrennt", () => {
  const rgb = (z) => [(z >> 16) & 255, (z >> 8) & 255, z & 255];
  const abstand = (a, b) => Math.hypot(...rgb(a).map((w, i) => w - rgb(b)[i]));
  const [r, g, b] = rgb(KAPSELBAND);
  assert.ok(b > r && r > g, "violett: Blau vor Rot vor Grün");
  assert.ok(abstand(KAPSELBAND, 0xa98bdc) > 60);
  assert.ok(abstand(KAPSELBAND, 0xd9d5cb) > 120);
});

test("Karten verweisen in beide Richtungen: Kapsel nennt ihre Bänder, das Band seine Kapsel", () => {
  const liste = (id, titel) => nachId.get(id).listen.find((l) => l.titel === titel);
  assert.deepEqual(liste("lig-collaterale-tibiale-l", "Zur Kapsel"), { titel: "Zur Kapsel", ids: ["capsula-genus-l"], offen: true });
  const knie = liste("capsula-genus-l", "Verstärkt durch");
  assert.equal(knie.offen, true);
  assert.ok(knie.ids.includes("lig-collaterale-tibiale-l"));
  assert.ok(knie.ids.every((id) => id.endsWith("-l") && nachId.get(id).kapsel === "verwachsen"));
  assert.ok(!knie.ids.some((id) => id.startsWith("meniscus")), "Menisken verstärken nicht, sie sind angewachsen");
  assert.deepEqual(liste("capsula-genus-l", "Außerdem verwachsen").ids, ["meniscus-medialis-l", "meniscus-lateralis-l"]);
  assert.deepEqual(liste("capsula-genus-l", "Innerhalb der Kapsel").ids, ["lig-cruciatum-anterius-l", "lig-cruciatum-posterius-l", "lig-transversum-genus-l"]);
  assert.deepEqual(liste("capsula-genus-l", "Außerhalb der Kapsel").ids, ["lig-collaterale-fibulare-l"]);
  assert.equal(liste("lig-deltoideum-r", "Zur Kapsel"), undefined);
});
