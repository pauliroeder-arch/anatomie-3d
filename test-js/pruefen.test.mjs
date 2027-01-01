import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { baueNamen, pruefeName, pruefeInnervation, pruefeMuskeln, pruefeGebiet, genannteNerven, grenze, namensform, schluessel } from "../app/js/pruefen.js";
import { bauePruefkontext, frage, gebietMuskeln, kernWerte, namensHinweis, werte, wirdGefragt } from "../app/js/quiz.js";

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const namen = baueNamen(strukturen);
const QUADRICEPS = ["muskel:M. rectus femoris", "muskel:M. vastus medialis", "muskel:M. vastus lateralis", "muskel:M. vastus intermedius"];

test("schluessel, namensform und grenze", () => {
  assert.equal(schluessel({ typ: "muskel", latein: "M. gluteus medius" }), "muskel:M. gluteus medius");
  assert.equal(namensform("Musculus Gluteus-Medius (rechts)"), "gluteus medius");
  assert.equal(namensform("Gluteus medius links"), "gluteus medius");
  assert.equal(grenze(8), 1);
  assert.equal(grenze(9), 2);
});

test("pruefeName: erwartbare Schreibweisen zählen als richtig", () => {
  const richtig = [
    ["M. gluteus medius", "muskel:M. gluteus medius"],
    ["gluteus medius", "muskel:M. gluteus medius"],
    ["Musculus Gluteus-Medius (rechts)", "muskel:M. gluteus medius"],
    ["GLUTEUS MEDIUS", "muskel:M. gluteus medius"],
    ["gluteus medis", "muskel:M. gluteus medius"],
    ["Mm. lumbricales", "muskel:Mm. lumbricales"],
    ["Oberschenkelknochen", "knochen:Femur"],
    ["Femur", "knochen:Femur"],
  ];
  for (const [antwort, key] of richtig) assert.equal(pruefeName(antwort, key, namen), true, antwort);
});

test("pruefeName: Falsches und Leeres zählt als falsch", () => {
  assert.equal(pruefeName("Spina iliaca posterior superior", "punkt:Spina iliaca anterior superior", namen), false);
  assert.equal(pruefeName("M. gemellus inferior", "muskel:M. gemellus superior", namen), false);
  assert.equal(pruefeName("Quadriceps", "muskel:M. rectus femoris", namen), false);
  for (const key of ["muskel:M. gluteus medius", "knochen:Femur"]) assert.equal(pruefeName("", key, namen), false);
});

test("baueNamen: Gruppen für geteilte Suchbegriffe", () => {
  assert.deepEqual([...namen.gruppen.get("quadriceps")].sort(), [...QUADRICEPS].sort());
});

test("genannteNerven", () => {
  assert.deepEqual(genannteNerven("N. fibularis profundus"), ["fibularis profundus"]);
  assert.deepEqual(genannteNerven("N. peroneus communis, Pl. sacralis"), ["fibularis communis", "plexus sacralis"]);
});

test("pruefeInnervation: jede Lösung der Muskeln ist mit sich selbst richtig", () => {
  const texte = new Set();
  for (const s of strukturen) if (s.typ === "muskel") for (const k of s.kern ?? []) if (k.startsWith("**I:** ")) texte.add(k);
  assert.ok(texte.size >= 71); // Bein 20, dazu Arm und Rumpf (Stufe 6b)
  for (const k of texte) {
    const text = k.slice("**I:** ".length);
    // Hals- und Kaumuskeln (P5) nennen Hirnnerven und die Ansa cervicalis: sie kennt die Prüfung nicht, die Frage wird selbst bewertet.
    if (genannteNerven(text).length) assert.equal(pruefeInnervation(text, text), true, text);
  }
});

test("pruefeInnervation: Beispiele", () => {
  const wahr = [
    ["N. femoralis, Plexus lumbalis", "N. femoralis + direkte Äste Pl. lumbalis"],
    ["tibialis", "Pl. sacralis oder Tibialis-Äste"],
    ["Plexus sacralis", "Pl. sacralis oder Tibialis-Äste"],
    ["N. peroneus profundus", "N. fibularis profundus"],
    ["n. tibialis", "N. tibialis*"],
  ];
  for (const [antwort, loesung] of wahr) assert.equal(pruefeInnervation(antwort, loesung), true, antwort);
  const falsch = [
    ["N. femoralis", "N. femoralis + direkte Äste Pl. lumbalis"],
    ["N. obturatorius, N. femoralis", "N. femoralis"],
    ["Nervus fibularis prof.", "N. fibularis profundus"],
    ["", "N. femoralis"],
  ];
  for (const [antwort, loesung] of falsch) assert.equal(pruefeInnervation(antwort, loesung), false, antwort);
});

