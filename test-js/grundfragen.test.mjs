// Mündliche Prüfung über Grundlagen: Gelenk, Knochenbau, Muskelschlingen, zweigelenkige Muskeln, Muskelarbeit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { genannteWahl, GRUNDLAGEN, grundGespraech, grundGespraeche, SCHLINGEN, ZWEIGELENKIG } from "../app/js/grundfragen.js";
import { erstellePruefung, FELD_TITEL, hatKarte, loesung, zeilenAus } from "../app/js/pruefung.js";
import { normalisiereBewegungen } from "../app/js/bewegung.js";
import { baueBewertungskontext } from "../app/js/bewertung.js";
import { kapitelAus, kapitelId } from "../app/js/heute.js";
import { schluessel } from "../app/js/pruefen.js";

const { strukturen, quellen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const bewegungen = normalisiereBewegungen(JSON.parse(await readFile(new URL("../app/data/bewegungen.json", import.meta.url), "utf8")));
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const kontext = baueBewertungskontext(strukturen);
const g = (id, zufall = () => 0) => grundGespraech(GRUNDLAGEN.find((x) => x.id === id), nachId, zufall);
/** Die Frage `n` eines Gesprächs beantworten, ohne Nachhaken. */
function antworte(gespraech, n, text) {
  const p = erstellePruefung({ plan: [{ ...gespraech, schritte: [gespraech.schritte[n]] }], dauer: 5, uhr: () => 0, kontext, quellen });
  return p.antworte(text).felder[0].bewertung;
}
const sicher = (id, n, text, zufall) => antworte(g(id, zufall), n, text).sicher;
const namen = (id, n, text, zufall) => antworte(g(id, zufall), n, text).getroffen.map((x) => x.begriff);

test("Grundlagen: sechs Gespräche, alles im Modell, jedes mit Quelle, Titel und Kapitel", () => {
  const alle = grundGespraeche(strukturen, null, () => 0);
  assert.deepEqual(alle.map((x) => x.struktur.latein), ["Echtes Gelenk", "Unechtes Gelenk", "Knochenbau", "Muskelschlingen der Scapula", "Zweigelenkige Muskeln", "Muskelarbeit"]);
  const kapitel = new Set(kapitelAus(strukturen).map((k) => k.id));
  for (const zufall of [() => 0, () => 0.4, () => 0.7, () => 0.99]) {
    for (const x of grundGespraeche(strukturen, null, zufall)) {
      assert.equal(hatKarte(x.struktur), false);
      assert.ok(kapitel.has(kapitelId({ typ: x.struktur.alsTyp, region: x.struktur.region })), `${x.key}: Kapitel ${x.struktur.region}`);
      assert.equal(new Set(x.schritte.map((s) => s.feld)).size, x.schritte.length, "jede Frage hat ihr eigenes Feld");
      for (const s of x.schritte) {
        for (const id of [...s.sicht, ...s.rahmen, ...s.erwartet.flatMap((e) => e.ids)]) assert.ok(nachId.has(id), id);
        for (const id of s.erwartet.flatMap((e) => e.ids)) assert.ok(s.sicht.includes(id), `${id} ist zu sehen`);
        assert.ok(FELD_TITEL[s.feld], s.feld);
        assert.ok(s.erwartet.length >= s.mindestens);
        assert.doesNotMatch(loesung(x.struktur, s).map((z) => `${z.titel}${z.text}`).join(), /undefined/);
        if (s.wertung !== "wahl") for (const e of s.erwartet) assert.equal(s.frage.includes(e.name), false, `„${s.frage}“ verrät ${e.name}`);
      }
      for (const q of x.struktur.quellen) assert.match(q.url, /^https:\/\/flexikon\.doccheck\.com\/de\//);
    }
  }
});

test("Grundlagen: Jede Lösung zählt als richtig, und kein Name nennt einen anderen mit", () => {
  for (const zufall of [() => 0, () => 0.4, () => 0.7, () => 0.99]) {
    for (const x of grundGespraeche(strukturen, null, zufall)) x.schritte.forEach((s, n) => {
      const alle = antworte(x, n, s.erwartet.map((e) => e.name).join(", "));
      assert.ok(alle.sicher && alle.getroffen.length === s.erwartet.length, `${x.key} ${s.id}`);
      if (s.wertung) return;
      for (const e of s.erwartet) for (const wort of [e.name, ...(e.auch ?? [])]) assert.deepEqual(antworte(x, n, wort).getroffen.map((r) => r.begriff), [e.name], `${x.key} ${s.id}: ${wort}`);
      assert.equal(antworte(x, n, "keine Ahnung").getroffen.length, 0);
    });
  }
});

test("Grundlagen: Entweder-oder, Verneintes meint das andere, beides zu nennen zählt nicht", () => {
  const art = { unecht: ["unecht", "synarthros"], echt: ["echt", "diarthros"] };
  for (const [text, soll] of [["unecht", ["unecht"]], ["ein unechtes Gelenk", ["unecht"]], ["Synarthrose", ["unecht"]], ["kein echtes Gelenk", ["unecht"]], ["echt", ["echt"]], ["echt, nein, unecht", ["unecht"]], ["echt oder unecht", ["echt", "unecht"]], ["", []]])
    assert.deepEqual(genannteWahl(text, art).sort(), soll, text);
  assert.equal(sicher("gelenk-unecht", 0, "das ist unecht"), true);
  assert.equal(sicher("gelenk-unecht", 0, "ein echtes"), false);
  assert.equal(sicher("zweigelenkig", 1, "aktive Insuffizienz"), true);
  assert.equal(sicher("zweigelenkig", 1, "passiv"), false);
  assert.equal(sicher("zweigelenkig", 2, "bei gebeugter Hüfte"), true);
  assert.equal(sicher("zweigelenkig", 2, "in Hüftflexion"), true);
  assert.equal(sicher("zweigelenkig", 2, "bei gestreckter"), false);
  assert.deepEqual([0, 1, 2].map((n) => ["isometrisch", "exzentrisch", "konzentrisch"].map((x) => sicher("muskelarbeit", n, x))), [[true, false, false], [false, true, false], [false, false, true]]);
});

test("Grundlagen: übliche Antworten zählen", () => {
  assert.ok(sicher("gelenk-echt", 0, "Kapsel, Knorpel und Synovia"));
  assert.ok(sicher("gelenk-echt", 0, "Gelenkspalt, Gelenkkapsel, Gelenkinnenhaut"));
  assert.ok(sicher("gelenk-echt", 1, "Kreuzbänder, Meniskus und Schleimbeutel"));
  assert.ok(sicher("gelenk-unecht", 1, "der Gelenkspalt"));
  assert.ok(sicher("gelenk-unecht", 2, "Syndesmosen, Symphysen, Synchondrosen"));
  assert.ok(sicher("gelenk-unecht", 1, "ein Hohlraum"));
  assert.ok(sicher("gelenk-unecht", 2, "bindegewebige, knorpelige und knöcherne"));
  assert.ok(sicher("gelenk-unecht", 2, "Junctura fibrosa, Junctura cartilaginea und Junctura ossea"));
  assert.ok(sicher("gelenk-unecht", 2, "Gomphosis, Sutur, Schindylesis"));
  assert.ok(sicher("knochenbau", 1, "Epiphyse, Diaphyse, Metaphyse"));
  assert.equal(sicher("knochenbau", 1, "Epiphyse und Diaphyse"), false);
  assert.ok(sicher("knochenbau", 2, "Knochenhaut, Kompakta, Spongiosa"));
  assert.ok(sicher("knochenbau", 2, "Periost, Kortikalis, Endost"));
  for (const [i, text] of [[0, "platter Knochen"], [1, "ein kurzer Knochen"], [2, "Sesambein"]]) assert.ok(sicher("knochenbau", 0, text, () => (i + 0.5) / 3), text);
  assert.equal(sicher("knochenbau", 0, "Röhrenknochen"), false);
  for (const text of ["Scapula alata", "das Schulterblatt steht ab", "abstehender Margo medialis", "Flügelscapula", "Engelsflügel"]) assert.ok(sicher("muskelschlingen", 1, text), text);
  assert.equal(sicher("muskelschlingen", 1, "der Arm hängt"), false);
});

test("Grundlagen: Schlingen mit allen vier Einteilungen, Rhomboiden zählen zusammen", () => {
  assert.equal(SCHLINGEN.length, 4);
  assert.ok(sicher("muskelschlingen", 0, "Rhomboiden und Serratus anterior", () => 0));
  assert.deepEqual(namen("muskelschlingen", 0, "Serratus anterior und Trapezius", () => 0.3), ["M. serratus anterior", "M. trapezius, Pars transversa"]);
  assert.deepEqual(namen("muskelschlingen", 0, "Pectoralis minor, Trapezius descendens", () => 0.6), ["M. pectoralis minor", "M. trapezius, Pars descendens"]);
  assert.deepEqual(namen("muskelschlingen", 0, "Levator scapulae", () => 0.9), ["M. levator scapulae"]);
});

test("Grundlagen: zweigelenkig sind genau die Oberschenkelmuskeln, die laut Bewegungsdaten Hüfte und Knie bewegen", () => {
  const an = (gelenk) => new Set(bewegungen.filter((b) => b.id.startsWith(`${gelenk}-`)).flatMap((b) => [...b.agonisten, ...b.synergisten]));
  const knie = an("knie");
  assert.deepEqual([...an("huefte")].filter((id) => knie.has(id)).sort(), ZWEIGELENKIG.flatMap((m) => m.ids).sort());
  assert.ok(sicher("zweigelenkig", 0, "die Ischiokruralen"));
  assert.ok(sicher("zweigelenkig", 0, "Rectus femoris, Sartorius, Tensor fasciae latae"));
  assert.ok(sicher("zweigelenkig", 0, "Rectus femoris, Sartorius, Gracilis"));
  assert.equal(sicher("zweigelenkig", 0, "Vastus lateralis, Adductor longus"), false);
});

test("Grundlagen: nur, wenn das Beispiel zum Stoff gehört; Rückmeldung mit Hinweis und Nachfrage", () => {
  const nur = (...ids) => grundGespraeche(strukturen, new Set(ids.map((id) => schluessel(nachId.get(id)))), () => 0).map((x) => x.struktur.id);
  assert.deepEqual(nur("brachialis-r"), ["muskelarbeit"]);
  assert.deepEqual(nur("femur-r"), ["knochenbau"]);
  assert.deepEqual(nur("gluteus-maximus-r"), []);
  const p = erstellePruefung({ plan: [g("gelenk-unecht")], dauer: 5, uhr: () => 0, kontext, quellen, nachhaken: true });
  const rueck = p.antworte("echt");
  assert.deepEqual(zeilenAus(rueck.felder[0].bewertung, "gelenkart"), [{ art: "luecke", text: "Richtig ist: unechtes Gelenk (Synarthrose)" }]);
  p.weiter();
  assert.deepEqual(p.antworte("Gelenkspalt").felder[0].zeilen.map((z) => z.text), ["Gelenkspalt", "Die Knochen sind durchgehend verbunden, hier durch Bindegewebe."]);
  p.weiter();
  assert.equal(p.antworte("Syndesmose und Symphyse").nachhaken, true);
  assert.equal(p.aktuell().schritt.frage, "Richtig. Nennen Sie noch eine weitere.");
  assert.match(p.antworte("Synchondrose").felder[0].zeilen.map((z) => z.text).join(" | "), /^Syndesmose \(Bindegewebe\), Symphyse \(Faserknorpel\), Synchondrose \(hyaliner Knorpel\) \| Außerdem: Synostose/);
});
