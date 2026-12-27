import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kernWerte } from "../app/js/quiz.js";
import { baueBewertungskontext, bewerteAntwort, kernbegriffe, segmente, wortGrenze, woerter, SICHER_REGEL } from "../app/js/bewertung.js";

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const kontext = baueBewertungskontext(strukturen);
const nachId = new Map(strukturen.map((s) => [s.id, s]));

/** Bewertet eine Antwort zu einer echten Struktur (ID aus strukturen.json). */
function b(id, feld, antwort) {
  return bewerteAntwort({ antwort, feld, struktur: nachId.get(id), kontext });
}
const getroffen = (r) => r.getroffen.map((x) => x.begriff);
const fehlt = (r) => r.fehlt.map((x) => x.begriff);
const verwechselt = (r) => r.verwechselt.map((x) => x.begriff);

// ---------------------------------------------------------------- Bausteine

test("wortGrenze: bis 3 Zeichen exakt, bis 7 einen, sonst zwei Fehler", () => {
  assert.deepEqual([3, 4, 7, 8, 12].map(wortGrenze), [0, 1, 1, 2, 2]);
});

test("woerter: Vorsätze, Füllwörter und Abkürzungen", () => {
  assert.deepEqual(woerter("M. gluteus-medius"), ["gluteus", "medius"]);
  assert.deepEqual(woerter("Proc. coracoideus der Scapula"), ["processus", "coracoideus", "scapula"]);
  assert.deepEqual(woerter("Nervus Peroneus profundus"), ["fibularis", "profundus"]);
});

test("segmente: Bereiche, Aufzählungen, Zahlwörter, Diktat", () => {
  const liste = (text) => [...segmente(text).menge].sort();
  assert.deepEqual(liste("C5–C6"), ["c5", "c6"]);
  assert.deepEqual(liste("C5 C6"), ["c5", "c6"]);
  assert.deepEqual(liste("C fünf bis C sechs"), ["c5", "c6"]);
  assert.deepEqual(liste("C5-6"), ["c5", "c6"]);
  assert.deepEqual(liste("Th12–L2"), ["l1", "l2", "th12"]);
  assert.deepEqual(liste("L1, L3"), ["l1", "l3"]);
  assert.deepEqual(liste("Th zwölf bis L vier"), ["l1", "l2", "l3", "l4", "th12"]);
  assert.equal(segmente("Dornfortsätze C7–Th3").text.trim(), "dornfortsaetze");
});

test("kernbegriffe: Pflicht, optional und Aliase aus echten Kartenzeilen", () => {
  const i = kernbegriffe(nachId.get("brachialis-r"), "I", kontext);
  assert.deepEqual(i.filter((x) => x.pflicht).map((x) => x.label), ["N. musculocutaneus"]);
  assert.ok(i.some((x) => x.label === "N. radialis" && !x.pflicht), "„kleiner Teil N. radialis“ ist optional");
  const a = kernbegriffe(nachId.get("trochanter-minor"), "A", kontext);
  assert.ok(a.length > 0);
  const name = kernbegriffe(nachId.get("trochanter-minor"), "name", kontext)[0];
  assert.ok(name.alle.some((alias) => alias.join(" ") === "kleiner rollhuegel"), "deutscher Name als Alias");
  assert.ok(SICHER_REGEL.I.includes("Nerv"));
});

// ---------------------------------------------------------------- Namen

test("name: korrekt, lateinisch und deutsch gemischt", () => {
  for (const antwort of ["M. gluteus medius", "gluteus medius", "Musculus Gluteus-Medius", "GLUTEUS MEDIUS"]) {
    const r = b("gluteus-medius-r", "name", antwort);
    assert.equal(r.sicher, true, antwort);
    assert.equal(r.anteil, 1);
  }
  assert.equal(b("trochanter-minor", "name", "Trochanter minor").sicher, true);
  assert.equal(b("trochanter-minor", "name", "kleiner Rollhügel").sicher, true);
  assert.equal(b("trochanter-major", "name", "großer Rollhuegel").sicher, true, "ß/ue/ae-Schreibweisen");
  assert.equal(b("os-coxae-r", "name", "Hüftbein").sicher, true);
});

test("name: Tippfehler und Diktatfehler", () => {
  assert.equal(b("gluteus-medius-r", "name", "gluteus medis").sicher, true, "ein Buchstabe fehlt");
  assert.equal(b("gluteus-medius-r", "name", "guteus medius").sicher, true);
  assert.equal(b("tuberositas-radii", "name", "tuber ositas radii").sicher, true, "Diktat reißt das Wort auseinander");
  assert.equal(b("tuberositas-radii", "name", "Tuberositas radis").sicher, true);
  assert.equal(b("tuberositas-radii", "name", "Tuberositas ulnae").sicher, false);
  assert.equal(b("tuberositas-radii", "name", "Tubersitas radii").sicher, true);
  assert.equal(b("rectus-femoris-r", "name", "rektus femoris").sicher, true, "k statt c: ein Zeichen daneben");
  assert.equal(b("rectus-femoris-r", "name", "rektus femoralis").sicher, false, "„femoralis“ ist ein anderer Name als „femoris“");
});