test("pruefeMuskeln: Muskeln an Knochenpunkten", () => {
  assert.equal(pruefeMuskeln("Quadriceps", QUADRICEPS, namen).richtig, true);
  assert.equal(pruefeMuskeln("Rectus femoris, Vastus medialis + Vastus lateralis und Vastus intermedius", QUADRICEPS, namen).richtig, true);
  assert.equal(pruefeMuskeln("Rectus femoris, Vastus medialis", QUADRICEPS, namen).fehlend.length, 2);
  assert.ok(pruefeMuskeln("Quadriceps, Sartorius", QUADRICEPS, namen).fremd.includes("Sartorius"));
  assert.equal(pruefeMuskeln("Quadriceps", ["muskel:M. rectus femoris"], namen).richtig, false);
});

test("pruefeMuskeln: Gruppenname mit Vorsatz, „femoris“ und Tippfehler", () => {
  for (const antwort of ["M. quadriceps femoris", "Quadriceps femoris", "Quadrizeps"]) {
    assert.equal(pruefeMuskeln(antwort, QUADRICEPS, namen).richtig, true, antwort);
  }
  assert.equal(pruefeMuskeln("Quadriceps femoris", ["muskel:M. rectus femoris"], namen).richtig, false);
});

/** I-Zellen aller Muskelzeilen von Abschnitt 3b der Zusammenfassung (Zwischenzeilen „Thenar“ … ohne Zelle entfallen). */
function innervationen3b() {
  const text = readFileSync(new URL("../content/zusammenfassung.md", import.meta.url), "utf8");
  const abschnitt = text.slice(text.indexOf("## 3b."), text.indexOf("\n## 4."));
  const zellen = [];
  let spalte = -1;
  for (const zeile of abschnitt.split("\n")) {
    if (!zeile.startsWith("|")) { spalte = -1; continue; }
    const teile = zeile.replace(/^\||\|$/g, "").split("|").map((z) => z.trim());
    if (teile.includes("Innervation (I)")) { spalte = teile.indexOf("Innervation (I)"); continue; }
    if (spalte >= 0 && teile[spalte] && !/^-+$/.test(teile[spalte])) zellen.push(teile[spalte]);
  }
  return zellen;
}

test("genannteNerven: jede I-Zelle aus 3b nennt mindestens einen Nerv und ist mit sich selbst richtig", () => {
  const zellen = innervationen3b();
  assert.equal(zellen.length, 73);
  for (const zelle of zellen) {
    assert.ok(genannteNerven(zelle).length > 0, zelle);
    assert.equal(pruefeInnervation(zelle, zelle), true, zelle);
  }
});

test("genannteNerven: Arm- und Rumpfnerven", () => {
  assert.deepEqual(genannteNerven("N. radialis, Ramus profundus (C7–C8)"), ["radialis"]);
  assert.deepEqual(genannteNerven("N. interosseus anterior (aus N. medianus) für Finger II und III; N. ulnaris für Finger IV und V"), ["medianus", "ulnaris"]);
  assert.deepEqual(genannteNerven("Nn. pectorales medialis (C8–Th1) und lateralis (C5–C7)"), ["pectorales"]);
  assert.deepEqual(genannteNerven("laterale Äste der Rr. posteriores (Rr. dorsales) der Spinalnerven"), ["rr dorsales"]);
  assert.deepEqual(genannteNerven("Rr. anteriores der Spinalnerven Th5–Th12 (Nn. intercostales)"), ["intercostales"]);
  assert.deepEqual(genannteNerven("Rr. anteriores der Spinalnerven Th12–L3"), ["spinalnerven"]);
  assert.equal(pruefeInnervation("Medianus", "N. medianus (C6–C7); läuft zwischen beiden Köpfen hindurch (Leitmuskel)"), true);
  assert.equal(pruefeInnervation("N. ulnaris", "N. medianus (C6–C7)"), false);
  assert.equal(pruefeInnervation("N. thoracodorsalis", "N. thoracodorsalis (C6–C7) oder Nn. subscapulares (C5–C6)"), true);
  assert.equal(pruefeInnervation("N. axillaris", "N. axillaris (C5–C6)"), true);
});

