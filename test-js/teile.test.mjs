import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MIN_OFFEN, groessteLuecke, karteRein, leseOffen, noteMitRest, nurOffene, offenNach, ungefragt } from "../app/js/teile.js";
import { frage, mitFunktion, werte } from "../app/js/quiz.js";
import { baueSchritte, teileVon } from "../app/js/schritte.js";
import { bauePruefkontext } from "../app/js/quiz.js";
import { erstelleFortschritt } from "../app/js/fortschritt.js";
import { baueSicherung, liesSicherung } from "../app/js/sicherung.js";

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const kontext = bauePruefkontext(strukturen);
const supinator = strukturen.find((s) => s.typ === "muskel" && s.latein === "M. supinator");
const speicher = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

test("Gespeichertes: nur bekannte Teile, jeder einmal, feste Reihenfolge", () => {
  assert.deepEqual(leseOffen(["I", "x", "U", "I", 3]), ["U", "I"]);
  for (const roh of [undefined, null, "I", {}, 7]) assert.deepEqual(leseOffen(roh), []);
  assert.deepEqual(karteRein({ fach: 1, faellig: 2, z: 3, offen: ["zzz"], mehr: 1 }), { fach: 1, faellig: 2, z: 3 });
  assert.deepEqual(karteRein({ fach: 1, faellig: 2, z: 3, offen: ["I"] }), { fach: 1, faellig: 2, z: 3, offen: ["I"] });
});

test("Nach der Antwort: Richtiges erledigt, Falsches offen, Ungefragtes bleibt", () => {
  const w = [{ feld: "I", richtig: true }, { feld: "A", richtig: false }, { feld: "Funktion", richtig: null }];
  assert.deepEqual(offenNach(["U", "I"], w), ["U", "A"]);
  assert.deepEqual(offenNach(undefined, [{ feld: "name", richtig: true }]), []);
  assert.deepEqual(ungefragt(["U", "I"], w), ["U"]);
});

test("Bleibt Ungefragtes offen, steigt die Karte nicht; „Nochmal“ bleibt „Nochmal“", () => {
  assert.equal(noteMitRest("gut", ["U"]), "schwer");
  assert.equal(noteMitRest("leicht", ["U"]), "schwer");
  assert.equal(noteMitRest("nochmal", ["U"]), "nochmal");
  assert.equal(noteMitRest("gut", []), "gut");
});

test("Die Frage nur mit den offenen Teilen: Name als Überschrift, die Lösung bleibt dieselbe", () => {
  const ganz = frage(supinator, kontext.nachId);
  const alle = teileVon(supinator, ganz);
  assert.deepEqual(alle, ["name", "U", "A", "I", "Funktion"]);
  const nurI = nurOffene(ganz, ["I"], alle, supinator.latein);
  assert.deepEqual(nurI.felder.map((f) => f.name), ["I"]);
  assert.equal(nurI.felder[0].loesung, ganz.felder.find((f) => f.name === "I").loesung);
  assert.equal(nurI.ueberschrift, "M. supinator");
  assert.equal(nurI.schluessel, ganz.schluessel);
  assert.equal("ueberschrift" in nurOffene(ganz, ["name", "I"], alle, supinator.latein), false, "der Name wird gefragt, also nicht verraten");
  assert.equal(nurOffene(ganz, [], alle, "x"), ganz);
  assert.equal(nurOffene(ganz, alle, alle, "x"), ganz, "alles offen: die ganze Frage");
  assert.equal(nurOffene(ganz, ["M"], alle, "x"), ganz, "ein Teil, den es hier nicht gibt, zählt nicht");
});

