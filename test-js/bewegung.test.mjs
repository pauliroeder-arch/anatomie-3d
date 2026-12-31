import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  bewerteMuskeln, drehpunktVon, ebeneVon, frageText, gelenkIdsVon, kapitelBewegungen, rolleVon, normalisiereBewegungen, normwertChips,
  normwertRichtig, rollenVon, schluesselVon, sucheBewegungen, bewegungenFuerGelenke, idAusSchluessel,
} from "../app/js/bewegung.js";

const daten = JSON.parse(readFileSync(new URL("../app/data/bewegungen.json", import.meta.url), "utf8"));
const struk = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const alle = normalisiereBewegungen(daten);
const nachId = new Map(struk.strukturen.map((s) => [s.id, s]));
const keyVonId = (id) => (nachId.get(id) ? `${nachId.get(id).typ}:${nachId.get(id).latein}` : null);
const name = (key) => key.split(":")[1];
const knie = alle.find((b) => b.id === "knie-flexion");

test("Daten: 66 Bewegungen, 46 mit Normwert, alle mit Agonisten", () => {
  assert.equal(alle.length, 66);
  assert.equal(alle.filter((b) => b.normwert !== null).length, 46);
  assert.equal(normalisiereBewegungen(null).length, 0);
  assert.equal(normalisiereBewegungen({ bewegungen: [{ id: 1 }, null] }).length, 0);
});

test("Daten: alle Muskel-IDs gibt es, links und rechts", () => {
  for (const b of alle) {
    for (const id of [...b.agonisten, ...b.synergisten, ...b.antagonisten]) {
      assert.ok(nachId.get(id), `${b.id}: ${id}`);
      assert.equal(nachId.get(id).typ, "muskel");
      assert.ok(nachId.get(id.replace(/-[rl]$/, "") + "-l"), `${b.id}: links zu ${id}`);
    }
  }
});

test("Rollen: Rang 1 und 2, Synergist, Antagonist; Agonist geht vor", () => {
  const huefte = alle.find((b) => b.id === "huefte-flexion");
  const r = rollenVon(huefte);
  assert.equal(r.get("psoas-major-r"), "agonist1");
  assert.equal(r.get("rectus-femoris-r"), "agonist2");
  assert.equal(r.get("sartorius-r"), "synergist");
  assert.equal(r.get("gluteus-maximus-r"), "antagonist");
  assert.equal(r.has("psoas-major-l"), false);
  const beid = rollenVon({ id: "x", bewegung: "Flexion, beidseitig", agonisten: ["a-r"], synergisten: [], antagonisten: ["a-r"], rang: {} });
  assert.equal(beid.get("a-r"), "agonist1");
  assert.equal(beid.get("a-l"), "agonist1");
});

test("Wertung: alle Agonisten nötig, Seite egal", () => {
  const agos = knie.agonisten.map(keyVonId);
  const w = bewerteMuskeln(knie, agos, keyVonId, name);
  assert.equal(w.richtig, true);
  assert.deepEqual(w.fehlend, []);
  const fehlt = bewerteMuskeln(knie, agos.slice(1), keyVonId, name);
  assert.equal(fehlt.richtig, false);
  assert.equal(fehlt.fehlend.length, 1);
  assert.equal(bewerteMuskeln(knie, [], keyVonId, name).richtig, false);
});

test("Wertung: Synergisten sind Bonus, Antagonist ist Fehler mit Erklärung, Fremdes auch", () => {
  const hf = alle.find((b) => b.id === "huefte-flexion");
  const hAgos = hf.agonisten.map(keyVonId);
  const bonus = bewerteMuskeln(hf, [...hAgos, keyVonId(hf.synergisten[0])], keyVonId, name);
  assert.equal(bonus.richtig, true);
  assert.equal(bonus.bonus.length, 1);
  assert.equal(bonus.bonusText, "+1 Mitspieler gefunden");
  const agos = knie.agonisten.map(keyVonId);
  const anta = keyVonId(knie.antagonisten[0]);
  const fehler = bewerteMuskeln(knie, [...agos, anta], keyVonId, name);
  assert.equal(fehler.richtig, false);
  assert.match(fehler.erklaerungen[0], /Gegenspieler/);
  assert.ok(fehler.erklaerungen[0].includes(name(anta)));
  const fremd = bewerteMuskeln(knie, [...agos, "muskel:M. deltoideus"], keyVonId, name);
  assert.equal(fremd.richtig, false);
  assert.deepEqual(fremd.fremd, ["muskel:M. deltoideus"]);
});

