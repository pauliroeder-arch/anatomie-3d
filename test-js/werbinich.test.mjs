// Spiel „Wer bin ich?“: Hinweise ohne Verrat, „Passt auch“, Vorrat, Auswahl der Runde, Punkte, Lernstand, Ablauf.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { erstelleSpiel, hinweiseVon, kapitelWerBinIch, noteFuer, passtAuf, punkteFuer, verraet, vorratAus, waehleRunde, zeilenVon } from "../app/js/werbinich.js";
import { wirdGefragt } from "../app/js/quiz.js";
import { istZeigbar } from "../app/js/schritte.js";

const { strukturen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const VORRAT = vorratAus(strukturen);
const muskel = (id) => strukturen.find((s) => s.id === id);
const eintrag = (id) => VORRAT.find((e) => e.struktur.id === id);
const felder = (id) => eintrag(id)?.hinweise.map((h) => h.feld).join(" ");

test("Vorrat: nur gefragte, zeigbare Muskeln, je Paar einer, fast das ganze Skript", () => {
  assert.equal(new Set(VORRAT.map((e) => e.schluessel)).size, VORRAT.length);
  for (const { struktur } of VORRAT) assert.ok(wirdGefragt(struktur) && istZeigbar(struktur) && struktur.typ === "muskel", struktur.id);
  assert.ok(VORRAT.filter((e) => e.struktur.im_skript !== false).length >= 120);
  for (const id of ["tendo-calcaneus-r", "tractus-iliotibialis-r"]) assert.equal(eintrag(id), undefined, "Sehnen sind keine Muskeln");
});

test("Hinweise stehen wörtlich auf der Karte, in der Reihenfolge Funktion, Innervation, Ansatz, Ursprung, Region", () => {
  assert.equal(felder("psoas-major-r"), "funktion I A U region");
  for (const { struktur, hinweise } of VORRAT) {
    const reihe = hinweise.map((h) => ["funktion", "I", "A", "U", "region"].indexOf(h.feld));
    assert.deepEqual(reihe, [...reihe].sort(), struktur.id);
    for (const { feld, text } of hinweise) assert.ok(feld === "region" ? struktur.region === text : struktur.kern.some((z) => z.includes(text)), `${struktur.id}: ${text}`);
  }
});

test("Hinweise, die den eigenen Namen oder die eigene Gruppe nennen, fallen weg", () => {
  const weg = (id, feld) => assert.ok(!felder(id).includes(feld), `${id}: ${feld}`);
  weg("gluteus-maximus-r", "I"); // N. gluteus inferior
  weg("subscapularis-r", "I"); // Nn. subscapulares
  weg("supraspinatus-r", "U"); // Fossa supraspinata
  weg("obturatorius-internus-r", "U"); // Foramen obturatum
  weg("tensor-fasciae-latae-r", "funktion"); // spannt die Fascia lata
  weg("biceps-brachii-caput-longum-r", "A"); // Aponeurosis musculi bicipitis
  weg("adductor-longus-r", "region"); // Adduktoren
  weg("flexor-digitorum-profundus-r", "region"); // Unterarmmuskeln (Flexoren)
  weg("deltoideus-acromialis-r", "funktion"); // nennt die Schwesterteile Pars clavicularis und Pars spinalis
  weg("gastrocnemius-r", "funktion"); // Triceps surae
  weg("extensor-pollicis-longus-r", "funktion"); // „kräftigster Daumenstrecker“ ist der deutsche Name
  // … aber nicht mehr als nötig
  assert.ok(!verraet("Supination des Unterarms", muskel("supinator-r")), "die Funktion ist der Hinweis, nicht der Name");
  assert.ok(!verraet("hebt die Scapula nach kraniomedial", muskel("levator-scapulae-r")));
  assert.ok(!verraet("Trochanter major, lateral am Vorderrand", muskel("teres-major-r")));
  assert.ok(!verraet("Crista iliaca, Fascia thoracolumbalis", muskel("gluteus-maximus-r")));
});

test("Kein Hinweis im Vorrat enthält den lateinischen Eigennamen", () => {
  const allgemein = /^(M|Mm|Pars|Caput|longus|longum|brevis|breve|major|minor|medius|minimi?|anterior|posterior|medialis|mediale|lateralis|laterale|superior|inferior|externus|internus|profundus|superficialis|externi|interni|scapulae|femoris|thoracis|cervicis|capitis|brachii|manus|dorsales|plantares|palmares|digiti)$/;
  for (const { struktur, hinweise } of VORRAT) {
    for (const wort of struktur.latein.split(/[\s.,]+/).filter((w) => w && !allgemein.test(w))) {
      for (const h of hinweise) assert.ok(!new RegExp(`(?<!\\p{L})${wort}(?!\\p{L})`, "iu").test(h.text), `${struktur.latein}: ${h.text}`);
    }
  }
});

test("Passt auch: gleiche und enthaltene Kartenzeilen, Segmente, aber nicht zusammengewürfelte Satzteile", () => {
  const passt = (von, auf, n) => passtAuf(muskel(auf), eintrag(von).hinweise.slice(0, n));
  assert.ok(passt("rhomboideus-major-r", "rhomboideus-minor-r", 2));
  assert.ok(!passt("rhomboideus-major-r", "rhomboideus-minor-r", 3), "der Ansatz trennt sie");
  assert.ok(passt("vastus-intermedius-r", "vastus-medialis-r", 2), "Knie: Extension steht auch dort");
  assert.ok(passt("vastus-intermedius-r", "rectus-femoris-r", 1));
  assert.ok(!passt("vastus-intermedius-r", "gluteus-maximus-r", 1), "Hüfte: Extension ist nicht Knie: Extension");
  assert.ok(!passt("triceps-brachii-caput-mediale-r", "extensor-carpi-radialis-longus-r", 1), "Extension im Handgelenk, Flexion im Ellenbogen");
  const s = (I) => ({ typ: "muskel", latein: "x", kern: [`**I:** ${I}`] });
  assert.ok(passtAuf(s("N. tibialis (L4–S2)"), [{ feld: "I", text: "N. tibialis (L5–S1)" }]));
  assert.ok(!passtAuf(s("N. tibialis (S1–S2)"), [{ feld: "I", text: "N. tibialis (L5–S1)" }]));
  assert.ok(!passtAuf(s("N. tibialis"), [{ feld: "funktion", text: "Flexion" }]), "Fehlt die Zeile, passt nichts");
});

test("Alle Hinweise zusammen passen auf keinen anderen Muskel, auch ohne die Region", () => {
  const alle = strukturen.filter((s) => s.typ === "muskel" && !s.id.endsWith("-l"));
  for (const { struktur, hinweise } of VORRAT) {
    const ohne = hinweise.filter((h) => h.feld !== "region");
    assert.ok(ohne.length && hinweise.length >= 2, struktur.id);
    assert.deepEqual(alle.filter((s) => s.latein !== struktur.latein && passtAuf(s, ohne)).map((s) => s.id), [], struktur.id);
  }
});

test("Kapitel: alle zusammen und je Region", () => {
  const [alle, ...regionen] = kapitelWerBinIch(VORRAT);
  assert.deepEqual([alle.id, alle.schluessel.length], ["werbinich|alle", VORRAT.length]);
  assert.equal(regionen.reduce((n, k) => n + k.schluessel.length, 0), VORRAT.length);
  assert.ok(regionen.every((k) => k.titel === `Wer bin ich? · ${k.region}`));
  assert.deepEqual(kapitelWerBinIch([]), []);
});

test("Runde: erst Fälliges, dann Neues aus dem Skript, dann Neues darüber hinaus, zuletzt die der Runde davor", () => {
  const e = (name, im_skript) => ({ schluessel: name, struktur: { im_skript } });
  const vorrat = [e("eben"), e("spaeter"), e("extra", false), e("neu"), e("faellig")];
  const karten = { spaeter: { faellig: 99 }, faellig: { faellig: 5 }, eben: { faellig: 10 } };
  const runde = waehleRunde(vorrat, { karte: (k) => karten[k] ?? null, tag: 10, zuletzt: ["eben"] });
  assert.deepEqual(runde.map((x) => x.schluessel), ["faellig", "neu", "extra", "spaeter", "eben"]);
  assert.equal(waehleRunde(VORRAT, { karte: () => null, tag: 1 }).length, 5);
});

test("Punkte und Lernstand: je weniger Hinweise, desto mehr; „gut“ nur auf Anhieb mit höchstens zwei", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(punkteFuer), [5, 4, 3, 2, 1, 1]);
  assert.equal(noteFuer({ gewusst: true, hinweise: 2, fehl: 0 }), "gut");
  assert.equal(noteFuer({ gewusst: true, hinweise: 3, fehl: 0 }), "schwer");
  assert.equal(noteFuer({ gewusst: true, hinweise: 1, fehl: 1 }), "schwer");
  assert.equal(noteFuer({ gewusst: false, hinweise: 1, fehl: 0 }), "nochmal");
});

