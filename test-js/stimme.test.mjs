// Aufnahmen der Hör-Runde: Verzeichnis, Pakete, ausgeschriebene Zahlen, Abspielen mit nachgebautem Ton.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { vorratAus } from "../app/js/hoerrunde.js";
import { erstelleStimme, kennung, ladeVerzeichnis, liesVerzeichnis } from "../app/js/stimme.js";
import { bisherige, packe } from "../scripts/stimme/packen.mjs";
import { alleTexte, ausgeschrieben, zahlwort } from "../scripts/stimme/texte.mjs";

const { strukturen } = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));

test("Zahlen werden ausgeschrieben, Ordnungszahlen in der richtigen Form", () => {
  for (const [text, soll] of [
    ["Nervus femoralis, L 2 bis L 4", "Nervus femoralis, El zwei bis El vier"],
    ["Runde fertig. 0 von 9 saßen", "Runde fertig. Keine von neun saß"],
    ["Dornfortsätze C 7 bis TH 3", "Dornfortsätze C sieben bis T H drei"],
    ["C 7 und TH 1. Caput profundum: C 8 bis TH 1", "C sieben und T H eins. Caput profundum: C acht bis T H eins"],
    ["Nervus gluteus inferior, L 5 bis S 2", "Nervus gluteus inferior, El fünf bis Es zwei"],
    ["Angulus costae der 5. oder 6. bis 12. Rippe", "Angulus costae der fünften oder sechsten bis zwölften Rippe"],
    ["1. Rippe und 1. Rippenknorpel", "Erste Rippe und erster Rippenknorpel"],
    ["fixiert sie an der 1. Rippe", "Fixiert sie an der ersten Rippe"],
    ["vier Sehnen, 4. Sehnenfach", "Vier Sehnen, viertes Sehnenfach"],
    ["Pars superior 1. bis 2., Pars inferior 4. bis 9. Rippe", "Pars superior erste bis zweite, Pars inferior vierte bis neunte Rippe"],
    ["Abduktion über 60 Grad", "Abduktion über sechzig Grad"],
    ["Runde fertig. 9 von 10 saßen.", "Runde fertig. Neun von zehn saßen."],
  ]) assert.equal(ausgeschrieben(text), soll);
  assert.deepEqual([13, 16, 17, 21, 30, 85].map(zahlwort), ["dreizehn", "sechzehn", "siebzehn", "einundzwanzig", "dreißig", "fünfundachtzig"]);
});

test("Zum Einsprechen: jede Frage, jede Antwort und jedes Ergebnis genau einmal, ohne Ziffern, jede Kennung nur einmal", () => {
  const texte = alleTexte(strukturen);
  const da = new Set(texte.map((t) => t.text));
  for (const e of vorratAus(strukturen)) assert.ok(da.has(e.frage) && da.has(e.antwort), e.schluessel);
  for (const t of ["Runde fertig. 9 von 10 saßen.", "Runde fertig. 1 von 3 saß.", "Runde fertig. 10 Fragen gehört.", "Runde fertig. Eine Frage gehört."]) assert.ok(da.has(t), t);
  assert.equal(new Set(texte.map((t) => kennung(t.text))).size, texte.length);
  for (const t of texte) {
    assert.doesNotMatch(t.gesprochen, /\d/, t.gesprochen);
    assert.match(t.gesprochen, /^\p{Lu}.*[.?]$/u);
  }
});

test("Pakete: neue Datei ab der Grenze, das Verzeichnis findet jedes Stück wieder", () => {
  const klips = ["Eins", "Zwei", "Drei"].map((text, i) => ({ kennung: kennung(text), mp3: Buffer.alloc(40 + i, i + 1) }));
  const { dateien, verzeichnis } = packe(klips, 60);
  assert.deepEqual(dateien.map((d) => [d.name, d.bytes.length]), [["01.mp3", 81], ["02.mp3", 42]]);
  const map = liesVerzeichnis(JSON.parse(JSON.stringify(verzeichnis)));
  for (const { kennung: k, mp3 } of klips) {
    const { url, von, bis } = map.get(k);
    assert.deepEqual(dateien.find((d) => `stimme/${d.name}` === url).bytes.subarray(von, bis), mp3);
  }
  assert.equal(liesVerzeichnis(null).size, 0);
});

test("Neu packen ohne die alten Aufnahmen: jedes Stück kommt unverändert aus dem bisherigen Paket", async () => {
  const klips = ["Eins", "Zwei", "Drei"].map((text, i) => ({ kennung: kennung(text), mp3: Buffer.alloc(40 + i, i + 1) }));
  const { dateien, verzeichnis } = packe(klips, 60);
  const alt = await bisherige(verzeichnis, async (url) => dateien.find((d) => `stimme/${d.name}` === url).bytes);
  assert.deepEqual(packe(klips.map(({ kennung: k }) => ({ kennung: k, mp3: alt.get(k) })), 60), { dateien, verzeichnis });
});

test("Das Verzeichnis der App passt zu ihren Paketen", () => {
  const verzeichnis = JSON.parse(readFileSync(new URL("../app/data/stimme.json", import.meta.url), "utf8"));
  const ende = new Map();
  for (const { url, bis } of liesVerzeichnis(verzeichnis).values()) ende.set(url, Math.max(bis, ende.get(url) ?? 0));
  for (const [url, bytes] of ende) assert.equal(readFileSync(new URL(`../app/${url}`, import.meta.url)).length, bytes, url);
});

