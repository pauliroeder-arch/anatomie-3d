import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fettTeile } from "../app/js/text.js";
import { karteModell, fehlerZeile } from "../app/js/karte.js";

const FEMUR = {
  id: "femur-r", typ: "knochen", latein: "Femur", deutsch: "Oberschenkelknochen",
  kern: [
    "**Gelenke:** Hüftgelenk (mit Os coxae); Kniegelenk (mit Tibia, Patella)",
    "**CCD-Winkel** (Hals zu Schaft): Erwachsene ca. **125°**",
    "**Antetorsionswinkel**: Erwachsene ca. **12°**",
  ],
  mehr: ["Femurkondylen: unten flach, hinten rund"],
  listen: [{ titel: "Knochenpunkte", ids: ["trochanter-major", "ungeprueft", "linea-aspera"] }],
  hinweis: "", im_skript: true,
};
const TROCHANTER = {
  id: "trochanter-major", typ: "punkt", latein: "Trochanter major", deutsch: "Großer Rollhügel",
  knochen: ["femur-r"], form: "punkt", anker: [[-0.14545, 0.84319, -0.01447]],
  kern: ["**U:** Quadriceps: Vastus lateralis", "**A:** Gluteus medius, Gluteus minimus, Piriformis", "**Tastbar:** ja", "**Knochen:** Femur"],
  mehr: [], listen: [], hinweis: "", im_skript: true,
};
const LINEA = {
  id: "linea-aspera", typ: "punkt", latein: "Linea aspera", deutsch: "",
  knochen: ["femur-r"], form: "linie", anker: [[0, 0.6, 0.02]],
  kern: ["**U:** Vastus medialis", "**Knochen:** Femur"],
  mehr: [], listen: [], hinweis: "Die Markierung zeigt die Lage, nicht die genaue Ausdehnung.", im_skript: true,
};
const L3 = {
  id: "vertebra-l3", typ: "knochen", latein: "Vertebra lumbalis III", deutsch: "3. Lendenwirbel",
  kern: ["nicht im Skript"], mehr: ["**Gelenke:** Zwischenwirbelverbindung (mit Vertebra lumbalis II)"],
  listen: [], hinweis: "", im_skript: false,
};
const NACH_ID = new Map([FEMUR, TROCHANTER, LINEA, L3].map((struktur) => [struktur.id, struktur]));

test("fettTeile: **…** wird fett, der Rest bleibt normal", () => {
  assert.deepEqual(fettTeile("**A:** Gluteus medius"), [{ text: "A:", fett: true }, { text: " Gluteus medius", fett: false }]);
  assert.deepEqual(fettTeile("ca. **125°** (Coxa norma)"), [
    { text: "ca. ", fett: false }, { text: "125°", fett: true }, { text: " (Coxa norma)", fett: false },
  ]);
  assert.deepEqual(fettTeile("ohne Auszeichnung"), [{ text: "ohne Auszeichnung", fett: false }]);
  assert.deepEqual(fettTeile("Coxa vara (z. B. Osteoporose), u. a."), [{ text: "Coxa vara (z.\u00a0B. Osteoporose), u.\u00a0a.", fett: false }], "Abkürzungen brechen nicht um");
  assert.deepEqual(fettTeile("offen ** bleibt"), [{ text: "offen ** bleibt", fett: false }]);
  assert.deepEqual(fettTeile(""), []);
});

test("fettTeile: Verweise auf Abschnitte der Zusammenfassung fallen weg, die Aussage bleibt", () => {
  const text = (t) => fettTeile(t).map((x) => x.text).join("");
  assert.equal(text("Pronation (Eversion) (Abschnitt 4: 1. Pronator). Verspannt"), "Pronation (Eversion) (1. Pronator). Verspannt");
  assert.equal(text("Innenrotation (DC, WP; Abschnitt 4: stärkste Innenrotatoren)"), "Innenrotation (DocCheck, Wikipedia; stärkste Innenrotatoren)");
  assert.equal(text("Innenrotation (DC, WP; Abschnitt 4)"), "Innenrotation");
  assert.equal(text("Innenrotation (Abschnitt 4)."), "Innenrotation.");
  assert.equal(text("die Hauptlast (Skript S. 73)."), "die Hauptlast.");
  assert.equal(text("der 2. Strahl (2. Zehe, Talus; Skript S. 75)"), "der 2. Strahl (2. Zehe, Talus)");
  assert.equal(text("Der obere Abschnitt 1 cm davor"), "Der obere Abschnitt 1 cm davor");
});

