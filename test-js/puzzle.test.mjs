// Körper-Puzzle: Teile, Umfang je Thema, Erkennung nach Klang, Sofort-Regel beim Tippen, Tipps, gemerkter Stand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { anfang, baueTeile, baueVerzeichnis, erkenne, erstellePuzzle, giltSofort, puzzleSpeicher, standName, tippText, umfang } from "../app/js/puzzle.js";
import { muskelgruppen } from "../app/js/aufzaehlen.js";
import { THEMEN } from "../app/js/lernauswahl.js";

const { strukturen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const TEILE = baueTeile(strukturen);
const VERZEICHNIS = baueVerzeichnis(TEILE.filter((t) => t.skript || t.typ === "knochen"), strukturen, muskelgruppen(strukturen));
const ALLES = ["knochen", "baender", "muskeln", "nerven"];
const namen = (text) => erkenne(text, VERZEICHNIS).teile.map((t) => t.teil.name);
const fuer = (themen, arten = ["knochen", "muskeln"]) => umfang(TEILE, { themen, arten }, nachId);
const puzzle = (themen, arten, rest = {}) => erstellePuzzle({ teile: fuer(themen, arten).teile, verzeichnis: VERZEICHNIS, ...rest });

test("Teile: beide Seiten zusammen, nummerierte Knochen als Reihe, jede ID genau einmal", () => {
  const femur = TEILE.find((t) => t.name === "Femur");
  assert.deepEqual(femur.ids.map((id) => nachId.get(id).seite).sort(), ["links", "rechts"]);
  assert.ok(TEILE.find((t) => t.name === "Costae").ids.length >= 24);
  const ids = TEILE.flatMap((t) => t.ids);
  assert.equal(new Set(ids).size, ids.length);
});

test("Umfang: jedes Thema hat Teile, das Gerüst sind Knochen, nichts steht doppelt", () => {
  for (const { id } of THEMEN) {
    const u = fuer([id], ALLES);
    assert.ok(u.teile.length > 1, `${id}: ${u.teile.length}`);
    const muskeln = fuer([id], ["muskeln"]);
    for (const g of muskeln.geruest) assert.equal(nachId.get(g).typ, "knochen", g);
    const alle = [...u.teile.flatMap((t) => t.ids), ...u.geruest, ...u.zugabe];
    assert.equal(new Set(alle).size, alle.length, `${id}: doppelt`);
  }
  const huefte = fuer(["huefte"]).teile.map((t) => t.name);
  for (const n of ["Os coxae", "Femur", "M. gluteus maximus", "M. gracilis"]) assert.ok(huefte.includes(n), n);
  assert.ok(!huefte.includes("M. deltoideus"));
  assert.deepEqual(fuer(["huefte"], []).teile, []);
});

test("Erkennung: Jeder Name findet genau sein Teil", () => {
  for (const t of TEILE.filter((x) => x.skript || x.typ === "knochen")) {
    const treffer = namen(t.name);
    assert.ok(treffer.includes(t.name), `${t.name} → ${treffer}`);
  }
});

test("Erkennung: Verhörtes, Umgangssprache, Aufzählungen und Kurzformen", () => {
  const FAELLE = {
    "aufs Coxe": ["Os coxae"],
    "Musculus Glacivis": ["M. gracilis"],
    Glacivis: ["M. gracilis"],
    "Muskulus Sartorius": ["M. sartorius"],
    "Bizeps femoris": ["M. biceps femoris"],
    "femur tibia fibula": ["Femur", "Tibia", "Fibula"],
    "Oberschenkelknochen und Kniescheibe": ["Femur", "Patella"],
    "adductor longus, brevis, magnus": ["M. adductor longus", "M. adductor brevis", "M. adductor magnus"],
    "Musculus gluteus maximus und medius": ["M. gluteus maximus", "M. gluteus medius"],
    "nervus subclavius": ["N. subclavius"],
    Quadriceps: ["M. rectus femoris", "M. vastus medialis", "M. vastus lateralis", "M. vastus intermedius"],
    "Triceps surae": ["M. gastrocnemius", "M. soleus"],
    Iliopsoas: ["M. psoas major", "M. iliacus"],
    "Peroneus longus": ["M. fibularis longus"],
    Ischiasnerv: ["N. ischiadicus"],
    Schneidermuskel: ["M. sartorius"],
    "vorderes Kreuzband": ["Lig. cruciatum anterius"],
    Rippen: ["Costae"],
  };
  for (const [text, soll] of Object.entries(FAELLE)) assert.deepEqual(namen(text).sort(), [...soll].sort(), text);
});

test("Erkennung: Ähnliches wird nicht verwechselt, Unbekanntes nicht geraten", () => {
  assert.deepEqual(namen("Musculus adductor hallucis"), ["M. adductor hallucis"]);
  assert.deepEqual(namen("Musculus abductor hallucis"), ["M. abductor hallucis"]);
  assert.deepEqual(namen("tibialis anterior"), ["M. tibialis anterior"]);
  assert.deepEqual(namen("tibialis posterior"), ["M. tibialis posterior"]);
  for (const text of ["xyz", "keine Ahnung", "gluteus", "der da"]) assert.deepEqual(namen(text), [], text);
});

test("Erkennung: Sammelnamen fragen weiter, Mehrdeutiges fragt nach, bekannte Nachbarn gehören nicht dazu", () => {
  for (const [text, titel] of [["Handwurzelknochen", "Handwurzelknochen"], ["Adduktoren", "Adduktoren"], ["Rotatorenmanschette", "Rotatorenmanschette"], ["ischiocrurale Muskulatur", "Ischiocrurale Muskeln"], ["Erector spinae", "Erector spinae"]]) {
    const r = erkenne(text, VERZEICHNIS);
    assert.deepEqual([r.teile.length, r.sammel.map((s) => s.titel)], [0, [titel]], text);
    assert.ok(r.sammel[0].teile.length > 1, text);
  }
  assert.deepEqual(erkenne("Bizeps", VERZEICHNIS).mehrdeutig[0].map((t) => t.name).sort(), ["M. biceps brachii", "M. biceps femoris"]);
  assert.deepEqual(erkenne("Trochanter major", VERZEICHNIS).fremd, ["Trochanter major"]);
  // im Puzzle „Hüfte & Knie“ kommt nur einer vor: Dann ist es eindeutig
  assert.deepEqual(puzzle(["knie"]).nenne("Bizeps").neu.map((n) => n.teil.name), ["M. biceps femoris"]);
  // „schlanker Muskel“ heißen Gracilis und Procerus: Im Puzzle zählt der aus dem Skript
  assert.deepEqual(puzzle(["huefte"]).nenne("schlanker Muskel").neu.map((n) => n.teil.name), ["M. gracilis"]);
});

test("Beim Tippen: sofort, wenn der Name eindeutig zu Ende ist, sonst erst mit Enter oder Komma", () => {
  const p = puzzle(["unterschenkel"]);
  assert.equal(p.sofort("Tibi"), false);
  assert.equal(p.sofort("Tibia"), false, "könnte „Tibialis anterior“ werden");
  assert.equal(p.sofort("Tibia,"), true);
  assert.equal(p.sofort("tibialis anterior"), true);
  assert.equal(giltSofort("Glacivis", VERZEICHNIS), false, "Verhörtes gilt erst mit Enter");
  assert.equal(p.sofort("Deltamuskel"), false, "gehört nicht dazu");
  p.nenne("tibialis anterior");
  assert.equal(p.sofort("tibialis anterior"), false, "schon genannt");
});

test("Spiel: Nennen, Doppeltes, Fremdes, fertig", () => {
  const p = puzzle(["huefte"], ["knochen"]);
  const alle = p.offen().map((t) => t.name);
  assert.deepEqual(p.nenne("aufs Coxe").neu.map((n) => [n.teil.name, n.hilfe]), [["Os coxae", false]]);
  assert.deepEqual(p.nenne("Os coxae").schon.map((t) => t.name), ["Os coxae"]);
  assert.deepEqual(p.nenne("Musculus deltoideus").fremd, ["M. deltoideus"]);
  assert.deepEqual(p.stand(), { da: 1, von: alle.length });
  for (const n of alle) p.nenne(n);
  assert.equal(p.fertig(), true);
  assert.deepEqual(p.mitHilfe(), []);
});

test("Tipps: erst die Stelle, dann der Anfang, dann der Name; ab dem Anfang zählt es als Hilfe", () => {
  const p = puzzle(["huefte"], ["muskeln"]);
  const [erster, zweiter, dritter] = p.offen();
  const eins = p.hilf();
  assert.deepEqual([eins.teil, eins.stufe, tippText(eins)], [erster, 1, "Ein Muskel leuchtet. Wie heißt er?"]);
  assert.deepEqual(p.nenne(erster.name).neu.map((n) => n.hilfe), [false], "nur die Stelle gesehen");
  assert.equal(p.tipp(), null);
  p.hilf();
  assert.equal(tippText(p.hilf()), anfang(zweiter.name));
  assert.deepEqual(p.nenne(zweiter.name).neu.map((n) => n.hilfe), [true]);
  p.hilf(), p.hilf();
  const geloest = p.hilf();
  assert.deepEqual([geloest.teil, geloest.stufe], [dritter, 3]);
  assert.deepEqual(p.mitHilfe(), [zweiter.id, dritter.id]);
  const ziel = p.offen().at(-1);
  assert.equal(p.hilf(ziel).teil, ziel, "ein angetipptes Teil geht vor");
  p.lassAus();
  assert.notEqual(p.hilf().teil, ziel);
  assert.equal(anfang("M. gluteus maximus"), "M. g… m…");
});

test("Gemerkter Stand: je Spielart und Umfang, Unbekanntes entfällt, kaputter Speicher stört nicht", () => {
  const daten = new Map();
  const lager = { getItem: (k) => daten.get(k) ?? null, setItem: (k, v) => daten.set(k, v) };
  const s = puzzleSpeicher(lager);
  const auf = standName({ spiel: "aufbauen", themen: ["huefte"], arten: ["knochen"] }), ab = standName({ spiel: "abbauen", themen: ["huefte"], arten: ["knochen"] });
  assert.notEqual(auf, ab);
  s.merke(auf, { da: ["knochen|Femur", "gibt|es nicht"], hilfe: ["knochen|Femur"] }, 5);
  s.merkeWahl({ spiel: "abbauen", thema: "huefte", arten: ["knochen"] });
  assert.equal(s.stand(ab), null);
  const p = puzzle(["huefte"], ["knochen"], s.stand(auf));
  assert.deepEqual([p.genannt(), p.mitHilfe()], [["knochen|Femur"], ["knochen|Femur"]]);
  assert.deepEqual(s.wahl(), { spiel: "abbauen", thema: "huefte", arten: ["knochen"] });
  s.merke(auf, { da: [], hilfe: [] }, 6);
  assert.equal(s.stand(auf), null);
  daten.set("atlas-puzzle", "{kaputt");
  assert.deepEqual([s.wahl(), s.stand(auf)], [null, null]);
  const zu = puzzleSpeicher({ getItem() { throw new Error("zu"); }, setItem() { throw new Error("zu"); } });
  assert.doesNotThrow(() => zu.merke(auf, { da: ["x"], hilfe: [] }, 1));
  assert.equal(zu.wahl(), null);
});

test("Hören: „medialer Meniskus“ meint den Meniscus medialis, auch mitten in einer Aufzählung", () => {
  assert.deepEqual(namen("medialer Meniskus"), ["Meniscus medialis"]);
  assert.deepEqual(namen("Femur, lateraler Meniskus, Tibia"), ["Femur", "Meniscus lateralis", "Tibia"]);
  assert.deepEqual(namen("medialer Vastus und lateraler Vastus"), ["M. vastus medialis", "M. vastus lateralis"]);
  assert.deepEqual(namen("Vastus medialis, lateralis"), ["M. vastus medialis", "M. vastus lateralis"]);
});

test("Hören: Synonyme aus der Suche gelten, solange nur ein Teil so heißt", () => {
  assert.deepEqual(namen("großer Gesäßmuskel, Schneidermuskel und Schlankmuskel"), ["M. gluteus maximus", "M. sartorius", "M. gracilis"]);
  assert.deepEqual(namen("zweiköpfiger Oberarmmuskel"), ["M. biceps brachii"]);
  assert.deepEqual(namen("Oberarmmuskel"), ["M. brachialis"]);
  assert.deepEqual(namen("LCA"), ["Lig. cruciatum anterius"]);
  assert.deepEqual(namen("Ellennerv und Speichennerv"), ["N. ulnaris", "N. radialis"]);
  assert.deepEqual(namen("Kaumuskel"), [], "eine Gruppe, kein Name");
});

test("Hören: „großer, mittlerer und kleiner Gesäßmuskel“ sind drei, ein fremdes Wort davor zählt nichts", () => {
  assert.deepEqual([...namen("großer, mittlerer und kleiner Gesäßmuskel")].sort(), ["M. gluteus maximus", "M. gluteus medius", "M. gluteus minimus"]);
  assert.deepEqual([...namen("langer und kurzer Wadenbeinmuskel")].sort(), ["M. fibularis brevis", "M. fibularis longus"]);
  assert.deepEqual(namen("bitte kleiner Gesäßmuskel"), ["M. gluteus minimus"]);
});
