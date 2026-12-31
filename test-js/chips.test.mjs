import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { abfragbar, bauePruefkontext, frage } from "../app/js/quiz.js";
import { baueChips, bewerteWahl, kernWert, kernText, nenntAuch, ueberlappt, ANZAHL_CHIPS, ANZAHL_CHIPS_MEHRFACH } from "../app/js/chips.js";
import { baueSchritte } from "../app/js/schritte.js";
import { genannteNerven, pruefeName, schluessel } from "../app/js/pruefen.js";
import { normalisiere } from "../app/js/text.js";

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const kontext = bauePruefkontext(strukturen);
const nachId = (id) => strukturen.find((s) => s.id === id);
const nachId2 = (id) => kontext.nachId.get(id);
/** Fester Zufall (mulberry32), damit die Tests wiederholbar sind. */
const saat = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const chipsZu = (id, feld, s = 1) => baueChips({ struktur: nachId(id), feld, strukturen, kontext, zufall: saat(s) });

test("kernWert und kernText", () => {
  assert.equal(kernWert(["**U:** a; **A:** b"], "A"), "b");
  assert.equal(kernWert(["**U:** a"], "I"), undefined);
  assert.equal(kernText("Hüfte: Flexion und Adduktion des Oberschenkels (DC, WP). Rest, der nicht mehr in den Chip soll"), "Hüfte: Flexion und Adduktion des Oberschenkels");
  assert.equal(kernText("Hüfte: Flexion (stärkster Hüftbeuger), je nach Ausgangsstellung Innen- oder Außenrotation"), "Hüfte: Flexion (stärkster Hüftbeuger)");
  assert.equal(kernText("Seitenflächen Wirbelkörper Th12–L4, Procc. costales L1–L5"), "Seitenflächen Wirbelkörper Th12–L4");
  assert.equal(kernText("Linea aspera, Procc. costales"), "Linea aspera, Procc. costales"); // Procc. ist keine Satzgrenze
  assert.equal(kernText("N. medianus bzw. N. interosseus anterior (C6–C8)"), "N. medianus bzw. N. interosseus anterior (C6–C8)"); // „bzw.“ auch nicht
  assert.equal(kernText("Der oberflächliche Anteil des Musculus masseter entspringt mit einer dicken Aponeurose"), null); // Fließtext
  assert.equal(kernText("Atmung, Gasaustausch (DC/WP)."), "Atmung, Gasaustausch"); // Quellen und Schlusspunkt gehören nicht auf den Knopf
  assert.equal(kernText("Spina ischiadica, DC dazu: Lig. sacrospinale"), "Spina ischiadica, Lig. sacrospinale");
  assert.equal(kernText("x ".repeat(200)), null); // ein einziger endloser „Begriff“
  assert.ok(ueberlappt("Trochanter minor", "trochanter minor, Linea") && !ueberlappt("Fossa iliaca", "Trochanter minor"));
});

test("Name-Chips: vier, genau einer richtig, keine Doppelten, nie ein Synonym des Ziels", () => {
  for (const s of strukturen.filter((x) => abfragbar(x))) {
    const c = baueChips({ struktur: s, feld: "name", strukturen, kontext, zufall: saat(s.id.length) });
    if (!c) continue;
    assert.equal(c.chips.length, ANZAHL_CHIPS, s.id);
    assert.equal(c.chips.filter((k) => k.richtig).length, 1, s.id);
    const texte = c.chips.map((k) => normalisiere(k.text));
    assert.equal(new Set(texte).size, texte.length, `doppelt bei ${s.id}`);
    const key = schluessel(s);
    for (const chip of c.chips.filter((k) => !k.richtig)) {
      const latein = chip.text.replace(/ \(.*\)$/, "");
      assert.equal(pruefeName(latein, key, kontext.namen), false, `${chip.text} wäre auch richtig für ${s.id}`);
    }
  }
});

