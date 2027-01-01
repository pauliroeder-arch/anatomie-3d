// Lernauswahl in „Üben“ („Ich lerne: Hüfte & Becken“): bleibt gespeichert und gilt für Quiz, Übungen, Prüfung und Fälle.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, quizBereit, raten } from "./hilfen.mjs";
import { tagVon } from "../app/js/leitner.js";
import { schluessel as KEY } from "../app/js/pruefen.js";
import { themenVon } from "../app/js/lernauswahl.js";
import { vorrat } from "../app/js/quiz.js";

let browser;
let server;
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

const STRUKTUREN = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const NACH_ID = new Map(STRUKTUREN.map((s) => [s.id, s]));
const FEST = new Date(2026, 11, 15, 12, 0).getTime();
const HEUTE = tagVon(FEST);
const karten = (liste) => Object.fromEntries(liste.map(([s, fach, faellig]) => [KEY(s), { fach, faellig, z: FEST - 86_400_000 }]));

/** App mit echtem Stoff; `dokument` ist der gespeicherte Lernstand, sonst merkt sich der Browser alles selbst. */
async function oeffne(t, { dokument, breite, hoehe }) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, antwortart: "frei", kontext: { hasTouch: true, reducedMotion: "reduce" },
    vorher: (seite) => seite.addInitScript(({ dokument, jetzt }) => {
      Date.now = () => jetzt;
      if (!dokument) return;
      const db = { doc: () => ({ get: async () => ({ exists: true, data: () => dokument }), set: async () => {} }) };
      window.claude = { use: async (name) => (name === "db" ? db : name === "user" ? { id: async () => "u1" } : null) };
    }, { dokument, jetzt: FEST }),
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await quizBereit(g.seite);
  return g;
}
const sauber = ({ konsolenfehler }) => assert.deepEqual(konsolenfehler, []);
const oeffneBlatt = async (seite) => {
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute.da").waitFor();
};
const warteFrage = (seite) => seite.locator("#karte input").first().waitFor({ state: "visible" });
const stand = (seite) => seite.locator("#quiz-stand").textContent();
async function antworte(seite) {
  const id = await seite.evaluate(() => window.__atlas.quiz.aktuelleId());
  await seite.getByRole("button", { name: "Weiß ich nicht" }).click();
  await seite.getByRole("button", { name: "Weiter" }).click();
  return id;
}

/** Themen antippen und die Auswahl speichern (das Blatt „Üben“ ist offen). */
async function waehleThemen(seite, ...ids) {
  await seite.locator("#heute-auswahl > summary").click();
  for (const id of ids) await seite.locator(`[data-fokus="auswahl-${id}"]`).click();
  await seite.locator('[data-fokus="auswahl-sichern"]').click();
}
const auswahlZeile = (seite) => seite.locator("#heute-auswahl .auswahl-text strong").textContent();
const THEMA = (id) => themenVon(NACH_ID.get(id), NACH_ID);

