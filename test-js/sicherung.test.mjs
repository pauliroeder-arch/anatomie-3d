import { test } from "node:test";
import assert from "node:assert/strict";
import { FORMAT, KENNUNG, MAX_ZEICHEN, baueSicherung, dateiname, liesSicherung, uebersicht, vereinigeStand, vergleiche } from "../app/js/sicherung.js";
import { heuteLeer } from "../app/js/heute.js";
import { INTERVALLE, tagVon } from "../app/js/leitner.js";
import { LOKAL_MAX, LOKAL_SCHLUESSEL, erstelleFortschritt } from "../app/js/fortschritt.js";

const JETZT = new Date(2026, 11, 23, 12, 0).getTime();
const HEUTE = tagVon(JETZT);
const karte = (fach, z, faellig = HEUTE) => ({ fach, faellig, z });
const stand = ({ geschafft = [], karten = {}, heute = {} } = {}) => ({ geschafft, karten, heute: { ...heuteLeer(), ...heute } });
const VOLL = stand({
  geschafft: ["muskel:M. sartorius", "knochen:Femur"],
  karten: { "muskel:M. sartorius": karte(3, JETZT - 5000, HEUTE + 3), "bewegung:hüfte-flexion": karte(1, JETZT - 9000) },
  heute: { ziel: 20, zielZ: 7, log: { [HEUTE - 1]: { a: 12, z: 10, f: { "muskeln|Oberschenkel": 2 } }, [HEUTE]: { a: 3, z: 20 } }, zuletzt: { art: "struktur", id: "femur-r", z: 5 } },
});
/** Sicherung als Objekt, geändert durch `f`, wieder als Text. */
const geaendert = (f, basis = VOLL) => {
  const o = JSON.parse(baueSicherung(basis, JETZT));
  return JSON.stringify(f(o) ?? o);
};
const grund = (text) => {
  const e = liesSicherung(text, JETZT);
  assert.equal(e.ok, false, "sollte abgelehnt werden");
  assert.ok(e.meldung.length > 10 && !e.stand);
  return e.grund;
};

test("Hin und zurück: Karten, Geschafftes, Ziel und Tageslog bleiben gleich", () => {
  const e = liesSicherung(baueSicherung(VOLL, JETZT), JETZT);
  assert.equal(e.ok, true);
  assert.equal(e.gesichert, JETZT);
  assert.deepEqual(new Set(e.stand.geschafft), new Set(VOLL.geschafft));
  assert.deepEqual(e.stand.karten, VOLL.karten);
  assert.deepEqual(e.stand.heute, { ...VOLL.heute, zuletzt: null });
});

test("In der Datei stehen nur Kennung, Format, Datum und Lernstand: kein Konto, kein „zuletzt“", () => {
  const o = JSON.parse(baueSicherung({ ...VOLL, von: "u1", grab: ["x"] }, JETZT));
  assert.deepEqual(Object.keys(o), ["app", "format", "gesichert", "stand"]);
  assert.equal(o.app, KENNUNG);
  assert.equal(o.format, FORMAT);
  assert.deepEqual(Object.keys(o.stand), ["geschafft", "karten", "heute"]);
  assert.deepEqual(Object.keys(o.stand.heute), ["ziel", "zielZ", "log"]);
});

test("Dateiname trägt das Datum (Ortszeit)", () => {
  assert.equal(dateiname(new Date(2026, 0, 5, 0, 10).getTime()), "lernatlas-lernstand-2026-01-05.json");
});

test("Abgelehnt: kein JSON, abgeschnitten, fremd, neuer, riesig, leer", () => {
  assert.equal(grund(""), "kaputt");
  assert.equal(grund("kein json"), "kaputt");
  assert.equal(grund(baueSicherung(VOLL, JETZT).slice(0, -20)), "kaputt");
  for (const fremd of ["null", "[]", "3", "{}", '{"version":1,"geschafft":["a"]}']) assert.equal(grund(fremd), "fremd", fremd);
  assert.equal(grund(geaendert((o) => void (o.format = FORMAT + 1))), "neuer");
  assert.equal(grund(`${baueSicherung(VOLL, JETZT)}${" ".repeat(MAX_ZEICHEN)}`), "riesig");
  assert.equal(grund("[".repeat(MAX_ZEICHEN - 1)), "kaputt");
  assert.equal(grund(baueSicherung(stand(), JETZT)), "leer");
  assert.equal(grund(undefined), "kaputt");
});