test("Werte-Chips (U, A, I, Funktion): nie ebenfalls richtig, nie doppelt", () => {
  let geprueft = 0;
  for (const s of strukturen.filter((x) => x.typ === "muskel" || x.typ === "punkt")) {
    for (const feld of ["U", "A", "I", "Funktion"]) {
      const c = baueChips({ struktur: s, feld, strukturen, kontext, zufall: saat(feld.length + s.id.length) });
      if (!c) continue;
      geprueft += 1;
      assert.equal(c.chips.length, ANZAHL_CHIPS);
      assert.equal(c.chips.filter((k) => k.richtig).length, 1);
      const richtig = c.chips.find((k) => k.richtig).text;
      const texte = c.chips.map((k) => normalisiere(k.text));
      assert.equal(new Set(texte).size, texte.length, `doppelt bei ${s.id}/${feld}`);
      for (const chip of c.chips.filter((k) => !k.richtig)) {
        assert.equal(ueberlappt(chip.text, richtig), false, `${s.id}/${feld}: ${chip.text} ~ ${richtig}`);
        if (feld === "I") {
          const gemeinsam = genannteNerven(chip.text).filter((n) => genannteNerven(richtig).includes(n));
          assert.deepEqual(gemeinsam, [], `${s.id}: gleicher Nerv in ${chip.text}`);
        }
      }
    }
  }
  assert.ok(geprueft > 500, `nur ${geprueft} Chip-Sätze geprüft`);
});

test("Punkt-Chips: kein Ablenker mit denselben Muskeln", () => {
  const punkte = strukturen.filter((s) => s.typ === "punkt" && s.abfrage?.U);
  let n = 0;
  for (const p of punkte) {
    const c = baueChips({ struktur: p, feld: "U", strukturen, kontext, zufall: saat(3) });
    if (!c) continue;
    const eigeneKeys = new Set(p.abfrage.U.map((id) => schluessel(nachId2(id))));
    for (const chip of c.chips.filter((k) => !k.richtig)) {
      // jede Quelle des Ablenkertexts (links und rechts) hat andere Muskeln als der gefragte Punkt
      for (const quelle of strukturen.filter((s) => s.typ === "punkt" && kernWert(s.kern, "U") === chip.text)) {
        const keys = (quelle.abfrage?.U ?? []).map((id) => schluessel(nachId2(id)));
        assert.ok(!keys.some((k) => eigeneKeys.has(k)), `${p.id}: ${chip.text}`);
      }
      n += 1;
    }
  }
  assert.ok(n > 50);
});

test("Nerv → Muskeln: sechs Chips, Mehrfachwahl, Ablenker gehören nicht ins Gebiet", () => {
  const nerv = nachId("n-femoralis-r");
  const gebiet = new Set([...nerv.gebiet, ...(nerv.gebiet_schwach ?? [])].map((id) => schluessel(nachId(id))));
  for (let s = 1; s <= 20; s++) {
    const c = chipsZu("n-femoralis-r", "M", s);
    assert.equal(c.chips.length, ANZAHL_CHIPS_MEHRFACH);
    assert.equal(c.mehrfach, true);
    assert.ok(c.anzahlRichtig === 2 || c.anzahlRichtig === 3);
    assert.equal(c.chips.filter((k) => k.richtig).length, c.anzahlRichtig);
    for (const chip of c.chips.filter((k) => !k.richtig)) {
      const muskel = strukturen.find((x) => x.typ === "muskel" && x.latein === chip.text);
      assert.ok(muskel && !gebiet.has(schluessel(muskel)), chip.text);
    }
  }
});

test("Reihenfolge ist geseedet (gleiche Saat → gleiche Chips) und gemischt", () => {
  const a = chipsZu("psoas-major-r", "A", 5).chips.map((c) => c.text);
  assert.deepEqual(a, chipsZu("psoas-major-r", "A", 5).chips.map((c) => c.text));
  const positionen = new Set();
  for (let s = 1; s <= 40; s++) positionen.add(chipsZu("psoas-major-r", "A", s).chips.findIndex((c) => c.richtig));
  assert.ok(positionen.size >= 3, `Richtige steht immer an ${[...positionen]}`);
});