test("fehlerZeile: ID und Platz für die Beschreibung", () => {
  assert.equal(fehlerZeile("trochanter-major"), "Fehler bei trochanter-major: ");
});

test("Karte eines Punkts: Titel Latein, Deutsch darunter, höchstens 3 Kernzeilen, Knochen als Link", () => {
  const karte = karteModell(TROCHANTER, NACH_ID);
  assert.equal(karte.titel, "Trochanter major");
  assert.equal(karte.untertitel, "Großer Rollhügel");
  assert.equal(karte.kern.length, 3);
  assert.deepEqual(karte.kern[0], [{ text: "U:", fett: true }, { text: " Quadriceps: Vastus lateralis", fett: false }]);
  assert.ok(!karte.kern.flat().some((teil) => teil.text.includes("Knochen")), "Knochen-Zeile ist ein Link, keine Kernzeile");
  assert.deepEqual(karte.listen[0], {
    titel: "Knochen", offen: true, eintraege: [{ id: "femur-r", text: "Femur", deutsch: "Oberschenkelknochen", typ: "knochen" }],
  });
  assert.equal(karte.hinweis, "");
  assert.equal(karte.fehlerZeile, "Fehler bei trochanter-major: ");
});

test("Karte: mehr als 3 Kernzeilen rutschen nach „mehr“", () => {
  const voll = { ...TROCHANTER, kern: ["**1:** a", "**2:** b", "**3:** c", "**4:** d", "**Knochen:** Femur"], mehr: ["e"] };
  const karte = karteModell(voll, NACH_ID);
  assert.equal(karte.kern.length, 3);
  assert.deepEqual(karte.mehr, [[{ text: "4:", fett: true }, { text: " d", fett: false }], [{ text: "e", fett: false }]]);
});

test("Karte einer Linie: Hinweis zur Ausdehnung, Untertitel leer ohne deutschen Namen", () => {
  const karte = karteModell(LINEA, NACH_ID);
  assert.equal(karte.untertitel, "");
  assert.equal(karte.hinweis, "Die Markierung zeigt die Lage, nicht die genaue Ausdehnung.");
});

test("Karte eines Knochens ohne im_skript: Hinweis „nicht im Skript“", () => {
  const karte = karteModell(L3, NACH_ID);
  assert.equal(karte.titel, "Vertebra lumbalis III");
  assert.equal(karte.hinweis, "nicht im Skript");
  assert.deepEqual(karte.kern, []);
  assert.equal(karte.mehr.length, 1);
});

test("Liste „Knochenpunkte“ enthält nur IDs, die in nachId vorkommen, Latein zuerst", () => {
  const karte = karteModell(FEMUR, NACH_ID);
  assert.deepEqual(karte.listen, [
    {
      titel: "Knochenpunkte", offen: false,
      eintraege: [
        { id: "trochanter-major", text: "Trochanter major", deutsch: "Großer Rollhügel", typ: "punkt" },
        { id: "linea-aspera", text: "Linea aspera", deutsch: "", typ: "punkt" },
      ],
    },
  ]);
  const ohne = karteModell(FEMUR, new Map([["femur-r", FEMUR]]));
  assert.deepEqual(ohne.listen, [], "leere Listen fallen weg");
});

test("Seite im Untertitel nur bei doppeltem Namen", () => {
  const rechts = { ...FEMUR, seite: "rechts" };
  const links = { ...FEMUR, id: "femur-l", seite: "links" };
  const nachId = new Map([rechts, links, TROCHANTER].map((struktur) => [struktur.id, struktur]));
  assert.equal(karteModell(links, nachId).untertitel, "Oberschenkelknochen, links");
  assert.equal(karteModell(rechts, nachId).untertitel, "Oberschenkelknochen, rechts");
  assert.equal(karteModell({ ...TROCHANTER, seite: "rechts" }, nachId).untertitel, "Großer Rollhügel");
  assert.equal(karteModell(rechts, new Map([[rechts.id, rechts]])).untertitel, "Oberschenkelknochen", "Zwilling nicht freigegeben");
});

