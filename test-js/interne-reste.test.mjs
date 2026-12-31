// Sichtbare Texte ohne interne Reste: keine Dateipfade, Arbeitskürzel („A4“, „A3b“), Verweise auf Seiten des Schulskripts
// oder Arbeitsnotizen. Geprüft werden genau die Felder aus app/data/, die die App anzeigt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { quellenAngabe } from "../app/js/text.js";

const lies = async (name) => JSON.parse(await readFile(new URL(`../app/data/${name}.json`, import.meta.url), "utf8"));

const RESTE = [
  [/\b(?:content|docs|scripts|pipeline|app|daten|build)\/\S/, "Dateipfad"],
  [/\.(?:md|toml|json|py|mjs)\b/, "Dateiname"],
  [/\bZeile \d/, "Zeilennummer"],
  [/(?<![\p{L}\d])A[34]b?(?![\p{L}\d])/u, "Quellenkürzel A3/A4"],
  [/\bNNM\b/, "Kürzel NNM"],
  [/\b(?:TODO|FIXME|XXX)\b|\bungeprüft/i, "Arbeitsnotiz"],
  [/bisherigen Eintrag/, "Arbeitsnotiz"],
  [/Websuche/, "langer Zusatz statt „nur Suchauszug gelesen“"],
  [/Skript[^.;]{0,12}\bS\. ?\d|Skript: ?[CTLS]h?\d/, "Verweis auf das Schulskript"],
];
// Offen, weil DocCheck und Wikipedia die Aussage nicht belegen (gemeldet am 23.12.2026). Nur kürzen, nie verlängern.
const OFFEN = new Set([
  "**Beim Gehen** trägt das **Caput metatarsi II** die Hauptlast (Skript S. 73).",
  "Längsgewölbe: medial stärker, höchster Punkt ist der 2. Strahl (2. Zehe, Os metatarsi II, Os cuneiforme intermedium, Os naviculare, Talus; Skript S. 75)",
]);

const reste = (text) => RESTE.filter(([muster]) => muster.test(text)).map(([, name]) => name);

/** Alle sichtbaren Texte: [Ort, Text]. Adressen gelten nicht als Text, sichtbar ist nur, was die App daraus macht. */
async function sichtbar() {
  const texte = [];
  const nimm = (ort, ...werte) => {
    for (const w of werte.flat(3)) if (typeof w === "string" && w) texte.push([ort, w]);
  };
  const ohneAdresse = (q) => q.replace(/https?:\/\/[^\s)]+/g, "");
  const { strukturen, quellen, gelenke } = await lies("strukturen");
  for (const s of strukturen) {
    nimm(`strukturen ${s.id}`, s.latein, s.deutsch, s.region, s.hinweis, s.kern, s.mehr, s.karte, (s.listen ?? []).map((l) => l.titel));
  }
  nimm("strukturen Quellen", Object.values(quellen).map((q) => q.titel));
  nimm("strukturen Gelenke", Object.values(gelenke).map((g) => (typeof g === "string" ? g : Object.values(g))));
  for (const b of (await lies("bewegungen")).bewegungen) {
    nimm(`bewegungen ${b.id}`, b.gelenk, b.bewegung, b.ausgangsstellung, b.drehpunkt, b.quellen.map((q) => quellenAngabe(q).map((t) => t.text).join("")));
  }
  for (const e of (await lies("engstellen")).engstellen) {
    nimm(`engstellen ${e.id}`, e.name, e.saetze.map((s) => [s.text, s.quelle]), e.bild.titel, e.bild.zeichen, e.bild.hinweis, e.bild.quelle);
  }
  for (const f of (await lies("faelle")).faelle) {
    nimm(`faelle ${f.id}`, f.titel, f.region, f.frage, f.fall, f.erklaerung, f.hinweis, f.quellen.map(ohneAdresse));
  }
  for (const g of [...(await lies("gefaesse")).strukturen, ...(await lies("faszien")).strukturen, ...(await lies("lymphknoten")).strukturen]) {
    nimm(`${g.ebene} ${g.id}`, g.latein, g.deutsch, g.region, g.hinweis, g.kern, g.mehr, g.karte, g.quellen.map((q) => q.titel));
  }
  for (const t of (await lies("tasten")).tasten) {
    nimm(`tasten ${t.id}`, t.name, t.region, t.art, t.ausgangsstellung, t.anleitung, t.orientierung, t.klinik, t.quellen.map(ohneAdresse));
  }
  for (const t of (await lies("touren")).touren) nimm(`touren ${t.id}`, t.titel, t.name, t.kurz, t.schritte.map((s) => s.text));
  for (const l of (await lies("physiologie")).lektionen) {
    nimm(`physiologie ${l.id}`, l.titel, l.kurz, l.stationen.map((s) => [s.name, s.unter]));
    for (const s of l.schritte) nimm(`physiologie ${l.id}, ${s.titel}`, s.titel, s.text, s.bild, Object.values(s.namen ?? {}), s.quellen.map((q) => Object.values(q).join(" ").replace(/https?:\/\/\S+/g, "")));
  }
  return texte;
}