test("Ablauf: Hinweise, „Passt auch“ schenkt den nächsten, Fehltipps kosten keine Punkte, links zählt wie rechts", () => {
  const spiel = erstelleSpiel([eintrag("rhomboideus-major-r"), eintrag("sartorius-r")]);
  assert.deepEqual([spiel.aktuell().nr, spiel.aktuell().von, spiel.aktuell().hinweise.length, spiel.aktuell().moeglich], [1, 2, 1, 5]);
  assert.equal(spiel.tippe(muskel("femur-r")), "anderes");
  assert.equal(spiel.tippe(muskel("rhomboideus-minor-l")), "passt");
  assert.deepEqual([spiel.aktuell().hinweise.length, spiel.aktuell().moeglich], [2, 5], "geschenkt");
  assert.equal(spiel.tippe(muskel("deltoideus-spinalis-r")), "fehl");
  assert.equal(spiel.hinweis(), true);
  assert.equal(spiel.aktuell().moeglich, 4);
  assert.equal(spiel.tippe(muskel("rhomboideus-minor-r")), "fehl", "der Ansatz trennt sie");
  assert.equal(spiel.tippe(muskel("rhomboideus-major-l")), "treffer");
  const { ergebnis } = spiel.aktuell();
  assert.deepEqual([ergebnis.gewusst, ergebnis.hinweise, ergebnis.punkte, ergebnis.note, ergebnis.kapitel], [true, 3, 4, "schwer", "muskeln|Schultergürtelmuskeln"]);
  assert.deepEqual([spiel.hinweis(), spiel.tippe(muskel("sartorius-r")), spiel.weissNicht()], [false, null, null], "schon aufgelöst");
  assert.equal(spiel.weiter(), true);
  while (spiel.hinweis());
  assert.deepEqual([spiel.aktuell().hinweise.length, spiel.aktuell().mehr], [zeilenZahl("sartorius-r"), false]);
  assert.equal(spiel.weissNicht().note, "nochmal");
  assert.equal(spiel.weiter(), false);
  assert.equal(spiel.aktuell(), null);
  const { punkte, zeilen } = spiel.uebersicht();
  assert.deepEqual([punkte, zeilen.map((z) => z.gewusst)], [4, [true, false]]);
});
const zeilenZahl = (id) => hinweiseVon(muskel(id)).length;

test("Ist die Region schon bekannt (Kapitel), ist sie kein Hinweis mehr", () => {
  const spiel = erstelleSpiel([eintrag("sartorius-r")], { ohneRegion: true });
  while (spiel.hinweis());
  assert.deepEqual(spiel.aktuell().hinweise.map((h) => h.feld), ["funktion", "I", "A", "U"]);
  assert.equal(Object.keys(zeilenVon(muskel("sartorius-r"))).length, 5);
});
