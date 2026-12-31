import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { baueBewertungskontext } from "../app/js/bewertung.js";
import { schluessel } from "../app/js/pruefen.js";
import { knochenFrage, teileUAI, bewerteUAI, bewerteListe, schritteFuer, planeGespraech, erstellePruefung, dauerVon, baueSampleAnfrage, loesung, GENERALPROBE, gruppenGespraech, erzaehlFrage, verlaufVon } from "../app/js/pruefung.js";
import { baueMuskelnamen, bewegungsgruppen, erkenneMuskeln, muskelgruppen } from "../app/js/aufzaehlen.js";

import { normalisiereBewegungen } from "../app/js/bewegung.js";

const bewegungen = normalisiereBewegungen(JSON.parse(readFileSync(new URL("../app/data/bewegungen.json", import.meta.url), "utf8")));
const daten = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const engstellen = JSON.parse(readFileSync(new URL("../app/data/engstellen.json", import.meta.url), "utf8")).engstellen;
const strukturen = daten.strukturen;
const kontext = baueBewertungskontext(strukturen);
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const s = (id) => nachId.get(id);
const immerZeigen = () => 0; // zufall < 0.7 → Zeigen
const nieZeigen = () => 0.99;
const opt = (zufall = nieZeigen) => ({ kontext, nachId, engstellen, zufall });
const ids = (liste) => liste.map((x) => x.id);

const PSOAS = "Ursprung Seitenflächen der Wirbelkörper Th12 bis L4 und Procc. costales L1-L5, Ansatz Trochanter minor, Innervation N. femoralis aus dem Plexus lumbalis";

test("teileUAI: Stichwörter, Doppelpunkt, ohne Stichwörter", () => {
  const t = teileUAI(PSOAS);
  assert.ok(t.markiert);
  assert.match(t.teile.A, /Trochanter minor/);
  assert.match(t.teile.I, /femoralis/);
  assert.doesNotMatch(t.teile.U, /Trochanter/);
  assert.ok(teileUAI("U: a b, A: c, I: d").markiert);
  assert.equal(teileUAI("nur ein Satz Trochanter minor").markiert, false);
});

test("bewerteUAI: vollständige Antwort ist sicher, ohne Verwechslung", () => {
  const r = bewerteUAI({ antwort: PSOAS, struktur: s("psoas-major-r"), kontext });
  assert.equal(r.A.sicher, true);
  assert.equal(r.I.sicher, true);
  assert.equal(r.U.verwechselt.length, 0);
});

test("bewerteUAI: ohne Stichwörter keine Verwechslung innerhalb der Struktur", () => {
  const r = bewerteUAI({ antwort: "Seitenflächen Wirbelkörper Th12 bis L4, Procc. costales L1-L5, Trochanter minor, N. femoralis", struktur: s("psoas-major-r"), kontext });
  for (const f of ["U", "A", "I"]) assert.equal(r[f].verwechselt.length, 0, f);
  assert.equal(r.A.sicher, true);
});

test("bewerteUAI: Ansatz als Ursprung genannt wird als Verwechslung gemeldet", () => {
  const r = bewerteUAI({ antwort: "Ursprung Trochanter minor, Ansatz Wirbelkörper, Innervation N. femoralis", struktur: s("psoas-major-r"), kontext });
  assert.equal(r.U.sicher, false);
  assert.ok(r.U.verwechselt.length > 0);
});

test("bewerteUAI: Lücke wird benannt, Teilantwort nie sicher", () => {
  const r = bewerteUAI({ antwort: "Ansatz Trochanter minor, Innervation N. femoralis", struktur: s("psoas-major-r"), kontext });
  assert.equal(r.U.sicher, false);
  assert.ok(r.U.fehlt.length > 0);
});

test("bewerteListe: Tippfehler, Reihenfolge, Mindestzahl", () => {
  const erwartet = [{ name: "M. tibialis anterior" }, { name: "M. extensor hallucis longus" }, { name: "M. fibularis tertius" }];
  const r = bewerteListe({ antwort: "tibialis anterior und extensor halucis longus", erwartet, mindestens: 2 });
  assert.equal(r.getroffen.length, 2);
  assert.equal(r.sicher, true);
  assert.equal(bewerteListe({ antwort: "nichts", erwartet, mindestens: 2 }).sicher, false);
  const namen = (antwort, ...liste) => bewerteListe({ antwort, erwartet: liste.map((name) => ({ name })), mindestens: 1 }).getroffen.map((g) => g.begriff);
  assert.deepEqual(namen("Lunatum und Os capitatum", "Os lunatum", "Os capitatum", "Os hamatum"), ["Os lunatum", "Os capitatum"], "ohne „Os“");
  assert.deepEqual(namen("Pronator quadratus und Pronator teres", "M. pronator quadratus", "M. pronator teres", "M. quadratus femoris"), ["M. pronator quadratus", "M. pronator teres"]);
  assert.deepEqual(namen("Flexor carpi radialis, Extensor carpi ulnaris", "M. flexor carpi radialis", "M. flexor carpi ulnaris", "M. extensor carpi radialis longus", "M. extensor carpi ulnaris"), ["M. flexor carpi radialis", "M. extensor carpi ulnaris"], "nicht über Kreuz");
  assert.deepEqual(namen("Adductor longus, brevis und magnus", "M. adductor longus", "M. adductor brevis", "M. adductor magnus"), ["M. adductor longus", "M. adductor brevis", "M. adductor magnus"]);
  assert.deepEqual(namen("Biceps und Triceps brachii", "M. biceps brachii", "M. triceps brachii", "M. biceps femoris"), ["M. biceps brachii", "M. triceps brachii"], "geteilter Zusatz");
  assert.equal(bewerteListe({ antwort: "", erwartet: [], mindestens: 1 }).anteil, 0);
});