test("Listeneinträge mit Seite bei gleichem Namen", () => {
  const flaeche = (id, seite) => ({
    id, typ: "punkt", latein: "Seitenflächen Wirbelkörper Th12–L4", deutsch: "", seite, knochen: ["vertebra-l3"],
    form: "flaeche", anker: [[0, 0, 0]], kern: ["**Knochen:** Vertebra lumbalis III"], mehr: [], listen: [], hinweis: "", im_skript: true,
  });
  const r = flaeche("seitenflaechen-wirbelkoerper-th12-l4", "rechts");
  const l = flaeche("seitenflaechen-wirbelkoerper-th12-l4-l", "links");
  const wirbel = { ...L3, listen: [{ titel: "Knochenpunkte", ids: [r.id, l.id] }] };
  const nachId = new Map([wirbel, r, l].map((struktur) => [struktur.id, struktur]));
  assert.deepEqual(karteModell(wirbel, nachId).listen[0].eintraege, [
    { id: r.id, text: r.latein, deutsch: "rechts", typ: r.typ },
    { id: l.id, text: l.latein, deutsch: "links", typ: l.typ },
  ]);
  assert.equal(karteModell(l, nachId).untertitel, "links");
  // Ein Name nur einmal in der Liste: ohne Seite.
  assert.deepEqual(karteModell(l, nachId).listen[0].eintraege, [{ id: "vertebra-l3", text: "Vertebra lumbalis III", deutsch: "3. Lendenwirbel", typ: "knochen" }]);
});

// Muskeln mit den echten Daten aus der Pipeline: die Karte liest die Zeilen der Zusammenfassung.
const ECHT = new Map(
  JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen.map((s) => [s.id, s]),
);

test("Karte eines Muskels: U, A, I fett als Kernzeilen, Gruppe unter „mehr“", () => {
  const karte = karteModell(ECHT.get("gluteus-maximus-r"), ECHT);
  assert.equal(karte.titel, "M. gluteus maximus");
  assert.equal(karte.untertitel, "rechts");
  assert.deepEqual(karte.kern.map((zeile) => zeile[0]), [
    { text: "U:", fett: true }, { text: "A:", fett: true }, { text: "I:", fett: true }, { text: "Funktion:", fett: true },
  ]);
  assert.deepEqual(karte.kern[2], [{ text: "I:", fett: true }, { text: " N. gluteus inferior (L5–S2)", fett: false }]);
  assert.ok(karte.mehr.some((zeile) => zeile[0].text === "Gruppe:" && zeile[1].text === " Hüft- und Gesäßmuskeln"), "Gruppe unter „mehr“");
  assert.equal(karte.hinweis, "");
});

test("Karte: Funktion ist die 4. Kernzeile und zählt nicht zu den 3 Kernzeilen; weitere Zeilen unter „mehr“", () => {
  const muskel = {
    id: "testmuskel-r", typ: "muskel", ebene: "muskeln", latein: "M. testus", deutsch: "", seite: "rechts",
    kern: ["**U:** eins", "**A:** zwei", "**I:** drei", "**Funktion:** vier"],
    mehr: ["**Klinik:** fünf", "**Gruppe:** sechs"], listen: [], hinweis: "", quellen: [], suchbegriffe: [], im_skript: true,
  };
  const karte = karteModell(muskel, new Map([[muskel.id, muskel]]));
  assert.deepEqual(karte.kern.map((zeile) => zeile[0].text), ["U:", "A:", "I:", "Funktion:"]);
  assert.deepEqual(karte.mehr.map((zeile) => zeile[0].text), ["Klinik:", "Gruppe:"]);
  // Kommt die Funktion vor den anderen Zeilen, bleibt die Reihenfolge U, A, I, Funktion.
  const vorn = { ...muskel, kern: ["**Funktion:** vier", "**U:** eins", "**A:** zwei", "**I:** drei", "**X:** x"] };
  const k2 = karteModell(vorn, new Map([[vorn.id, vorn]]));
  assert.deepEqual(k2.kern.map((zeile) => zeile[0].text), ["U:", "A:", "I:", "Funktion:"]);
  assert.equal(k2.mehr[0][0].text, "X:");
});