test("name: Nachbarmuskel ist Verwechslung, nicht Teiltreffer", () => {
  const r = b("gluteus-medius-r", "name", "M. gluteus minimus");
  assert.equal(r.sicher, false);
  assert.deepEqual(verwechselt(r), ["M. gluteus minimus"]);
  assert.match(r.verwechselt[0].hinweis, /Nachbarstruktur/);
  assert.deepEqual(r.teilweise, []);
  const r2 = b("gemellus-superior-r", "name", "M. gemellus inferior");
  assert.equal(r2.sicher, false);
  assert.deepEqual(verwechselt(r2), ["M. gemellus inferior"]);
});

test("name: Gruppenname allein ist nur ein Teiltreffer", () => {
  const r = b("trapezius-transversa-r", "name", "Trapezius");
  assert.equal(r.sicher, false);
  assert.equal(r.teilweise.length, 1);
  assert.equal(b("trapezius-transversa-r", "name", "Trapezius Pars transversa").sicher, true);
  assert.equal(b("trapezius-transversa-r", "name", "Trapezius Pars ascendens").sicher, false);
});

// ---------------------------------------------------------------- Ursprung / Ansatz

test("A: korrekt, mit Füllwörtern und Abkürzungen", () => {
  for (const antwort of ["Tuberositas ulnae und Proc. coronoideus", "Tuberositas ulnae und Processus coronoideus", "der Ansatz ist die Tuberositas ulnae sowie der Proc coronoideus"]) {
    const r = b("brachialis-r", "A", antwort);
    assert.equal(r.sicher, true, antwort);
    assert.deepEqual(r.fehlt, []);
  }
});

test("A: Wortreihenfolge egal, Tippfehler, zerrissene Wörter", () => {
  assert.equal(b("brachialis-r", "A", "ulnae tuberositas, coronoideus proc").sicher, true);
  assert.equal(b("brachialis-r", "A", "tuberositas ulna und proc coronoidus").sicher, true);
  assert.equal(b("brachialis-r", "A", "tuber ositas ulnae und koro noideus").sicher, false, "„koro noideus“ ist zu weit weg");
  assert.equal(b("brachialis-r", "A", "tuber ositas ulnae, proc coronoideus").sicher, true);
});

test("A: nur ein Teil der Antwort → Lücke wird genannt", () => {
  const r = b("brachialis-r", "A", "Tuberositas ulnae");
  assert.equal(r.sicher, false);
  assert.deepEqual(getroffen(r), ["Tuberositas ulnae"]);
  assert.deepEqual(fehlt(r), ["Proc. coronoideus"]);
  assert.equal(r.anteil, 0.5);
});

test("U/A vertauscht: Verwechslung mit Hinweis auf das richtige Feld", () => {
  const r = b("brachialis-r", "U", "Tuberositas ulnae");
  assert.equal(r.sicher, false);
  assert.equal(r.verwechselt.length, 1);
  assert.deepEqual(r.verwechselt[0].gehoertZu, { feld: "A", struktur: null, nachbar: false });
  assert.match(r.verwechselt[0].hinweis, /Ansatz/);
  assert.equal(r.getroffen.length, 0);
  const r2 = b("gluteus-medius-r", "A", "Facies glutea zwischen Linea glutea posterior und anterior");
  assert.equal(r2.verwechselt[0].gehoertZu.feld, "U");
});

test("A: Begriff der Nachbarstruktur (Biceps statt Brachialis)", () => {
  const r = b("brachialis-r", "A", "Tuberositas radii");
  assert.equal(r.sicher, false);
  assert.equal(r.verwechselt.length, 1);
  assert.equal(r.verwechselt[0].gehoertZu.struktur, "M. biceps brachii");
  assert.equal(r.verwechselt[0].gehoertZu.nachbar, true);
  assert.match(r.verwechselt[0].hinweis, /biceps/i);
});

test("A: Kopf des Muskels muss dabei sein, Latein/Deutsch-Schreibweise egal", () => {
  assert.equal(b("tuberositas-radii", "A", "Bizeps Caput longum und Caput breve").sicher, true);
  const r = b("tuberositas-radii", "A", "Biceps brachii");
  assert.equal(r.sicher, false);
  assert.equal(r.teilweise.length, 2);
});

test("A am Knochenpunkt: Muskeln aus der Abfrage, auch mit Tippfehlern", () => {
  assert.equal(b("tuberculum-majus", "A", "Supraspinatus, Infraspinatus, Teres minor").sicher, true);
  assert.equal(b("tuberculum-majus", "A", "supraspinatus infraspinatus teres minor").sicher, true);
  assert.equal(b("tuberculum-majus", "A", "Supraspinatus und Infraspinatis und Teres minor").sicher, true);
  const r = b("tuberculum-majus", "A", "Supraspinatus, Subscapularis");
  assert.equal(r.sicher, false);
  assert.ok(fehlt(r).length >= 2);
});

test("A am Knochenpunkt: Muskel eines Nachbarpunkts ist Verwechslung", () => {
  const r = b("tuberculum-majus", "A", "Supraspinatus, Infraspinatus, Subscapularis");
  assert.equal(r.sicher, false);
  assert.equal(r.verwechselt.length, 1);
  assert.match(r.verwechselt[0].begriff, /subscapularis/i);
  assert.equal(r.verwechselt[0].gehoertZu.struktur, "Tuberculum minus");
  assert.ok(fehlt(r).some((x) => /teres minor/i.test(x)));
});

