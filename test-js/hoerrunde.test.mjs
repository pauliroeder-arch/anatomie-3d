import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LAENGSTE, RUNDE, erstelleRunde, vorlesetext, vorratAus, waehleFragen } from "../app/js/hoerrunde.js";

const { strukturen } = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const vorrat = vorratAus(strukturen);
const wuerfel = (z = 7) => () => (z = (z * 16807) % 2147483647) / 2147483647;

test("Vorlesetext: Quellen weg, Kürzel ausgeschrieben, Bereiche, Brüche und Klammern sprechbar", () => {
  for (const [karte, gesprochen] of [
    ["N. femoralis (L2–L4)", "Nervus femoralis, L 2 bis L 4"],
    ["Knie: Extension (DC, WP); bei gebeugtem Knie Außenrotation (WP)", "Knie: Extension, bei gebeugtem Knie Außenrotation"],
    ["Seitenflächen Wirbelkörper Th12–L4, Procc. costales L1–L5", "Seitenflächen Wirbelkörper TH 12 bis L 4, Processus costales L 1 bis L 5"],
    ["Basis Endphalangen II–V", "Basis Endphalangen zwei bis fünf"],
    ["Facies lateralis fibulae (proximale 2/3)", "Facies lateralis fibulae, proximale zwei Drittel"],
    ["Caput ulnare: Olecranon (medial) und obere 2/3 des Hinterrands", "Caput ulnare: Olecranon, medial, und obere zwei Drittel des Hinterrands"],
    ["SIAS", "Spina iliaca anterior superior"],
    ["unterstützt die Plantarflexion im OSG", "unterstützt die Plantarflexion im oberen Sprunggelenk"],
    ["N. tibialis (L4–L5)*", "Nervus tibialis, L 4 bis L 5"],
    ["Angulus costae der (5.) 6.–12. Rippe", "Angulus costae der 5. oder 6. bis 12. Rippe"],
    ["Rippenknorpel 9(10)–12", "Rippenknorpel 9 oder 10 bis 12"],
    ["Abduktion über 60°", "Abduktion über 60 Grad"],
  ]) assert.equal(vorlesetext(karte), gesprochen);
});

test("Vorrat: Fragen im richtigen Fall, nichts Unsprechbares, links und rechts nur einmal", () => {
  assert.ok(vorrat.length > 400, String(vorrat.length));
  assert.equal(new Set(vorrat.map((e) => e.schluessel)).size, vorrat.length);
  const frage = (latein, feld) => vorrat.find((e) => e.struktur.latein === latein && e.feld === feld)?.frage;
  assert.equal(frage("M. psoas major", "u"), "Wo entspringt der Musculus psoas major?");
  assert.equal(frage("M. psoas major", "i"), "Welcher Nerv versorgt den Musculus psoas major?");
  assert.equal(frage("Mm. lumbricales pedis", "a"), "Wo setzen die Musculi lumbricales pedis an?");
  assert.equal(frage("Diaphragma", "f"), "Welche Funktion hat das Diaphragma?");
  for (const e of vorrat) {
    assert.ok(e.antwort.length <= LAENGSTE, e.schluessel);
    assert.doesNotMatch(e.antwort, /[*…()„“/+°%;]|\b(?:DC|WP|Kenhub|MT|OSG|USG|SIAS|SIAI|HWS|LWS|BWS)\b|Abschnitt \d|\b\p{L}{1,4}\. ?\p{Ll}/u, `${e.schluessel}: ${e.antwort}`);
    assert.match(e.antwort, /^[\p{L}\d].*[\p{L}\d]$/u, `${e.schluessel}: ${e.antwort}`);
  }
});

test("Doppeltes aus zwei Quellen fällt weg, Gleiches an einem anderen Gelenk bleibt", () => {
  const antwort = (latein) => vorrat.find((e) => e.struktur.latein === latein && e.feld === "f").antwort;
  assert.equal(antwort("M. obturatorius externus"), "Hüfte: Außenrotation, unterstützt die Adduktion");
  assert.equal(antwort("M. gracilis"), "Hüfte: Adduktion, Flexion, Innenrotation. Knie: Flexion und Innenrotation");
});

test("Auswahl: zehn verschiedene Muskeln, die letzte Runde kommt nicht gleich wieder, kleine Vorräte füllen auf", () => {
  const erste = waehleFragen(vorrat, { zufall: wuerfel() });
  assert.equal(erste.length, RUNDE);
  assert.equal(new Set(erste.map((e) => e.struktur.id)).size, RUNDE);
  const alt = erste.map((e) => e.schluessel);
  assert.ok(waehleFragen(vorrat, { zuletzt: alt, zufall: wuerfel(11) }).every((e) => !alt.includes(e.schluessel)));
  const einer = vorrat.filter((e) => e.struktur.latein === "M. psoas major");
  assert.equal(waehleFragen(einer, { zufall: wuerfel() }).length, einer.length);
});

test("Runde: „Nochmal“ kommt am Ende genau einmal wieder; nur das erste Urteil zählt; ohne Urteil zählt nichts", () => {
  const [a, b, c] = vorrat;
  const r = erstelleRunde([a, b, c]);
  assert.equal(r.werte(true), true);
  assert.equal(r.frage(), b);
  assert.equal(r.werte(false), true);
  assert.equal(r.werte(null), false);
  assert.equal(r.frage(), b);
  assert.deepEqual(r.stand(), { nr: 4, von: 4, sassen: 1, bewertet: 2 });
  assert.equal(r.werte(false), false);
  assert.equal(r.frage(), null);
  assert.deepEqual(r.stand(), { nr: 4, von: 4, sassen: 1, bewertet: 2 });
  assert.equal(r.werte(true), false);
});
