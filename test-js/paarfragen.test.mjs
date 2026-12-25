// „Worin unterscheiden sich …?“ (app/js/paarfragen.js) gegen die echten Daten.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { baueBewertungskontext } from "../app/js/bewertung.js";
import { zaehleLuecken } from "../app/js/luecken.js";
import { blickFuer, PAARE, paarGespraech, paarGespraeche } from "../app/js/paarfragen.js";
import { dauerVon, erstellePruefung, hatKarte, loesung, planeGespraech } from "../app/js/pruefung.js";
import { schluessel } from "../app/js/pruefen.js";
import { vergleiche } from "../app/js/verwechslungen.js";

const { strukturen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const s = (id) => nachId.get(id) ?? assert.fail(id);
const kontext = baueBewertungskontext(strukturen);
const paar = () => paarGespraech(s("semitendinosus-r"), s("semimembranosus-r"));
const zaehler = () => { let n = 0; return () => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648); };

test("Jedes Paar der Liste steht in den Daten, kein Paar doppelt, jedes mit einem echten Unterschied", () => {
  const alle = paarGespraeche(strukturen);
  assert.equal(alle.length, PAARE.length, PAARE.filter(([a, b]) => !alle.some((g) => g.struktur.latein === `${a} und ${b}`)).join(" | "));
  assert.equal(new Set(alle.map((g) => g.key)).size, alle.length);
  for (const g of alle) {
    const { zeilen, paar: [a, b], frage } = g.schritte[0];
    assert.ok(zeilen.some((z) => !z.gleich), g.key);
    assert.ok(a.im_skript !== false && b.im_skript !== false, g.key);
    assert.ok(a.seite !== "links" && b.seite !== "links", g.key);
    const karten = [a, b].map((x) => x.kern.join("\n"));
    for (const z of zeilen) assert.ok(karten[0].includes(z.a) && karten[1].includes(z.b), `${g.key}: ${z.titel} wörtlich`);
    assert.match(frage, /^Worin unterscheiden sich Mm?\.\u00a0.+ und Mm?\.\u00a0.+\?$/);
    assert.ok(!hatKarte(g.struktur));
  }
});

test("Unterschiede zuerst; ein anderer Quellenvermerk allein ist kein Unterschied", () => {
  const { zeilen } = paar().schritte[0];
  assert.deepEqual(zeilen.map((z) => [z.titel, z.gleich]), [["Ansatz", false], ["Ursprung", true], ["Innervation", true], ["Funktion", true]]);
  const k = (text) => ({ typ: "muskel", kern: [`**Funktion:** ${text}`] });
  const gleich = (a, b) => vergleiche(k(a), k(b))[0].gleich;
  assert.ok(gleich("Flexion (DC, WP)", "Flexion (WP)"));
  assert.ok(gleich("Flexion (DC, WP; Abschnitt 4: 1. Beuger)", "Flexion"));
  assert.ok(!gleich("Flexion (DC; laut WP umstritten)", "Flexion (DC)"), "ein inhaltlicher Zusatz zählt");
  assert.ok(!gleich("Flexion (L4–S1)", "Flexion (L4–L5)"));
});

test("Blick: jedes Paar hat einen, in beliebiger Reihenfolge, Länge 1; 0 Grad ist von vorn, 180 von hinten", () => {
  for (const g of paarGespraeche(strukturen)) {
    const [a, b] = g.schritte[0].paar;
    const blick = blickFuer(a, b);
    assert.ok(Math.abs(Math.hypot(...blick) - 1) < 1e-9, g.key);
    assert.deepEqual(blickFuer(b, a), blick);
  }
  assert.ok(blickFuer(s("psoas-major-r"), s("iliacus-r"))[2] > 0.99);
  assert.ok(blickFuer(s("semitendinosus-r"), s("semimembranosus-r"))[2] < -0.7);
  assert.equal(blickFuer(s("psoas-major-r"), s("semimembranosus-r")), null);
});

test("Kein Gespräch ohne zweiten Muskel, ohne Unterschied, mit sich selbst oder mit Knochen und Nerven", () => {
  const a = s("semitendinosus-r");
  assert.equal(paarGespraech(a, undefined), null);
  assert.equal(paarGespraech(a, a), null);
  assert.equal(paarGespraech(a, s("semitendinosus-l")), null, "rechts und links ist derselbe Muskel");
  assert.equal(paarGespraech(a, s("femur-r")), null);
  const zwilling = { ...a, id: "zwilling-r", latein: "M. zwilling" };
  assert.equal(paarGespraech(a, zwilling), null, "alles gleich");
  const [x, y] = [paar(), paarGespraech(s("semimembranosus-r"), a)];
  assert.equal(x.key, y.key, "die Reihenfolge ist egal");
});