test("U: Ursprung mit Segmenten, Zahlen und Diktat", () => {
  assert.equal(b("trapezius-transversa-r", "U", "Dornfortsätze C7–Th3").sicher, true);
  assert.equal(b("trapezius-transversa-r", "U", "Dornfortsätze C7 bis Th3").sicher, true);
  assert.equal(b("trapezius-transversa-r", "U", "Dornfortsätze C sieben bis Th drei").sicher, true);
  const falsch = b("trapezius-transversa-r", "U", "Dornfortsätze Th4–Th12");
  assert.equal(falsch.sicher, false);
  assert.equal(falsch.fehlt[0].hinweis, "Segmente stimmen nicht");
  const ohne = b("trapezius-transversa-r", "U", "Dornfortsätze");
  assert.equal(ohne.sicher, false, "ohne Segmentangabe fehlt das Entscheidende");
});

test("U: lange Zeile mit mehreren Teilen und Klammern", () => {
  const antwort = "Linea nuchalis superior und Protuberantia occipitalis externa, Lig. nuchae, Dornfortsätze C2–C6";
  const r = b("trapezius-descendens-r", "U", antwort);
  assert.equal(r.sicher, true, JSON.stringify(r.fehlt));
  const teil = b("trapezius-descendens-r", "U", "Protuberantia occipitalis externa und Lig. nuchae");
  assert.equal(teil.sicher, false);
  assert.ok(fehlt(teil).some((x) => /Linea nuchalis/.test(x)));
});

test("U: Muskelursprung, Deutsch/Latein und Abkürzung SIAS", () => {
  assert.equal(b("sartorius-r", "U", "SIAS").sicher, true);
  assert.equal(b("sartorius-r", "U", "Spina iliaca anterior superior").sicher, true, "SIAS ist Suchbegriff der Spina");
  assert.equal(b("sartorius-r", "U", "Spina iliaca anterior inferior").sicher, false);
});

// ---------------------------------------------------------------- Innervation

test("I: reicht der Nerv; Segmente und Plexus sind optional", () => {
  assert.equal(b("rectus-femoris-r", "I", "N. femoralis").sicher, true);
  assert.equal(b("rectus-femoris-r", "I", "Nervus femoralis aus dem Plexus lumbalis L2–L4").sicher, true);
  assert.equal(b("deltoideus-acromialis-r", "I", "axillaris").sicher, true);
  assert.equal(b("deltoideus-acromialis-r", "I", "N. axillaris C5 C6").sicher, true);
  assert.equal(b("deltoideus-acromialis-r", "I", "Nervus axillaris, C fünf bis C sechs").sicher, true);
  assert.ok(getroffen(b("deltoideus-acromialis-r", "I", "N. axillaris C5–C6")).some((x) => /Segmente/.test(x)));
});

test("I: falsche Segmente werden gemeldet, der Nerv zählt trotzdem", () => {
  const r = b("deltoideus-acromialis-r", "I", "N. axillaris C7–C8");
  assert.equal(r.sicher, true);
  assert.equal(r.ueberzaehlig.length, 1);
  assert.match(r.ueberzaehlig[0].hinweis, /Segmente/);
});

test("I: falscher Nerv, Tippfehler, Peroneus = Fibularis", () => {
  assert.equal(b("rectus-femoris-r", "I", "N. obturatorius").sicher, false);
  assert.equal(b("rectus-femoris-r", "I", "N. femoralus").sicher, true);
  assert.equal(b("rectus-femoris-r", "I", "n femoralis").sicher, true);
  assert.equal(b("tibialis-anterior-r", "I", "N. peroneus profundus").sicher, true);
  assert.equal(b("tibialis-anterior-r", "I", "N. fibularis superficialis").sicher, false);
});

test("I: Nerv eines Nachbarmuskels ist Verwechslung (Medianus statt Ulnaris, Radialis statt Axillaris)", () => {
  const r = b("deltoideus-acromialis-r", "I", "N. radialis");
  assert.equal(r.sicher, false);
  assert.deepEqual(fehlt(r), ["N. axillaris"]);
  assert.ok(r.verwechselt.length + r.ueberzaehlig.length >= 1);
});

test("I: mehrere Nerven – „und“ verlangt beide, „oder“ genügt einer", () => {
  assert.equal(b("psoas-major-r", "I", "N. femoralis").sicher, true, "Plexus-Äste sind optional");
  const pectineus = kernbegriffe(nachId.get("pectineus-r"), "I", kontext);
  assert.ok(pectineus.filter((x) => x.pflicht).length >= 1);
  const oder = kernbegriffe(nachId.get("rhomboideus-major-r"), "I", kontext);
  assert.ok(oder.some((x) => x.pflicht));
});

// ---------------------------------------------------------------- Funktion / Klinik

test("funktion: Hauptbewegungen, Synonyme, Tippfehler", () => {
  assert.equal(b("brachialis-r", "funktion", "Beugt im Ellenbogen").sicher, true);
  assert.equal(b("brachialis-r", "funktion", "stärkster Ellenbogenbeuger").sicher, true);
  assert.equal(b("rectus-femoris-r", "funktion", "Kniestrecker und Hüftbeuger").sicher, true);
  assert.equal(b("rectus-femoris-r", "funktion", "Extension im Knie, Fleksion in der Hüfte").sicher, true);
  const r = b("rectus-femoris-r", "funktion", "Hüftbeuger");
  assert.equal(r.sicher, false);
  assert.deepEqual(fehlt(r), ["Extension (Knie)"]);
});