test("Lernauswahl: „Hüfte“ bleibt nach dem Neuladen gekennzeichnet; Kapitel, Quiz und Übungen fragen nur die Hüfte, bis sie aufgehoben wird", { timeout: 200_000 }, async (t) => {
  const g = await oeffne(t, { breite: 393, hoehe: 852 });
  const { seite } = g;
  const bereit = () => seite.waitForFunction(() => window.__atlas.tasten?.liste().length && window.__atlas.bewegung?.liste().length);
  await bereit();
  await oeffneBlatt(seite);
  assert.equal(await auswahlZeile(seite), "alles");
  await seite.locator("#heute-auswahl > summary").click();
  assert.ok(await seite.locator('[data-fokus="auswahl-sichern"]').isDisabled(), "ohne Änderung nichts zu speichern");
  await seite.locator('[data-fokus="auswahl-huefte"]').click();
  assert.equal(await auswahlZeile(seite), "alles", "erst Speichern ändert etwas");
  await seite.locator('[data-fokus="auswahl-sichern"]').click();
  assert.equal(await auswahlZeile(seite), "Hüfte & Becken");
  await seite.locator('#heute [data-fokus="seite-stand"]').click();
  const kapitel = await seite.locator("#heute-inhalt [data-kapitel]").evaluateAll((b) => b.map((x) => x.dataset.kapitel));
  assert.deepEqual(kapitel.sort(), ["baender|Hüfte", "baender|ISG", "knochen|Becken", "knochen|Femur", "muskeln|Adduktoren", "muskeln|Hüft- und Gesäßmuskeln", "nerven|Plexus lumbalis", "nerven|Plexus sacralis"]);

  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await quizBereit(seite);
  await seite.evaluate(() => window.__atlas.startseite?.schliesse?.());
  await bereit();
  await oeffneBlatt(seite);
  assert.equal(await auswahlZeile(seite), "Hüfte & Becken", "nach dem Neuladen");
  await seite.locator("#heute-neu").click();
  await warteFrage(seite);
  assert.match(await stand(seite), /^Auswahl: Hüfte & Becken/);
  for (let i = 0; i < 4; i++) assert.ok(THEMA(await antworte(seite)).includes("huefte"));
  await seite.locator("#quiz-ende").click();
  await seite.locator("#heute.da").waitFor();

  for (const [name, id] of [["ansaetze", () => window.__atlas.ansatzuebung.frage()?.struktur.id], ["seiten", () => window.__atlas.seitenuebung.frage()?.eintrag.rechts], ["werbinich", () => window.__atlas.werbinich.aktuell()?.struktur.id]]) {
    await seite.evaluate((n) => window.__atlas.heute.uebe(n), name);
    const gefragt = await (await seite.waitForFunction(id)).jsonValue();
    assert.ok(THEMA(gefragt).includes("huefte"), `${name}: ${gefragt}`);
  }
  await seite.evaluate(() => window.__atlas.werbinich.beende());

  await seite.locator("#heute.da").waitFor(); // die Übung kam aus dem Blatt und führt dorthin zurück
  await seite.locator("#heute-auswahl > summary").click();
  await seite.locator('[data-fokus="auswahl-alles"]').click();
  assert.equal(await auswahlZeile(seite), "alles");
  await seite.locator('#heute [data-fokus="seite-stand"]').click();
  assert.ok((await seite.locator("#heute-inhalt [data-kapitel]").count()) > 30);
  sauber(g);
});

test("Lernauswahl: Fälliges außerhalb ruht und wird genannt; „Was davon?“ grenzt weiter ein; die Abfrage richtet sich danach", { timeout: 120_000 }, async (t) => {
  const FERN = ["os-lunatum-r", "os-hamatum-r"].map((id) => NACH_ID.get(id));
  const nah = NACH_ID.get("os-coxae-r");
  const g = await oeffne(t, { breite: 393, hoehe: 852, dokument: { version: 1, geschafft: [], karten: karten([[nah, 2, HEUTE], ...FERN.map((s) => [s, 2, HEUTE])]) } });
  const { seite } = g;
  await oeffneBlatt(seite);
  assert.match(await seite.locator(".heute-haupt").textContent(), /^3 Fragen wiederholen$/);
  await waehleThemen(seite, "huefte", "muskeln");
  assert.equal(await auswahlZeile(seite), "Hüfte & Becken: nur Muskeln");
  assert.equal(await seite.locator("#heute-auswahl .heute-sub").textContent(), "3 Fällige außerhalb ruhen");
  await seite.locator("#heute-auswahl > summary").click();
  await seite.locator('[data-fokus="auswahl-muskeln"]').click();
  await seite.locator('[data-fokus="auswahl-sichern"]').click();
  assert.equal(await seite.locator("#heute-auswahl .heute-sub").textContent(), "2 Fällige außerhalb ruhen");
  assert.match(await seite.locator(".heute-haupt").textContent(), /^(1|Eine) Frage wiederholen$/);
  await seite.locator(".heute-haupt").click();
  await warteFrage(seite);
  assert.match(await stand(seite), /^Auswahl: Hüfte & Becken · Frage 1 von 1 /);
  assert.equal(await seite.evaluate(() => window.__atlas.quiz.aktuelleId()).then((id) => KEY(NACH_ID.get(id))), KEY(nah));
  await seite.evaluate(() => window.__atlas.quiz.beende());
  await seite.evaluate(() => void window.__atlas.heute.startRunde({}));
  await warteFrage(seite);
  const zahl = vorrat(STRUKTUREN.filter((s) => THEMA(s.id).includes("huefte")), { knochen: true, baender: true, muskeln: true, nerven: true });
  assert.match(await stand(seite), new RegExp(`^Auswahl: Hüfte & Becken.* 0 von ${zahl.length} geschafft$`));
  sauber(g);
});