test("Verzeichnis laden: aus der Seite, sonst aus der Datei, sonst keins", async () => {
  const seite = (inhalt) => ({ getElementById: () => inhalt && { textContent: inhalt } });
  assert.deepEqual(await ladeVerzeichnis({ dokument: seite('{"pakete":[]}') }), { pakete: [] });
  assert.deepEqual(await ladeVerzeichnis({ dokument: seite(null), holen: async () => ({ ok: true, json: async () => ({ pakete: [1] }) }) }), { pakete: [1] });
  assert.equal(await ladeVerzeichnis({ dokument: seite(null), holen: async () => { throw new Error("kein Netz"); } }), null);
});

/** Nachgebautes Fenster mit Ton; `spiel` bestimmt, was `play()` tut. */
function buehne({ holen, spiel = async () => {} } = {}) {
  const uhren = new Map();
  let z = 0;
  const g = { gespielt: [], ton: null, spiel, uhren, geholt: [] };
  const fenster = {
    Audio: class { constructor() { g.ton = this; this.ended = false; } play() { g.gespielt.push(this.src); return g.spiel(this.src); } pause() { g.pausiert = true; } },
    Blob: class { constructor([bytes]) { this.bytes = bytes; } },
    URL: { createObjectURL: (blob) => `blob:${Buffer.from(blob.bytes)}`, revokeObjectURL: () => {} },
    setTimeout: (f, ms) => (uhren.set(++z, { f, ms }), z),
    clearTimeout: (nr) => uhren.delete(nr),
  };
  g.stimme = erstelleStimme({ fenster, holen: (url) => (g.geholt.push(url), holen ? holen(url) : Promise.resolve({ ok: true, arrayBuffer: async () => new TextEncoder().encode("AAABBBB").buffer })) });
  g.stimme.nimm({ pakete: [{ url: "p", klips: `${kennung("a")}3 ${kennung("b")}4` }] });
  g.meldungen = [];
  g.hoere = Object.fromEntries(["laedt", "beginnt", "fertig", "gesperrt", "angehalten", "fehlt"].map((n) => [n, () => g.meldungen.push(n)]));
  return g;
}
const gleich = () => new Promise((f) => setImmediate(f));

test("Abspielen: erster Satz beginnt mit Stille im Tipp, danach das Stück aus dem Paket; der zweite kommt ohne Umweg", async () => {
  const g = buehne();
  assert.ok(g.stimme.da() && g.stimme.hat("a") && !g.stimme.hat("c"));
  g.stimme.spiele("a", g.hoere);
  assert.match(g.gespielt[0], /^data:audio/, "noch im Tipp");
  await gleich();
  assert.equal(g.gespielt[1], "blob:AAA");
  g.ton.onended();
  assert.deepEqual(g.meldungen, ["laedt", "beginnt", "fertig"]);
  g.stimme.spiele("b", g.hoere);
  assert.equal(g.gespielt.at(-1), "blob:BBBB", "sofort");
  assert.equal(g.geholt.length, 1);
  g.stimme.halte();
  assert.ok(g.pausiert);
  assert.equal(g.ton.onended, null);
  assert.equal(g.uhren.size, 0);
});

test("Kommt nichts aus dem Netz, springt die andere Stimme ein, und eine Weile wird nicht neu versucht", async () => {
  const g = buehne({ holen: async () => { throw new Error("kein Netz"); } });
  g.stimme.spiele("a", g.hoere);
  await gleich();
  assert.deepEqual(g.meldungen, ["laedt", "fehlt"]);
  assert.equal(g.stimme.hat("a"), false);

  const h = buehne({ holen: () => new Promise(() => {}) });
  h.stimme.spiele("a", h.hoere);
  [...h.uhren.values()][0].f();
  assert.deepEqual(h.meldungen, ["laedt", "fehlt"], "zu langsam");
});

test("Gibt der Server die Aufnahmen nicht heraus (403), wird es nicht wieder versucht", async (t) => {
  const g = buehne({ holen: async () => ({ ok: false, status: 403 }) });
  g.stimme.spiele("a", g.hoere);
  await gleich();
  assert.deepEqual(g.meldungen, ["laedt", "fehlt"]);
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 3_600_000 });
  assert.equal(g.stimme.hat("a"), false, "auch eine Stunde später nicht");
});

test("Verlangt das Gerät einen Tipp oder hält etwas den Ton an, wird das gemeldet; Überholtes bleibt still", async () => {
  const g = buehne();
  g.stimme.bereite("a");
  await gleich();
  g.spiel = async () => { throw Object.assign(new Error("Tipp"), { name: "NotAllowedError" }); };
  g.stimme.spiele("a", g.hoere);
  await gleich();
  assert.deepEqual(g.meldungen, ["beginnt", "gesperrt"]);
  g.spiel = async () => {};
  g.stimme.spiele("a", g.hoere);
  g.ton.onpause();
  assert.equal(g.meldungen.at(-1), "angehalten");
  const h = buehne();
  h.stimme.spiele("a", h.hoere);
  h.stimme.halte();
  await gleich();
  assert.deepEqual(h.meldungen, ["laedt"], "nach dem Halten spielt nichts mehr los");
});