test("funktion: Gelenk-Hinweise in der Antwort sind nicht nötig, Falsches zählt nicht", () => {
  assert.equal(b("supinator-r", "funktion", "Supination").sicher, true);
  assert.equal(b("supinator-r", "funktion", "Pronation").sicher, false);
  assert.equal(b("gluteus-medius-r", "funktion", "Abduktion der Hüfte").sicher, true);
});

test("klinik: Kernbegriffe der Klinikzeile", () => {
  const r = b("gluteus-medius-r", "klinik", "Trendelenburg-Zeichen und Watschelgang");
  assert.equal(r.sicher, true);
  assert.equal(b("gluteus-medius-r", "klinik", "Trendelenburg Zeichen, Duchenne Hinken").sicher, true);
  assert.equal(b("gluteus-medius-r", "klinik", "Gelenkentzündung").sicher, false);
  assert.equal(b("n-radialis-r", "klinik", "Fallhand").sicher, true);
  assert.equal(b("n-radialis-r", "klinik", "Schwurhand").sicher, false);
});

test("Nerven und Knochenpunkte: Name", () => {
  assert.equal(b("n-femoralis-r", "name", "Nervus femoralis").sicher, true);
  assert.equal(b("n-femoralis-r", "name", "femoralis").sicher, true);
  assert.equal(b("n-femoralis-r", "name", "N. obturatorius").sicher, false);
  assert.equal(b("sulcus-intertubercularis", "name", "Sulcus intertubercularis").sicher, true);
  assert.equal(b("sulcus-intertubercularis", "name", "sulcus intertuberculares").sicher, true);
});


// ---------------------------------------------------------------- Tabelle echter Fälle (je Zeile ein Testfall)