test("schritteFuer: Muskel mit Daten hat Zeigen, U-A-I, Funktion, Klinik-Nachfrage", () => {
  const sch = schritteFuer(s("psoas-major-r"), opt(immerZeigen));
  assert.deepEqual(sch.map((x) => x.id), ["zeigen", "uai", "funktion", "klinik"]);
  assert.equal(sch[3].nachfrage, true);
  assert.deepEqual(sch[1].felder, ["U", "A", "I"]);
});

test("schritteFuer: „Was ist das?“ statt Zeigen, wenn der Zufall es will", () => {
  assert.equal(schritteFuer(s("psoas-major-r"), opt(nieZeigen))[0].art, "erkennen");
});

test("schritteFuer: Nachfragen nur mit Daten – Muskel ohne Klinik hat keine", () => {
  const ohne = strukturen.find((x) => x.typ === "muskel" && x.seite === "rechts" && !(x.mehr ?? []).concat(x.kern ?? []).some((z) => /^\*\*Klinik:/.test(z)));
  assert.ok(!schritteFuer(ohne, opt()).some((x) => x.id === "klinik"));
});

test("schritteFuer: Nerv mit Engstelle fragt nach Engstelle, Knochenpunkt nach Muskeln", () => {
  const nerv = s("n-fibularis-communis-r");
  const sch = schritteFuer(nerv, opt());
  assert.ok(sch.some((x) => x.id === "engstelle" && x.nachfrage));
  const punkt = strukturen.find((x) => x.typ === "punkt" && x.abfrage?.A?.length);
  const ps = schritteFuer(punkt, opt());
  assert.deepEqual(ps.map((x) => x.art), ["erkennen", ...ps.slice(1).map(() => "frei")]);
  assert.ok(ps.some((x) => x.id === "A"));
});

test("schritteFuer: Knochen mit Gelenkpartnern fragt danach, ohne Partner nur Name", () => {
  const k = strukturen.find((x) => x.typ === "knochen");
  assert.equal(schritteFuer(k, { ...opt(), partnerVon: () => [] }).length, 1);
  const mit = schritteFuer(k, { ...opt(), partnerVon: () => [s("femur-r"), s("os-coxae-r")] });
  assert.equal(mit[1].feld, "partner");
});

test("planeGespraech: Zeitbudget, nur Gespräche mit Nachfrage-Daten, Kapitel-Filter", () => {
  const muskeln = strukturen.filter((x) => x.typ === "muskel").map(schluessel);
  for (const dauer of [5, 10, 15]) {
    const plan = planeGespraech({ strukturen, schluesselListe: muskeln, dauer, zufall: () => 0.5, kontext, engstellen });
    const summe = plan.reduce((n, p) => n + dauerVon(p.schritte), 0);
    assert.ok(plan.length >= 1 && summe <= dauer * 60 + 150, `${dauer}: ${summe}`);
    assert.ok(plan.every((p) => p.schritte.length >= 2));
  }
  const p5 = planeGespraech({ strukturen, dauer: 5, zufall: () => 0.5, kontext, engstellen }).length;
  const p15 = planeGespraech({ strukturen, dauer: 15, zufall: () => 0.5, kontext, engstellen }).length;
  assert.ok(p15 > p5);
  const nur = planeGespraech({ strukturen, schluesselListe: [schluessel(s("psoas-major-r"))], dauer: 10, zufall: () => 0.5, kontext });
  assert.equal(nur.length, 1);
  assert.equal(nur[0].key, schluessel(s("psoas-major-r")));
});

test("planeGespraech: Hat das Thema Muskeln, kommt immer mindestens einer dran", () => {
  const thema = strukturen.filter((x) => x.typ === "nerv" || x.typ === "punkt").slice(0, 60).map(schluessel);
  const liste = [...thema, schluessel(s("psoas-major-r")), schluessel(s("soleus-r"))];
  for (const dauer of [5, 10]) for (let n = 1; n <= 40; n++) {
    let z = n * 7919;
    const zufall = () => (z = (z * 16807) % 2147483647) / 2147483647;
    const plan = planeGespraech({ strukturen, schluesselListe: liste, dauer, zufall, kontext, engstellen });
    assert.ok(plan.some((k) => k.struktur.typ === "muskel"), `${dauer} Minuten, Los ${n}`);
    assert.ok(plan.length === 1 || dauerVon(plan.flatMap((k) => k.schritte)) <= dauer * 60, "die Zeit reicht");
    assert.equal(new Set(plan.map((k) => k.key)).size, plan.length);
  }
});

test("planeGespraech: deterministisch bei gleichem Zufall", () => {
  const z = () => { let i = 0; return () => ((i = (i * 31 + 7) % 97) / 97); };
  const a = planeGespraech({ strukturen, dauer: 10, zufall: z(), kontext });
  const b = planeGespraech({ strukturen, dauer: 10, zufall: z(), kontext });
  assert.deepEqual(a.map((p) => p.key), b.map((p) => p.key));
});

function lauf(zufall = immerZeigen, dauer = 10, uhr = () => 0) {
  const plan = planeGespraech({ strukturen, schluesselListe: [schluessel(s("psoas-major-r")), schluessel(s("n-fibularis-communis-r"))], dauer, zufall, kontext, engstellen });
  return { plan, p: erstellePruefung({ plan, dauer, uhr, kontext, quellen: daten.quellen, engstellen }) };
}

