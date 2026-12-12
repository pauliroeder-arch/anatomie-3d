// Quiz: Schalter und freies Üben (Antippen → Frage mit Textfeldern → Auflösen → Wertung).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";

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

async function oeffne(t, optionen) {
  const geoeffnet = await oeffneApp(browser, server.url, { kontext: { reducedMotion: "reduce" }, ...optionen });
  t.after(() => geoeffnet.kontext.close());
  await geoeffnet.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return geoeffnet;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};
const quizAn = (seite) => seite.locator("#quiz-an").check();
const tippe = (seite, id) => seite.evaluate((id) => window.__atlas.quiz.tipp(id), id);
const position = (seite, id) => seite.evaluate((id) => window.__atlas.bildschirmPosition(id), id);
const muskelnAn = (seite) => seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
const ergebnis = (seite, feld) => seite.locator(`#karte .quiz-ergebnis[data-feld="${feld}"]`);

/** Aller Text und alle Attributwerte (auch verborgener Elemente und eingetippter Werte) in Spalte und Bühne. */
const alleTexte = (seite) =>
  seite.evaluate(() => {
    const teile = [];
    for (const id of ["spalte", "buehne"]) {
      const wurzel = document.getElementById(id);
      teile.push(wurzel.textContent);
      for (const knoten of [wurzel, ...wurzel.querySelectorAll("*")]) {
        for (const attribut of knoten.attributes) teile.push(attribut.value);
        if ("value" in knoten && typeof knoten.value === "string") teile.push(knoten.value);
      }
    }
    return teile.join("\n");
  });

test("Schalter blendet Suche aus und leert sie", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await seite.locator("#suche").fill("Troch");
  await seite.locator("#vorschlaege").waitFor({ state: "visible" });
  await quizAn(seite);
  assert.equal(await seite.locator("#suchform").isHidden(), true);
  assert.equal(await seite.locator("#vorschlaege").isHidden(), true);
  assert.equal(await seite.locator("#vorschlaege").evaluate((liste) => liste.children.length), 0);
  assert.equal(await seite.locator("#suche").inputValue(), "");
  assert.equal(await seite.locator("#quizleiste").isVisible(), true);
  assert.equal(await seite.locator("#quiz-stand").innerText(), "Tippe eine Struktur an.");
  // Start, Ende, Hinweis und Zurücksetzen gehören zu Task 8: sie sind da, aber verborgen.
  for (const id of ["quiz-start", "quiz-ende", "quiz-hinweis", "quiz-zuruecksetzen"]) {
    assert.equal(await seite.locator(`#${id}`).isHidden(), true, `#${id} sichtbar`);
  }
  sauber(geoeffnet);
});

test("Klick auf Femur fragt nur den Namen; vorher steht der Name nirgends", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await quizAn(seite);
  const p = await position(seite, "femur-r");
  await seite.mouse.click(p.x, p.y);
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.doesNotMatch(await alleTexte(seite), /femur|oberschenkelknochen/i);
  assert.equal(await seite.locator("#karte input").count(), 1);
  assert.deepEqual(await seite.locator("#karte label").allInnerTexts(), ["Name"]);
  assert.equal(await seite.evaluate(() => document.activeElement.id), "quiz-feld-name", "Fokus nicht im ersten Feld");
  await seite.locator("#quiz-feld-name").fill("femur");
  await seite.keyboard.press("Enter");
  assert.equal(await ergebnis(seite, "name").getAttribute("data-richtig"), "ja");
  await seite.getByRole("button", { name: "Karte zeigen" }).click();
  assert.equal(await seite.locator("#karte h2").innerText(), "Femur");
  assert.equal(await seite.locator("#karte input").count(), 0);
  sauber(geoeffnet);
});