test("Streng: ein einziger falscher Eintrag lehnt die ganze Datei ab", () => {
  const faelle = {
    "Format fehlt": (o) => void delete o.format,
    "Format als Text": (o) => void (o.format = "1"),
    "Datum falsch": (o) => void (o.gesichert = "<b>gestern</b>"),
    "Datum fehlt": (o) => void delete o.gesichert,
    "Stand fehlt": (o) => void delete o.stand,
    "geschafft kein Feld": (o) => void (o.stand.geschafft = "x"),
    "geschafft mit Zahl": (o) => void o.stand.geschafft.push(5),
    "Schlüssel zu lang": (o) => void o.stand.geschafft.push("x".repeat(301)),
    "Schlüssel leer": (o) => void o.stand.geschafft.push(""),
    "Steuerzeichen": (o) => void o.stand.geschafft.push("a\u0000b"),
    "karten als Liste": (o) => void (o.stand.karten = []),
    "Fach 6": (o) => void (o.stand.karten.a = karte(6, 1)),
    "Fach als Text": (o) => void (o.stand.karten.a = karte("2", 1)),
    "Karte null": (o) => void (o.stand.karten.a = null),
    "Zeit fehlt": (o) => void (o.stand.karten.a = { fach: 1, faellig: 2 }),
    "Ziel 7": (o) => void (o.stand.heute.ziel = 7),
    "Tag kein Tag": (o) => void (o.stand.heute.log.abc = { a: 1, z: 10 }),
    "Zähler negativ": (o) => void (o.stand.heute.log["5"] = { a: -1, z: 10 }),
    "Zähler absurd": (o) => void (o.stand.heute.log["5"] = { a: 1e9, z: 10 }),
    "Fehlerzahl Text": (o) => void (o.stand.heute.log["5"] = { a: 1, z: 10, f: { k: "2" } }),
    "heute fehlt": (o) => void delete o.stand.heute,
    "zu viele Karten": (o) => void (o.stand.geschafft = Array.from({ length: 5001 }, (_, i) => `k${i}`)),
  };
  for (const [name, f] of Object.entries(faelle)) assert.equal(grund(geaendert(f)), "kaputt", name);
  const proto = baueSicherung(VOLL, JETZT).replace('"karten":{', '"karten":{"__proto__":{"fach":1,"faellig":1,"z":1},');
  assert.equal(grund(proto), "kaputt", "__proto__");
});

test("Zukunft wird gekappt: eine falsch gestellte Uhr gewinnt nicht für immer und schiebt nichts endlos auf", () => {
  const e = liesSicherung(geaendert((o) => {
    o.stand.karten.a = karte(5, JETZT + 9e12, HEUTE + 99999);
    o.stand.heute.zielZ = JETZT + 9e12;
    o.stand.heute.log[HEUTE + 50] = { a: 10, z: 10 };
  }), JETZT);
  assert.equal(e.ok, true);
  assert.deepEqual(e.stand.karten.a, karte(5, JETZT, HEUTE + INTERVALLE.at(-1)));
  assert.equal(e.stand.heute.zielZ, JETZT);
  assert.equal(e.stand.heute.log[HEUTE + 50], undefined);
});