test("Ablauf: Zeigen → U-A-I → Funktion → Klinik, Rückmeldung mit Quelle, Ende-Übersicht", () => {
  const { p } = lauf();
  let a = p.aktuell();
  while (a.struktur.typ !== "muskel") a = p.weiter();
  assert.equal(a.schritt.art, "zeigen");
  const z = p.zeigenErgebnis({ richtig: true });
  assert.equal(z.sicher, true);
  a = p.weiter();
  assert.equal(a.schritt.id, "uai");
  const r = p.antworte(PSOAS);
  assert.equal(r.felder.length, 3);
  assert.ok(r.felder.find((f) => f.feld === "A").zeilen.some((x) => x.art === "getroffen"));
  assert.ok(r.felder[0].karte.quellen.length > 0);
  a = p.weiter();
  const f = p.antworte("Hüftbeugung");
  assert.equal(f.felder[0].feld, "funktion");
  p.weiter();
  const k = p.antworte("keine Ahnung");
  assert.equal(k.sicher, false);
  assert.ok(k.felder[0].zeilen.some((x) => x.art === "luecke" && /fehlt/.test(x.text)));
});

test("Übersicht: ✓/~/✗, Prozent, höchstens drei Wiederholungen, keine Note", () => {
  const { p } = lauf();
  let a = p.aktuell();
  while (a) {
    if (a.schritt.art === "zeigen") p.zeigenErgebnis({ richtig: a.struktur.typ === "muskel" });
    else if (a.schritt.id === "uai") p.antworte(PSOAS);
    else p.weissNicht();
    a = p.weiter();
  }
  const u = p.uebersicht();
  assert.equal(u.besprochen, 2);
  assert.ok(u.zeilen.every((z) => ["sicher", "luecke", "nicht"].includes(z.status)));
  assert.ok(u.getroffenProzent > 0 && u.getroffenProzent < 100);
  assert.ok(u.wiederholen.length <= 3 && u.wiederholen.every((z) => z.status !== "sicher"));
  assert.equal("note" in u, false);
  // Welcher Teil saß, geht an das Quiz weiter (offene Teilfragen)
  const teile = Object.fromEntries(u.zeilen.find((z) => z.struktur.typ === "muskel").teile.map((x) => [x.feld, x.richtig]));
  assert.equal(teile.name, true);
  assert.equal(teile.A, true);
  assert.equal(teile.funktion, false);
  const nerv = u.zeilen.find((z) => z.struktur.typ === "nerv");
  assert.equal(nerv.status, "nicht");
});

test("Zeitbudget mit eingespeister Uhr: Ende erst am Strukturwechsel", () => {
  let jetzt = 1000;
  const { p } = lauf(immerZeigen, 5, () => jetzt);
  assert.equal(p.abgelaufen(), false);
  assert.equal(p.verbleibendMs(), 300_000);
  jetzt += 299_000;
  assert.equal(p.verbleibendMs(), 1000);
  jetzt += 2000;
  assert.equal(p.abgelaufen(), true);
  assert.equal(p.verbleibendMs(), 0);
  // mitten in der Struktur geht es weiter …
  const erste = p.aktuell().struktur;
  let a = p.aktuell();
  while (a && a.struktur === erste) a = p.weiter();
  // … am Strukturwechsel ist Schluss
  assert.equal(a, null);
  assert.equal(p.beendet(), true);
});

test("leerer Plan ist sofort beendet", () => {
  const p = erstellePruefung({ plan: [], kontext });
  assert.equal(p.beendet(), true);
  assert.equal(p.aktuell(), null);
  assert.equal(p.uebersicht().besprochen, 0);
});

test("baueSampleAnfrage: nur Frage, Antwort, Kartenzeilen, Quellen; Anweisung gegen Ergänzen", () => {
  const { p } = lauf();
  let a = p.aktuell();
  while (a.schritt.id !== "uai") a = p.weiter() ?? a;
  const r = p.antworte("Trochanter minor");
  const text = baueSampleAnfrage({ frage: r.schritt.frage, antwort: r.antwort, felder: r.felder });
  assert.match(text, /Ergänze nichts/);
  assert.match(text, /Trochanter minor/);
  assert.match(text, /Quellen:/);
});

// ---------------------------------------------------------------- Didaktik: Mitnehmen wie im Gespräch

function psoasLauf() {
  const plan = planeGespraech({ strukturen, schluesselListe: [schluessel(s("psoas-major-r"))], dauer: 10, zufall: nieZeigen, kontext, engstellen });
  return erstellePruefung({ plan, dauer: 10, uhr: () => 0, kontext, quellen: daten.quellen, engstellen });
}
const UAI_RICHTIG = "Ursprung Seitenflächen der Wirbelkörper Th12 bis L4 und Procc. costales L1-L5, Ansatz Trochanter minor, Innervation N. femoralis";

test("Psoas: auf „Was ist das?“ U, A, I genannt – keine Verwechslung, sondern „richtig, gehört zum …“", () => {
  const p = psoasLauf();
  assert.equal(p.aktuell().schritt.art, "erkennen");
  const r = p.antworte(UAI_RICHTIG);
  assert.equal(r.felder[0].bewertung.verwechselt.length, 0);
  assert.ok(!r.felder[0].zeilen.some((z) => z.art === "verwechslung"));
  assert.deepEqual(r.notizen.map((n) => n.titel), ["Ursprung", "Ansatz", "Innervation", "Funktion"].filter((t) => r.notizen.some((n) => n.titel === t)));
  for (const t of ["Ursprung", "Ansatz", "Innervation"]) assert.ok(r.notizen.some((n) => n.titel === t && n.sicher), t);
  assert.ok(r.notizen.find((n) => n.titel === "Ansatz").begriffe.includes("Trochanter minor"));
  // der Name fehlt weiterhin
  assert.ok(r.felder[0].zeilen.some((z) => z.art === "luecke" && /Name fehlt/.test(z.text)));
});

test("Psoas: schon genannte Felder werden vorab gutgeschrieben, das Gespräch springt zur Funktion", () => {
  const p = psoasLauf();
  p.antworte(UAI_RICHTIG);
  const a = p.weiter();
  assert.equal(a.schritt.id, "funktion");
  assert.deepEqual(a.vorab, ["Ursprung", "Ansatz", "Innervation"]);
  const u = p.protokoll()[0].eintraege.find((e) => e.vorab);
  assert.deepEqual(u.felder.map((f) => f.feld), ["U", "A", "I"]);
  assert.ok(u.felder.every((f) => f.sicher));
});