test("Knochenpunkt: kein Schild bis zum Auflösen, Muskeln automatisch", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  const schild = seite.locator(".schild");
  // Erst normal wählen: Schild und Name stehen da. Danach muss das Quiz den alten Namen wirklich leeren.
  await seite.evaluate(() => window.__atlas.waehle("tuberositas-tibiae"));
  await schild.waitFor({ state: "visible", timeout: 2000 });
  assert.match(await alleTexte(seite), /Tuberositas tibiae/);
  await quizAn(seite);
  await tippe(seite, "tuberositas-tibiae");
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.equal(await schild.isVisible(), false, "Schild sichtbar");
  assert.doesNotMatch(await alleTexte(seite), /Tuberositas tibiae/i, "Name steht noch irgendwo");
  assert.deepEqual(await seite.locator("#karte label").allInnerTexts(), ["Name", "Ansatz von"]);
  await seite.locator("#quiz-feld-name").fill("Tuberositas tibiae");
  await seite.locator("#quiz-feld-A").fill("Quadriceps");
  await seite.keyboard.press("Enter");
  assert.equal(await ergebnis(seite, "name").getAttribute("data-richtig"), "ja");
  assert.equal(await ergebnis(seite, "A").getAttribute("data-richtig"), "ja");
  await schild.waitFor({ state: "visible", timeout: 2000 });
  assert.match(await schild.innerText(), /Tuberositas tibiae/);
  sauber(geoeffnet);
});

test("Muskel: U und A selbst, Innervation automatisch, Umkehr", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await muskelnAn(seite);
  await quizAn(seite);
  await tippe(seite, "gluteus-medius-r");
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.equal(await seite.locator("#karte input").count(), 4);
  assert.deepEqual(await seite.locator("#karte label").allInnerTexts(), ["Name", "Ursprung", "Ansatz", "Innervation"]);
  assert.doesNotMatch(await alleTexte(seite), /gluteus medius/i);
  await seite.locator("#quiz-feld-name").fill("Gluteus medius");
  await seite.locator("#quiz-feld-U").fill("Facies glutea");
  await seite.locator("#quiz-feld-I").fill("N. gluteus superior");
  await seite.getByRole("button", { name: "Auflösen" }).click();
  assert.equal(await ergebnis(seite, "name").getAttribute("data-richtig"), "ja");
  assert.equal(await ergebnis(seite, "U").getAttribute("data-richtig"), "offen");
  assert.equal(await ergebnis(seite, "A").getAttribute("data-richtig"), "nein");
  assert.equal(await ergebnis(seite, "I").getAttribute("data-richtig"), "ja");
  assert.deepEqual(await ergebnis(seite, "U").getByRole("button").allInnerTexts(), ["✓ richtig", "✗ falsch"]);
  assert.equal(await seite.locator("#karte .quiz-gesamt").innerText(), "Selbst bewerten");
  await ergebnis(seite, "U").getByRole("button", { name: "✓ richtig" }).click();
  assert.equal(await ergebnis(seite, "U").getAttribute("data-richtig"), "ja");
  assert.equal(await seite.locator("#karte .quiz-gesamt").innerText(), "Noch nicht ganz");
  await ergebnis(seite, "A").getByRole("button", { name: "doch richtig" }).click();
  assert.equal(await ergebnis(seite, "A").getAttribute("data-richtig"), "ja");
  assert.equal(await seite.locator("#karte .quiz-gesamt").innerText(), "Richtig");
  // Auch die automatische Wertung ist umkehrbar.
  await ergebnis(seite, "I").getByRole("button", { name: "doch falsch" }).click();
  assert.equal(await ergebnis(seite, "I").getAttribute("data-richtig"), "nein");
  assert.equal(await seite.locator("#karte .quiz-gesamt").innerText(), "Noch nicht ganz");
  sauber(geoeffnet);
});

