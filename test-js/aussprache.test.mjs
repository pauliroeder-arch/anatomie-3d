import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { erstelleAussprache, sprechtext, waehleStimme } from "../app/js/aussprache.js";

const STRUKTUREN = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;

test("sprechtext: Abkürzungen am Anfang werden ausgeschrieben, Einzahl und Mehrzahl", () => {
  const faelle = {
    "M. psoas major": "Musculus psoas major",
    "Mm. interossei dorsales": "Musculi interossei dorsales",
    "Lig. cruciatum anterius": "Ligamentum cruciatum anterius",
    "Ligg. flava": "Ligamenta flava",
    "N. femoralis": "Nervus femoralis",
    "Nn. intercostales": "Nervi intercostales",
    "Proc. coracoideus": "Processus coracoideus",
    "Rr. dorsales": "Rami dorsales",
    "R. dorsalis": "Ramus dorsalis",
    "Art. coxae": "Articulatio coxae",
    "A. femoralis": "Arteria femoralis",
    "V. femoralis": "Vena femoralis",
    Femur: "Femur",
  };
  for (const [latein, gesprochen] of Object.entries(faelle)) assert.equal(sprechtext(latein), gesprochen);
});

test("sprechtext: kleine Abkürzungen im Namen stehen im Genitiv", () => {
  assert.equal(sprechtext("Bursa subtendinea m. bicipitis femoris inferior"), "Bursa subtendinea musculi bicipitis femoris inferior");
  assert.equal(sprechtext("N. mandibularis (V3), N. facialis (VII)"), "Nervus mandibularis, V3, Nervus facialis, sieben"); // nicht „fünf3“
  assert.equal(sprechtext("Sulcus n. ulnaris"), "Sulcus nervi ulnaris");
});

test("sprechtext: Klammern und Striche werden Pausen, Ziffern werden gesprochen", () => {
  assert.equal(sprechtext("Capsula articularis (Art. coxae)"), "Capsula articularis, Articulatio coxae");
  assert.equal(sprechtext("Cartilago articularis (Os metatarsi I – Phalanx proximalis I)"), "Cartilago articularis, Os metatarsi eins, Phalanx proximalis eins");
  assert.equal(sprechtext("Vertebra thoracica XII"), "Vertebra thoracica zwölf");
  assert.equal(sprechtext("Procc. costales L1–L5"), "Processus costales L 1 bis L 5");
  assert.equal(sprechtext("Seitenflächen Wirbelkörper Th12–L4"), "Seitenflächen Wirbelkörper TH 12 bis L 4");
});

test("sprechtext: kein Name der App behält eine Abkürzung, Klammer oder römische Zahl", () => {
  const uebrig = [...new Set(STRUKTUREN.map((s) => sprechtext(s.latein)))].filter((t) => !t || /[.()–]|\b[IVX]+\b|\s{2}|^,|,$/.test(t));
  assert.deepEqual(uebrig, []);
});

const DE = { lang: "de-DE", name: "Anna", localService: true };
test("waehleStimme: nur Deutsch; auf dem Gerät vor Netz, de-DE vor anderen", () => {
  assert.equal(waehleStimme([]), null);
  assert.equal(waehleStimme(undefined), null);
  assert.equal(waehleStimme([{ lang: "en-US", localService: true }, { lang: "it-IT", localService: true }]), null);
  const at = { lang: "de-AT", localService: true };
  const netz = { lang: "de-DE", localService: false };
  assert.equal(waehleStimme([netz, at, DE]), DE);
  assert.equal(waehleStimme([netz, at]), at);
  assert.equal(waehleStimme([{ lang: "de_DE" }]).lang, "de_DE", "Android schreibt Unterstrich");
});

/** Fenster mit nachgebauter Sprachausgabe: `gesprochen` sammelt, `letzte().onend()` beendet. */
function fenster(stimmen = [DE]) {
  const hoerer = [];
  const g = { gesprochen: [], abbrueche: 0, stimmen, melde: () => hoerer.forEach((h) => h()) };
  g.fenster = {
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
      }
    },
    speechSynthesis: {
      getVoices: () => g.stimmen,
      speak: (u) => g.gesprochen.push(u),
      cancel: () => (g.abbrueche += 1),
      addEventListener: (_, h) => hoerer.push(h),
    },
  };
  return g;
}

test("Aussprache: sprechen, zweites Tippen stoppt, das Ende setzt zurück", () => {
  const g = fenster();
  const a = erstelleAussprache({ fenster: g.fenster });
  const staende = [];
  a.beiAenderung(() => staende.push(a.spricht()));
  assert.equal(a.moeglich(), true);
  a.schalte("M. psoas major");
  assert.equal(g.gesprochen[0].text, "Musculus psoas major");
  assert.equal(g.gesprochen[0].lang, "de-DE");
  assert.equal(g.gesprochen[0].voice, DE);
  assert.equal(a.spricht(), "M. psoas major");
  a.schalte("M. psoas major");
  assert.equal(g.abbrueche, 1);
  assert.equal(a.spricht(), null);
  a.schalte("Femur");
  g.gesprochen[0].onend(); // das verspätete Ende der ersten Ausgabe zählt nicht mehr
  assert.equal(a.spricht(), "Femur");
  g.gesprochen[1].onend();
  assert.equal(a.spricht(), null);
  assert.deepEqual(staende, ["M. psoas major", null, "Femur", null]);
});

test("Aussprache: Kartenwechsel stoppt nur eine andere Struktur und nie fremde Ausgaben", () => {
  const g = fenster();
  const a = erstelleAussprache({ fenster: g.fenster });
  a.nurNoch("Femur");
  assert.equal(g.abbrueche, 0, "ohne eigene Ausgabe kein cancel (die mündliche Prüfung spricht vielleicht)");
  a.schalte("Femur");
  a.nurNoch("Femur");
  assert.equal(a.spricht(), "Femur");
  a.nurNoch(null);
  assert.equal(a.spricht(), null);
  assert.equal(g.abbrueche, 1);
});

test("Aussprache: ohne Sprachausgabe oder Stimme nicht möglich; Stimmen dürfen später kommen", () => {
  assert.equal(erstelleAussprache({ fenster: {} }).moeglich(), false);
  const g = fenster([]);
  const a = erstelleAussprache({ fenster: g.fenster });
  let gemeldet = 0;
  a.beiAenderung(() => (gemeldet += 1));
  assert.equal(a.moeglich(), false);
  a.schalte("Femur");
  assert.equal(g.gesprochen.length, 0);
  g.stimmen = [DE];
  g.melde();
  assert.equal(gemeldet, 1);
  assert.equal(a.moeglich(), true);
});