test("zu wenige Kandidaten → null (Rückfall auf die Karteikarte)", () => {
  const wenige = strukturen.filter((s) => s.id === "psoas-major-r" || s.id === "iliacus-r");
  assert.equal(baueChips({ struktur: nachId("psoas-major-r"), feld: "A", strukturen: wenige, kontext, zufall: saat(1) }), null);
  assert.equal(baueChips({ struktur: nachId("psoas-major-r"), feld: "name", strukturen: wenige, kontext, zufall: saat(1) }), null);
  assert.equal(baueChips({ struktur: nachId("psoas-major-r"), feld: "gibt-es-nicht", strukturen, kontext }), null);
  // Name ohne Chips fällt weg, die Werte werden zu Karteikarten-Schritten („selbst“): nie erfundene Antworten
  const s = nachId("psoas-major-r");
  const st = baueSchritte({ art: "chips", struktur: s, fragenDaten: frage(s, kontext.nachId), strukturen: wenige, kontext });
  assert.deepEqual(st.map((x) => `${x.name}:${x.typ}`), ["U:selbst", "A:selbst", "I:selbst", "Funktion:selbst"]);
});

test("Wertung einer Wahl: Einzel- und Mehrfachwahl", () => {
  const schritt = { chips: [{ text: "a", richtig: false }, { text: "b", richtig: true }, { text: "c", richtig: true }] };
  assert.deepEqual(bewerteWahl(schritt, [1, 2]), { richtig: true, antwort: "b, c" });
  assert.equal(bewerteWahl(schritt, [1]).richtig, false);
  assert.equal(bewerteWahl(schritt, [0, 1, 2]).richtig, false);
});

test("Schritte: Zeigen für den Namen (Muskel, Nerv-Muskeln), Chips für den Rest; Punkte ohne eigenes Netz per Chips", () => {
  const schritte = (id, art) => baueSchritte({ art, struktur: nachId(id), fragenDaten: frage(nachId(id), kontext.nachId), strukturen, kontext, zufall: saat(2) });
  assert.deepEqual(schritte("psoas-major-r", "zeigen").map((s) => `${s.name}:${s.typ}`), ["name:zeigen", "U:chips", "A:chips", "I:chips", "Funktion:chips"]);
  assert.deepEqual(schritte("psoas-major-r", "chips").map((s) => s.typ), ["chips", "chips", "chips", "chips", "chips"]);
  const nerv = schritte("n-femoralis-r", "zeigen");
  assert.deepEqual(nerv.map((s) => `${s.name}:${s.typ}:${s.modus ?? ""}`), ["name:zeigen:eine", "M:zeigen:alle"]);
  assert.ok(nerv[1].ziele.size >= 2 && nerv[1].mindestens >= 1);
  assert.equal(schritte("tuberositas-tibiae", "zeigen")[0].typ, "chips");
});

