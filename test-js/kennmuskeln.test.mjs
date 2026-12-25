// Übung „Kennmuskeln“: Daten passen zum Modell und zu den Quellen, Fragen sind eindeutig.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { aufloesung, fragenArt, kapitelKennmuskeln, kennzeileVon, REFLEXE, reflexText, RUNDE, vorratAus, WURZELN } from "../app/js/kennmuskeln.js";
import { schluessel } from "../app/js/pruefen.js";

const { strukturen } = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const VORRAT = vorratAus(strukturen);
const immer = (wert) => () => wert;

test("Daten: jede ID ist ein Muskel im Modell, jede Wurzel und jeder Reflex hat eine Quelle", () => {
  for (const w of WURZELN) for (const id of [...w.haupt, ...(w.dazu ?? []), ...w.auch]) assert.equal(nachId.get(id)?.typ, "muskel", `${w.id}: ${id}`);
  for (const r of REFLEXE) for (const id of r.ziele) assert.equal(nachId.get(id)?.typ, "muskel", `${r.id}: ${id}`);
  for (const e of [...WURZELN, ...REFLEXE]) assert.ok(e.quellen.length && e.quellen.every((q) => /^https:\/\/(flexikon\.doccheck\.com|de\.wikipedia\.org)\//.test(q.url)), e.id);
  assert.equal(VORRAT.length, WURZELN.length + REFLEXE.length);
});

test("Daten: kein Muskel steht zugleich als gesucht und als „weiterer“; wo nur Wikipedia ihn nennt, sagt es der Hinweis", () => {
  for (const w of WURZELN) {
    const gesucht = [...w.haupt, ...(w.dazu ?? [])];
    assert.deepEqual(gesucht.filter((id) => w.auch.includes(id)), [], w.id);
    assert.equal(new Set([...gesucht, ...w.auch]).size, gesucht.length + w.auch.length, `${w.id}: nichts doppelt`);
    if (w.dazu) assert.match(w.hinweis, /Wikipedia nennt/, w.id);
    assert.ok(w.reflexe.every((id) => REFLEXE.some((r) => r.id === id)), w.id);
  }
});

test("Tabelle nach DocCheck: Wurzel, Kennmuskel, Segmente", () => {
  assert.deepEqual(WURZELN.map((w) => `${w.id} ${w.name} ${w.segmente}`.trim()), [
    "C3/C4 Diaphragma C3–C5", "C5 M. deltoideus C4–C5", "C6 M. biceps brachii C5–C6", "C7 M. triceps brachii C7–C8", "C8 Kleinfingerballen C8–Th1",
    "L2 M. iliopsoas L1–L4", "L3 M. quadriceps femoris L2–L4", "L4 M. tibialis anterior L4–L5", "L5 M. extensor hallucis longus", "S1 M. gastrocnemius S1–S2",
  ]);
  assert.equal(reflexText(WURZELN[2]), "Bizepssehnenreflex, Radiusperiostreflex");
  assert.equal(reflexText(WURZELN[0]), "");
});

test("Zeigen: gesuchte Muskeln und „weitere“ überschneiden sich nicht; das Zwerchfell wird nie angetippt", () => {
  for (const e of VORRAT) {
    const f = fragenArt(e, immer(0.9), nachId);
    if (e.eintrag.name === "Diaphragma") {
      assert.equal(f.art, "wahl");
      continue;
    }
    assert.equal(f.art, "zeigen", e.schluessel);
    assert.ok(f.ziele.size > 0 && [...f.ziele].every((k) => !f.auch.has(k)), e.schluessel);
    assert.ok(e.ids.every((id) => f.ziele.has(schluessel(nachId.get(id)))), e.schluessel);
  }
});

test("Auswahl: vier Antworten, genau eine stimmt, und keine andere wäre auch richtig", () => {
  for (const e of VORRAT) for (const start of [0, 0.2, 0.49]) {
    let n = 0;
    const f = fragenArt(e, () => (n++ === 0 ? start : (n * 0.37) % 1), nachId);
    assert.equal(f.art, "wahl", e.schluessel);
    assert.equal(f.wahl.length, 4, `${e.schluessel}: ${f.wahl}`);
    assert.equal(f.wahl.filter((x) => x === f.richtig).length, 1, e.schluessel);
    if (e.art === "wurzel") {
      for (const id of f.wahl.filter((x) => x !== f.richtig)) {
        const w = WURZELN.find((x) => x.id === id);
        assert.ok(!e.eintrag.haupt.some((m) => [...w.haupt, ...(w.dazu ?? []), ...w.auch].includes(m)), `${e.schluessel}: ${id} passt auch`);
      }
    } else assert.ok(!(f.wahl.includes("L5–S1") && f.wahl.includes("L5–S2")), e.schluessel);
  }
});

test("Kapitel und Runde: alle, Arm, Bein, jedes reicht für eine Runde", () => {
  const k = kapitelKennmuskeln(VORRAT);
  assert.deepEqual(k.map((x) => [x.id, x.schluessel.length]), [["kennmuskeln|alle", 17], ["kennmuskeln|Arm", 8], ["kennmuskeln|Bein", 9]]);
  assert.ok(k.every((x) => x.schluessel.length >= RUNDE));
  assert.deepEqual(kapitelKennmuskeln([]), []);
});

test("Auflösung und Kartenzeile", () => {
  assert.deepEqual(aufloesung(VORRAT.find((e) => e.schluessel === "kennmuskel:S1")), [{ titel: "Kennmuskel", text: "M. gastrocnemius (S1–S2)" }, { titel: "Reflex", text: "Achillessehnenreflex" }]);
  assert.deepEqual(aufloesung(VORRAT.find((e) => e.schluessel === "reflex:PSR")).map((z) => z.titel), ["Segmente", "Muskel", "Nerv", "Auslösen", "Antwort"]);
  assert.deepEqual(kennzeileVon("gastrocnemius-l"), { wurzeln: ["S1"], reflexe: ["Achillessehnenreflex, L5–S2"] });
  assert.deepEqual(kennzeileVon("psoas-major-r"), { wurzeln: ["L1 und L2"], reflexe: [] });
  assert.equal(kennzeileVon("sartorius-r"), null);
});