test("Ebene: jede Bewegung mit Normwert hat Ebene, senkrechte Achsen, Gelenk", () => {
  const gelenke = new Set(struk.gelenke.map((g) => g.id));
  for (const b of alle.filter((x) => x.normwert !== null)) {
    const e = ebeneVon(b);
    assert.ok(e, `${b.id}: keine Ebene`);
    const punkt = (u, v) => u.reduce((s, x, i) => s + x * v[i], 0);
    assert.equal(punkt(e.nullrichtung, e.richtung), 0, `${b.id}: Null und Richtung nicht senkrecht`);
    assert.equal(punkt(e.nullrichtung, e.normale), 0, `${b.id}: Null liegt nicht in der Ebene`);
    assert.equal(punkt(e.richtung, e.normale), 0, `${b.id}: Richtung liegt nicht in der Ebene`);
    const ids = gelenkIdsVon(b);
    assert.ok(ids.length, `${b.id}: kein Gelenk`);
    for (const g of ids) assert.ok(gelenke.has(g), `${b.id}: Gelenk ${g}`);
  }
});

test("Ebenen: Knieflexion sagittal, Hüftabduktion frontal, Rotation transversal", () => {
  assert.equal(ebeneVon(knie).ebene, "sagittal");
  assert.equal(ebeneVon(alle.find((b) => b.id === "huefte-abduktion")).ebene, "frontal");
  assert.equal(ebeneVon(alle.find((b) => b.id === "huefte-innenrotation")).ebene, "transversal");
  // Knieflexion: Ferse nach hinten (−z), Bein nach unten
  assert.deepEqual(ebeneVon(knie).richtung, [0, 0, -1]);
  assert.deepEqual(ebeneVon(knie).nullrichtung, [0, -1, 0]);
});

test("Drehpunkt: Wahrzeichen aus den Daten, sonst die Gelenkmitte", () => {
  const huefte = alle.find((b) => b.id === "huefte-flexion");
  assert.equal(drehpunktVon(huefte).wahrzeichen, "trochanter-major");
  assert.equal(drehpunktVon(knie).wahrzeichen, null);
  assert.deepEqual(drehpunktVon(knie).gelenke, ["kniegelenk"]);
  for (const b of alle.filter((x) => x.drehpunkt && x.normwert !== null)) {
    const w = drehpunktVon(b).wahrzeichen;
    if (w) assert.ok(nachId.get(w)?.anker?.length, `${b.id}: Wahrzeichen ${w}`);
  }
});

test("Gelenk → Bewegungen", () => {
  const h = bewegungenFuerGelenke(alle, ["hueftgelenk-l"]);
  assert.equal(h.length, 6);
  assert.ok(h.every((b) => b.id.startsWith("huefte-")));
});

test("Suche: Knieflexion, Abduktion Hüfte", () => {
  assert.equal(sucheBewegungen(alle, "Knieflexion")[0].id, "knie-flexion");
  assert.equal(sucheBewegungen(alle, "abduktion huefte")[0].id, "huefte-abduktion");
  assert.deepEqual(sucheBewegungen(alle, "ab"), []);
});

test("Frage und Schlüssel", () => {
  assert.equal(frageText(knie), "Welche Muskeln arbeiten bei der Flexion im Kniegelenk?");
  assert.equal(schluesselVon("knie-flexion"), "bewegung:knie-flexion");
  assert.equal(idAusSchluessel("bewegung:knie-flexion"), "knie-flexion");
  assert.equal(idAusSchluessel("muskel:x"), null);
});