test("Innervation von Gesicht und Kiefer: jeder Muskel nennt seinen Nerv, auch kurz oder genauer", () => {
  const zelle = (id) => kernWerte(strukturen.find((s) => s.id === id).kern).I;
  for (const [id, richtig, falsch] of [
    ["temporalis-r", ["N. mandibularis", "V3", "N. trigeminus, V3", "N. trigeminus"], ["N. femoralis", "N. facialis"]],
    ["masseter-r", ["N. mandibularis", "N. massetericus"], ["N. facialis", "N. femoralis"]],
    ["pterygoideus-lateralis-r", ["N. mandibularis (V3)", "N. pterygoideus lateralis"], ["N. facialis"]],
    ["digastricus-r", ["N. facialis und N. mandibularis", "N. mylohyoideus, N. facialis"], ["N. facialis", "V3", "N. trigeminus"]],
    ["depressor-anguli-oris-r", ["N. facialis", "N. VII", "Fazialis"], ["N. mandibularis", "N. trigeminus"]],
    ["sphincter-ani-externus-r", ["N. pudendus"], ["N. obturatorius"]],
  ]) {
    for (const antwort of richtig) assert.equal(pruefeInnervation(antwort, zelle(id)), true, `${id}: ${antwort}`);
    for (const antwort of falsch) assert.equal(pruefeInnervation(antwort, zelle(id)), false, `${id}: ${antwort}`);
  }
});

test("Innervation von Auge, Zunge, Rachen und Kehlkopf: Ast, Geflecht oder Hirnnerv", () => {
  const zelle = (id) => kernWerte(strukturen.find((s) => s.id === id).kern).I;
  for (const [id, richtig, falsch] of [
    ["rectus-superior-r", ["N. oculomotorius", "Oculomotorius, R. superior"], ["N. abducens", "N. trochlearis"]],
    ["obliquus-superior-r", ["N. trochlearis", "Trochlearis"], ["N. oculomotorius"]],
    ["rectus-lateralis-r", ["N. abducens"], ["N. trochlearis"]],
    ["genioglossus-r", ["N. hypoglossus"], ["N. glossopharyngeus"]],
    ["stylopharyngeus-r", ["N. glossopharyngeus"], ["N. vagus", "Plexus pharyngeus"]],
    ["constrictor-pharyngis-superior-r", ["Plexus pharyngeus", "N. vagus und N. glossopharyngeus", "N. vagus"], ["N. hypoglossus"]],
    ["constrictor-pharyngis-inferior-r", ["Plexus pharyngeus"], ["N. laryngeus recurrens"]],
    ["cricothyroideus-r", ["N. laryngeus superior", "R. externus des N. laryngeus superior aus dem N. vagus"], ["N. laryngeus recurrens", "Rekurrens", "N. laryngeus inferior"]],
    ["cricoarytenoideus-posterior-r", ["N. laryngeus recurrens", "Rekurrens", "N. laryngeus inferior", "Recurrens aus dem N. vagus"], ["N. laryngeus superior", "N. hypoglossus"]],
  ]) {
    for (const antwort of richtig) assert.equal(pruefeInnervation(antwort, zelle(id)), true, `${id}: ${antwort}`);
    for (const antwort of falsch) assert.equal(pruefeInnervation(antwort, zelle(id)), false, `${id}: ${antwort}`);
  }
});

test("Gebiet der Augen-, Zungen- und Kehlkopfnerven: Gruppennamen zählen", () => {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const erwartet = (id) => nachId.get(id).gebiet.map((m) => schluessel(nachId.get(m)));
  assert.equal(pruefeGebiet("Kehlkopfmuskeln, Schlundschnürer", erwartet("n-vagus-r"), namen).richtig, true);
  assert.equal(pruefeGebiet("Zungenmuskeln", erwartet("n-hypoglossus-r"), namen).richtig, true);
  assert.equal(pruefeGebiet("Zungenmuskeln", erwartet("n-vagus-r"), namen).richtig, false);
});