test("Teilweise genannt: nur Fehlendes wird nachgefragt, Genanntes zählt in der Übersicht", () => {
  const p = psoasLauf();
  p.antworte("Ansatz Trochanter minor, Innervation N. femoralis");
  const a = p.weiter();
  assert.equal(a.schritt.id, "uai");
  assert.deepEqual(a.schritt.felder, ["U"]);
  assert.match(a.schritt.frage, /Ursprung/);
  assert.doesNotMatch(a.schritt.frage, /Ansatz|Innervation/);
  assert.deepEqual(a.vorab, ["Ansatz", "Innervation"]);
  const r = p.antworte("Wirbelkörper Th12 bis L4 Seitenflächen, Procc. costales L1-L5");
  assert.deepEqual(r.felder.map((f) => f.feld).sort(), ["A", "I", "U"]);
  assert.ok(r.felder.every((f) => f.sicher));
  assert.equal(r.sicher, true);
});

test("Echte Verwechslung bleibt: Ansatz als Ursprung genannt, wenn der Ursprung gefragt war", () => {
  const p = psoasLauf();
  p.antworte("Psoas");
  const a = p.weiter();
  assert.equal(a.schritt.id, "uai");
  const r = p.antworte("Ursprung Trochanter minor, Ansatz Wirbelkörper");
  assert.ok(r.felder.find((f) => f.feld === "U").zeilen.some((z) => z.art === "verwechslung"));
});

test("Falsch Genanntes wird nicht gutgeschrieben, Unvollständiges auch nicht", () => {
  const p = psoasLauf();
  p.antworte("Trochanter major, N. ischiadicus");
  const a = p.weiter();
  assert.deepEqual(a.schritt.felder, ["U", "A", "I"]);
  assert.deepEqual(a.vorab, []);
});

test("planeGespraech: nur Strukturen aus dem Skript, keine Kapsel und keine Sehnenscheide", () => {
  const fremd = strukturen.filter((x) => x.typ === "band" && x.im_skript === false).map(schluessel);
  assert.equal(planeGespraech({ strukturen, schluesselListe: fremd, dauer: 15, zufall: () => 0.5, kontext, engstellen }).length, 0);
});

test("Generalprobe: Schwaches und Fälliges bekommt zwei von drei Plätzen, ohne es bleibt die Auswahl wie bisher", () => {
  let n = 0;
  const zufall = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
  const muskeln = strukturen.filter((x) => x.typ === "muskel" && x.im_skript).map(schluessel);
  const zuerst = [...new Set(muskeln)].slice(0, 12);
  const plan = planeGespraech({ strukturen, schluesselListe: muskeln, zuerst, dauer: GENERALPROBE, zufall, kontext, engstellen });
  assert.ok(plan.length >= 9, `${plan.length} Gespräche`);
  assert.ok(plan.slice(0, 6).filter((p) => zuerst.includes(p.key)).length === 4, plan.map((p) => zuerst.includes(p.key)).join());
  assert.ok(plan.reduce((s0, p) => s0 + dauerVon(p.schritte), 0) <= GENERALPROBE * 60);
  const gleich = (extra) => { n = 5; return planeGespraech({ strukturen, dauer: 10, zufall, kontext, engstellen, ...extra }).map((p) => p.key); };
  assert.deepEqual(gleich({ zuerst: [] }), gleich({}));
});

test("Zu zweit: Lösung wörtlich aus der Karte, Urteile zählen je Frage, kein Text der App über die Antwort", () => {
  const psoas = s("psoas-major-r");
  const schritte = schritteFuer(psoas, opt());
  const uai = loesung(psoas, schritte.find((x) => x.id === "uai"));
  assert.deepEqual(uai.map((x) => x.titel), ["Ursprung", "Ansatz", "Innervation"]);
  assert.ok(psoas.kern.join(" ").replace(/\*\*/g, "").includes(uai[1].text));
  for (const x of schritte) for (const { text } of loesung(psoas, x)) assert.ok(text && !/\*\*|undefined/.test(text), x.id);
  const p = erstellePruefung({ plan: [{ key: "a", struktur: psoas, schritte }], dauer: 5, uhr: () => 0, kontext });
  assert.equal(p.urteile("quatsch"), false);
  const reihenfolge = ["sass", "luecke", "fehlt", "sass"];
  let i = 0;
  while (p.aktuell()) { assert.equal(p.urteile(reihenfolge[i] ?? "sass"), true); i += 1; p.weiter(); }
  const u = p.uebersicht();
  assert.equal(u.fragen.gesamt, schritte.length);
  assert.equal(u.fragen.sass, schritte.length - 2);
  assert.equal(u.zeilen[0].status, "luecke");
  assert.ok(u.zeilen[0].luecken.includes("Ursprung, Ansatz, Innervation"));
  assert.deepEqual(u.zeilen[0].teile.filter((x) => !x.richtig).map((x) => x.feld).slice(0, 3), ["U", "A", "I"], "ein gemeinsames Urteil gilt für alle drei Teile");
});

test("Zu zweit: jede Frage aus dem ganzen Vorrat hat eine Lösung", () => {
  const partner = [s("femur-r") ?? s("femur"), s("tibia-r")].filter(Boolean);
  for (const x of strukturen) {
    if (x.seite === "links") continue;
    for (const schritt of schritteFuer(x, { ...opt(), partnerVon: () => partner })) assert.ok(loesung(x, schritt).some((l) => l.text.length > 1), `${x.id}: ${schritt.id}`);
  }
});