test("Sichtbare Texte in app/data/ enthalten keine internen Reste", async () => {
  const texte = await sichtbar();
  assert.ok(texte.length > 5000, `nur ${texte.length} Texte gefunden`);
  const funde = texte.filter(([, t]) => !OFFEN.has(t)).flatMap(([ort, t]) => reste(t).map((name) => `${ort}: ${name}: ${t}`));
  assert.deepEqual([...new Set(funde)], []);
});

test("Die Liste der offenen Stellen ist nicht veraltet", async () => {
  const texte = new Set((await sichtbar()).map(([, t]) => t));
  for (const t of OFFEN) assert.ok(texte.has(t), `steht nicht mehr in der App, hier streichen: ${t}`);
});

test("Die Prüfung erkennt die früheren Reste und lässt Fachbegriffe stehen", () => {
  for (const alt of ["Muskeln: A4; A3 (DC, WP) (siehe docs/inhalte/bewegungen.md)", "Muskeln: A3b (WP)", "content/zusammenfassung.md, Zeile 28, 40",
    "(nur über Websuche belegt, Seite nicht abrufbar)", "Hauptlast (Skript S. 73).", "Skript: L5–S3", "NNM-Skript", "TODO"]) assert.ok(reste(alt).length, alt);
  for (const gut of ["Zusammenfassung, Abschnitt 4 (Bewegungstabellen)", "N. tibialis (L4–S3)", "nur Suchauszug gelesen", "A. carotis", "Rippen 3–7"]) assert.deepEqual(reste(gut), [], gut);
});

test("Quellenangabe: Seiten heißen nach Anbieter und Titel, Zusätze bleiben stehen", () => {
  const text = (q) => quellenAngabe(q).map((t) => t.text).join("");
  assert.deepEqual(quellenAngabe("https://de.wikipedia.org/wiki/H%C3%BCftgelenk"), [{ text: "Wikipedia: Hüftgelenk", url: "https://de.wikipedia.org/wiki/H%C3%BCftgelenk" }]);
  assert.equal(text("https://www.amboss.com/de/wissen/x (nur Suchauszug gelesen)"), "AMBOSS (nur Suchauszug gelesen)");
  assert.equal(text("M. iliacus: https://flexikon.doccheck.com/de/Musculus_iliacus https://de.wikipedia.org/wiki/Musculus_iliacus"), "M. iliacus: DocCheck, Wikipedia");
  assert.deepEqual(quellenAngabe("Zusammenfassung, Abschnitt 4"), [{ text: "Zusammenfassung, Abschnitt 4", url: null }]);
  assert.equal(quellenAngabe("https://de.wikipedia.org/wiki/100%_x")[0].text, "Wikipedia: 100% x");
  assert.deepEqual(quellenAngabe("javascript:alert(1)"), [{ text: "javascript:alert(1)", url: null }]);
});

test("Bewegungen: jede nennt ihre Zusammenfassungs-Stelle und Seiten zu den Hauptmuskeln", async () => {
  for (const b of (await lies("bewegungen")).bewegungen) {
    assert.match(b.quellen[0], /^Muskeln: Zusammenfassung, Abschnitt (?:3|3b|4)\b/, b.id);
    assert.ok(b.quellen.some((q) => /^Mm?\. [^:]+: https:\/\//.test(q)), b.id);
    assert.equal(new Set(b.quellen).size, b.quellen.length, `${b.id}: Quelle doppelt`);
  }
});