test("Gebiet eines Nervs: Was er über Äste oder außerhalb des Skripts versorgt, ist nie „gehört nicht hierher“", () => {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const keys = (ids) => ids.map((m) => schluessel(nachId.get(m)));
  const pruefe = (id, antwort) => { const n = nachId.get(id); return pruefeGebiet(antwort, keys(n.gebiet), namen, keys(n.gebiet_schwach)); };
  const xi = pruefe("n-accessorius-r", "M. sternocleidomastoideus, Trapezius descendens");
  assert.deepEqual([xi.richtig, xi.fremd, xi.dazu.length, xi.gefunden.length, xi.noetig], [true, [], 1, 1, 2]);
  assert.deepEqual(pruefe("n-tibialis-r", "Abductor hallucis").fremd, []); // über den N. plantaris medialis
  assert.deepEqual(pruefe("n-intercostales-r", "M. transversus thoracis").fremd, []);
  assert.equal(pruefe("n-accessorius-r", "Deltoideus acromialis").fremd.length, 1);
  assert.equal(pruefe("n-accessorius-r", "M. sternocleidomastoideus").richtig, false); // zwei sind nötig
  // Jeder Muskel, dessen Karte einen Nerv nennt, steht dort im Gebiet oder in „stimmt auch“
  for (const [muskel, nerv] of [["sternocleidomastoideus", "n-accessorius"], ["splenius-capitis", "rr-dorsales"], ["transversus-thoracis", "n-intercostales"], ["coccygeus", "plexus-sacralis"]]) {
    for (const seite of ["r", "l"]) assert.ok(nachId.get(`${nerv}-${seite}`).gebiet_schwach.includes(`${muskel}-${seite}`), `${muskel} ${nerv} ${seite}`);
  }
});

test("Gebiet des N. facialis: „mimische Muskeln“ zählt für die ganze Gruppe", () => {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const erwartet = (id) => nachId.get(id).gebiet.map((m) => schluessel(nachId.get(m)));
  assert.equal(pruefeGebiet("mimische Muskeln", erwartet("n-facialis-r"), namen).richtig, true);
  assert.equal(pruefeGebiet("Kaumuskeln", erwartet("n-mandibularis-r"), namen).richtig, true);
  assert.equal(pruefeGebiet("Kaumuskeln", erwartet("n-facialis-r"), namen).richtig, false);
});

test("Alle zwölf Hirnnerven: Nummer auf der Karte, und die Nachbarnummer zählt nicht als Tippfehler", () => {
  const nummern = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const hirnnerven = strukturen.filter((s) => s.typ === "nerv" && s.seite === "rechts" && s.deutsch.startsWith("Hirnnerv "));
  assert.deepEqual(hirnnerven.map((s) => s.deutsch.slice(9)).sort(), [...nummern].sort());
  for (const s of hirnnerven) {
    for (const n of nummern) assert.equal(pruefeName(`Hirnnerv ${n}`, schluessel(s), namen), s.deutsch === `Hirnnerv ${n}`, `${s.latein}: ${n}`);
  }
});

test("Namen: ohne „Os“, mit Artikel oder ausgeschrieben gilt jede Struktur als erkannt", () => {
  for (const s of strukturen.filter((x) => !x.id.endsWith("-l"))) {
    const kurz = s.latein.replace(/^Os /, "").replace(/^M\. /, "Musculus ").replace(/^Lig\. /, "Ligamentum ");
    for (const text of [s.latein, kurz, `der ${s.latein}`]) assert.equal(pruefeName(text, schluessel(s), namen), true, `${text} (${s.latein})`);
  }
});

test("pruefeInnervation: Der Hauptnerv genügt, nebenbei Erwähntes darf dabei sein, Fremdes nicht", () => {
  const zelle = (id) => kernWerte(strukturen.find((s) => s.id === id).kern).I;
  for (const [id, richtig, falsch] of [
    ["infraspinatus-r", ["N. suprascapularis", "N. suprascapularis, N. axillaris"], ["N. axillaris"]],
    ["brachialis-r", ["N. musculocutaneus", "N. musculocutaneus und N. radialis"], ["N. radialis"]],
    ["triceps-brachii-caput-longum-r", ["N. radialis"], ["N. axillaris"]],
    ["obturatorius-internus-r", ["Plexus sacralis", "N. musculi obturatorii interni"], ["N. obturatorius"]],
    ["quadratus-femoris-r", ["Plexus sacralis", "N. musculi quadrati femoris"], ["N. femoralis"]],
    ["obliquus-internus-abdominis-r", ["Nn. intercostales", "Rr. ventrales Th8–Th12", "N. iliohypogastricus, N. ilioinguinalis, N. genitofemoralis"], ["N. genitofemoralis", "N. femoralis"]],
    ["quadratus-lumborum-r", ["Rr. anteriores Th12–L3", "N. subcostalis"], ["Nn. intercostales"]],
    ["puboanalis-r", ["Plexus sacralis", "Plexus sacralis, N. pudendus"], ["N. femoralis"]],
    ["adductor-magnus-r", ["N. obturatorius und N. tibialis"], ["N. obturatorius"]], // zwei Teile, zwei Nerven
    ["digastricus-r", ["N. facialis, N. mandibularis"], ["N. facialis"]],
  ]) {
    for (const antwort of richtig) assert.equal(pruefeInnervation(antwort, zelle(id)), true, `${id}: ${antwort}`);
    for (const antwort of falsch) assert.equal(pruefeInnervation(antwort, zelle(id)), false, `${id}: ${antwort}`);
  }
});