test("Aufzählen: Gruppe als zweites Gespräch im Zeitbudget; vollständig ist sicher, Lücke und Fremdes nicht; nie unter „wiederholen“", () => {
  const namen = baueMuskelnamen(strukturen);
  const gruppe = muskelgruppen(strukturen).find((g) => g.titel === "Adduktoren");
  const g = gruppenGespraech(gruppe, (text) => erkenneMuskeln(text, gruppe, namen));
  const plan = planeGespraech({ strukturen, schluesselListe: gruppe.schluessel, gruppen: [g], dauer: 10, zufall: nieZeigen, kontext, engstellen });
  assert.equal(plan[1].key, "gruppe:Adduktoren");
  assert.equal(plan.filter((p) => p.struktur.typ === "gruppe").length, 1);
  assert.ok(plan.reduce((n, p) => n + dauerVon(p.schritte), 0) <= 600);
  const frage = (antwort) => {
    const p = erstellePruefung({ plan: [g], dauer: 5, uhr: () => 0, kontext, quellen: daten.quellen });
    const r = p.antworte(antwort);
    p.weiter();
    return { r, u: p.uebersicht() };
  };
  const ganz = frage("Adductor longus, brevis, magnus, Pectineus, Gracilis, Obturatorius externus");
  assert.equal(ganz.r.sicher, true);
  assert.equal(ganz.u.zeilen[0].status, "sicher");
  const halb = frage("Gracilis, Pectineus, Sartorius");
  assert.equal(halb.r.sicher, false);
  assert.deepEqual(halb.r.felder[0].zeilen.map((z) => z.art), ["getroffen", "luecke", "ueberzaehlig"]);
  assert.match(halb.r.felder[0].zeilen[2].text, /M\.\ssartorius: gehört zu „Kniegelenkmuskeln“/);
  assert.equal(halb.u.zeilen[0].status, "luecke");
  assert.deepEqual(halb.u.wiederholen, []);
  assert.equal(frage("").u.zeilen[0].status, "nicht");
  assert.match(loesung(g.struktur, g.schritte[0])[0].text, /M\. gracilis/);
});

// ---------------------------------------------------------------- Nachhaken, Zugabe, Erzählen
const psoasPlan = (extra = {}) => {
  const p = s("psoas-major-r");
  return { key: schluessel(p), struktur: p, schritte: schritteFuer(p, { ...opt(nieZeigen), ...extra }) };
};
const laufe = (plan, extra = {}) => erstellePruefung({ plan, dauer: 10, uhr: () => 0, kontext, nachhaken: true, mitZugabe: true, ...extra });

test("Nachhaken: Halbe Antwort löst nicht auf, sondern fragt nach dem Rest; im zweiten Anlauf Richtiges zählt „mit Nachhaken“", () => {
  const g = laufe([psoasPlan()]);
  g.antworte("Psoas major");
  g.weiter();
  const r = g.antworte("Ansatz Trochanter minor, Innervation N. femoralis aus dem Plexus lumbalis");
  assert.equal(r.nachhaken, true);
  const a = g.aktuell();
  assert.equal(a.schritt.frage, "Ansatz und Innervation stimmen. Und der Ursprung?");
  assert.deepEqual([a.nachgehakt, a.schritt.felder], [true, ["U"]]);
  assert.doesNotMatch(JSON.stringify(r), /Wirbel|costales/, "verrät die Lösung nicht");
  const zwei = g.antworte("Seitenflächen der Wirbelkörper Th12 bis L4 und Procc. costales L1-L5, Ansatz war Trochanter minor");
  assert.deepEqual(zwei.felder.map((f) => [f.feld, f.sicher, Boolean(f.nachgehakt)]), [["U", true, true], ["A", true, false], ["I", true, false]]);
  const u = g.uebersicht();
  assert.deepEqual([u.zeilen[0].status, u.zeilen[0].nurNachgehakt, u.zeilen[0].anteil], ["luecke", true, 1]);
  assert.deepEqual(u.fragen, { sass: 1, gesamt: 2 });
});

test("Nachhaken: nur einmal; „Weiß ich nicht“ behält den ersten Teil; bei gar nichts Richtigem wird gleich aufgelöst", () => {
  const g = laufe([psoasPlan()]);
  g.antworte("Psoas major");
  g.weiter();
  assert.equal(g.antworte("Ansatz Trochanter minor").nachhaken, true);
  const r = g.weissNicht();
  assert.equal(r.nachhaken, undefined);
  assert.deepEqual(r.felder.map((f) => [f.feld, f.sicher]), [["U", false], ["A", true], ["I", false]]);
  const h = laufe([psoasPlan()]);
  h.antworte("Psoas major");
  h.weiter();
  assert.equal(h.antworte("keine Ahnung").nachhaken, undefined);
  const ohne = laufe([psoasPlan()], { nachhaken: false });
  ohne.antworte("Psoas major");
  ohne.weiter();
  assert.equal(ohne.antworte("Ansatz Trochanter minor").nachhaken, undefined);
});

test("Nachhaken beim Aufzählen und bei Listen: beide Versuche zählen als eine Antwort", () => {
  const namen = baueMuskelnamen(strukturen);
  const gruppe = muskelgruppen(strukturen).find((x) => /Adduktoren/.test(x.titel));
  const g = laufe([gruppenGespraech(gruppe, (text) => erkenneMuskeln(text, gruppe, namen))]);
  const alle = gruppe.muskeln.map((m) => m.name);
  assert.equal(g.antworte(alle.slice(1).join(", ")).nachhaken, true);
  assert.equal(g.aktuell().schritt.frage, "Einer fehlt noch. Welcher?");
  const r = g.antworte(alle[0]);
  assert.deepEqual([r.sicher, r.felder[0].nachgehakt], [true, true]);
});

