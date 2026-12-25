// Mündliche Prüfung: ein Fall eröffnet, und „Wo tasten Sie …?“ auf der Haut.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fallGespraeche, inSie, tastGespraeche } from "../app/js/fallfragen.js";
import { erstellePruefung, hatKarte, planeGespraech, schritteFuer } from "../app/js/pruefung.js";
import { schluessel } from "../app/js/pruefen.js";
import { baueBewertungskontext } from "../app/js/bewertung.js";

const lies = async (n) => JSON.parse(await readFile(new URL(`../app/data/${n}.json`, import.meta.url), "utf8"));
const { strukturen, quellen } = await lies("strukturen");
const { faelle } = await lies("faelle");
const { tasten } = await lies("tasten");
const { engstellen } = await lies("engstellen").then((d) => ({ engstellen: Array.isArray(d) ? d : (d.engstellen ?? []) }));
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const kontext = baueBewertungskontext(strukturen);
const optionen = { kontext, nachId, engstellen, verlauf: true, zufall: () => 0.9 };
const alleFaelle = fallGespraeche(faelle, optionen);
const alleTasten = tastGespraeche(tasten, strukturen);
const fall = (id) => alleFaelle.find((g) => g.schritte[0].fallId === id);

test("Fälle: nur mit einer Struktur, die man antippen kann; Text, Frage in der Sie-Form, Erklärung und Quelle sind da", () => {
  assert.ok(alleFaelle.length >= 15, `${alleFaelle.length} Fälle`);
  for (const g of alleFaelle) {
    const [erster] = g.schritte;
    const roh = faelle.find((f) => f.id === erster.fallId);
    assert.equal(roh.modus, "eine");
    assert.equal(erster.art, "zeigen");
    assert.equal(erster.fall, roh.fall, "Falltext wörtlich");
    assert.equal(erster.notiz, roh.erklaerung);
    assert.deepEqual(erster.ziele, [schluessel(g.struktur)]);
    assert.match(erster.frage, /Zeigen Sie /);
    assert.doesNotMatch(erster.frage, /Zeige\b/);
    assert.ok(erster.quellen.length && erster.quellen.every((q) => q.titel));
    assert.ok(!["punkt", "teil"].includes(g.struktur.typ));
  }
  assert.equal(fall("oe-04-ellenbogen-stromschlag"), undefined, "ein Knochenpunkt lässt sich so nicht zeigen");
  assert.equal(fall("oe-06-fallfinger"), undefined, "zwei gesuchte Strukturen bleiben in der Fall-Übung");
  assert.equal(inSie("Welche Struktur ist gerissen? Zeige sie."), "Welche Struktur ist gerissen? Zeigen Sie sie.");
});

test("Nach dem Fall geht es mit derselben Struktur weiter, ohne nach dem Ausfall zu fragen, der gerade dastand", () => {
  const g = fall("oe-01-haengende-hand");
  assert.equal(g.struktur.id, "n-radialis-r");
  const ids = g.schritte.map((s) => s.id);
  assert.equal(ids[0], "fall");
  assert.ok(ids.includes("gebiet"));
  for (const id of ["klinik", "engstelle", "zeigen", "erkennen"]) assert.ok(!ids.includes(id), id);
  const muskel = fall("oe-10-schulter-abduktion");
  assert.ok(muskel.schritte.some((s) => s.id === "uai"));
});

test("Tasten: belegte Stellen ohne die, die man nicht von außen erreicht; Puls nur querbeet", () => {
  assert.ok(alleTasten.length >= 55);
  assert.ok(!alleTasten.some((g) => g.struktur.id === "spina-ischiadica"));
  for (const g of alleTasten) {
    const [s] = g.schritte;
    assert.equal(g.schritte.length, 1);
    assert.equal(s.art, "tasten");
    assert.equal(s.frage.replaceAll("\u00a0", " "), `Wo tasten Sie: ${s.eintrag.name}?`);
    assert.doesNotMatch(s.frage, /\b(Proc|M|N|A)\. /, "die Abkürzung steht nie allein am Zeilenende");
    assert.equal(g.key, `tasten:${s.eintrag.id}`);
    assert.equal(s.notiz.toLowerCase(), s.eintrag.orientierung.toLowerCase());
    assert.doesNotMatch(s.notiz, /^[a-zäöü]/);
    assert.equal(hatKarte(g.struktur), false);
    assert.ok(g.struktur.quellen.every((q) => q.titel && !/https?:/.test(q.titel)));
  }
  const becken = new Set(strukturen.filter((s) => s.region === "Becken").map(schluessel));
  const nur = tastGespraeche(tasten, strukturen, becken);
  assert.ok(nur.length >= 3 && nur.every((g) => g.schritte[0].eintrag.region === "Becken"), nur.map((g) => g.key).join());
  assert.ok(!tastGespraeche(tasten, strukturen, new Set(["N. radialis"])).length);
});