/** [Beschreibung, Struktur-ID, Feld, Antwort, erwartet „sicher“, optionale Zusatzprüfung] */
const FAELLE = [
  // Arm
  ["Arm: Brachialis A korrekt", "brachialis-r", "A", "Tuberositas ulnae und Proc. coronoideus", true],
  ["Arm: Brachialis A mit Tippfehlern", "brachialis-r", "A", "Tuberositas ulna, Proc coronoidus", true],
  ["Arm: Brachialis I lateinisch", "brachialis-r", "I", "Nervus musculocutaneus", true],
  ["Arm: Brachialis I Diktat-Schreibweise (k statt c)", "brachialis-r", "I", "musculokutaneus", true],
  ["Arm: Brachialis I falscher Nerv", "brachialis-r", "I", "N. medianus", false, (r) => assert.deepEqual(fehlt(r), ["N. musculocutaneus"])],
  ["Arm: Biceps Caput breve U", "biceps-brachii-caput-breve-r", "U", "Processus coracoideus", true],
  ["Arm: Biceps Caput breve U falsch (Caput longum)", "biceps-brachii-caput-breve-r", "U", "Tuberculum supraglenoidale", false, (r) => assert.equal(r.verwechselt.length, 1)],
  ["Arm: Pronator teres I", "pronator-teres-r", "I", "N. medianus C6 C7", true],
  ["Arm: Pronator teres I falsch (Ulnaris)", "pronator-teres-r", "I", "N. ulnaris", false],
  ["Arm: Deltoideus A Diktat", "deltoideus-acromialis-r", "A", "tuber ositas deltoidea", true],
  ["Arm: Deltoideus A Nachbarpart (Spina scapulae gehört zu U von Pars spinalis)", "deltoideus-acromialis-r", "U", "Spina scapulae", false],
  ["Arm: Deltoideus Pars acromialis U", "deltoideus-acromialis-r", "U", "Acromion", true],
  ["Arm: Supinator Funktion", "supinator-r", "funktion", "Supination des Unterarms", true],
  // Bein
  ["Bein: Rectus femoris U mit Abkürzung SIAI", "rectus-femoris-r", "U", "SIAI und Pfannendach des Acetabulum", true],
  ["Bein: Rectus femoris U mit SIAS ist Verwechslung (gehört zum Sartorius)", "rectus-femoris-r", "U", "SIAS", false, (r) => assert.ok(r.verwechselt.length >= 1)],
  ["Bein: Gluteus medius A", "gluteus-medius-r", "A", "Spitze des Trochanter major", true],
  ["Bein: Gluteus medius A falsch (Trochanter minor)", "gluteus-medius-r", "A", "Trochanter minor", false],
  ["Bein: Gluteus medius U/A vertauscht", "gluteus-medius-r", "U", "Spitze Trochanter major", false, (r) => assert.equal(r.verwechselt[0].gehoertZu.feld, "A")],
  ["Bein: Gluteus medius I", "gluteus-medius-r", "I", "N. gluteus superior", true],
  ["Bein: Gluteus medius I Nachbarnerv (inferior)", "gluteus-medius-r", "I", "N. gluteus inferior", false],
  ["Bein: Gluteus medius Name mit ä-Schreibung", "gluteus-medius-r", "name", "M. glutäus medius", true],
  ["Bein: Iliacus A", "iliacus-r", "A", "Trochanter minor", true],
  ["Bein: Semitendinosus U", "semitendinosus-r", "U", "Tuber ischiadicum", true],
  ["Bein: Biceps femoris Caput longum U unvollständig", "biceps-femoris-caput-longum-r", "U", "Tuber ischiadicum", false, (r) => assert.ok(fehlt(r).some((x) => /sacrotuberale/i.test(x)))],
  ["Bein: Adductor longus I", "adductor-longus-r", "I", "N. obturatorius", true],
  ["Bein: Femur-Name deutsch", "femur-r", "name", "Oberschenkelknochen", true],
  // Rumpf / Schulter
  ["Rumpf: Trapezius Pars descendens I", "trapezius-descendens-r", "I", "N. accessorius", true],
  ["Rumpf: Rhomboideus major I", "rhomboideus-major-r", "I", "N. dorsalis scapulae", true],
  ["Rumpf: Rhomboideus major A", "rhomboideus-major-r", "A", "Margo medialis scapulae", true],
  ["Rumpf: Latissimus dorsi A", "latissimus-dorsi-r", "A", "Crista tuberculi minoris und Sulcus intertubercularis", true],
  ["Rumpf: Serratus anterior I", "serratus-anterior-r", "I", "N. thoracicus longus", true],
  ["Rumpf: Obliquus externus I (nur Spinalnerven)", "obliquus-externus-abdominis-r", "I", "Rr. anteriores der Spinalnerven Th5 bis Th12", true],
  // Nerven
  ["Nerv: Femoralis Name kurz", "n-femoralis-r", "name", "Femoralis", true],
  ["Nerv: Medianus Klinik Leitsymptom", "n-medianus-r", "klinik", "Schwurhand", true],
  ["Nerv: Medianus Klinik Karpaltunnel", "n-medianus-r", "klinik", "Karpaltunnelsyndrom", true],
  ["Nerv: Radialis Klinik Unsinn", "n-radialis-r", "klinik", "Kopfschmerzen", false],
  // Knochenpunkte
  ["Punkt: Trochanter minor A", "trochanter-minor", "A", "Iliopsoas", true],
  ["Punkt: Tuberculum minus A nur ein Muskel", "tuberculum-minus", "A", "Subscapularis", false, (r) => assert.equal(fehlt(r).length, 1)],
  ["Punkt: Tuberculum minus A vollständig", "tuberculum-minus", "A", "Subscapularis und Supraspinatus", true],
  ["Punkt: Epicondylus medialis humeri U (Beuger)", "epicondylus-medialis-humeri", "U", "Pronator teres, Flexor carpi radialis, Palmaris longus, Flexor carpi ulnaris, Flexor digitorum superficialis", true],
  ["Punkt: Epicondylus medialis humeri U unvollständig", "epicondylus-medialis-humeri", "U", "Pronator teres, Palmaris longus", false],
  // Ränder
  ["Rand: nur Fragezeichen", "brachialis-r", "A", "???", false],
  ["Rand: nur Zahlen", "brachialis-r", "A", "12 34", false],
  ["Rand: Satzzeichen und Großschreibung", "brachialis-r", "A", "TUBEROSITAS ULNAE!!! (und) PROC. CORONOIDEUS...", true],
  ["Rand: Antwort mit Zeilenumbruch", "brachialis-r", "A", "Tuberositas ulnae\nProc. coronoideus", true],
];
for (const [beschreibung, id, feld, antwort, erwartet, zusatz] of FAELLE) {
  test(`Fall – ${beschreibung}`, () => {
    assert.ok(nachId.has(id), `Struktur ${id} fehlt in strukturen.json`);
    const r = b(id, feld, antwort);
    assert.equal(r.sicher, erwartet, JSON.stringify({ getroffen: getroffen(r), fehlt: fehlt(r), verwechselt: verwechselt(r) }));
    zusatz?.(r);
  });
}

// ---------------------------------------------------------------- Ränder

test("leer, Unsinn, Leerraum", () => {
  for (const antwort of ["", "   ", null, undefined]) {
    const r = b("brachialis-r", "A", antwort);
    assert.equal(r.sicher, false);
    assert.deepEqual(r.getroffen, []);
    assert.equal(r.fehlt.length, 2);
    assert.equal(r.anteil, 0);
  }
  const unsinn = b("brachialis-r", "A", "asdf qwer lorem ipsum 12345");
  assert.equal(unsinn.sicher, false);
  assert.deepEqual(unsinn.getroffen, []);
  assert.deepEqual(unsinn.verwechselt, []);
  assert.ok(unsinn.unerkannt.length >= 4);
  assert.equal(b("brachialis-r", "name", "banane").sicher, false);
});

test("unbekanntes Feld oder fehlende Struktur: leeres Ergebnis ohne Absturz", () => {
  assert.equal(b("brachialis-r", "xyz", "egal").sicher, false);
  assert.equal(bewerteAntwort({ antwort: "x", feld: "A", struktur: null, kontext }).sicher, false);
  assert.equal(b("os-coxae-r", "I", "N. femoralis").sicher, false, "Knochen haben keine Innervation");
});