test("Nach der Bewegung kommen Ebene und Achse; die Rückfrage nennt, was fehlt; Quelle ist die Achsen-Seite", () => {
  const namen = baueMuskelnamen(strukturen);
  const bewegungen = normalisiereBewegungen(JSON.parse(readFileSync(new URL("../app/data/bewegungen.json", import.meta.url))));
  const gruppen = bewegungsgruppen(bewegungen, strukturen);
  const gespraech = (id) => { const gruppe = gruppen.find((x) => x.id === `gruppe:${id}`); return gruppenGespraech(gruppe, (text) => erkenneMuskeln(text, gruppe, namen)); };
  assert.deepEqual(gespraech("knie-flexion").schritte.map((x) => x.id), ["gruppe", "achse"]);
  assert.deepEqual(gespraech("usg-supination").schritte.map((x) => x.id), ["gruppe"], "schräge Achse: keine Frage");
  const g = laufe([gespraech("huefte-abduktion")]);
  g.weissNicht();
  g.weiter();
  assert.equal(g.antworte("Sagittalebene, Sagittalachse").nachhaken, true);
  assert.equal(g.aktuell().schritt.frage, "Richtig. Und in welcher Ebene?");
  const r = g.antworte("Frontalebene");
  assert.deepEqual([r.sicher, r.felder[0].nachgehakt], [true, true]);
  assert.match(r.felder[0].karte.quellen[0].titel, /Körperachse/);
  assert.equal(loesung(g.aktuell().struktur, gespraech("knie-flexion").schritte[1])[0].text, "Sagittalebene, Transversalachse");
});

test("Zugabe: höchstens drei verpatzte Teilfragen, nur das Fehlende, ohne Einfluss auf die Wertung", () => {
  const g = laufe([psoasPlan()]);
  g.antworte("Psoas major");
  g.weiter();
  g.antworte("Ansatz Trochanter minor");
  g.weissNicht();
  while (!g.aktuell()?.zugabe) {
    if (!g.weiter()) break;
    if (!g.aktuell().zugabe) g.weissNicht();
  }
  const a = g.aktuell();
  assert.deepEqual([a.zugabe, a.nr, a.von], [true, 1, 3]);
  assert.equal(a.schritt.frage, "M. psoas major: Nennen Sie Ursprung und Innervation.");
  const vorher = g.uebersicht().zeilen;
  const r = g.antworte("Ursprung Seitenflächen der Wirbelkörper Th12 bis L4 und Procc. costales L1-L5, Innervation N. femoralis aus dem Plexus lumbalis");
  assert.deepEqual([r.sicher, r.felder.map((f) => f.feld)], [true, ["U", "I"]]);
  assert.deepEqual(g.uebersicht().zeilen, vorher);
  g.weiter();
  g.antworte("weiß nicht");
  assert.equal(g.letzteZugabe(), false);
  g.weiter();
  assert.equal(g.letzteZugabe(), true);
  g.weissNicht();
  assert.equal(g.weiter(), null);
  assert.deepEqual(g.uebersicht().zugabe, { sass: 1, von: 3 });
});

test("Zugabe: Lief alles glatt oder endet man vorher, gibt es keine", () => {
  const g = laufe([psoasPlan()]);
  g.antworte("Psoas major");
  g.beende();
  assert.equal(g.weiter(), null);
  assert.equal(g.uebersicht().zugabe, null);
});

test("Erzählen: Marken gehen beim Tippen an, gefragt wird danach nur der Rest, Halbes bleibt stehen", () => {
  const plan = [psoasPlan({ erzaehlen: true, zufall: (() => { const w = [0.99, 0.1]; return () => w.shift() ?? 0.99; })() })];
  assert.deepEqual(ids(plan[0].schritte), ["erkennen", "erzaehlen", "uai", "funktion", "klinik"]);
  assert.equal(plan[0].schritte[1].frage, "Erzählen Sie mir etwas über den M. psoas major.");
  const g = laufe(plan);
  g.antworte("Psoas major");
  g.weiter();
  const satz = "Der setzt am Trochanter minor an und wird vom N. femoralis aus dem Plexus lumbalis innerviert";
  assert.deepEqual(g.vorschau("").map((x) => x.stand), ["offen", "offen", "offen", "offen"]);
  assert.deepEqual(Object.fromEntries(g.vorschau(satz).map((x) => [x.feld, x.stand])), { U: "offen", A: "sicher", I: "sicher", funktion: "offen" });
  const r = g.antworte(satz);
  assert.deepEqual([r.erzaehlt, r.alles], [true, false]);
  const a = g.weiter();
  assert.deepEqual([a.schritt.id, a.schritt.felder, a.vorab, a.schritt.frage], ["uai", ["U"], ["Ansatz", "Innervation"], "Nennen Sie den Ursprung."]);
  assert.equal(g.protokoll()[0].eintraege.length, 1, "Die Erzählung selbst wird nicht gewertet");
});

test("Erzählen: Fragen ohne Artikel, wo er falsch sein könnte; ohne Option bleibt alles wie bisher", () => {
  assert.equal(erzaehlFrage({ latein: "Mm. lumbricales" }), "Erzählen Sie mir etwas über die Mm. lumbricales.");
  assert.equal(erzaehlFrage({ latein: "Platysma" }), "Was wissen Sie hierüber: Platysma?");
  assert.ok(!ids(schritteFuer(s("psoas-major-r"), opt(immerZeigen))).includes("erzaehlen"));
});