test("pruefeName: das Beiwort darf deutsch vorn stehen, die Seite muss stimmen", () => {
  const typ = (latein) => schluessel(strukturen.find((s) => s.latein === latein));
  for (const [antwort, key] of [["medialer Meniskus", typ("Meniscus medialis")], ["der laterale Meniskus", typ("Meniscus lateralis")], ["medialer Epicondylus", typ("Epicondylus medialis")], ["lateraler Malleolus", typ("Malleolus lateralis")], ["mediales Os cuneiforme", typ("Os cuneiforme mediale")]]) assert.equal(pruefeName(antwort, key, namen), true, antwort);
  assert.equal(pruefeName("medialer Meniskus", typ("Meniscus lateralis"), namen), false);
  assert.equal(pruefeName("lateraler Malleolus", typ("Malleolus medialis"), namen), false);
});

test("pruefeName: Synonyme gelten, wenn sie nur eine Struktur meinen; ungenaue Suchwörter nicht", () => {
  const key = (id) => schluessel(strukturen.find((s) => s.id === id));
  for (const [antwort, id] of [["großer Gesäßmuskel", "gluteus-maximus-r"], ["Schneidermuskel", "sartorius-r"], ["Peroneus longus", "fibularis-longus-r"], ["Ischiasnerv", "n-ischiadicus-r"], ["LCA", "lig-cruciatum-anterius-r"], ["LWK 4", "vertebra-l4"], ["schlanker Muskel", "gracilis-r"]]) assert.equal(pruefeName(antwort, key(id), namen), true, antwort);
  for (const [antwort, id] of [["Kaumuskel", "masseter-r"], ["Stimmritzenöffner", "cricoarytenoideus-posterior-r"], ["Tennisarm", "extensor-carpi-radialis-brevis-r"], ["dreiköpfiger Wadenmuskel", "gastrocnemius-r"], ["kleiner Gesäßmuskel", "gluteus-maximus-r"], ["LCP", "lig-cruciatum-anterius-r"], ["Kaumuskel", "pectineus-r"], ["LWK 5", "vertebra-l4"]]) assert.equal(pruefeName(antwort, key(id), namen), false, antwort);
});

test("pruefeInnervation: deutsche Nervennamen gelten, ein anderer Nerv nicht", () => {
  for (const [antwort, karte] of [["Oberschenkelnerv", "N. femoralis (L2–L4)"], ["Schienbeinnerv", "N. tibialis (S1–S2)"], ["oberer Gesäßnerv", "N. gluteus superior (L4–S1)"], ["Speichennerv", "N. radialis"], ["Ellennerv und Mittelarmnerv", "N. medianus und N. ulnaris"], ["11. Hirnnerv", "N. accessorius"], ["XI. Hirnnerv", "N. accessorius"], ["Hirnnerv XII", "N. hypoglossus"], ["Sakralplexus", "Plexus sacralis"], ["Rami dorsales der Spinalnerven", "Rr. dorsales der Spinalnerven"]]) assert.equal(pruefeInnervation(antwort, karte), true, antwort);
  for (const [antwort, karte] of [["Schienbeinnerv", "N. femoralis (L2–L4)"], ["Ellennerv", "N. radialis"], ["unterer Gesäßnerv", "N. gluteus superior (L4–S1)"], ["7. Hirnnerv", "N. accessorius"], ["Hirnnerv XI", "N. hypoglossus"]]) assert.equal(pruefeInnervation(antwort, karte), false, antwort);
});

test("pruefeInnervation: die Herkunft des Nervs darf dabeistehen, ersetzt ihn aber nicht", () => {
  for (const [antwort, karte] of [["N. gluteus inferior aus dem Plexus sacralis", "N. gluteus inferior (L5–S2)"], ["N. femoralis (Plexus lumbalis)", "N. femoralis (L2–L4)"], ["N. plantaris lateralis, ein Ast des N. tibialis", "N. plantaris lateralis (S1–S2)"], ["N. fibularis profundus aus dem N. fibularis communis", "N. fibularis profundus (L4–S1)"]]) assert.equal(pruefeInnervation(antwort, karte), true, antwort);
  for (const [antwort, karte] of [["Plexus sacralis", "N. gluteus inferior (L5–S2)"], ["N. tibialis", "N. plantaris lateralis (S1–S2)"], ["N. fibularis communis", "N. fibularis profundus (L4–S1)"], ["N. gluteus superior aus dem Plexus lumbalis", "N. gluteus superior (L4–S1)"], ["N. tibialis und N. fibularis communis", "N. tibialis (L5–S2)"], ["N. femoralis und N. obturatorius", "N. femoralis (L2–L4)"]]) assert.equal(pruefeInnervation(antwort, karte), false, antwort);
});