test("Zusammenführen: je Karte die jüngere Bewertung, bei gleicher Zeit das höhere Fach; Geschafftes bleibt", () => {
  const da = stand({ geschafft: ["a"], karten: { a: karte(4, 100), b: karte(1, 300), c: karte(2, 50), g: karte(2, 70) }, heute: { ziel: 5, zielZ: 1, log: { 9: { a: 4, z: 5 } }, zuletzt: { art: "tour", id: "t", z: 3 } } });
  const datei = stand({ geschafft: ["b", "d"], karten: { a: karte(1, 200), b: karte(5, 200), d: karte(3, 10), g: karte(3, 70) }, heute: { ziel: 20, zielZ: 2, log: { 9: { a: 7, z: 5 }, 8: { a: 5, z: 5 } } } });
  const neu = vereinigeStand(da, datei);
  assert.deepEqual(new Set(neu.geschafft), new Set(["a", "b", "d"]));
  assert.deepEqual(neu.karten, { a: karte(1, 200), b: karte(1, 300), c: karte(2, 50), d: karte(3, 10), g: karte(3, 70) });
  assert.equal(neu.heute.ziel, 20);
  assert.deepEqual(neu.heute.log, { 8: { a: 5, z: 5 }, 9: { a: 7, z: 5 } }, "derselbe Tag zählt nicht doppelt");
  assert.deepEqual(neu.heute.zuletzt, da.heute.zuletzt);
  assert.deepEqual(vereinigeStand(neu, datei), neu, "zweimal laden ändert nichts mehr");
  assert.equal(da.karten.a.fach, 4, "die Eingaben bleiben unberührt");
});

test("Übersicht und Vergleich zählen Karten", () => {
  assert.deepEqual(uebersicht(VOLL), { karten: 3, geschafft: 2, tage: 2 });
  const da = stand({ geschafft: ["a", "x"], karten: { a: karte(4, 300), b: karte(1, 100) } });
  const datei = stand({ geschafft: ["a"], karten: { a: karte(1, 200), b: karte(2, 200), n: karte(1, 1) } });
  assert.deepEqual(vergleiche(da, datei), { neu: 1, aktualisiert: 1, nurHier: 1, aelter: 1, gleich: false });
  assert.equal(vergleiche(VOLL, liesSicherung(baueSicherung(VOLL, JETZT), JETZT).stand).gleich, true);
});

// ---------- Übernehmen in den Fortschritt ----------

const lokalSpeicher = (start = {}) => {
  const daten = new Map(Object.entries(start));
  return { daten, getItem: (k) => daten.get(k) ?? null, setItem: (k, v) => void daten.set(k, String(v)) };
};
const datenbank = (start) => {
  const z = { doc: start, setFehler: false, gesetzt: 0 };
  z.claude = {
    use: async (n) =>
      n === "user" ? { id: async () => "u1" }
      : n === "db" ? { doc: () => ({ get: async () => ({ exists: z.doc !== undefined, data: () => structuredClone(z.doc) }), set: async (o) => { if (z.setFehler) throw new Error("nein"); z.gesetzt++; z.doc = structuredClone(o); } }) }
      : null,
  };
  return z;
};
const lokalStand = (s, k = LOKAL_SCHLUESSEL) => JSON.parse(s.daten.get(k));

test("Ersetzen (Browser): genau der Stand der Datei, Rückgängig stellt einmal alles wieder her", async () => {
  const s = lokalSpeicher();
  const f = erstelleFortschritt({ speicher: s, uhr: () => JETZT });
  await f.bereit;
  f.merke("alt");
  f.bewerte("alt", "gut");
  f.meldeAntwort({ kapitel: "k", richtig: true });
  f.merkeZuletzt("struktur", "femur-r");
  const vorher = f.auszug();
  const erg = f.setzeStand(VOLL, { ersetzen: true });
  assert.equal(erg.ok, true);
  assert.equal(erg.lokal, true);
  assert.equal(f.hat("alt"), false);
  assert.deepEqual(f.auszug().karten, VOLL.karten);
  assert.equal(f.heute().zuletzt.id, "femur-r", "„zuletzt“ gehört nicht zur Sicherung");
  assert.deepEqual(new Set(lokalStand(s).geschafft), new Set(VOLL.geschafft));
  assert.equal(erg.gilt(), true);
  assert.equal(erg.zurueck(), true);
  assert.deepEqual(f.auszug(), vorher);
  assert.deepEqual(lokalStand(s).geschafft, ["alt"]);
  assert.equal(erg.zurueck(), false, "nur einmal");
});