// ---------------------------------------------------------------- „Welche Muskeln arbeiten bei …?“
test("Bewegungsfragen: Hauptmuskeln aufzählen, Mitspieler sind Bonus, Gegenspieler werden berichtigt", () => {
  const alle = bewegungsgruppen(bewegungen, strukturen);
  assert.ok(alle.length >= 15, `Fragen: ${alle.length}`);
  for (const g of alle) assert.match(g.frage, /^Welche Muskeln arbeiten bei der .+ (im|am) .+\?$/);
  assert.ok(!alle.some((g) => g.muskeln.length < 2), "ein einzelner Muskel lohnt keine Aufzählung");
  const namen = baueMuskelnamen(strukturen);
  const mit = (id, text) => {
    const g = alle.find((x) => x.id === `gruppe:${id}`);
    return laufe([gruppenGespraech(g, (t) => erkenneMuskeln(t, g, namen))], { nachhaken: false }).antworte(text);
  };
  const huefte = mit("huefte-flexion", "Iliopsoas, Rectus femoris, Sartorius");
  assert.equal(huefte.sicher, true);
  assert.ok(huefte.felder[0].zeilen.some((z) => /^Auch richtig: M\.\u00a0sartorius hilft mit$/.test(z.text)), JSON.stringify(huefte.felder[0].zeilen));
  const knie = mit("knie-extension", "Quadriceps, Biceps femoris");
  assert.equal(knie.sicher, false);
  assert.equal(knie.felder[0].zeilen.filter((z) => z.art === "luecke").length, 0);
  assert.ok(knie.felder[0].zeilen.some((z) => /biceps femoris: arbeitet dagegen \(Gegenspieler\)/.test(z.text)));
});

test("Bewegungsfragen: Teile eines Muskels, die verschieden arbeiten, zählen als Hauptmuskel", () => {
  for (const g of bewegungsgruppen(bewegungen, strukturen)) {
    const haupt = g.muskeln.map((m) => m.name);
    for (const n of haupt) assert.ok(!g.mit.has(n) && !g.gegen.has(n), `${g.titel}: ${n}`);
    for (const n of g.mit) assert.ok(!g.gegen.has(n), `${g.titel}: ${n}`);
  }
});

// ---------------------------------------------------------------- Am Knochen zeigen
test("Am Knochen: nach U, A, I „Zeigen Sie mir den Ansatz am Knochen“, nur wo es Flächen gibt; zählt mit und kommt in die Zugabe", () => {
  const knochen = { knochenArten: (x) => (x.id.startsWith("psoas-major") ? "a" : "") };
  const g = laufe([psoasPlan({ ...knochen, zufall: () => 0.3 })]);
  const schritte = schritteFuer(s("psoas-major-r"), { ...opt(() => 0.3), ...knochen });
  assert.deepEqual(ids(schritte), ["zeigen", "uai", "knochen", "funktion", "klinik"]);
  assert.equal(schritte[2].frage, "Zeigen Sie mir den Ansatz des M.\u00a0psoas major am Knochen.");
  assert.ok(!ids(schritteFuer(s("sartorius-r"), { ...opt(() => 0.3), ...knochen })).includes("knochen"));
  assert.ok(!ids(schritteFuer(s("psoas-major-r"), { ...opt(() => 0.6), ...knochen })).includes("knochen"));
  g.zeigenErgebnis({ richtig: true });
  g.weiter();
  g.antworte(PSOAS);
  g.weiter();
  assert.equal(g.antworte("Trochanter minor"), null, "hier wird getippt, nicht geschrieben");
  const r = g.knochenErgebnis({ richtig: false, urteil: "Noch nicht", statt: "Getippt: Tibia" });
  assert.equal(r.sicher, false);
  assert.match(r.felder[0].zeilen[0].text, /^Noch nicht: Trochanter minor/);
  assert.equal(r.felder[0].zeilen[1].text, "Getippt: Tibia");
  assert.equal(knochenFrage({ latein: "Mm. rhomboidei" }, "u"), "Zeigen Sie mir den Ursprung der Mm.\u00a0rhomboidei am Knochen.");
  assert.equal(knochenFrage({ latein: "Platysma" }, "a"), "Zeigen Sie mir den Ansatz am Knochen: Platysma.");
  while (!g.aktuell().zugabe) {
    g.weiter();
    if (!g.aktuell().zugabe) g.weissNicht();
  }
  assert.equal(g.aktuell().schritt.frage, "Zeigen Sie mir den Ansatz des M.\u00a0psoas major am Knochen.", "der Name steht nur einmal");
  assert.match(g.weissNicht().felder[0].zeilen[0].text, /^Hier liegt es: Trochanter minor/);
});

test("Nur ein Feld: jeder Muskel mit Namen und dieser einen Frage, anderes kommt nicht vor", () => {
  const strukturen = ["psoas-major-r", "sartorius-r", "femur-r", "n-femoralis-r"].map((id) => s(id)).filter(Boolean);
  const plan = planeGespraech({ strukturen, dauer: 5, kontext, zufall: () => 0.3, nurFeld: "I" });
  assert.equal(plan.length, 2);
  for (const p of plan) {
    assert.deepEqual(ids(p.schritte), ["zeigen", "uai"]);
    assert.deepEqual(p.schritte[1].felder, ["I"]);
    assert.equal(p.schritte[1].frage, "Nennen Sie die Innervation.");
  }
});

test("Verlauf: nur einzelne Nerven mit mehr als einer Station, Wortlaut der Karte ohne Quellenkürzel", () => {
  const nerven = strukturen.filter((x) => x.typ === "nerv" && x.seite !== "links");
  const mit = nerven.filter((x) => verlaufVon(x).length);
  assert.ok(mit.length >= 18);
  for (const x of mit) {
    assert.match(x.latein, /^N\. /);
    const karte = [...x.kern, ...(x.mehr ?? [])].join(" ").replace(/\*\*/g, "").replace(/\s*\((?:DC|WP)(?:, (?:DC|WP))*\)/g, "").toLowerCase();
    for (const z of verlaufVon(x)) {
      assert.ok(karte.includes(z.toLowerCase()), `${x.latein}: ${z}`);
      assert.doesNotMatch(z, /\*\*|\((?:DC|WP)(?:, (?:DC|WP))*\)/);
    }
  }
  for (const id of ["plexus-brachialis-r", "n-pectorales-r", "n-femoralis-r", "n-ischiadicus-r"]) assert.deepEqual(verlaufVon(s(id)), [], id);
});

