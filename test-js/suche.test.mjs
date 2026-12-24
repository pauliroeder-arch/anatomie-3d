import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { damerau, baueIndex, suche, sucheZeilen } from "../app/js/suche.js";
import { MESSLISTE, OHNE_TREFFER, fehlschlaege } from "./suche-messliste.mjs";

const A = [[0, 0, 0]];
const punkt = (id, latein, deutsch = "", suchbegriffe = [], anker = A) => ({ id, typ: "punkt", latein, deutsch, suchbegriffe, anker });
const knochen = (id, latein, deutsch = "") => ({ id, typ: "knochen", latein, deutsch, suchbegriffe: [] });
const BEISPIEL = [
  punkt("tuber-ischiadicum", "Tuber ischiadicum", "Sitzbeinhöcker"),
  punkt("spina-iliaca-anterior-superior", "Spina iliaca anterior superior", "Oberer, vorderer Darmbeinstachel", ["SIAS"]),
  punkt("spina-iliaca-anterior-inferior", "Spina iliaca anterior inferior", "", ["SIAI"]),
  punkt("trochanter-major", "Trochanter major"),
  punkt("trochanter-major-spitze", "Trochanter major, Spitze"),
  punkt("trochanter-minor", "Trochanter minor"),
  knochen("os-naviculare-r", "Os naviculare", "Kahnbein"),
  knochen("os-cuboideum-r", "Os cuboideum", "Würfelbein"),
  knochen("os-coxae-r", "Os coxae", "Hüftbein"),
  knochen("os-sacrum", "Os sacrum", "Kreuzbein"),
  knochen("os-coccygis", "Os coccygis", "Steißbein"),
  { id: "os-ilium", typ: "teil", latein: "Os ilium", deutsch: "Darmbein", suchbegriffe: [], anker: A },
  { id: "os-pubis", typ: "teil", latein: "Os pubis", deutsch: "Schambein", suchbegriffe: [], anker: A },
  punkt("punkt-ungeprueft", "Ungeprüfter Punkt", "", [], []),
];
const i = baueIndex(BEISPIEL);
const erster = (eingabe, index = i) => suche(index, eingabe)[0]?.id;

test("damerau: Optimal String Alignment mit Obergrenze", () => {
  assert.equal(damerau("trochnter", "trochanter", 2), 1);
  assert.equal(damerau("ab", "ba", 2), 1);
  assert.equal(damerau("femur", "tibia", 2), 3);
  assert.equal(damerau("", "abc", 5), 3);
  assert.equal(damerau("tibia", "tibia", 0), 0);
});

test("Suche aus dem Plan", () => {
  for (const q of ["sitzbeinhöcker", "sitzbeinhoecker", "SITZBEIN", "tuber isch"]) assert.equal(erster(q), "tuber-ischiadicum", q);
  assert.equal(erster("sias"), "spina-iliaca-anterior-superior");
  assert.equal(erster("trochnter maj"), "trochanter-major");
  assert.equal(erster("os navic"), "os-naviculare-r");
  assert.equal(suche(i, "t").length, 0);
  assert.equal(suche(i, "ungeprüft").length, 0);
  assert.ok(suche(i, "os").length <= 6);
  assert.equal(suche(i, "os").length, 6);
});

test("Schreibweisen: Bindestrich, doppelte Leerzeichen, ohne „Os“, Großbuchstaben", () => {
  for (const q of ["Os-Naviculare", "os  naviculare", "naviculare", "KAHNBEIN", "kahnbein "]) assert.equal(erster(q), "os-naviculare-r", q);
});

test("Treffer tragen Latein, Deutsch und Typ", () => {
  assert.deepEqual(suche(i, "kahnbein")[0], { id: "os-naviculare-r", latein: "Os naviculare", deutsch: "Kahnbein", typ: "knochen" });
});

test("Gleichstand: Latein-Treffer vor Deutsch-Treffer, dann Typ, dann kürzerer Name", () => {
  const sprache = baueIndex([knochen("d", "Abcdefgh", "Rotor"), knochen("l", "Rotula", "Kniescheibe")]);
  assert.deepEqual(suche(sprache, "rot").map((t) => t.id), ["l", "d"]);
  const typ = baueIndex([punkt("p", "Tibix"), knochen("k", "Tibiaxy")]);
  assert.deepEqual(suche(typ, "tibi").map((t) => t.id), ["k", "p"]);
  const laenge = baueIndex([punkt("lang", "Trochanter major, Spitze"), punkt("kurz", "Trochanter major")]);
  assert.deepEqual(suche(laenge, "trochanter maj").map((t) => t.id), ["kurz", "lang"]);
});

