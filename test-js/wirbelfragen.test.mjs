// Mündliche Prüfung über die Wirbelsäule: Abschnitt, Merkmale, Bänder oder Bewegungssegment.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ABSCHNITTE, bewerteMerkmale, genannteAbschnitte, wirbelGespraech, wirbelGespraeche } from "../app/js/wirbelfragen.js";
import { bewerteListe, erstellePruefung, hatKarte, loesung } from "../app/js/pruefung.js";
import { schluessel } from "../app/js/pruefen.js";
import { baueBewertungskontext } from "../app/js/bewertung.js";

const { strukturen, quellen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const a = (id) => ABSCHNITTE.find((x) => x.id === id);
const merkmale = (id, antwort) => bewerteMerkmale({ antwort, erwartet: a(id).merkmale, mindestens: 2 });
const namen = (r) => r.getroffen.map((x) => x.begriff);

test("Wirbel: drei Gespräche mit je drei Fragen, alles im Modell, jedes mit Quelle", () => {
  const alle = wirbelGespraeche(strukturen, null, () => 0.5);
  assert.deepEqual(alle.map((g) => g.struktur.latein), ["Halswirbel", "Brustwirbel", "Lendenwirbel"]);
  for (const g of alle) {
    assert.equal(hatKarte(g.struktur), false);
    assert.equal(g.schritte.length, 3);
    for (const s of g.schritte) {
      for (const id of [...s.sicht, ...s.rahmen, ...s.erwartet.flatMap((e) => e.ids)]) assert.ok(nachId.has(id), id);
      assert.ok(s.erwartet.length >= s.mindestens);
      assert.doesNotMatch(loesung(g.struktur, s).map((z) => `${z.titel}${z.text}`).join(), /undefined/);
      assert.equal(s.frage.includes(g.struktur.latein), false, "die Frage verrät den Abschnitt nicht");
    }
    for (const q of g.struktur.quellen) assert.match(q.url, /^https:\/\/(flexikon\.doccheck\.com\/de|de\.wikipedia\.org\/wiki)\//);
  }
});

test("Wirbel: Abschnitt in vielen Schreibweisen, Aufzählen und Verneintes zählen nicht", () => {
  for (const [antwort, soll] of [["Halswirbelsäule", ["hals"]], ["HWS", ["hals"]], ["zervikal", ["hals"]], ["das ist ein Brustwirbel", ["brust"]], ["thorakal", ["brust"]], ["Lendenwirbel", ["lende"]], ["lumbal", ["lende"]],
    ["nicht Hals, sondern Lende", ["lende"]], ["kein Brustwirbel", []], ["Brust, nein, Lende", ["lende"]], ["Hals, Brust oder Lende", ["hals", "brust", "lende"]], ["", []], ["keine Ahnung", []]])
    assert.deepEqual(genannteAbschnitte(antwort), soll, antwort);
});

test("Wirbel: Merkmale in freier Rede, in jeder Reihenfolge", () => {
  assert.equal(merkmale("hals", "gespaltener Dornfortsatz und Foramina transversaria").sicher, true);
  assert.equal(merkmale("hals", "der Dornfortsatz ist zweigeteilt und es gibt Löcher in den Querfortsätzen").sicher, true);
  assert.equal(merkmale("hals", "das Wirbelloch ist dreieckig, Processus spinosus gespalten").sicher, true);
  assert.equal(merkmale("brust", "Gelenkflächen für die Rippen und ein rundes Wirbelloch").sicher, true);
  assert.equal(merkmale("brust", "Fovea costalis, Dornfortsätze zeigen schräg nach unten").sicher, true);
  assert.equal(merkmale("lende", "großer Wirbelkörper, Processus costales").sicher, true);
  assert.equal(merkmale("lende", "massiver Körper, der Dornfortsatz geht gerade nach hinten").sicher, true);
  assert.equal(namen(merkmale("lende", "bohnenförmig")).length, 1);
  assert.equal(merkmale("lende", "die Gelenkfortsätze stehen sagittal, Processus mamillares").sicher, true);
  assert.equal(merkmale("hals", "Tuberculum anterius und posterius, Foramen transversarium").sicher, true);
  assert.deepEqual(namen(merkmale("brust", "Kontaktflächen zu den Rippen")), ["Gelenkflächen für die Rippen (Foveae costales)"]);
});

test("Wirbel: Merkmale eines anderen Abschnitts und Verneintes zählen nicht", () => {
  assert.deepEqual(namen(merkmale("brust", "Rippenfortsätze, gespaltener Dornfortsatz, dreieckiges Wirbelloch")), []);
  assert.deepEqual(namen(merkmale("lende", "Rippengelenkflächen, rundes Wirbelloch, gespaltener Dornfortsatz")), []);
  assert.deepEqual(namen(merkmale("hals", "rundes Foramen vertebrale, kurze Querfortsätze, großer Wirbelkörper")), []);
  assert.deepEqual(namen(merkmale("hals", "Dornfortsatz nicht gespalten")), []);
});

test("Wirbel: Bänder und Bewegungssegment zählen in üblichen Schreibweisen", () => {
  const schritt = (id, n) => wirbelGespraech(a(id), a(id).wirbel[0], nachId).schritte[n];
  const p = (s, antwort) => bewerteListe({ antwort, erwartet: s.erwartet, mindestens: s.mindestens });
  const b = schritt("brust", 2);
  assert.ok(p(b, "vorderes und hinteres Längsband, Ligamentum flavum").sicher);
  assert.ok(p(b, "Ligamentum longitudinale anterius und posterius, Ligamentum supraspinale").sicher);
  assert.deepEqual(namen(p(b, "Ligamentum longitudinale anterius")), ["Lig. longitudinale anterius"]);
  assert.deepEqual(namen(p(b, "Ligamenta interspinalia")), ["Ligg. interspinalia"]);
  const s = schritt("lende", 2);
  assert.ok(p(s, "zwei Wirbel, die Bandscheibe dazwischen und die Bänder").sicher);
  assert.ok(p(s, "zwei Wirbel, Bandscheibe und die Muskeln dazu").sicher);
  assert.deepEqual(namen(p(s, "Bandscheibe")), ["Bandscheibe"]);
  assert.deepEqual(namen(p(s, "Facettengelenke")), ["Wirbelbogengelenke"]);
});

test("Wirbel: nur, wenn ein typischer Wirbel zum Stoff gehört; ganzes Gespräch mit Nachfrage", () => {
  assert.deepEqual(wirbelGespraeche(strukturen, new Set([schluessel(nachId.get("vertebra-l3"))]), () => 0.9).map((g) => [g.struktur.latein, g.schritte[0].sicht[0]]), [["Lendenwirbel", "vertebra-l3"]]);
  assert.deepEqual(wirbelGespraeche(strukturen, new Set([schluessel(nachId.get("femur-r"))])), []);
  const p = erstellePruefung({ plan: [wirbelGespraech(a("lende"), "vertebra-l3", nachId)], dauer: 5, uhr: () => 0, kontext: baueBewertungskontext(strukturen), quellen, nachhaken: true, mitZugabe: true });
  const falsch = p.antworte("Brustwirbel");
  assert.equal(falsch.sicher, false);
  assert.match(falsch.felder[0].zeilen[0].text, /Richtig ist: Lendenwirbel/);
  p.weiter();
  const halb = p.antworte("großer Wirbelkörper");
  assert.equal(halb.nachhaken, true);
  assert.equal(p.antworte("Rippenfortsätze").sicher, true);
  p.weiter();
  assert.match(p.aktuell().schritt.frage, /Bewegungssegment/);
});