test("Normwert-Chips: richtiger Wert dabei, andere außerhalb der Spanne; Toleranz = Spanne", () => {
  const c = normwertChips(alle, knie, () => 0.3);
  assert.ok(c.werte.includes(140));
  assert.equal(c.werte.length, 4);
  assert.ok(c.werte.filter((w) => w >= 130 && w <= 160).length === 1);
  assert.equal(normwertRichtig(knie, 150), true);
  assert.equal(normwertRichtig(knie, 100), false);
  assert.equal(normwertChips(alle, alle.find((b) => b.normwert === null)), null);
});

test("Kapitel: je Gelenk eines, alle Bewegungen genau einmal", () => {
  const k = kapitelBewegungen(alle);
  assert.equal(k.reduce((n, x) => n + x.schluessel.length, 0), 66);
  assert.ok(k.find((x) => x.titel === "Bewegungen: Kniegelenk"));
});

test("Rotation nach rechts: Muskeln, die zur Gegenseite drehen, stehen links", () => {
  const b = alle.find((x) => x.id === "ws-rotation");
  const r = rollenVon(b);
  assert.equal(r.get("obliquus-internus-abdominis-r"), "agonist1");
  assert.equal(r.get("obliquus-externus-abdominis-l"), "agonist1");
  assert.equal(r.get("multifidi-l"), "agonist1");
  for (const id of ["trapezius-descendens-l", "longissimus-capitis-r"]) assert.equal(r.has(id), false, `${id} dreht nur Kopf und Hals`);
  for (const id of ["obliquus-externus-abdominis-r", "multifidi-r", "obliquus-internus-abdominis-l"]) assert.equal(r.has(id), false, id);
  // Die Gegenseite dreht zurück: beim Antippen keine Rolle. Ein rein rechts gelisteter Muskel zählt sonst auf beiden Seiten.
  assert.equal(rolleVon(b, "obliquus-externus-abdominis-r"), null);
  assert.equal(rolleVon(b, "obliquus-internus-abdominis-l"), null);
  assert.equal(rolleVon(knie, knie.agonisten[0].replace(/-r$/, "-l")), "agonist1");
});

test("Zeigerrichtung: Großzehe spreizt nach medial, Kleinfinger opponiert nach lateral, Zehen II–V wie bisher", () => {
  const richtung = (id) => ebeneVon({ id }).richtung[0]; // rechts: +1 = medial, −1 = lateral
  assert.equal(richtung("zehe1-abduktion"), 1);
  assert.equal(richtung("zehe1-adduktion"), -1);
  assert.equal(richtung("zehen2-5-abduktion"), -1);
  assert.equal(richtung("kleinfinger-opposition"), -1);
  assert.equal(richtung("daumen-opposition"), 1);
});

test("Unterarm: der Winkelmesser sitzt am Radiuskopf", () => {
  assert.equal(drehpunktVon(alle.find((b) => b.id === "unterarm-pronation")).wahrzeichen, "caput-radii");
  assert.ok(nachId.get("caput-radii").anker?.[0]);
});

test("Daten: kein Verweis auf das Schulskript (Quellen, Hinweise, Namen)", () => {
  for (const b of alle) assert.ok(!/skript/i.test(JSON.stringify(b)), b.id);
});

test("Suche: Bewegungen auch auf Deutsch und mit „Hüft…“", () => {
  const erste = (text) => sucheBewegungen(daten.bewegungen, text)[0]?.id;
  for (const [text, id] of [["Hüftbeugung", "huefte-flexion"], ["Hüftflexion", "huefte-flexion"], ["Hüftstreckung", "huefte-extension"], ["Hüftabduktion", "huefte-abduktion"], ["Knie beugen", "knie-flexion"], ["Kniebeugung", "knie-flexion"],
    ["Ellbogen Flexion", "ellenbogen-flexion"], ["Ellenbogen beugen", "ellenbogen-flexion"], ["Dorsalflexion", "osg-dorsalextension"], ["Hüftaußenrotation", "huefte-aussenrotation"]]) assert.equal(erste(text), id, text);
});