test("Muskel-Vorsatz M., Mm., Musculus fällt weg", () => {
  const muskeln = baueIndex([{ id: "gluteus-medius", typ: "muskel", latein: "M. gluteus medius", deutsch: "mittlerer Gesäßmuskel", suchbegriffe: [] }]);
  for (const q of ["gluteus med", "M. glut", "musculus gluteus", "Mm. gluteus"]) assert.equal(erster(q, muskeln), "gluteus-medius", q);
  assert.equal(suche(muskeln, "m").length, 0);
});

test("Tippfehler: kurze Wörter exakt, längere mit 1 oder 2 Fehlern", () => {
  assert.equal(erster("calcanues", baueIndex([knochen("calcaneus-r", "Calcaneus", "Fersenbein")])), "calcaneus-r");
  assert.equal(erster("femr", baueIndex([knochen("femur-r", "Femur", "Oberschenkelknochen")])), "femur-r");
  assert.equal(erster("tib", baueIndex([knochen("fibula-r", "Fibula", "Wadenbein")])), undefined);
});

test("Seite aus dem Feld seite, rechts vor links; nur bei doppeltem Namen", () => {
  const index = baueIndex([
    { ...knochen("femur-r", "Femur", "Oberschenkelknochen"), seite: "rechts" },
    { ...knochen("femur-l", "Femur", "Oberschenkelknochen"), seite: "links" },
    { ...punkt("tuber-ischiadicum", "Tuber ischiadicum", "Sitzbeinhöcker"), seite: "rechts" },
  ]);
  assert.deepEqual(suche(index, "femur"), [
    { id: "femur-r", latein: "Femur", deutsch: "Oberschenkelknochen", typ: "knochen", seite: "rechts" },
    { id: "femur-l", latein: "Femur", deutsch: "Oberschenkelknochen", typ: "knochen", seite: "links" },
  ]);
  assert.ok(!("seite" in suche(index, "tuber isch")[0]), "einmaliger Name ohne Seite");
});

test("Seite auch bei IDs ohne Endung; ein Zwilling ohne Anker zählt nicht", () => {
  const paar = baueIndex([
    { ...punkt("trochanter-major", "Trochanter major"), seite: "rechts" },
    { ...punkt("trochanter-major-l", "Trochanter major"), seite: "links" },
  ]);
  assert.deepEqual(suche(paar, "trochanter major").map((t) => t.seite), ["rechts", "links"]);
  const allein = baueIndex([
    { ...punkt("trochanter-major", "Trochanter major"), seite: "rechts" },
    { ...punkt("trochanter-major-l", "Trochanter major", "", [], []), seite: "links" },
  ]);
  assert.deepEqual(suche(allein, "trochanter major"), [{ id: "trochanter-major", latein: "Trochanter major", deutsch: "", typ: "punkt" }]);
});

// Muskeln mit den echten Daten aus der Pipeline.
const ECHT = baueIndex(JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen);

test("Muskeln: Wortanfang, „M.“ und „Musculus“ finden den Muskel, rechts vor links", () => {
  for (const q of ["gluteus max", "M. gluteus maximus", "Musculus gluteus maximus"]) {
    assert.deepEqual(suche(ECHT, q).slice(0, 2).map((t) => t.id), ["gluteus-maximus-r", "gluteus-maximus-l"], q);
  }
});

test("Muskeln stehen bei gleich gutem Treffer oben, ein klar besserer Treffer bleibt vorn", () => {
  const gleich = baueIndex([
    punkt("p", "Tibialis"), knochen("k", "Tibialis"),
    { id: "m", typ: "muskel", latein: "M. tibialis", deutsch: "", suchbegriffe: [] },
  ]);
  assert.deepEqual(suche(gleich, "tibialis").map((t) => t.id), ["m", "k", "p"]);
  // „femoris“ ist Wortanfang bei vier Muskeln und bei Caput femoris: die Muskeln füllen die Vorschläge.
  assert.deepEqual([...new Set(suche(ECHT, "femoris").map((t) => t.typ))], ["muskel"]);
  // Wer den Knochenpunkt ausschreibt oder den Knochen sucht, bekommt ihn zuerst.
  assert.equal(suche(ECHT, "caput femoris")[0].id, "caput-femoris");
  assert.equal(suche(ECHT, "femur")[0].id, "femur-r");
});