test("sehr lange Antwort: richtige Teile werden trotzdem gefunden, der Aufwand wächst nicht überlinear", () => {
  const fuell = "also ich würde sagen dass das ein ziemlich wichtiger muskel ist den man oft bei sport verletzt ";
  const antwort = (k) => `${fuell.repeat(k)} Tuberositas ulnae ${fuell.repeat(k)} und der Proc. coronoideus ${fuell.repeat(k)}`;
  const r = b("brachialis-r", "A", antwort(12));
  assert.equal(r.sicher, true);
  // Keine feste Millisekunden-Grenze (die kippt auf einem ausgelasteten Rechner), sondern ein Verhältnis: dreimal so viel
  // Text darf höchstens ungefähr dreimal so viel kosten (Grenze ×6; ein quadratisches Wachstum gäbe ×9). Gemessen wird die
  // Rechenzeit dieses Prozesses, nicht die Uhr: Wartet er auf andere, zählt das nicht mit. Kurz und lang wechseln sich ab,
  // damit beide dieselbe Last sehen; das jeweilige Minimum schluckt den Rest.
  const rechenzeit = (text) => {
    const start = process.cpuUsage();
    b("brachialis-r", "A", text);
    const { user, system } = process.cpuUsage(start);
    return (user + system) / 1000;
  };
  const [kurz, lang] = [antwort(4), antwort(12)];
  let [klein, gross] = [Infinity, Infinity];
  for (let i = 0; i < 15; i++) {
    klein = Math.min(klein, rechenzeit(kurz));
    gross = Math.min(gross, rechenzeit(lang));
  }
  assert.ok(gross < Math.max(klein, 0.05) * 6, `4× Text: ${klein.toFixed(2)} ms, 12× Text: ${gross.toFixed(2)} ms`);
});

test("links und rechts bewerten gleich", () => {
  assert.equal(b("brachialis-l", "A", "Tuberositas ulnae, Proc. coronoideus").sicher, true);
  assert.equal(b("brachialis-r", "name", "M. brachialis links").sicher, true);
});

test("Ergebnisform: getroffen/fehlt/verwechselt/ueberzaehlig/sicher/anteil", () => {
  const r = b("brachialis-r", "A", "Tuberositas ulnae");
  for (const schluessel of ["getroffen", "fehlt", "verwechselt", "ueberzaehlig"]) assert.ok(Array.isArray(r[schluessel]), schluessel);
  assert.equal(typeof r.sicher, "boolean");
  assert.equal(typeof r.anteil, "number");
});

test("Tempo: eine Bewertung dauert im Mittel unter 5 ms (nach Aufwärmen)", () => {
  const faelle = [
    ["brachialis-r", "A", "Tuberositas ulnae und Proc. coronoideus"],
    ["gluteus-medius-r", "U", "Facies glutea zwischen Linea glutea posterior und anterior"],
    ["rectus-femoris-r", "I", "N. femoralis aus dem Plexus lumbalis L2 bis L4"],
    ["tuberculum-majus", "A", "Supraspinatus, Infraspinatus, Teres minor"],
    ["gluteus-medius-r", "name", "gluteus minimus"],
    ["rectus-femoris-r", "funktion", "Kniestrecker und Hüftbeuger"],
    ["trapezius-descendens-r", "U", "Linea nuchalis superior, Lig. nuchae, Dornfortsätze C2 bis C6"],
    ["brachialis-r", "A", "asdf unsinn tuber ositas radii"],
  ];
  for (let i = 0; i < 20; i++) for (const f of faelle) b(...f);
  const dauern = [];
  for (let i = 0; i < 30; i++) {
    for (const f of faelle) {
      const start = performance.now();
      b(...f);
      dauern.push(performance.now() - start);
    }
  }
  dauern.sort((x, y) => x - y);
  const mittel = dauern.reduce((s, x) => s + x, 0) / dauern.length;
  const p95 = dauern[Math.floor(dauern.length * 0.95)];
  assert.ok(mittel < 5, `Mittel ${mittel.toFixed(2)} ms`);
  assert.ok(p95 < 5, `95. Perzentil ${p95.toFixed(2)} ms`);
});

test("Kontext einmal gebaut: alle Strukturen lassen sich bewerten, ohne Absturz", () => {
  let n = 0;
  for (const s of strukturen) {
    for (const feld of ["name", "U", "A", "I", "funktion", "klinik"]) {
      const r = bewerteAntwort({ antwort: "Tuberositas radii und N. femoralis, Beugung", feld, struktur: s, kontext });
      assert.equal(typeof r.sicher, "boolean");
      n++;
    }
  }
  assert.ok(n > 6000);
});

test("Selbstprobe: der Text der Karte selbst gilt als sicher (alle Muskeln und Knochenpunkte)", () => {
  const BEKANNTE_AUSNAHMEN = new Set(["interossei-palmares-r|U", "interossei-dorsales-manus-r|A"]); // römische Fingerzahlen „I: … II: …“
  const gesehen = new Set();
  let gesamt = 0;
  const unsicher = [];
  for (const s of strukturen) {
    if (!["muskel", "punkt"].includes(s.typ) || gesehen.has(`${s.typ}|${s.latein}`)) continue;
    gesehen.add(`${s.typ}|${s.latein}`);
    const werte = kernWerte(s.kern);
    const faelle = [["name", s.latein], ...["U", "A", "I"].filter((f) => werte[f]).map((f) => [f, werte[f].replace(/\*\*/g, "")])];
    for (const [feld, antwort] of faelle) {
      gesamt++;
      if (!bewerteAntwort({ antwort, feld, struktur: s, kontext }).sicher && !BEKANNTE_AUSNAHMEN.has(`${s.id}|${feld}`)) unsicher.push(`${s.id} ${feld}`);
    }
  }
  assert.ok(gesamt > 700, `nur ${gesamt} Fälle`);
  assert.deepEqual(unsicher, []);
});