test("Freitext: Eine offene Funktion wird mitgefragt, sonst bliebe sie für immer offen und die Karte stiege nie", () => {
  const ganz = frage(supinator, kontext.nachId);
  const alle = teileVon(supinator, ganz);
  const felder = (offen) => mitFunktion(nurOffene(ganz, offen, alle, supinator.latein), offen, supinator).felder.map((f) => f.name);
  assert.deepEqual(felder([]), ["name", "U", "A", "I"], "ohne Lücke bleibt der Freitext kurz");
  assert.deepEqual(felder(["I"]), ["I"]);
  assert.deepEqual(felder(["Funktion"]), ["Funktion"]);
  assert.deepEqual(felder(["U", "Funktion"]), ["U", "Funktion"]);
  assert.deepEqual(felder(alle), alle);
  const nurTeil = nurOffene(ganz, ["U"], alle, supinator.latein); // Runde nur zum Ursprung, die Funktion ist auch offen
  assert.deepEqual(mitFunktion(nurTeil, ["U", "Funktion"], supinator).felder.map((f) => f.name), ["U"]);

  const daten = mitFunktion(nurOffene(ganz, ["Funktion"], alle, supinator.latein), ["Funktion"], supinator);
  assert.match(daten.felder[0].loesung, /Supination/);
  assert.equal(werte(daten, { Funktion: "Supination" }, supinator, kontext)[0].richtig, null, "selbst bewertet, wie Ursprung und Ansatz");
  assert.equal(werte(daten, {}, supinator, kontext)[0].richtig, false);
});

test("Ein offener Teil, den die Karte nicht mehr hat, hält sie nicht auf", () => {
  assert.deepEqual(ungefragt(["M", "U"], [{ feld: "U", richtig: true }], ["name", "U", "A"]), []);
  assert.deepEqual(offenNach(["M", "U"], [{ feld: "A", richtig: true }], ["name", "U", "A"]), ["U"]);
});

test("Schritte: nur die offenen Teile, auch die Funktion, kein Zeigen ohne den Namen", () => {
  const ganz = frage(supinator, kontext.nachId);
  const alle = teileVon(supinator, ganz);
  const schritte = (offen) => baueSchritte({ art: "zeigen", struktur: supinator, fragenDaten: nurOffene(ganz, offen, alle, supinator.latein), strukturen, kontext, zufall: () => 0.3 });
  assert.deepEqual(schritte([]).map((s) => s.name), alle);
  assert.deepEqual(schritte(["Funktion"]).map((s) => s.name), ["Funktion"]);
  assert.deepEqual(schritte(["A", "I"]).map((s) => s.name), ["A", "I"]);
  assert.ok(schritte(["A", "I"]).every((s) => s.typ !== "zeigen"));
  assert.equal(schritte(["name"])[0].typ, "zeigen");
  assert.deepEqual([schritte(["name"])[0].kurz, schritte(["name"])[0].titel], ["Lage", "Lage"], "der Name steht in der Aufgabe, gewertet wird die Stelle");
});

test("Speichern: offene Teile überleben Neustart, Sicherung und Rückgängig; ohne Angabe bleiben sie stehen", () => {
  const ablage = speicher();
  const zeit = 1_798_000_000_000;
  const f = erstelleFortschritt({ speicher: ablage, uhr: () => zeit });
  f.bewerte("muskel:M. supinator", "nochmal", { offen: ["I"] });
  assert.deepEqual(f.karte("muskel:M. supinator").offen, ["I"]);
  f.bewerte("muskel:M. supinator", "gut"); // „Wer bin ich?“ sagt nichts über Teile
  assert.deepEqual(f.karte("muskel:M. supinator").offen, ["I"]);
  assert.deepEqual(erstelleFortschritt({ speicher: ablage, uhr: () => zeit }).karte("muskel:M. supinator").offen, ["I"]);

  const text = baueSicherung(f.auszug(), zeit);
  assert.deepEqual(liesSicherung(text, zeit).stand.karten["muskel:M. supinator"].offen, ["I"]);

  const vorher = f.momentaufnahme();
  f.vergiss(["muskel:M. supinator"]);
  f.stelleWiederHer(vorher);
  assert.deepEqual(f.karte("muskel:M. supinator").offen, ["I"]);

  f.bewerte("muskel:M. supinator", "gut", { offen: [] });
  assert.equal("offen" in f.karte("muskel:M. supinator"), false);
});

test("Größte Lücke: der Teil mit den meisten offenen Muskeln, erst ab drei", () => {
  const karten = { a: ["I"], b: ["I", "U"], c: ["I"], d: ["U"], e: undefined };
  const karte = (k) => ({ offen: karten[k] });
  assert.deepEqual(groessteLuecke(Object.keys(karten), karte), { teil: "I", name: "Innervation", schluessel: ["a", "b", "c"] });
  assert.equal(groessteLuecke(["a", "b"], karte), null);
  assert.equal(MIN_OFFEN, 3);
});