test("Treffer tragen die Ebene ihrer Struktur, für das Ebenen-Symbol", () => {
  assert.equal(suche(ECHT, "gluteus max")[0].ebene, "muskeln");
  assert.equal(suche(ECHT, "femur")[0].ebene, "knochen");
  assert.equal(suche(ECHT, "tuber isch")[0].ebene, "knochen");
});

// Stufe 5a: Bänder und Gelenkknorpel in der Suche
const struktur = (id, typ, ebene, latein, deutsch = "", suchbegriffe = []) => ({ id, typ, ebene, latein, deutsch, suchbegriffe });
const MIT_BAENDERN = baueIndex([
  struktur("gluteus-maximus-r", "muskel", "muskeln", "M. gluteus maximus"),
  struktur("lig-talofibulare-anterius-r", "band", "baender", "Lig. talofibulare anterius"),
  struktur("lig-talofibulare-posterius-r", "band", "baender", "Lig. talofibulare posterius"),
  struktur("lig-calcaneonaviculare-plantare-r", "band", "baender", "Lig. calcaneonaviculare plantare", "Pfannenband"),
  struktur("talus-r", "knochen", "knochen", "Talus", "Sprungbein"),
  struktur("femur-r", "knochen", "knochen", "Femur", "Oberschenkelknochen"),
  struktur("knorpel-femur-tibia-r", "knorpel", "baender", "Cartilago articularis (Femur – Tibia)", "Gelenkknorpel",
    ["Knorpel", "Gelenkknorpel", "Cartilago articularis"]),
]);

test("Bänder: mit und ohne Vorsatz Lig., Ligamentum", () => {
  for (const q of ["talofibulare anterius", "Lig. talofibulare anterius", "ligamentum talofibulare anterius", "ligg talofibulare ant"]) {
    assert.equal(erster(q, MIT_BAENDERN), "lig-talofibulare-anterius-r", q);
  }
  assert.equal(erster("Pfannenband", MIT_BAENDERN), "lig-calcaneonaviculare-plantare-r");
  assert.equal(suche(MIT_BAENDERN, "Pfannenband")[0].ebene, "baender");
});

test("Bänder ändern die Muskel- und Knochensuche nicht", () => {
  assert.equal(erster("M. gluteus", MIT_BAENDERN), "gluteus-maximus-r");
  assert.equal(erster("Femur", MIT_BAENDERN), "femur-r");
});

test("Gelenkknorpel wird gefunden", () => {
  assert.equal(erster("Gelenkknorpel", MIT_BAENDERN), "knorpel-femur-tibia-r");
  assert.equal(erster("Cartilago articularis (Femur – Tibia)", MIT_BAENDERN), "knorpel-femur-tibia-r");
});

// Stufe 4a: Nerven in der Suche
test("Nerven: mit und ohne Vorsatz N., Nn., Nervus; Muskeln behalten den Vorrang", () => {
  for (const q of ["ischiadicus", "N. ischiadicus", "Nervus ischiadicus"]) {
    assert.equal(suche(ECHT, q)[0].id, "n-ischiadicus-r", q);
    assert.equal(suche(ECHT, q)[0].ebene, "nerven", q);
  }
  assert.equal(suche(ECHT, "gluteus medius")[0].id, "gluteus-medius-r");
  assert.equal(suche(ECHT, "M. gluteus medius")[0].id, "gluteus-medius-r");
  const nerv = baueIndex([
    struktur("n-gluteus-x-r", "nerv", "nerven", "N. gluteus x"),
    struktur("gluteus-x-r", "muskel", "muskeln", "M. gluteus x"),
    struktur("lig-gluteus-x-r", "band", "baender", "Lig. gluteus x"),
    struktur("gluteus-x-knochen", "knochen", "knochen", "Gluteus x"),
  ]);
  assert.deepEqual(suche(nerv, "gluteus x").map((t) => t.typ), ["muskel", "nerv", "band", "knochen"]);
  // Der Vorsatz fällt weg wie bei „M.“: gefunden wird der Nerv, der Typrang bleibt.
  for (const q of ["nn. gluteus x", "nervi gluteus x", "n. gluteus x"]) {
    assert.ok(suche(nerv, q).some((t) => t.id === "n-gluteus-x-r"), q);
  }
});