test("pruefeName: Muskelteile auf Deutsch, Namen mehrerer Strukturen und Synonyme aus dem Abgleich", () => {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const ja = (id, antwort) => pruefeName(antwort, schluessel(nachId.get(id)), namen);
  for (const [id, antwort] of [
    ["biceps-brachii-caput-longum-r", "langer Kopf vom Bizeps"], ["biceps-brachii-caput-longum-r", "Caput longum des Biceps"], ["triceps-brachii-caput-laterale-r", "seitlicher Trizepskopf"],
    ["trapezius-ascendens-r", "unterer Teil des Trapezius"], ["deltoideus-spinalis-r", "hinterer Deltamuskel"],
    ["lig-collaterale-tibiale-r", "Innenband"], ["lig-deltoideum-r", "Innenband"], ["lig-collaterale-fibulare-r", "Außenband"],
    ["os-scaphoideum-r", "Skaphoid"], ["talus-r", "Rollbein"], ["spina-iliaca-anterior-superior", "vorderer oberer Darmbeinstachel"], ["extensor-digitorum-r", "Extensor digitorum communis"],
  ]) assert.equal(ja(id, antwort), true, `${id}: ${antwort}`);
  for (const [id, antwort] of [
    ["biceps-brachii-caput-longum-r", "kurzer Kopf vom Bizeps"], ["biceps-brachii-caput-longum-r", "Bizeps"], ["trapezius-descendens-r", "unterer Trapezius"], ["deltoideus-spinalis-r", "vorderer Deltamuskel"],
    ["lig-talofibulare-anterius-r", "Außenband"], ["lig-collaterale-fibulare-r", "Innenband"],
  ]) assert.equal(ja(id, antwort), false, `${id}: ${antwort}`);
});

test("pruefeName: Gegensätze sind nie ein Tippfehler", () => {
  for (const [antwort, key] of [
    ["Adductor pollicis longus", "muskel:M. abductor pollicis longus"], ["Adductor pollicis brevis", "muskel:M. abductor pollicis brevis"],
    ["M. abduktor longus", "muskel:M. adductor longus"], ["Abductor magnus", "muskel:M. adductor magnus"], ["Adductor digiti minimi", "muskel:M. abductor digiti minimi"],
    ["Psoas minor", "muskel:M. psoas major"], ["Cornu minus ossis hyoidei", "punkt:Cornu majus ossis hyoidei"], ["Basis ossis metacarpi II", "teil:Basis ossis metatarsi II"],
    ["ACG", "band:Lig. cruciatum anterius"], ["APL", "band:Lig. cruciatum anterius"], ["ASIS", "knochen:Axis"], ["AIIS", "knochen:Axis"],
    ["Rhomboiden", "band:Lig. costoclaviculare"], ["Trapetzius", "knochen:Os trapezium"], ["Pektoralis", "nerv:Nn. pectorales"], ["Deltoidius", "band:Lig. deltoideum"], ["Nackenmuskel", "muskel:M. buccinator"],
  ]) assert.equal(pruefeName(antwort, key, namen), false, `${antwort} ist nicht ${key}`);
  assert.equal(pruefeName("Abduktor pollicis longus", "muskel:M. abductor pollicis longus", namen), true);
  assert.equal(pruefeName("Adduktor longis", "muskel:M. adductor longus", namen), true); // echter Tippfehler
});