test("Felder: Attribute für iOS, Enter springt weiter", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await muskelnAn(seite);
  await quizAn(seite);
  await tippe(seite, "gluteus-medius-r");
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  const felder = await seite.locator("#karte input").evaluateAll((eingaben) =>
    eingaben.map((e) => ({
      id: e.id,
      art: e.type,
      autocorrect: e.getAttribute("autocorrect"),
      autocapitalize: e.getAttribute("autocapitalize"),
      spellcheck: e.getAttribute("spellcheck"),
      autocomplete: e.getAttribute("autocomplete"),
      enterkeyhint: e.enterKeyHint,
    })),
  );
  assert.equal(felder.length, 4);
  for (const feld of felder) {
    assert.deepEqual(
      { ...feld, id: undefined, enterkeyhint: undefined },
      { id: undefined, art: "text", autocorrect: "off", autocapitalize: "off", spellcheck: "false", autocomplete: "off", enterkeyhint: undefined },
      feld.id,
    );
  }
  assert.deepEqual(felder.map((f) => f.enterkeyhint), ["next", "next", "next", "done"]);
  await seite.locator("#quiz-feld-name").focus();
  await seite.keyboard.press("Enter");
  assert.equal(await seite.evaluate(() => document.activeElement.id), "quiz-feld-U");
  // „Weiß ich nicht“ löst mit leeren Antworten auf.
  await seite.getByRole("button", { name: "Weiß ich nicht" }).click();
  assert.equal(await ergebnis(seite, "name").getAttribute("data-richtig"), "nein");
  sauber(geoeffnet);
});

test("Knorpel antippen: normale Karte mit Hinweis", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  const knorpel = daten.strukturen.find((s) => s.typ === "knorpel");
  await quizAn(seite);
  await tippe(seite, knorpel.id);
  await seite.locator("#karte h2").waitFor({ state: "visible" });
  assert.equal(await seite.locator("#karte h2").innerText(), knorpel.latein);
  assert.match(await seite.locator("#karte .karte-hinweis").innerText(), /Knorpel wird nicht abgefragt\./);
  assert.equal(await seite.locator("#karte input").count(), 0);
  sauber(geoeffnet);
});

test("Quiz aus: Suche zurück, Klick öffnet die Infokarte", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await quizAn(seite);
  await tippe(seite, "femur-r");
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  await seite.locator("#quiz-an").uncheck();
  assert.equal(await seite.locator("#suchform").isVisible(), true);
  assert.equal(await seite.locator("#quizleiste").isHidden(), true);
  assert.equal(await seite.locator("#karte").isHidden(), true);
  assert.equal(await seite.evaluate(() => window.__atlas.quiz.an()), false);
  const p = await position(seite, "femur-r");
  await seite.mouse.click(p.x, p.y);
  await seite.locator("#karte h2").waitFor({ state: "visible" });
  assert.equal(await seite.locator("#karte h2").innerText(), "Femur");
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "femur-r");
  sauber(geoeffnet);
});

test("Escape schließt die Frage im freien Üben", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await quizAn(seite);
  await tippe(seite, "femur-r");
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.equal(await seite.evaluate(() => window.__atlas.quiz.aktuelleId()), "femur-r");
  await seite.keyboard.press("Escape");
  assert.equal(await seite.locator("#karte").isHidden(), true);
  assert.equal(await seite.evaluate(() => window.__atlas.quiz.aktuelleId()), null);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
  sauber(geoeffnet);
});

test("Handy: aktives Feld im sichtbaren Bereich", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t, { breite: 390, hoehe: 844, kontext: { hasTouch: true, reducedMotion: "reduce" } });
  const { seite } = geoeffnet;
  await muskelnAn(seite);
  await quizAn(seite);
  await tippe(seite, "gluteus-medius-r");
  await seite.locator("#quiz-feld-I").focus();
  await seite.evaluate(() => new Promise((weiter) => requestAnimationFrame(() => requestAnimationFrame(weiter))));
  const lage = await seite.evaluate(() => {
    const feld = document.getElementById("quiz-feld-I").getBoundingClientRect();
    const karte = document.getElementById("karte").getBoundingClientRect();
    return { feld, karte, fenster: { breite: innerWidth, hoehe: innerHeight } };
  });
  const innen = (a, b) => a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5 && a.left >= b.left - 0.5 && a.right <= b.right + 0.5;
  assert.ok(innen(lage.feld, lage.karte), `Feld ${JSON.stringify(lage.feld)} liegt nicht in der Karte ${JSON.stringify(lage.karte)}`);
  assert.ok(
    innen(lage.feld, { top: 0, bottom: lage.fenster.hoehe, left: 0, right: lage.fenster.breite }),
    "Feld liegt außerhalb des Fensters",
  );
  sauber(geoeffnet);
});