test("Nerven: mit Vorsatz „N.“ steht der Nerv vor gleich guten Treffern anderer Typen, ohne bleibt der Muskel", () => {
  for (const q of ["N. fibularis", "Nn. fibularis", "Nervus fibularis"]) assert.equal(suche(ECHT, q)[0].typ, "nerv", q);
  assert.equal(suche(ECHT, "N. plantaris")[0].typ, "nerv");
  assert.equal(suche(ECHT, "fibularis brevis")[0].typ, "muskel");
  assert.equal(suche(ECHT, "M. plantaris")[0].id, "plantaris-r");
});

test("echte Daten: „Epicondylus medialis“ zeigt Femur und Humerus, „… humeri“ zuerst den des Humerus", () => {
  const ids = suche(ECHT, "Epicondylus medialis", 6).map((t) => t.id);
  assert.ok(ids.includes("epicondylus-medialis"), "Femur fehlt");
  assert.ok(ids.includes("epicondylus-medialis-humeri"), "Humerus fehlt");
  const humeri = suche(ECHT, "Epicondylus medialis humeri", 6);
  assert.equal(humeri[0].id, "epicondylus-medialis-humeri");
  assert.ok(humeri.every((t) => t.latein === "Epicondylus medialis humeri"), "Femur-Punkt darf bei „humeri“ nicht erscheinen");
});

// Gebräuchliche deutsche Begriffe: zusammengesetzte Wörter, Art und Körperregion, eingedeutschte Schreibweise
const huelle = (id, aussehen, region, latein, deutsch = "", suchbegriffe = []) => ({ id, typ: "band", ebene: "baender", aussehen, region, latein, deutsch, suchbegriffe });
const HUELLEN = baueIndex([
  huelle("capsula-humeri-r", "kapsel", "Schulter", "Capsula articularis (Art. humeri)", "Kapsel des Schultergelenks"),
  huelle("capsula-genus-r", "kapsel", "Knie", "Capsula articularis (Art. genus)", "Kapsel des Kniegelenks"),
  huelle("bursa-anserina-r", "schleimbeutel", "Knie", "Bursa anserina"),
  huelle("bursa-subacromialis-r", "schleimbeutel", "Schulter", "Bursa subacromialis"),
  huelle("vagina-r", "sehnenscheide", "Hand", "Vaginae synoviales digitorum manus"),
  huelle("lig-cruciatum-anterius-r", "band", "Knie", "Lig. cruciatum anterius", "vorderes Kreuzband"),
  knochen("patella-r", "Patella", "Kniescheibe"),
]);
const ids = (index, eingabe) => suche(index, eingabe).map((t) => t.id);

test("Zusammengesetzte Wörter: „Schulterkapsel“ findet die „Kapsel des Schultergelenks“, auch in anderer Reihenfolge", () => {
  for (const q of ["Schulterkapsel", "Kapsel Schulter", "Schulter Kapsel", "Schultergelenkskapsel", "Schultergelenkkapsel"]) {
    assert.deepEqual(ids(HUELLEN, q), ["capsula-humeri-r"], q);
  }
  assert.deepEqual(ids(HUELLEN, "Kreuzbänder"), ["lig-cruciatum-anterius-r"]);
});

test("Art und Region: „Schleimbeutel Knie“ findet die Bursa ohne deutschen Namen", () => {
  for (const q of ["Schleimbeutel Knie", "Knie Schleimbeutel", "Knieschleimbeutel"]) assert.deepEqual(ids(HUELLEN, q), ["bursa-anserina-r"], q);
  assert.deepEqual(ids(HUELLEN, "Schleimbeutel").sort(), ["bursa-anserina-r", "bursa-subacromialis-r"]);
  assert.deepEqual(ids(HUELLEN, "Kapseln").sort(), ["capsula-genus-r", "capsula-humeri-r"]);
  assert.deepEqual(ids(HUELLEN, "Sehnenscheide Hand"), ["vagina-r"]);
});

test("Zusammensetzungen gelten nur, wenn kein Name selbst passt", () => {
  assert.deepEqual(ids(HUELLEN, "Kniescheibe"), ["patella-r"]);
});