test("pruefeName: Kurzformen, Seite und Schreibweisen, die dasselbe meinen", () => {
  for (const [antwort, key] of [
    ["Processus coracoideus", "punkt:Proc. coracoideus"], ["Proc. mastoideus", "punkt:Processus mastoideus"], ["Korakoid", "punkt:Proc. coracoideus"],
    ["L 5", "knochen:Vertebra lumbalis V"], ["LWK5", "knochen:Vertebra lumbalis V"], ["Th 12", "knochen:Vertebra thoracica XII"], ["HWK7", "knochen:Vertebra cervicalis VII"], ["C 7", "knochen:Vertebra cervicalis VII"],
    ["rechte Tibia", "knochen:Tibia"], ["linker Gluteus medius", "muskel:M. gluteus medius"], ["Tibia re", "knochen:Tibia"],
    ["Abductor digiti minimi", "muskel:M. abductor digiti minimi manus"], ["Abductor digiti minimi", "muskel:M. abductor digiti minimi"], ["Mm. lumbricales", "muskel:Mm. lumbricales manus"], ["Phalanx proximalis II", "knochen:Phalanx proximalis manus II"],
    ["Radialisnerv", "nerv:N. radialis"], ["Vagusnerv", "nerv:N. vagus"], ["Nerv ulnaris", "nerv:N. ulnaris"], ["unterer Gesäßnerv", "nerv:N. gluteus inferior"],
    ["Muskulus Gluteus medius", "muskel:M. gluteus medius"], ["Masseter-Muskel", "muskel:M. masseter"],
    ["M. glut. max.", "muskel:M. gluteus maximus"], ["M. tib. ant.", "muskel:M. tibialis anterior"], ["Lig. cruc. ant.", "band:Lig. cruciatum anterius"], ["N. isch.", "nerv:N. ischiadicus"], ["glut max", "muskel:M. gluteus maximus"],
    ["ECRL", "muskel:M. extensor carpi radialis longus"], ["FDP", "muskel:M. flexor digitorum profundus"], ["S.I.A.S.", "punkt:Spina iliaca anterior superior"], ["ADM", "muskel:M. abductor digiti minimi manus"],
  ]) assert.equal(pruefeName(antwort, key, namen), true, `${antwort} ist ${key}`);
  assert.equal(pruefeName("Proc. cor.", "punkt:Proc. coracoideus", namen), false, "zwei Fortsätze fangen so an");
  assert.equal(pruefeName("Glut.", "muskel:M. gluteus maximus", namen), false);
});

test("Was an Hand und Fuß gleich heißt, trägt „manus“ oder „pedis“; der Lernschlüssel bleibt der alte", () => {
  const ohne = (s) => s.latein.replace(/ (?:manus|pedis)\b/, "");
  const zahl = new Map();
  for (const s of strukturen) if (["muskel", "knochen"].includes(s.typ) && s.seite === "rechts") zahl.set(ohne(s), [...(zahl.get(ohne(s)) ?? []), s]);
  const doppelt = [...zahl.values()].filter((l) => l.length > 1);
  assert.equal(doppelt.length, 19, "fünf Muskeln und vierzehn Phalangen");
  for (const l of doppelt) assert.deepEqual(l.map((s) => / (manus|pedis)\b/.exec(s.latein)?.[1]).sort(), ["manus", "pedis"], l.map((s) => s.latein).join(" / "));
  const fuss = strukturen.find((s) => s.id === "abductor-digiti-minimi-r");
  assert.equal(fuss.latein, "M. abductor digiti minimi pedis");
  assert.equal(schluessel(fuss), "muskel:M. abductor digiti minimi", "gespeicherter Lernstand gilt weiter");
  for (const antwort of ["M. abductor digiti minimi pedis", "Abductor digiti minimi", "Kleinzehenabzieher"]) assert.equal(pruefeName(antwort, schluessel(fuss), namen), true, antwort);
  assert.equal(pruefeName("Abductor digiti minimi manus", schluessel(fuss), namen), false, "das ist der Muskel der Hand");
  assert.equal(pruefeName("Phalanx media pedis II", "knochen:Phalanx media II", namen), true);
});

test("pruefeMuskeln und Innervation: Kurzformen, an der Hand gilt der kurze Name", () => {
  const hand = ["muskel:M. abductor digiti minimi manus", "muskel:M. flexor carpi ulnaris"];
  assert.equal(pruefeMuskeln("Abductor digiti minimi, FCU", hand, namen).richtig, true);
  assert.equal(pruefeMuskeln("Adductor digiti minimi, FCU", hand, namen).richtig, false);
  assert.equal(pruefeInnervation("Radialisnerv", "N. radialis (C6–C8)"), true);
  assert.equal(pruefeInnervation("Ulnarisnerv", "N. radialis (C6–C8)"), false);
});