test("Chip-Texte sind kurze Kerne: nie Fließtext, nie länger als ~52 Zeichen, nie mitten im Wort gekürzt – Arm, Bein, Kopf, Hals", () => {
  const gruppen = { kopfHals: /Kopf|Hals|Gesicht|Kau|Zunge|Nacken/i };
  let chipsGesamt = 0;
  let selbst = 0;
  let felder = 0;
  const proFeld = new Map();
  for (const s of strukturen.filter((x) => x.typ === "muskel")) {
    const fd = frage(s, kontext.nachId);
    const schritte = baueSchritte({ art: "chips", struktur: s, fragenDaten: fd, strukturen, kontext, zufall: saat(s.id.length) });
    for (const st of schritte) {
      if (st.name === "name") continue;
      felder += 1;
      if (st.typ === "selbst") {
        selbst += 1;
        proFeld.set(`${s.id}/${st.name}`, "selbst");
        continue;
      }
      chipsGesamt += 1;
      const voll = kernWert(s.kern, st.name);
      for (const chip of st.chips) {
        assert.ok(chip.text.length <= 52, `${s.id}/${st.name}: ${chip.text.length} Zeichen: ${chip.text}`);
        assert.ok(!/^(Der|Die|Das|Ein|Eine)\s/.test(chip.text), `Fließtext: ${chip.text}`);
        assert.ok(!/…$/.test(chip.text) && !/[,;(]$/.test(chip.text), `abgeschnitten: ${chip.text}`);
        // jeder Chip ist ein ganzer Anfang eines Kartenwerts (Wortgrenze), nicht mitten im Wort gekürzt
        if (chip.richtig) assert.ok(normalisiere(voll).startsWith(normalisiere(chip.text).replace(/\s*\((?:[a-z]{2,4}(?:, )?)+\)/g, "")) || normalisiere(voll).includes(normalisiere(chip.text).split(" ")[0]), `${s.id}: ${chip.text}`);
      }
    }
  }
  assert.ok(chipsGesamt > 500, `nur ${chipsGesamt} Chip-Schritte`);
  assert.ok(selbst > 0 && selbst < felder, `${selbst} von ${felder} Feldern ohne Chips`);
  // Kau- und Halsmuskeln: Stichworte wie bei den Skriptmuskeln, also Knöpfe statt Karteikarte
  for (const id of ["masseter-r", "temporalis-r", "mylohyoideus-r", "sternohyoideus-r"]) {
    const m = nachId(id);
    const st = baueSchritte({ art: "chips", struktur: m, fragenDaten: frage(m, kontext.nachId), strukturen, kontext, zufall: saat(1) });
    for (const f of ["U", "A", "I"]) assert.equal(st.find((x) => x.name === f)?.typ, "chips", `${id}/${f}`);
  }
  // Arm- und Beinmuskeln: überwiegend echte Chips
  const bein = strukturen.find((x) => x.id === "psoas-major-r");
  const sb = baueSchritte({ art: "chips", struktur: bein, fragenDaten: frage(bein, kontext.nachId), strukturen, kontext, zufall: saat(1) });
  assert.deepEqual(sb.map((x) => x.typ), ["chips", "chips", "chips", "chips", "chips"]);
  void gruppen;
});

test("Nerv: auch Muskeln mit langer Klammer bekommen Knöpfe; Stamm oder Ast des gefragten Nervs ist nie eine falsche Antwort", () => {
  const richtig = (id) => chipsZu(id, "I").chips.find((k) => k.richtig).text;
  assert.equal(richtig("tibialis-anterior-r"), "N. fibularis profundus");
  assert.equal(richtig("pectoralis-major-r"), "Nn. pectorales medialis und lateralis");
  assert.equal(richtig("flexor-pollicis-longus-r"), "N. medianus bzw. N. interosseus anterior (C6–C8)");
  const VERWANDT = [["tibialis", "plantaris medialis"], ["tibialis", "plantaris lateralis"], ["fibularis communis", "fibularis profundus"], ["fibularis communis", "fibularis superficialis"], ["radialis", "interosseus posterior"], ["medianus", "interosseus anterior"]];
  let gefragt = 0;
  for (const s of strukturen.filter((x) => x.typ === "muskel" && x.id.endsWith("-r"))) {
    for (const saatzahl of [1, 2, 3]) {
      const c = baueChips({ struktur: s, feld: "I", strukturen, kontext, zufall: saat(saatzahl) });
      if (!c) continue;
      gefragt += 1;
      const r = c.chips.find((k) => k.richtig).text;
      for (const { text } of c.chips.filter((k) => !k.richtig)) {
        for (const [stamm, ast] of VERWANDT) assert.ok(!(r.includes(stamm) && text.includes(ast)) && !(r.includes(ast) && text.includes(`N. ${stamm}`)), `${s.id}: ${text} neben ${r}`);
      }
    }
  }
  assert.ok(gefragt > 480, String(gefragt));
});

test("Ursprung, Ansatz und Nerv: Was auf der eigenen Karte steht, ist nie eine falsche Antwort; Verwechselbares bleibt", () => {
  const falsche = (id, feld) => new Set(Array.from({ length: 60 }, (_, i) => chipsZu(id, feld, i + 1).chips.filter((k) => !k.richtig).map((k) => k.text)).flat());
  // steht weiter hinten auf der eigenen Karte
  assert.ok(!falsche("latissimus-dorsi-r", "U").has("Angulus inferior scapulae"));
  assert.ok(!falsche("extensor-digitorum-longus-r", "U").has("Membrana interossea"));
  assert.ok(!falsche("sternocleidomastoideus-r", "A").has("Os occipitale"));
  assert.ok(!falsche("scalenus-medius-r", "A").has("Außenfläche der 2. Rippe"));
  assert.ok(!falsche("geniohyoideus-r", "I").has("Ansa cervicalis profunda (C1–C3)"));
  assert.ok(!falsche("sternohyoideus-r", "U").has("Clavicula: mediales Drittel"));
  // dieselbe Stelle, nur genauer oder gröber gesagt
  assert.ok(!falsche("mylohyoideus-r", "A").has("Unterrand des Corpus des Os hyoideum"));
  assert.ok(!falsche("extensor-indicis-r", "U").has("Facies posterior von Ulna und Radius"));
  // Wirbelhöhen: überschneiden sie sich, stimmt die Antwort zum Teil; getrennte Höhen sind eine faire Falle
  const rhomboideus = falsche("rhomboideus-major-r", "U"); // Th1–Th4
  assert.ok(!rhomboideus.has("Dornfortsätze C7–Th3") && !rhomboideus.has("Dornfortsätze Th4–Th12"), [...rhomboideus].join(" | "));
  assert.ok(rhomboideus.has("Dornfortsätze C6–C7, Lig. nuchae"));
  // Reicht die eigene Region nicht, kommt zuerst die Körpergegend: beim Kaumuskel Kopf und Hals, nicht Becken und Bein
  for (const feld of ["U", "A", "I"]) for (const text of falsche("masseter-r", feld)) assert.ok(!/Crista iliaca|fibula|ulna|glute|Femur|Tibia/i.test(text), text);
  // echte Verwechslungen bleiben: medial/lateral, Ursprung des Nachbarn
  assert.ok(falsche("vastus-medialis-r", "U").has("Labium laterale Linea aspera"));
  for (const s of strukturen.filter((x) => x.typ === "muskel" && x.id.endsWith("-r"))) {
    for (const feld of ["U", "A", "I"]) {
      for (let i = 1; i <= 4; i++) {
        const c = chipsZu(s.id, feld, i);
        if (!c) continue;
        const richtig = c.chips.find((k) => k.richtig).text;
        for (const { text } of c.chips.filter((k) => !k.richtig)) assert.ok(!nenntAuch(kernWert(s.kern, feld), text) && !nenntAuch(text, richtig), `${s.id}/${feld}: „${text}“ neben „${richtig}“`);
      }
    }
  }
});

test("nenntAuch: gleiche Stelle in anderen Worten, mit Wirbelhöhen", () => {
  assert.ok(nenntAuch("Dornfortsätze Th7–Th12, Os sacrum, Angulus inferior scapulae (variabel)", "Angulus inferior scapulae"));
  assert.ok(nenntAuch("Unterrand des Corpus des Os hyoideum", "Corpus des Os hyoideum"));
  assert.ok(!nenntAuch("Corpus des Os hyoideum", "Unterrand des Corpus des Os hyoideum"));
  assert.ok(nenntAuch("Arcus zygomaticus", "Os zygomaticum") && !nenntAuch("Arcus zygomaticus", "Facies temporalis"));
  assert.ok(!nenntAuch("Labium mediale Linea aspera", "Labium laterale Linea aspera"));
  assert.ok(!nenntAuch("1. Rippe", "2. Rippe") && nenntAuch("1. Rippe, gelegentlich 2. Rippe", "Außenfläche der 2. Rippe") === false && nenntAuch("Außenfläche der 2. Rippe, 3. Rippe", "3. Rippe"));
  assert.ok(nenntAuch("Dornfortsätze Th1–Th4", "Dornfortsätze C7–Th3") && !nenntAuch("Dornfortsätze Th1–Th3", "Dornfortsätze Th4–Th12"));
  assert.ok(nenntAuch("Procc. transversi HWK 2 oder 3 bis 7", "Procc. transversi HWK 5–6") && !nenntAuch("Procc. spinosi HWK 3 bis BWK 3", "Procc. spinosi BWK 4–6"));
  assert.ok(!nenntAuch("Os sacrum", "") && !nenntAuch("", "Os sacrum"));
});

test("Knochenpunkt: Ein Muskel, dessen Karte den gefragten Punkt nennt, ist nie die falsche Antwort", () => {
  const rechts = strukturen.filter((s) => s.typ === "punkt" && !s.id.endsWith("-l"));
  let geprueft = 0;
  for (const punkt of rechts) {
    for (const feld of ["U", "A"]) {
      for (let i = 1; i <= 6; i++) {
        const c = baueChips({ struktur: punkt, feld, strukturen, kontext, zufall: saat(i) });
        if (!c) continue;
        for (const { text } of c.chips.filter((k) => !k.richtig)) {
          const quelle = rechts.filter((p) => p.id !== punkt.id && kernText(kernWert(p.kern, feld)) === text);
          for (const id of quelle.flatMap((p) => p.abfrage?.[feld] ?? [])) assert.ok(!nenntAuch(kernWert(strukturen.find((s) => s.id === id).kern, feld), punkt.latein), `${punkt.latein}/${feld}: „${text}“`);
          geprueft++;
        }
      }
    }
  }
  assert.ok(geprueft > 1500, String(geprueft));
  for (let i = 1; i <= 40; i++) assert.ok(!chipsZu("condylus-lateralis-femoris", "U", i)?.chips.some((k) => !k.richtig && /Gastrocnemius Caput laterale/.test(k.text)), "Condylus und Epicondylus lateralis: je nach Quelle beides");
  // Serratus anterior setzt am ganzen Innenrand an: Bis 27.12.2026 fehlte er dort und galt als falsch
  const muskeln = (id, feld) => strukturen.find((s) => s.id === id).abfrage[feld];
  assert.ok(muskeln("margo-medialis-scapulae", "A").includes("serratus-anterior-r"));
  assert.ok(muskeln("angulus-superior-scapulae", "A").includes("levator-scapulae-r"));
  assert.ok(muskeln("angulus-inferior-scapulae", "A").includes("serratus-anterior-r"));
  assert.ok(muskeln("condylus-lateralis-tibiae", "U").includes("tibialis-anterior-r"));
  assert.ok(muskeln("spina-ischiadica", "U").includes("coccygeus-r"));
});

test("kernText: trennt nicht in „Grund-, Mittel- und Endgelenke“ und zeigt kein Sternchen aus dem Skript", () => {
  assert.equal(kernText("Beugung der Grund-, Mittel- und Endgelenke; Beugung im Handgelenk"), "Beugung der Grund-, Mittel- und Endgelenke");
  assert.equal(kernText("N. tibialis (L4–L5)*"), "N. tibialis (L4–L5)");
  for (const s of strukturen) for (const feld of ["U", "A", "I", "Funktion"]) {
    const kern = kernText(kernWert(s.kern, feld) ?? "");
    if (kern) assert.doesNotMatch(kern, /-$|\*/, `${s.latein}: ${kern}`);
  }
});