test("Mehrdeutige Begriffe zeigen alle Strukturen, auch mehr als sechs; Wortanfänge bleiben bei sechs", () => {
  const viele = baueIndex(Array.from({ length: 9 }, (_, n) => huelle(`b${n}`, "schleimbeutel", "Knie", `Bursa ${"abcdefghi"[n]}`)));
  assert.equal(suche(viele, "Schleimbeutel").length, 9);
  assert.equal(suche(viele, "Schleimbeutel Knie").length, 9);
  assert.equal(suche(viele, "Schleimb").length, 6);
  assert.equal(suche(viele, "Schleimbeutel", 3).length, 9);
});

test("Eingedeutschte Schreibweise: k und z wie c", () => {
  const index = baueIndex([punkt("acromion", "Acromion"), punkt("coracoideus", "Proc. coracoideus"), punkt("x", "Biceps")]);
  assert.equal(erster("Akromion", index), "acromion");
  assert.equal(erster("korakoid", index), "coracoideus");
  assert.equal(erster("Bizeps", index), "x");
});

test("Buchstabengleich geht vor k/c-Tausch, Namen gehen vor Stichworten", () => {
  const index = baueIndex([
    knochen("caput", "Caput"), knochen("kapsel", "Xyz", "Kapsel"),
    knochen("sacrum", "Os sacrum", "Kreuzbein"), { ...knochen("plexus", "Plexus sacralis"), typ: "nerv", stichworte: ["Kreuzbeinnervengeflecht"] },
  ]);
  assert.deepEqual(ids(index, "kap"), ["kapsel", "caput"]);
  assert.deepEqual(ids(index, "kreuz"), ["sacrum", "plexus"]);
  assert.equal(erster("Kreuzbeinnervengeflecht", index), "plexus");
});

test("„Kapsel“ zeigt alle Gelenkkapseln beider Seiten, die großen Gelenke zuerst", () => {
  for (const q of ["Kapsel", "Kapseln", "Gelenkkapsel"]) {
    const treffer = ids(ECHT, q);
    assert.equal(treffer.length, 26, q);
    assert.ok(treffer.every((id) => id.startsWith("capsula")), q);
  }
  assert.deepEqual(ids(ECHT, "Kapsel").slice(0, 8), ["capsula-coxae-r", "capsula-coxae-l", "capsula-genus-r", "capsula-genus-l", "capsula-cubiti-r", "capsula-cubiti-l", "capsula-humeri-r", "capsula-humeri-l"]);
});

test("Tippfehler: ein ganzer Name geht vor einem Wort in einem längeren Namen", () => {
  const index = baueIndex([
    { id: "band", typ: "band", latein: "Retinaculum", suchbegriffe: ["Halteband der Kniescheibe"] }, knochen("patella-r", "Patella", "Kniescheibe"),
  ]);
  assert.equal(erster("Kniescheibr", index), "patella-r");
});

test("Messliste: jede übliche Eingabe findet die richtigen Strukturen", () => {
  const bekannt = new Set(ECHT.eintraege.map((e) => e.id));
  assert.deepEqual(MESSLISTE.flatMap(([, soll]) => soll).filter((id) => !bekannt.has(id)), [], "unbekannte IDs in der Messliste");
  assert.ok(MESSLISTE.length >= 200);
  assert.deepEqual(fehlschlaege((eingabe) => sucheZeilen(ECHT, eingabe)), []);
});

// ---------- Eine Zeile je Struktur, Seite als Knopf ----------
const paar = (id, latein, deutsch = "") => [{ ...knochen(`${id}-r`, latein, deutsch), seite: "rechts" }, { ...knochen(`${id}-l`, latein, deutsch), seite: "links" }];

test("Zeilen: rechts und links stehen in einer Zeile, ohne Angabe gilt rechts; Mitte hat keine Seiten", () => {
  const index = baueIndex([...paar("femur", "Femur", "Oberschenkelknochen"), knochen("os-sacrum", "Os sacrum", "Kreuzbein")]);
  const zeile = { id: "femur-r", latein: "Femur", deutsch: "Oberschenkelknochen", typ: "knochen", seite: "rechts", seiten: { rechts: "femur-r", links: "femur-l" } };
  assert.deepEqual(sucheZeilen(index, "femur"), [zeile]);
  assert.deepEqual(sucheZeilen(index, "sacrum"), [{ id: "os-sacrum", latein: "Os sacrum", deutsch: "Kreuzbein", typ: "knochen" }]);
  for (const q of ["femur links", "Femur l", "femur li", "femur, link", "linker Femur", "links Femur", "Oberschenkelknochen links"]) {
    assert.deepEqual(sucheZeilen(index, q), [{ ...zeile, id: "femur-l", seite: "links" }], q);
  }
  for (const q of ["femur rechts", "femur r", "rechter femur"]) assert.deepEqual(sucheZeilen(index, q), [zeile], q);
  assert.equal(sucheZeilen(index, "sacrum links")[0].seite, undefined);
  assert.deepEqual(sucheZeilen(index, "links"), []);
});