test("Fremdprobe: der Text eines anderen Muskels ist fast nie „sicher“ (unter 2 %)", () => {
  const muskeln = strukturen.filter((s) => s.typ === "muskel" && !s.id.endsWith("-l"));
  let gesamt = 0;
  let falsch = 0;
  for (let i = 0; i < muskeln.length; i++) {
    const a = muskeln[i];
    const fremd = muskeln[(i * 7 + 3) % muskeln.length];
    if (fremd.latein === a.latein) continue;
    const wa = kernWerte(a.kern);
    const wf = kernWerte(fremd.kern);
    for (const feld of ["U", "A", "I"]) {
      if (!wa[feld] || !wf[feld] || wa[feld] === wf[feld]) continue;
      gesamt++;
      if (bewerteAntwort({ antwort: wf[feld], feld, struktur: a, kontext }).sicher) falsch++;
    }
  }
  assert.ok(gesamt > 300);
  assert.ok(falsch / gesamt < 0.02, `${falsch} von ${gesamt} fälschlich sicher`);
});

test("Innervation: Was das Quiz als richtigen Nerv wertet, gilt auch in der mündlichen Prüfung", () => {
  const bewerte = (id, antwort) => bewerteAntwort({ antwort, feld: "I", struktur: nachId.get(id), kontext });
  for (const [id, antwort] of [
    ["quadratus-femoris-r", "Plexus sacralis"], ["quadratus-femoris-r", "N. musculi quadrati femoris"], ["obturatorius-internus-r", "Plexus sacralis"],
    ["obliquus-internus-abdominis-r", "Nn. intercostales"], ["obliquus-externus-abdominis-r", "Nn. intercostales"], ["puboanalis-r", "Plexus sacralis"],
  ]) {
    const r = bewerte(id, antwort);
    assert.deepEqual([r.sicher, r.fehlt, r.verwechselt], [true, [], []], `${id}: ${antwort}`);
  }
  // „selten N. ischiadicus“ ist nie der Kernbegriff des M. quadratus femoris
  assert.deepEqual(kernbegriffe(nachId.get("quadratus-femoris-r"), "I", kontext).filter((b) => b.pflicht).map((b) => b.label), ["N. musculi quadrati femoris"]);
  for (const [id, antwort] of [["quadratus-femoris-r", "N. ischiadicus"], ["quadratus-femoris-r", "N. femoralis"], ["obliquus-internus-abdominis-r", "N. genitofemoralis"]]) assert.equal(bewerte(id, antwort).sicher, false, `${id}: ${antwort}`);
});