test("Verlauf: kommt gleich nach dem Zeigen, nur wenn das Blatt ihn anbietet; Lösung für die prüfende Person", () => {
  const nerv = s("n-radialis-r");
  assert.ok(!schritteFuer(nerv, opt()).some((x) => x.id === "verlauf"));
  const sch = schritteFuer(nerv, { ...opt(), verlauf: true });
  assert.equal(sch[1].id, "verlauf");
  assert.equal(sch[1].frage, "Beschreiben Sie seinen Verlauf.");
  assert.deepEqual(loesung(nerv, sch[1]).map((l) => l.text), verlaufVon(nerv));
  assert.ok(!schritteFuer(s("n-femoralis-r"), { ...opt(), verlauf: true }).some((x) => x.id === "verlauf"));
});

test("Verlauf: selbst bewertet, zählt nicht als gelesener Kernbegriff, steht aber in der Übersicht", () => {
  const nerv = s("n-radialis-r");
  const schritte = schritteFuer(nerv, { ...opt(nieZeigen), verlauf: true }).filter((x) => x.id === "verlauf");
  const p = erstellePruefung({ plan: [{ key: schluessel(nerv), struktur: nerv, schritte }], dauer: 5, uhr: () => 0, kontext, mitZugabe: true });
  assert.equal(p.aktuell().schritt.id, "verlauf");
  assert.equal(p.urteile("fehlt"), true);
  assert.equal(p.weiter(), null, "selbst Bewertetes kommt nicht noch einmal, wie beim Vergleich");
  const u = p.uebersicht();
  assert.deepEqual([u.zeilen[0].status, u.zeilen[0].luecken], ["nicht", ["Verlauf"]]);
  assert.deepEqual([u.getroffenProzent, u.fragen], [0, { sass: 0, gesamt: 1 }]);
  const q = erstellePruefung({ plan: [{ key: schluessel(nerv), struktur: nerv, schritte }], dauer: 5, uhr: () => 0, kontext });
  q.urteile("sass");
  assert.equal(q.uebersicht().getroffenProzent, 0, "ein eigenes Urteil ist kein gelesener Kernbegriff");
  assert.equal(q.uebersicht().zeilen[0].status, "sicher");
});

test("bewerteListe: `dazu` zählt mit, gilt aber nie als fehlend", () => {
  const erwartet = ["Trapezius descendens", "Trapezius ascendens"].map((name) => ({ name }));
  const dazu = [{ name: "M. sternocleidomastoideus" }];
  assert.deepEqual(bewerteListe({ antwort: "Trapezius asendens", erwartet, dazu, mindestens: 1 }).getroffen.map((g) => g.begriff), ["Trapezius ascendens"]); // Tippfehler gehen weiter
  const r = bewerteListe({ antwort: "Sternocleidomastoideus und Trapezius ascendens", erwartet, dazu, mindestens: 2 });
  assert.equal(r.sicher, true);
  assert.deepEqual(r.getroffen.map((g) => g.begriff), ["Trapezius ascendens", "M. sternocleidomastoideus"]);
  assert.deepEqual(r.rest.map((x) => x.begriff), ["Trapezius descendens"]);
  assert.deepEqual(bewerteListe({ antwort: "nichts", erwartet, dazu, mindestens: 2 }).fehlt.map((x) => x.begriff), ["Trapezius descendens", "Trapezius ascendens"]);
});

test("Engstelle: bei zwei Namen reicht einer („Tarsaltunnel“ oder „Canalis malleolaris“)", () => {
  const frage = schritteFuer(s("n-tibialis-r"), opt(immerZeigen)).find((x) => x.id === "engstelle");
  for (const antwort of ["Tarsaltunnel", "Canalis malleolaris", "im Tarsaltunnel"]) assert.equal(bewerteListe({ antwort, erwartet: frage.erwartet, mindestens: frage.mindestens, bekannt: kontext.fachwoerter }).sicher, true, antwort);
  assert.equal(bewerteListe({ antwort: "Karpaltunnel", erwartet: frage.erwartet, mindestens: frage.mindestens, bekannt: kontext.fachwoerter }).sicher, false);
});

test("Listen: ein anderes Fachwort ist kein Tippfehler, ein echter Tippfehler schon", () => {
  const da = (antwort, name) => bewerteListe({ antwort, erwartet: [{ name }], mindestens: 1, bekannt: kontext.fachwoerter }).sicher;
  for (const [a, n] of [["Karpaltunnel", "Tarsaltunnel"], ["Abductor longus", "M. adductor longus"], ["Nasenbein", "Hakenbein"], ["Os metatarsi I", "Os metacarpi I"], ["Lig. tibiofibulare inferius", "Lig. tibiofibulare anterius"]]) assert.equal(da(a, n), false, `${a} statt ${n}`);
  for (const [a, n] of [["Tarsaltunel", "Tarsaltunnel"], ["Adduktor longus", "M. adductor longus"], ["Adducktor longus", "M. adductor longus"], ["Musculi interossei", "M. interosseus"], ["Os lunatun", "Os lunatum"]]) assert.equal(da(a, n), true, `${a} für ${n}`);
});

test("„Zeigen Sie …“ wertet die Lage, nicht den Namen: Den nennt schon die Frage", () => {
  for (const richtig of [true, false]) {
    const { p } = lauf();
    while (p.aktuell().schritt.art !== "zeigen") p.weiter();
    const { latein } = p.aktuell().struktur;
    const [feld] = p.zeigenErgebnis({ richtig }).felder;
    assert.equal(feld.titel, "Lage");
    assert.deepEqual(feld.zeilen[0], richtig ? { art: "getroffen", text: latein } : { art: "luecke", text: `Nicht getroffen: ${latein}` });
  }
});