test("Zeilen: ein „l“ am Ende bleibt der Anfang eines Worts, wenn es dazu passt", () => {
  assert.equal(sucheZeilen(ECHT, "epicondylus l")[0].id, "epicondylus-lateralis");
  assert.equal(sucheZeilen(ECHT, "epicondylus l")[0].seite, "rechts");
  assert.equal(sucheZeilen(ECHT, "linke Lunge")[0].id, "pulmo-sinister");
});

test("Zeilen: gleiche Reihenfolge wie die einzelnen Treffer, bis zu sechs Zeilen", () => {
  for (const [eingabe] of MESSLISTE.filter(([q]) => !/link|rechts| l$/.test(q))) {
    const zeilen = sucheZeilen(ECHT, eingabe);
    const einzeln = suche(ECHT, eingabe, 400);
    const reihe = [];
    for (const { id } of einzeln) if (!zeilen.slice(0, reihe.length).some((z) => Object.values(z.seiten ?? {}).includes(id))) reihe.push(id);
    assert.deepEqual(zeilen.map((z) => z.id), reihe.slice(0, zeilen.length), eingabe);
  }
  assert.equal(sucheZeilen(ECHT, "os").length, 6);
  assert.equal(sucheZeilen(ECHT, "Kapsel").length, 13);
});

// ---------- Alltag und Beschwerden ----------
test("Alltagsbegriffe sagen, warum der Treffer kommt; der eigene Name braucht das nicht", () => {
  const treffer = sucheZeilen(ECHT, "Tennisarm");
  assert.deepEqual(treffer.map((t) => t.wegen), ["Tennisarm", "Tennisarm"]);
  assert.equal(sucheZeilen(ECHT, "tennis")[0].wegen, "Tennisarm");
  assert.equal(sucheZeilen(ECHT, "Tenisarm")[0].wegen, "Tennisarm");
  assert.ok(sucheZeilen(ECHT, "Karpaltunnel").slice(0, 4).every((t) => t.wegen === "Karpaltunnel"));
  assert.equal(sucheZeilen(ECHT, "Karpaltunnel")[0].id, "n-medianus-r");
  for (const q of ["Kreuzband", "Achillessehne", "Femur", "Kniestrecker"]) assert.ok(sucheZeilen(ECHT, q).every((t) => !("wegen" in t)), q);
});

test("Alltagsbegriffe gehen nicht vor Namen: Anfänge stehen hinter allen Namen, die passen", () => {
  const index = baueIndex([
    { ...knochen("band", "Ligamentum", "vorderes Kreuzband"), alltag: ["Kreuzbandriss"] }, { ...knochen("x", "Abc"), alltag: ["Kreuzweh"] }, knochen("bein", "Os sacrum", "Kreuzbein"),
  ]);
  assert.deepEqual(ids(index, "kreuz"), ["bein", "band", "x"]);
  assert.equal(suche(index, "Kreuzband")[0].wegen, undefined);
  assert.equal(suche(index, "Kreuzbandriss")[0].wegen, "Kreuzbandriss");
});

test("Tippfehler in zusammengesetzten Wörtern: nur ein Teil darf abweichen, nichts wird dazuerfunden", () => {
  assert.deepEqual(ids(HUELLEN, "Schulterkapsl"), ["capsula-humeri-r"]);
  assert.deepEqual(ids(HUELLEN, "Schleimbeutl Knie"), ["bursa-anserina-r"]);
  assert.deepEqual(ids(HUELLEN, "Schultrkapsl"), []);
  for (const q of OHNE_TREFFER) assert.deepEqual(ids(ECHT, q), [], q);
});

test("Beckenboden findet genau seine fünf Muskeln je Seite", () => {
  const boden = ["coccygeus", "iliococcygeus", "puboanalis", "pubococcygeus", "sphincter-ani-externus"].flatMap((m) => [`${m}-l`, `${m}-r`]);
  assert.deepEqual(ids(ECHT, "Beckenboden").sort(), boden);
});