test("Rückgängig verfällt, sobald weitergelernt wurde; bloßes Ansehen lässt es stehen", async () => {
  const f = erstelleFortschritt({ speicher: lokalSpeicher(), uhr: () => JETZT });
  await f.bereit;
  const erg = f.setzeStand(VOLL, { ersetzen: true });
  f.merkeZuletzt("tour", "t1");
  assert.equal(erg.gilt(), true);
  f.bewerte("neu", "gut");
  assert.equal(erg.gilt(), false);
  assert.equal(erg.zurueck(), false);
  assert.ok(f.karte("neu"), "neu Gelerntes bleibt");
});

test("Datenbank: Ersetzen und Rückgängig kommen genau so an, auch gegen jüngere Bewertungen dort", async () => {
  const db = datenbank({ version: 1, geschafft: ["alt"], karten: { alt: karte(4, JETZT - 1), "muskel:M. sartorius": karte(5, JETZT - 1) } });
  const s = lokalSpeicher();
  const f = erstelleFortschritt({ claude: db.claude, speicher: s, uhr: () => JETZT });
  await f.bereit;
  const erg = f.setzeStand(VOLL, { ersetzen: true });
  assert.equal(await erg.geschrieben, true);
  assert.deepEqual(db.doc.karten, VOLL.karten);
  assert.deepEqual(new Set(db.doc.geschafft), new Set(VOLL.geschafft));
  assert.equal(erg.zurueck(), true);
  await f.setzeStand(f.auszug(), { ersetzen: false }).geschrieben;
  assert.deepEqual(db.doc.geschafft, ["alt"]);
  assert.equal(db.doc.karten["muskel:M. sartorius"].fach, 5);
  assert.deepEqual(lokalStand(s, `${LOKAL_SCHLUESSEL}.u1`).geschafft, ["alt"]);
});

test("Datenbank: Zusammenführen verliert nichts, was ein anderes Gerät inzwischen schrieb", async () => {
  const db = datenbank({ version: 1, geschafft: ["alt"] });
  const f = erstelleFortschritt({ claude: db.claude, speicher: lokalSpeicher(), uhr: () => JETZT });
  await f.bereit;
  db.doc = { version: 1, geschafft: ["alt", "anderes Gerät"] };
  await f.setzeStand(vereinigeStand(f.auszug(), VOLL)).geschrieben;
  assert.deepEqual(new Set(db.doc.geschafft), new Set(["alt", "anderes Gerät", ...VOLL.geschafft]));
});

test("Schreiben scheitert: der Stand gilt hier, `geschrieben` sagt es", async () => {
  const db = datenbank({ version: 1, geschafft: ["alt"] });
  const f = erstelleFortschritt({ claude: db.claude, speicher: lokalSpeicher(), uhr: () => JETZT });
  await f.bereit;
  db.setFehler = true;
  const erg = f.setzeStand(VOLL, { ersetzen: true });
  assert.equal(await erg.geschrieben, false);
  assert.equal(f.hat("knochen:Femur"), true);
});

test("Zu groß für den Browser-Speicher: abgelehnt, nichts ändert sich; gesperrter Speicher wird gemeldet", async () => {
  const f = erstelleFortschritt({ speicher: lokalSpeicher(), uhr: () => JETZT });
  await f.bereit;
  f.merke("alt");
  const riesig = stand({ geschafft: Array.from({ length: 3000 }, (_, i) => `${i}`.padEnd(200, "x")) });
  assert.ok(JSON.stringify(riesig).length > LOKAL_MAX);
  assert.deepEqual(f.setzeStand(riesig, { ersetzen: true }), { ok: false, grund: "zu-gross" });
  assert.deepEqual(f.auszug().geschafft, ["alt"]);
  const voll = { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } };
  const g = erstelleFortschritt({ speicher: voll, uhr: () => JETZT });
  await g.bereit;
  assert.equal(g.setzeStand(VOLL).lokal, false);
});