test("Lernauswahl in Prüfung und Fällen: „Meine Auswahl“ ist vorgewählt, „Querbeet“ und „Alle“ bleiben einen Tipp entfernt", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { breite: 320, hoehe: 568 });
  const { seite } = g;
  await seite.waitForFunction(() => window.__atlas.faelle?.liste().length);
  await oeffneBlatt(seite);
  await waehleThemen(seite, "schulter");
  await seite.locator(".pruefung-zeile").click();
  const thema = (id) => seite.locator(`[data-thema="${id}"]`);
  assert.equal(await thema("auswahl").getAttribute("aria-pressed"), "true");
  await thema("querbeet").click();
  await seite.evaluate(() => { window.__atlas.pruefung.schliesse(); window.__atlas.pruefung.oeffne(); });
  assert.equal(await thema("querbeet").getAttribute("aria-pressed"), "true", "bewusst weggelassen bleibt weggelassen");
  await seite.evaluate(() => { window.__atlas.pruefung.schliesse(); window.__atlas.faelle.oeffne(); });
  assert.equal(await seite.locator('[data-region="meine"]').getAttribute("aria-pressed"), "true");
  const meine = await seite.locator('#faelle [role="status"]').textContent();
  await seite.locator('[data-region=""]').click();
  assert.notEqual(await seite.locator('#faelle [role="status"]').textContent(), meine);
  sauber(g);
});

test("Alles auf einen Blick (393×852); ohne Stoff in der Auswahl sagt die Zeile das und fragt trotzdem", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { breite: 393, hoehe: 852 });
  const { seite } = g;
  await seite.waitForFunction(() => window.__atlas.tasten?.liste().length && window.__atlas.bewegung?.liste().length && window.__atlas.faelle?.liste().length);
  await oeffneBlatt(seite);
  const kacheln = await seite.evaluate(() => {
    const unten = document.getElementById("heute-inhalt").getBoundingClientRect().bottom;
    return [...document.querySelectorAll(".heute-artenblock")].map((a) => [a.getAttribute("aria-label"), [...a.querySelectorAll(".heute-art")].map((k) => k.dataset.fokus + (k.getBoundingClientRect().bottom > unten + 1 ? " (verdeckt)" : ""))]);
  });
  assert.deepEqual(kacheln, [["Für die Prüfung", ["pruefung", "faelle", "hoeren"]], ["Mehr", ["seite-modell", "seite-spiele", "seite-stand"]]]);
  await waehleThemen(seite, "kopf");
  await seite.locator('#heute [data-fokus="seite-spiele"]').click();
  const seiten = seite.locator('.heute-art[data-fokus="seiten"]');
  assert.match(await seiten.textContent(), /Nicht in deiner Auswahl/);
  await seiten.click();
  await seite.waitForFunction(() => window.__atlas.seitenuebung.frage());
  sauber(g);
});