test("Plan: höchstens ein Paar, in der Mitte, im Zeitbudget, nie neben der zweiten Aufzählung und nie als Erstes", () => {
  const p = paar();
  const gruppe = (id) => ({ key: id, struktur: { id, typ: "gruppe", latein: id, region: "", kern: [], mehr: [] }, schritte: [{ id: "gruppe", art: "gruppe", feld: "gruppe", frage: id }] });
  for (const [dauer, gruppen] of [[10, []], [10, ["g1"]], [15, ["g1"]], [30, ["g1", "g2"]]]) {
    const plan = planeGespraech({ strukturen, dauer, zufall: zaehler(), kontext, gruppen: gruppen.map(gruppe), paar: p });
    const wo = plan.findIndex((x) => x.key === p.key);
    assert.ok(wo > 0 && wo < plan.length, `${dauer} min: Platz ${wo + 1} von ${plan.length}`);
    assert.equal(plan.filter((x) => x.struktur.typ === "paar").length, 1);
    if (gruppen.length > 1) for (const n of [wo - 1, wo + 1]) assert.notEqual(plan[n]?.struktur.typ, "gruppe", "zwei Extras nacheinander");
    assert.ok(plan.reduce((n, x) => n + dauerVon(x.schritte), 0) <= dauer * 60 + 1);
  }
  assert.deepEqual(planeGespraech({ strukturen, schluesselListe: ["gibt-es-nicht"], dauer: 10, zufall: zaehler(), kontext, paar: p }), []);
  // Der Vergleich nennt alles zu beiden Muskeln: Einzeln werden sie im selben Gespräch nicht gefragt
  const dritter = schluessel(s("biceps-femoris-caput-longum-r") ?? s("gracilis-r"));
  const klein = planeGespraech({ strukturen, schluesselListe: [...p.schluessel, dritter], dauer: 30, zufall: zaehler(), kontext, paar: p });
  assert.deepEqual(klein.map((x) => x.key).sort(), [dritter, p.key].sort());
  const nurSie = planeGespraech({ strukturen, schluesselListe: p.schluessel, dauer: 30, zufall: zaehler(), kontext, paar: p });
  assert.deepEqual(nurSie.map((x) => x.key).sort(), [...p.schluessel].sort(), "gibt es nur die beiden, entfällt der Vergleich");
});

test("Eigenes Urteil: zählt als Frage und in der Übersicht, nicht als gelesener Kernbegriff; keine Karteikarte, keine Lücken-Statistik", () => {
  const lauf = (urteil) => {
    const p = erstellePruefung({ plan: [paar()], dauer: 5, uhr: () => 0, kontext, nachhaken: true, mitZugabe: true });
    assert.equal(p.antworte("irgendwas"), null, "getippt wird hier nichts");
    assert.equal(p.weissNicht(), null);
    assert.equal(p.urteile(urteil), true);
    assert.equal(p.weiter(), null, "keine Zugabe");
    return { u: p.uebersicht(), protokoll: p.protokoll() };
  };
  const { u, protokoll } = lauf("luecke");
  assert.deepEqual(u.zeilen.map((z) => [z.status, z.luecken, z.struktur.latein]), [["luecke", ["Unterschiede"], "M. semitendinosus und M. semimembranosus"]]);
  assert.deepEqual([u.getroffenProzent, u.wiederholen, u.fragen], [0, [], { sass: 0, gesamt: 1 }]);
  assert.equal(zaehleLuecken(protokoll), null);
  assert.equal(lauf("sass").u.zeilen[0].status, "sicher");
  assert.equal(lauf("fehlt").u.zeilen[0].status, "nicht");
});

test("Zu zweit: Lösung nennt beide Muskeln mit ihren Kartenzeilen, Gleiches nur einmal", () => {
  const zeilen = loesung(paar().struktur, paar().schritte[0]);
  assert.match(zeilen[0].text, /^Pes anserinus superficialis, untere Sehne – Condylus medialis tibiae/);
  assert.equal(zeilen.find((z) => z.titel === "Ursprung").text, "Tuber ischiadicum");
  for (const g of paarGespraeche(strukturen)) for (const { text } of loesung(g.struktur, g.schritte[0])) assert.ok(text.length > 1 && !/\*\*|undefined|null/.test(text), g.key);
  assert.equal(schluessel(paar().schritte[0].paar[0]), paar().schluessel[0]);
});