test("Funktion: Verlangt ist die Hauptbewegung, nie Mithilfe, Sonderstellung, Quellenzusatz oder Verneintes", () => {
  const pflicht = (id) => kernbegriffe(nachId.get(id), "funktion", kontext).filter((b) => b.pflicht).map((b) => b.id ?? b.label.replace(/ \(.*/, ""));
  for (const [id, erwartet] of [
    ["psoas-major-r", ["Flexion", "Seitneigung", "Inklination"]], // „je nach Ausgangsstellung …“ macht die Flexion nicht zur Nebensache
    ["latissimus-dorsi-r", ["Adduktion", "Innenrotation"]], // „unterstützt Retroversion“
    ["piriformis-r", ["Außenrotation"]], // „Ab etwa 80° Hüftflexion wird er Innenrotator“
    ["gluteus-minimus-r", ["Abduktion"]], // „Kapselspanner“
    ["tibialis-posterior-r", ["Supination"]], // „DC auch Adduktion“, „zusammen mit … Adductor hallucis“
    ["tibialis-anterior-r", ["Dorsalextension", "Supination"]],
    ["levatores-costarum-r", ["Extension", "Seitneigung"]], // „Trotz des Namens heben sie die Rippen nicht“
    ["rectus-superior-r", ["Elevation"]], // „hebt den Blick; dazu …“
    ["rectus-capitis-anterior-r", ["Flexion"]], // nur Schwaches auf der Karte
  ]) assert.deepEqual(pflicht(id), erwartet, id);
  const bewerte = (id, antwort) => bewerteAntwort({ antwort, feld: "funktion", struktur: nachId.get(id), kontext }).sicher;
  for (const [id, antwort] of [["iliacus-r", "Hüftbeugung"], ["latissimus-dorsi-r", "Adduktion und Innenrotation"], ["piriformis-r", "Außenrotation"], ["rectus-superior-r", "hebt den Blick"], ["rectus-inferior-r", "senkt den Blick"], ["popliteus-r", "Flexion und Innenrotation im Knie"]]) assert.equal(bewerte(id, antwort), true, `${id}: ${antwort}`);
  for (const [id, antwort] of [["iliacus-r", "Extension"], ["latissimus-dorsi-r", "Retroversion"], ["piriformis-r", "Innenrotation"], ["rectus-superior-r", "senkt den Blick"], ["levatores-costarum-r", "hebt die Rippen"]]) assert.equal(bewerte(id, antwort), false, `${id}: ${antwort}`);
});

test("Funktion: Der eigene Kartentext ist immer eine sichere Antwort", () => {
  for (const s of strukturen.filter((x) => x.typ === "muskel" && !x.id.endsWith("-l") && kernbegriffe(x, "funktion", kontext).length)) {
    const text = s.kern.find((z) => z.startsWith("**Funktion:**"))?.replace("**Funktion:**", "") ?? "";
    if (text) assert.equal(bewerteAntwort({ antwort: text, feld: "funktion", struktur: s, kontext }).sicher, true, `${s.latein}: ${text}`);
  }
});

test("Name: deutsch gebeugtes Beiwort zählt, die falsche Seite nicht; „Caput laterale: N. …“ verlangt auch diesen Nerv", () => {
  const nach = (latein) => strukturen.find((s) => s.latein === latein);
  const name = (antwort, latein) => bewerteAntwort({ antwort, feld: "name", struktur: nach(latein), kontext }).sicher;
  assert.equal(name("medialer Meniskus", "Meniscus medialis"), true);
  assert.equal(name("lateraler Epikondylus", "Epicondylus lateralis"), true);
  assert.equal(name("mediales Retinaculum patellae", "Retinaculum patellae mediale"), true);
  assert.equal(name("medialer Meniskus", "Meniscus lateralis"), false);
  const fhb = nachId.get("flexor-hallucis-brevis-r");
  const pflicht = kernbegriffe(fhb, "I", kontext).filter((b) => b.pflicht).map((b) => b.label ?? b.begriff);
  assert.ok(pflicht.includes("N. plantaris medialis") && pflicht.includes("N. plantaris lateralis"), pflicht.join(", "));
});

test("Name: ein genauer Name einer anderen Struktur ist kein Teiltreffer", () => {
  const r = bewerteAntwort({ antwort: "zweiköpfiger Oberarmmuskel", feld: "name", struktur: nachId.get("brachialis-r"), kontext });
  assert.equal(r.sicher, false);
  assert.match(verwechselt(r)[0], /biceps brachii/);
  assert.equal(bewerteAntwort({ antwort: "dreiköpfiger Wadenmuskel", feld: "name", struktur: nachId.get("gastrocnemius-r"), kontext }).sicher, false, "das ist die Gruppe");
  assert.equal(bewerteAntwort({ antwort: "Oberarmmuskel", feld: "name", struktur: nachId.get("brachialis-r"), kontext }).sicher, true);
  assert.equal(bewerteAntwort({ antwort: "großer Gesäßmuskel", feld: "name", struktur: nachId.get("gluteus-maximus-r"), kontext }).sicher, true);
});

test("Innervation: Herkunft des Nervs ist keine Verwechslung", () => {
  for (const [id, antwort] of [["gluteus-maximus-r", "N. gluteus inferior aus dem Plexus sacralis"], ["iliacus-r", "N. femoralis (Plexus lumbalis)"], ["gluteus-medius-r", "N. gluteus superior, ein Ast des Plexus sacralis"]]) {
    const r = b(id, "I", antwort);
    assert.equal(r.sicher, true, antwort);
    assert.deepEqual(r.verwechselt, [], antwort);
  }
  assert.equal(b("gluteus-maximus-r", "I", "Plexus sacralis").sicher, false);
});

test("Funktion: Antworten in Sätzen zählen wie das Fachwort, das Gegenteil nicht", () => {
  const sicher = (id, antwort) => b(id, "funktion", antwort).sicher;
  for (const [id, antwort] of [["gluteus-minimus-r", "abduziert den Oberschenkel im Hüftgelenk"], ["anconeus-r", "schwacher Streckmuskel des Ellenbogengelenks"], ["infraspinatus-r", "rotiert den Arm nach außen"], ["subscapularis-r", "dreht den Oberarm nach innen"], ["gluteus-maximus-r", "extendiert die Hüfte und rotiert sie nach außen"], ["tibialis-anterior-r", "hebt den Fuß und supiniert"], ["trapezius-transversa-r", "zieht die Schulterblätter zusammen"], ["diaphragma", "Einatmung"], ["intercostales-externi-r", "hebt die Rippen beim Einatmen"]]) assert.equal(sicher(id, antwort), true, `${id}: ${antwort}`);
  for (const [id, antwort] of [["gluteus-minimus-r", "adduziert den Oberschenkel"], ["infraspinatus-r", "rotiert den Arm nach innen"], ["supinator-r", "proniert den Unterarm"], ["diaphragma", "Ausatmung"], ["trapezius-transversa-r", "zieht das Schulterblatt nach vorne"], ["tibialis-anterior-r", "senkt den Fuß"]]) assert.equal(sicher(id, antwort), false, `${id}: ${antwort}`);
});

test("Funktion: Was nur die zweite Quelle nennt, wird nicht verlangt", () => {
  const pflicht = (id) => kernbegriffe(nachId.get(id), "funktion", kontext).filter((x) => x.pflicht).map((x) => x.id);
  assert.deepEqual(pflicht("adductor-magnus-r"), ["Adduktion"]);
  assert.deepEqual(pflicht("fibularis-brevis-r"), ["Pronation", "Abduktion"]);
  assert.deepEqual(pflicht("plantaris-r"), ["Plantarflexion", "Flexion"]);
  assert.deepEqual(pflicht("psoas-major-r"), ["Flexion", "Seitneigung", "Inklination"], "beide Teile aus derselben Quelle");
});