test("Fälle gehören zum Stoff, wenn ihre Struktur dazugehört", () => {
  const radialis = schluessel(nachId.get("n-radialis-r"));
  const nur = fallGespraeche(faelle, optionen, new Set([radialis]));
  assert.ok(nur.length >= 1 && nur.every((g) => g.key === radialis));
});

test("Planung: Der Fall eröffnet, seine Struktur kommt nicht noch einmal, Tasten kommt bald danach", () => {
  const g = fall("oe-01-haengende-hand");
  const t = alleTasten[0];
  const plan = planeGespraech({ strukturen, dauer: 15, kontext, engstellen, zufall: () => 0.4, fall: g, tasten: t });
  assert.equal(plan[0], g);
  assert.equal(plan.filter((p) => p.key === g.key).length, 1);
  assert.equal(plan.indexOf(t), 2);
  const gelenk = { key: "gelenk:x", struktur: { id: "x", typ: "gelenk", latein: "X", kern: [], mehr: [] }, schritte: [{ id: "a", art: "liste", feld: "partner", erwartet: [], mindestens: 0, frage: "?" }] };
  const mit = planeGespraech({ strukturen, dauer: 15, kontext, engstellen, zufall: () => 0.4, fall: g, gelenk });
  assert.equal(mit[0], gelenk, "ein Gelenk eröffnet weiterhin selbst");
  assert.ok(mit.indexOf(g) > 0);
});

test("Ablauf: Nach dem Tipp steht die Erklärung des Falls mit ihren Quellen da", () => {
  const g = fall("oe-01-haengende-hand");
  const p = erstellePruefung({ plan: [g], uhr: () => 0, kontext, quellen });
  const r = p.zeigenErgebnis({ richtig: true });
  assert.ok(r.sicher);
  assert.deepEqual(r.felder[0].zeilen.map((z) => z.art), ["getroffen", "weitere"]);
  assert.equal(r.felder[0].zeilen[1].text, g.schritte[0].notiz);
  assert.deepEqual(r.felder[0].karte.quellen, g.schritte[0].quellen);
});

test("Ablauf: Tasten nennt Urteil und Stelle, den Orientierungssatz und die Verwechslung; „Weiß ich nicht“ zeigt sie", () => {
  const t = alleTasten.find((x) => x.key === "tasten:processus-coracoideus");
  const neu = () => erstellePruefung({ plan: [t], uhr: () => 0, kontext, quellen });
  const gut = neu().tastErgebnis({ richtig: true, urteil: "Gut" });
  assert.ok(gut.sicher);
  assert.equal(gut.felder[0].titel, "Tasten");
  assert.deepEqual(gut.felder[0].zeilen.map((z) => z.text), [`Gut: ${t.struktur.latein}`, t.schritte[0].notiz]);
  const daneben = neu().tastErgebnis({ richtig: false, urteil: "Noch nicht", statt: "Näher an: Malleolus medialis" });
  assert.equal(daneben.sicher, false);
  assert.deepEqual(daneben.felder[0].zeilen.map((z) => z.art), ["luecke", "ueberzaehlig", "weitere"]);
  const p = neu();
  assert.match(p.weissNicht().felder[0].zeilen[0].text, /^Hier liegt es: /);
  assert.equal(p.uebersicht().zeilen[0].status, "nicht");
  assert.equal(p.uebersicht().wiederholen.length, 0);
});

test("Funktion: Nur ein Ligament heißt „Band“, ein Retinaculum nicht", () => {
  const plan = (id) => schritteFuer(nachId.get(id), optionen).find((s) => s.id === "funktion").frage;
  assert.equal(plan("lig-cruciatum-anterius-r"), "Welche Funktion hat das Band?");
  assert.equal(plan("ligg-palmaria-r"), "Welche Funktion haben die Bänder?");
  assert.equal(plan("retinaculum-patellae-laterale-r"), "Welche Funktion hat diese Struktur?");
});