test("Karte eines Muskels ohne Zeile in der Zusammenfassung: nur „nicht im Skript“", () => {
  const ohne = {
    id: "testmuskel-r", typ: "muskel", ebene: "muskeln", latein: "M. testus", deutsch: "", seite: "rechts",
    kern: ["nicht im Skript"], mehr: [], listen: [], hinweis: "", im_skript: false,
  };
  const karte = karteModell(ohne, new Map([[ohne.id, ohne]]));
  assert.deepEqual(karte.kern, []);
  assert.deepEqual(karte.mehr, []);
  assert.equal(karte.hinweis, "nicht im Skript");
});

test("Karte der Achillessehne links: „Ansatz von“, Liste mit den Muskeln derselben Seite", () => {
  const karte = karteModell(ECHT.get("tendo-calcaneus-l"), ECHT);
  assert.equal(karte.untertitel, "Achillessehne, links");
  assert.deepEqual(karte.kern[0][0], { text: "Ansatz von:", fett: true });
  assert.deepEqual(karte.listen, [{
    titel: "Muskeln", offen: false,
    eintraege: [{ id: "gastrocnemius-l", text: "M. gastrocnemius", deutsch: "", typ: "muskel" }, { id: "soleus-l", text: "M. soleus", deutsch: "", typ: "muskel" }],
  }]);
});

test("Karte: Liste mit offen: true ist offen, ohne offen bleibt sie zu", () => {
  const nerv = { id: "n-femoralis-r", typ: "nerv", latein: "N. femoralis", deutsch: "", kern: [], mehr: [], hinweis: "", im_skript: true };
  const nachId = new Map([[nerv.id, nerv], ...NACH_ID]);
  const muskel = {
    id: "pectineus-r", typ: "muskel", latein: "Pectineus", deutsch: "", kern: [], mehr: [], hinweis: "", im_skript: true,
    listen: [
      { titel: "Nerv", ids: ["n-femoralis-r"], offen: true },
      { titel: "Muskeln", ids: ["n-femoralis-r"] },
    ],
  };
  const karte = karteModell(muskel, nachId);
  assert.deepEqual(karte.listen.map((l) => [l.titel, l.offen]), [["Nerv", true], ["Muskeln", false]]);
});

test("karteModell: Einträge der Nervenebene nennen ZNS oder PNS (Feld teil), andere haben keins", () => {
  const rueckenmark = { id: "medulla-spinalis", typ: "organ", ebene: "nerven", teil: "ZNS", latein: "Medulla spinalis", deutsch: "Rückenmark", kern: ["**Lage:** im Spinalkanal"] };
  const herz = { id: "cor", typ: "organ", ebene: "organe", latein: "Cor", deutsch: "Herz", kern: [] };
  assert.equal(karteModell(rueckenmark, new Map()).teil, "ZNS");
  assert.equal("teil" in karteModell(herz, new Map()), false);
});

test("Karte nennt Gelenkkapsel, Schleimbeutel und Menisken beim Namen statt „Band“", () => {
  const art = (aussehen) => karteModell({ ...TROCHANTER, typ: "band", aussehen }, NACH_ID).artwort;
  assert.equal(art("kapsel"), "Gelenkkapsel");
  assert.equal(art("schleimbeutel"), "Schleimbeutel");
  assert.equal(art("faserknorpel"), "Faserknorpel");
  assert.equal(art("band"), undefined);
});

test("fettTeile: Kürzel der Quellen aus dem Skript fallen weg oder stehen ausgeschrieben da", () => {
  const klar = (text) => fettTeile(text).map((t) => t.text).join("");
  assert.equal(klar("**Loge-de-Guyon-Syndrom** (DC, WP)"), "Loge-de-Guyon-Syndrom");
  assert.equal(klar("Verbindung zu den Hauptbronchien (DC/WP)."), "Verbindung zu den Hauptbronchien.");
  assert.equal(klar("Kompression in der Supinatorloge (Supinatortunnel-Syndrom, DC)"), "Kompression in der Supinatorloge (Supinatortunnel-Syndrom)");
  assert.equal(klar("DC: Th8, epigastrisch; WP: Th9"), "DocCheck: Th8, epigastrisch; Wikipedia: Th9");
  assert.equal(klar("(WP: Brustkorb)"), "(Wikipedia: Brustkorb)");
});