test("Ein Teil, eine Krankheit oder ein Ort ist nicht der Name der Struktur; bei Teil und Ast sagt es der Hinweis", () => {
  const key = (id) => schluessel(strukturen.find((s) => s.id === id));
  const kontext = bauePruefkontext(strukturen);
  for (const [antwort, id, hinweis] of [
    ["Epiglottis", "larynx", "„Epiglottis“ ist nur ein Teil davon"], ["Pons", "truncus-encephali", "„Pons“ ist nur ein Teil davon"],
    ["Hornhaut", "bulbus-oculi-r", "„Hornhaut“ ist nur ein Teil davon"], ["Jejunum", "intestinum-tenue", "„Jejunum“ ist nur ein Teil davon"],
    ["Lig. conoideum", "lig-coracoclaviculare-r", "„Lig. conoideum“ ist nur ein Teil davon"], ["N. lingualis", "n-mandibularis-r", "„N. lingualis“ ist nur ein Ast davon"],
    ["Dupuytren", "aponeurosis-palmaris-r", ""], ["Lumbalpunktion", "cauda-equina", ""], ["Gehirn", "cerebrum", ""], ["Kiefergelenk", "discus-temporomandibularis-r", ""],
  ]) {
    assert.equal(pruefeName(antwort, key(id), namen), false, antwort);
    assert.equal(namensHinweis(antwort, key(id), kontext), hinweis, antwort);
  }
  for (const [antwort, id] of [["Kehlkopf", "larynx"], ["Hirnstamm", "truncus-encephali"], ["Auge", "bulbus-oculi-r"], ["Oberkiefernerv", "n-maxillaris-r"], ["Unterkiefernerv", "n-mandibularis-r"], ["Augapfelnerv", "n-ophthalmicus-r"], ["Unterzungennerv", "n-hypoglossus-r"], ["Vagus", "n-vagus-r"], ["Grenzstrang", "truncus-sympathicus-r"], ["Symphyse", "discus-interpubicus"]])
    assert.equal(pruefeName(antwort, key(id), namen) || /genau genug/.test(namensHinweis(antwort, key(id), kontext)), true, antwort);
});

test("pruefeMuskeln: Der Name, wie er auf der Karte steht, gilt auch mit Komma oder Doppelpunkt", () => {
  const LANG = "muskel:M. biceps brachii, Caput longum";
  const DELTA = ["muskel:M. deltoideus, Pars clavicularis", "muskel:M. deltoideus, Pars acromialis"];
  for (const antwort of ["M. biceps brachii, Caput longum", "Biceps brachii: Caput longum", "M. biceps brachii, caput longum", "M. biceps brachii Caput longum"]) assert.equal(pruefeMuskeln(antwort, [LANG], namen).richtig, true, antwort);
  assert.equal(pruefeMuskeln("M. deltoideus, Pars clavicularis, Pars acromialis", DELTA, namen).richtig, true, "zwei Teile desselben Muskels");
  assert.equal(pruefeMuskeln("M. deltoideus, Pars clavicularis und M. deltoideus, Pars acromialis", DELTA, namen).richtig, true);
  assert.equal(pruefeMuskeln("Iliopsoas: Psoas major", ["muskel:M. psoas major"], namen).richtig, true);
  assert.equal(pruefeMuskeln("Quadriceps: Rectus femoris", ["muskel:M. rectus femoris"], namen).richtig, true);
  assert.equal(pruefeMuskeln("M. biceps brachii, Caput breve", [LANG], namen).richtig, false, "der falsche Kopf bleibt falsch");
  assert.equal(pruefeMuskeln("M. triceps brachii, Caput longum", [LANG], namen).richtig, false, "der falsche Muskel auch");
});
test("pruefeMuskeln: Der ganze Muskel statt des Kopfes ist ungenau, nicht fremd", () => {
  const e = pruefeMuskeln("M. biceps brachii, Sartorius", ["muskel:M. biceps brachii, Caput longum"], namen);
  assert.deepEqual([e.richtig, e.ungenau, e.fremd], [false, ["M. biceps brachii"], ["Sartorius"]]);
});
test("Freitext: Jedes Aufzählfeld nimmt die Namen an, die auf den Karten stehen", () => {
  const kontext = bauePruefkontext(strukturen);
  let felder = 0;
  for (const s of strukturen.filter(wirdGefragt)) {
    const daten = frage(s, kontext.nachId);
    for (const feld of daten.felder) {
      const ids = feld.pruefung === "gebiet" ? gebietMuskeln(s, kontext.nachId).map((m) => m.schluessel) : Array.isArray(s.abfrage?.[feld.name]) ? s.abfrage[feld.name].map((id) => schluessel(kontext.nachId.get(id))) : null;
      if (!ids) continue;
      felder += 1;
      const antwort = [...new Set(ids)].map((key) => key.replace(/^[a-z]+:/, "")).join(", ");
      const w = werte({ ...daten, felder: [feld] }, { [feld.name]: antwort }, s, kontext)[0];
      assert.ok(w.richtig === true && !/hierher|genau genug/.test(w.hinweis), `${s.latein}: ${antwort} → ${w.hinweis}`);
    }
  }
  assert.ok(felder > 100, `${felder} Felder geprüft`);
});
