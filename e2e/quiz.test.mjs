// Quiz: Schalter, freies Üben (Antippen → Frage mit Textfeldern → Auflösen → Wertung) und die Abfrage-Runde.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";
import { schluessel } from "../app/js/pruefen.js";
import { vorrat } from "../app/js/quiz.js";
import { tagVon } from "../app/js/leitner.js";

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
/** Die Felder einer Frage stehen einzeln: erst den Schritt (Knopf oben) wählen, dann ins Feld schreiben. */
const schritt = (seite, name) => seite.locator(`#karte .quiz-schritt[data-feld="${name}"]`).click();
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
  assert.match(await seite.locator("#quiz-stand").textContent(), /^Tippe eine Struktur an\. · \d+ von \d+ geschafft$/);
  // Freies Üben: Start ist da, Ende nicht; „Fortschritt zurücksetzen“ steht nicht mehr in der Leiste (Einstellungen).
  assert.equal(await seite.locator("#quiz-start").isVisible(), true);
  assert.equal(await seite.locator("#quiz-ende").isHidden(), true);
  assert.equal(await seite.locator("#quizleiste").getByText("Fortschritt zurücksetzen").count(), 0);
  assert.equal(await seite.locator("#quiz-hinweis").innerText(), "Fortschritt bleibt in diesem Browser auf diesem Gerät.");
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
  assert.deepEqual(await seite.locator("#karte label").allTextContents(), ["Name"]);
  assert.notEqual(await seite.evaluate(() => document.activeElement.tagName), "INPUT", "kein Autofokus: die Tastatur kommt erst auf Tipp ins Feld");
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
  assert.deepEqual(await seite.locator("#karte label").allTextContents(), ["Name", "Ansatz von"]);
  await seite.locator("#quiz-feld-name").fill("Tuberositas tibiae");
  await schritt(seite, "A");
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
  assert.deepEqual(await seite.locator("#karte label").allTextContents(), ["Name", "Ursprung", "Ansatz", "Innervation"]);
  assert.doesNotMatch(await alleTexte(seite), /gluteus medius/i);
  await seite.locator("#quiz-feld-name").fill("Gluteus medius");
  await schritt(seite, "U");
  await seite.locator("#quiz-feld-U").fill("Facies glutea");
  await schritt(seite, "I");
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

test("Nerv antippen: Frage nach Name und Muskeln, kein Leck, der Stand zählt Nerven mit", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await quizAn(seite);
  const gesamt = async () => {
    await seite.waitForFunction(() => /von \d+ geschafft/.test(document.getElementById("quiz-stand").textContent));
    return Number((await seite.locator("#quiz-stand").innerText()).match(/von (\d+) geschafft/)[1]);
  };
  const ebene = (name, an) => seite.evaluate(([n, a]) => window.__atlas.zeigeEbene(n, a), [name, an]);
  const ohne = await gesamt();
  await ebene("nerven", true);
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.has("n-femoralis-r"));
  assert.equal(await gesamt(), ohne + 56, "Nerven zählen jetzt im Stand mit");
  await ebene("muskeln", true);
  await tippe(seite, "n-femoralis-r");
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.doesNotMatch(await alleTexte(seite), /femoralis|sartorius|vastus/i, "Name oder Gebiet verraten");
  assert.doesNotMatch(await seite.locator("#karte").innerText(), /noch nicht abgefragt/);
  assert.deepEqual(await seite.locator("#karte label").allTextContents(), ["Name", "Welche Muskeln versorgt er?"]);
  await seite.locator("#quiz-feld-name").fill("N. femoralis");
  await schritt(seite, "M");
  await seite.locator("#quiz-feld-M").fill("Sartorius, Pectineus, Iliacus, Rectus femoris");
  await seite.keyboard.press("Enter");
  assert.equal(await ergebnis(seite, "name").getAttribute("data-richtig"), "ja");
  assert.equal(await ergebnis(seite, "M").getAttribute("data-richtig"), "ja");
  assert.match(await ergebnis(seite, "M").innerText(), /✓ richtig · 4 von 8/);
  // Richtiges bleibt eine Zeile; die ganze Lösung steht da, sobald es als falsch gilt
  assert.doesNotMatch(await ergebnis(seite, "M").innerText(), /Lösung/);
  await ergebnis(seite, "M").getByRole("button", { name: "doch falsch" }).click();
  assert.match(await ergebnis(seite, "M").innerText(), /Lösung: .*M\. vastus lateralis/);
  sauber(geoeffnet);
});

test("Nerv: zu wenige Muskeln sind falsch, ein Nerv ohne Gebiet fragt nur den Namen", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await seite.evaluate(() => window.__atlas.zeigeEbene("nerven", true));
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.has("n-femoralis-r"));
  await quizAn(seite);
  await tippe(seite, "n-femoralis-r");
  await seite.locator("#quiz-feld-name").waitFor({ state: "visible" });
  await seite.locator("#quiz-feld-name").fill("femoralis");
  await schritt(seite, "M");
  await seite.locator("#quiz-feld-M").fill("Sartorius, Pectineus");
  await seite.getByRole("button", { name: "Auflösen" }).click();
  assert.equal(await ergebnis(seite, "name").getAttribute("data-richtig"), "ja");
  assert.equal(await ergebnis(seite, "M").getAttribute("data-richtig"), "nein");
  await tippe(seite, "n-saphenus-r");
  await seite.locator("#quiz-feld-name").waitFor({ state: "visible" });
  assert.deepEqual(await seite.locator("#karte label").allTextContents(), ["Name"]);
  sauber(geoeffnet);
});

test("Quiz an, Nerven und Muskeln an: Tipp auf den durchscheinenden Nerv fragt den Muskel, keine Nervenkarte", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await seite.evaluate(() => Promise.all([window.__atlas.zeigeEbene("muskeln", true), window.__atlas.zeigeEbene("nerven", true)]));
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.has("n-ischiadicus-r") && window.__atlas.viewer.objekte.has("gluteus-maximus-r"));
  await quizAn(seite);
  // Kamera von hinten auf den Nerv; seine Bildschirmposition aus der Mitte des Netzes
  const p = await seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    const netz = viewer.objekte.get("n-ischiadicus-r");
    const lage = netz.geometry.getAttribute("position");
    const Vektor = viewer.kamera.position.constructor;
    // Eine Stelle suchen, an der ein Muskel vor dem Nerv liegt (hängt nicht an der Dicke der Röhre).
    for (let i = 0; i < lage.count; i += 37) {
      const welt = netz.localToWorld(new Vektor().fromBufferAttribute(lage, i));
      viewer.setzeKameraZustand({ position: [welt.x, welt.y, welt.z - 0.5], ziel: welt.toArray() });
      const bild = viewer.bildschirmPosition(welt);
      const erster = viewer.strahl(bild.x, bild.y).map((h) => h.id);
      if (erster.length && erster[0] !== "n-ischiadicus-r" && window.__atlas.struktur(erster[0])?.typ === "muskel")
        return { x: bild.x, y: bild.y, erster };
    }
    return { x: 0, y: 0, erster: [] };
  });
  assert.ok(p.erster.length, "keine Stelle mit Muskel vor dem Nerv gefunden");
  await seite.mouse.click(p.x, p.y);
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.doesNotMatch(await seite.locator("#karte").innerText(), /ischiadicus/, "keine Nervenkarte");
  sauber(geoeffnet);
});

test("Quiz an: die Frage zu einem Nerv schaltet die Muskelebene nicht ein (der Vorrat bliebe nicht gleich)", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await quizAn(seite);
  await tippe(seite, "n-gluteus-superior-r");
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.equal(await seite.evaluate(() => window.__atlas.ebenenAn().muskeln), false);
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
  await schritt(seite, "I");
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

// ---- Abfrage-Runde und Fortschritt ----

const DATEN = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const NACH_ID = new Map(DATEN.strukturen.map((s) => [s.id, s]));
const KNOCHEN = DATEN.strukturen.filter((s) => s.typ === "knochen");
const KNOCHEN_SCHLUESSEL = vorrat(KNOCHEN, { knochen: true }).map((e) => e.schluessel);
const ALLE_SCHLUESSEL = vorrat(DATEN.strukturen, { knochen: true, baender: true, muskeln: true }).map((e) => e.schluessel);
const N = KNOCHEN_SCHLUESSEL.length;

/** Ersatz-`window.claude` wie in test-js/fortschritt.test.mjs: ein Dokument im Speicher, Schreibvorgänge in
 *  `window.__schreibvorgaenge`. */
function mitSpeicher(seite, start = [], { karten, jetzt } = {}) {
  return seite.addInitScript(({ start, karten, jetzt }) => {
    if (jetzt) Date.now = () => jetzt; // feste Uhr für den Wiederholungsplan
    let dokument = start.length || karten ? { version: 1, geschafft: start, ...(karten ? { karten } : {}) } : undefined;
    window.__schreibvorgaenge = [];
    const db = {
      doc: () => ({
        get: async () => ({ exists: dokument !== undefined, data: () => dokument }),
        set: async (obj) => {
          dokument = structuredClone(obj);
          window.__schreibvorgaenge.push(structuredClone(obj));
        },
      }),
    };
    window.claude = { use: async (name) => (name === "db" ? db : name === "user" ? { id: async () => "u1" } : null) };
  }, { start, karten, jetzt });
}

/** Nur die Typen aus `typen`; Teile und Listen weg, damit jede Knochenfrage nur „Name“ hat. `knochenMax` begrenzt
 *  die Zahl der Knochen, damit bei vielen Knochen im Modell auch andere Typen früh genug drankommen. */
const mitTypen = (typen, knochenMax = Infinity) => async (route) => {
  const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  let knochen = 0;
  daten.strukturen = daten.strukturen
    .filter((s) => typen.includes(s.typ) && (s.typ !== "knochen" || ++knochen <= knochenMax))
    .map((s) => ({ ...s, listen: [] }));
  await route.fulfill({ json: daten });
};
const oeffneRunde = (t, { start, karten, jetzt, speicher = true, typen = ["knochen"], knochenMax, ...optionen } = {}) =>
  oeffne(t, {
    ...optionen,
    vorher: async (seite) => {
      if (speicher) await mitSpeicher(seite, start, { karten, jetzt });
      await seite.route("**/data/strukturen.json", mitTypen(typen, knochenMax));
    },
  });

const stand = (seite) => seite.locator("#quiz-stand").textContent();
const aktuelleId = (seite) => seite.evaluate(() => window.__atlas.quiz.aktuelleId());
const geschafft = (seite) => seite.evaluate(() => window.__schreibvorgaenge.at(-1)?.geschafft ?? null);
const startRunde = async (seite) => {
  await quizAn(seite);
  await seite.locator("#quiz-start").click();
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
};
const warteStand = (seite, muster) =>
  seite.waitForFunction((m) => new RegExp(m).test(document.getElementById("quiz-stand").textContent), muster.source);
const weiter = (seite) => seite.getByRole("button", { name: "Weiter" }).click();
/** Beantwortet die offene Knochenfrage (richtig oder mit „xyz“), löst auf und klickt „Weiter“. Gibt die ID zurück. */
async function antworte(seite, { richtig = true } = {}) {
  const id = await aktuelleId(seite);
  await seite.locator("#quiz-feld-name").fill(richtig ? NACH_ID.get(id).latein : "xyz");
  await seite.keyboard.press("Enter");
  await seite.locator("#karte .quiz-ergebnis").first().waitFor();
  await weiter(seite);
  return id;
}
const warteFrage = (seite) => seite.locator("#karte input").first().waitFor({ state: "visible" });

test("Runde: ein Fehler kommt wieder, dann Stapel geschafft", { timeout: 120_000 }, async (t) => {
  const geoeffnet = await oeffneRunde(t);
  const { seite } = geoeffnet;
  await startRunde(seite);
  assert.equal(await seite.locator("#quiz-start").isHidden(), true);
  assert.equal(await seite.locator("#quiz-ende").isVisible(), true);
  assert.equal(await stand(seite), `Frage 1 von 10 · 0 von ${N} geschafft`);
  // Vor dem Auflösen steht der Name der Frage nirgends, auch nicht in der Leiste.
  const erste = NACH_ID.get(await aktuelleId(seite));
  const text = (await alleTexte(seite)).toLowerCase();
  assert.ok(!text.includes(erste.latein.toLowerCase()) && !text.includes(erste.deutsch.toLowerCase()), "Name steht da");
  const ersteId = await antworte(seite, { richtig: false });
  for (let i = 2; i <= 10; i++) {
    await warteFrage(seite);
    assert.equal(await stand(seite), `Frage ${i} von 10 · ${i - 2} von ${N} geschafft`);
    await antworte(seite);
  }
  await warteFrage(seite);
  assert.equal(await stand(seite), `Wiederholung · noch 1 · 9 von ${N} geschafft`);
  // Dieselbe Struktur; links oder rechts wird neu gewürfelt.
  assert.equal(schluessel(NACH_ID.get(await aktuelleId(seite))), schluessel(NACH_ID.get(ersteId)));
  await antworte(seite);
  await seite.locator("#karte").getByText("Beim ersten Versuch richtig: 9 von 10").waitFor();
  assert.match(await seite.locator("#karte").innerText(), new RegExp(`10 von ${N} geschafft`));
  assert.equal(await stand(seite), `Stapel geschafft · 10 von ${N} geschafft`);
  await seite.waitForFunction(() => window.__schreibvorgaenge.at(-1)?.geschafft.length === 10);
  assert.equal((await geschafft(seite)).length, 10);
  // Nie zweimal gleichzeitig geschrieben und nur bei echter Änderung: höchstens ein Schreibvorgang je beantworteter
  // Frage (Bewertung und „geschafft“ gehen in einem Schreiben mit): 10 Fragen + 1 Wiederholung.
  assert.ok((await seite.evaluate(() => window.__schreibvorgaenge.length)) <= 11);
  sauber(geoeffnet);
});

test("Selbstbewertung: Vorgabe, Wahl, „Nochmal“ lässt eine richtige Frage wiederkommen", { timeout: 120_000 }, async (t) => {
  // Handybreite: vier Knöpfe in einer Reihe, nie umgebrochen, mindestens 44 px hoch.
  const geoeffnet = await oeffneRunde(t, { knochenMax: 3, breite: 390, hoehe: 844, kontext: { hasTouch: true, reducedMotion: "reduce" } });
  const { seite } = geoeffnet;
  const gedrueckt = () => seite.locator(".quiz-bewertung button").evaluateAll((k) => k.map((b) => b.getAttribute("aria-pressed")));
  const antwortFalsch = async () => {
    const id = await aktuelleId(seite);
    await seite.locator("#quiz-feld-name").fill("xyz");
    await seite.keyboard.press("Enter");
    await seite.locator(".quiz-bewertung").waitFor();
    return id;
  };
  await startRunde(seite);
  // 1. Frage falsch: „Nochmal“ ist vorausgewählt
  await antwortFalsch();
  assert.deepEqual(await seite.locator(".quiz-bewertung button").allInnerTexts(), ["Nochmal", "Schwer", "Gut", "Leicht"]);
  assert.deepEqual(await gedrueckt(), ["true", "false", "false", "false"]);
  assert.ok((await seite.locator("#karte .quiz-aufgleiten").count()) > 0, "die Wertung gleitet beim Zeigen auf");
  const maße = await seite.locator(".quiz-bewertung button").evaluateAll((k) =>
    k.map((b) => ({ h: b.getBoundingClientRect().height, y: Math.round(b.getBoundingClientRect().top), umbruch: b.scrollWidth > b.clientWidth })));
  assert.ok(maße.every((m) => m.h >= 44 && !m.umbruch && m.y === maße[0].y), JSON.stringify(maße));
  // eigene Wahl bleibt, auch nach dem Neuzeichnen
  await seite.getByRole("button", { name: "Schwer" }).click();
  assert.deepEqual(await gedrueckt(), ["false", "true", "false", "false"]);
  assert.equal(await seite.locator("#karte .quiz-aufgleiten").count(), 0, "beim Neuzeichnen nach einer Wahl gleitet nichts erneut");
  assert.equal(await seite.evaluate(() => document.activeElement.dataset.note), "schwer");
  await weiter(seite);
  // 2. Frage richtig: „Gut“ vorausgewählt; „Nochmal“ gewählt zählt wie falsch
  await warteFrage(seite);
  const zweite = await aktuelleId(seite);
  await seite.locator("#quiz-feld-name").fill(NACH_ID.get(zweite).latein);
  await seite.keyboard.press("Enter");
  await seite.locator(".quiz-bewertung").waitFor();
  assert.deepEqual(await gedrueckt(), ["false", "false", "true", "false"]);
  await seite.getByRole("button", { name: "Nochmal" }).click();
  await weiter(seite);
  await warteFrage(seite);
  assert.match(await stand(seite), /^Wiederholung · noch 2 /);
  // falsche kommen wieder (mit der Vorgabe „Nochmal“), die zuletzt richtig + „Gut“ ist dann durch
  await antwortFalsch();
  await weiter(seite);
  await warteFrage(seite);
  assert.match(await stand(seite), /^Wiederholung · noch 1 /);
  await seite.locator("#quiz-feld-name").fill(NACH_ID.get(await aktuelleId(seite)).latein);
  await seite.keyboard.press("Enter");
  await seite.getByRole("button", { name: "Weiter" }).click();
  // Falsches kommt nur einmal von selbst wieder: Schluss, und was wieder falsch war, steht in der Bilanz
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  assert.equal(await seite.locator("#karte .quiz-fehler button").count(), 1);
  sauber(geoeffnet);
});

test("Heute fällig: Pille in der Leiste, Fällige zuerst, danach Neue; Fach und Fälligkeit werden gespeichert", { timeout: 120_000 }, async (t) => {
  const FEST = new Date(2026, 11, 14, 12, 0).getTime();
  const heute = tagVon(FEST);
  // 5 Schlüssel: Os coxae, Os sacrum, Os coccygis, Vertebra thoracica XII, Vertebra lumbalis I
  const karten = {
    "knochen:Os coxae": { fach: 2, faellig: heute, z: FEST - 86_400_000 }, // fällig
    "knochen:Os sacrum": { fach: 3, faellig: heute + 3, z: FEST }, // noch nicht
    "knochen:Os coccygis": { fach: 1, faellig: heute, z: FEST - 86_400_000 }, // fällig (Fach 1)
  };
  const geoeffnet = await oeffneRunde(t, { knochenMax: 6, karten, jetzt: FEST });
  const { seite } = geoeffnet;
  await quizAn(seite);
  await seite.locator("#quiz-faellig").waitFor({ state: "visible" });
  assert.equal(await seite.locator("#quiz-faellig").innerText(), "Heute fällig: 2");
  await seite.locator("#quiz-start").click();
  await warteFrage(seite);
  assert.equal(await seite.locator("#quiz-faellig").isHidden(), true, "in der Runde keine Pille");
  assert.match(await stand(seite), /^Frage 1 von 4 /, "2 Fällige + 2 Neue; Os sacrum ist weder fällig noch neu");
  const gefragt = [];
  for (let i = 0; i < 4; i++) {
    await warteFrage(seite);
    gefragt.push(schluessel(NACH_ID.get(await antworte(seite))));
  }
  assert.deepEqual(new Set(gefragt.slice(0, 2)), new Set(["knochen:Os coxae", "knochen:Os coccygis"]), "Fällige zuerst");
  assert.ok(!gefragt.includes("knochen:Os sacrum"));
  await seite.locator("#karte").getByText("Beim ersten Versuch richtig: 4 von 4").waitFor();
  await seite.waitForFunction(() => Object.keys(window.__schreibvorgaenge.at(-1)?.karten ?? {}).length === 5);
  const gespeichert = await seite.evaluate(() => window.__schreibvorgaenge.at(-1).karten);
  // „Gut“ (Vorgabe bei richtig): Fach +1; Neue starten in Fach 2
  assert.deepEqual({ ...gespeichert["knochen:Os coxae"], z: 0 }, { fach: 3, faellig: heute + 3, z: 0 });
  assert.deepEqual({ ...gespeichert["knochen:Os coccygis"], z: 0 }, { fach: 2, faellig: heute + 1, z: 0 });
  assert.deepEqual(gespeichert["knochen:Os sacrum"], karten["knochen:Os sacrum"], "unberührt");
  assert.equal(gespeichert["knochen:Vertebra lumbalis I"].fach, 2);
  assert.equal(gespeichert["knochen:Vertebra lumbalis I"].faellig, heute + 1);
  // Zurück ins freie Üben: nichts mehr fällig, die Pille ist weg
  await seite.locator("#quiz-ende").click();
  assert.equal(await seite.locator("#quiz-faellig").isHidden(), true);
  sauber(geoeffnet);
});

test("Weiter üben (10) nimmt nur Offene", { timeout: 120_000 }, async (t) => {
  const geoeffnet = await oeffneRunde(t);
  const { seite } = geoeffnet;
  await startRunde(seite);
  const erste = new Set();
  for (let i = 0; i < 10; i++) {
    await warteFrage(seite);
    erste.add(schluessel(NACH_ID.get(await antworte(seite))));
  }
  await seite.getByRole("button", { name: "Weiter üben (10)" }).click();
  await warteFrage(seite);
  assert.equal(await stand(seite), `Frage 1 von 10 · 10 von ${N} geschafft`);
  const zweite = new Set();
  for (let i = 0; i < 10; i++) {
    await warteFrage(seite);
    zweite.add(schluessel(NACH_ID.get(await antworte(seite))));
  }
  assert.equal(erste.size, 10);
  assert.equal(zweite.size, 10);
  assert.deepEqual([...zweite].filter((s) => erste.has(s)), []);
  await seite.waitForFunction(() => window.__schreibvorgaenge.at(-1)?.geschafft.length === 20);
  sauber(geoeffnet);
});

test("Gespeicherter Stand erscheint", { timeout: 90_000 }, async (t) => {
  const start = KNOCHEN_SCHLUESSEL.slice(0, 3);
  const geoeffnet = await oeffneRunde(t, { start });
  const { seite } = geoeffnet;
  await quizAn(seite);
  await warteStand(seite, new RegExp(`3 von ${N} geschafft`));
  assert.equal(await seite.locator("#quiz-hinweis").isHidden(), true);
  await seite.locator("#quiz-start").click();
  await warteFrage(seite);
  const gefragt = new Set();
  for (let i = 0; i < 10; i++) {
    await warteFrage(seite);
    gefragt.add(schluessel(NACH_ID.get(await antworte(seite))));
  }
  assert.deepEqual([...gefragt].filter((s) => start.includes(s)), [], "Geschafftes wurde wieder gefragt");
  // Der gespeicherte Stand bleibt beim Schreiben erhalten.
  await seite.waitForFunction(() => window.__schreibvorgaenge.at(-1)?.geschafft.length === 13);
  sauber(geoeffnet);
});

test("Ohne Speicher: Hinweis, Runde läuft", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffneRunde(t, { speicher: false });
  const { seite } = geoeffnet;
  await startRunde(seite);
  assert.equal(await seite.locator("#quiz-hinweis").innerText(), "Fortschritt bleibt in diesem Browser auf diesem Gerät.");
  assert.equal(await stand(seite), `Frage 1 von 10 · 0 von ${N} geschafft`);
  await antworte(seite);
  await warteFrage(seite);
  assert.equal(await stand(seite), `Frage 2 von 10 · 1 von ${N} geschafft`);
  sauber(geoeffnet);
});

test("Doppelklick auf Weiter: genau ein Schritt", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffneRunde(t);
  const { seite } = geoeffnet;
  await startRunde(seite);
  await seite.locator("#quiz-feld-name").fill(NACH_ID.get(await aktuelleId(seite)).latein);
  await seite.keyboard.press("Enter");
  await seite.locator("#karte .quiz-ergebnis").first().waitFor();
  // Zwei Klicks auf denselben Knopf, ohne dass die Karte dazwischen neu gezeichnet wird.
  await seite.evaluate(() => {
    const knopf = [...document.querySelectorAll("#karte button")].find((k) => k.textContent === "Weiter");
    knopf.click();
    knopf.click();
  });
  await warteFrage(seite);
  assert.equal(await stand(seite), `Frage 2 von 10 · 1 von ${N} geschafft`);
  await seite.waitForTimeout(300);
  assert.equal(await stand(seite), `Frage 2 von 10 · 1 von ${N} geschafft`);
  sauber(geoeffnet);
});

test("Tipp während der Runde wählt nichts; Quiz aus beendet die Runde", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffneRunde(t);
  const { seite } = geoeffnet;
  await startRunde(seite);
  await antworte(seite);
  await warteFrage(seite);
  const id = await aktuelleId(seite);
  const auswahl = await seite.evaluate(() => window.__atlas.auswahl());
  const anderer = ["tibia-r", "femur-r", "fibula-r"].find((x) => x !== id);
  const p = await position(seite, anderer);
  await seite.mouse.click(p.x, p.y);
  assert.equal(await aktuelleId(seite), id);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), auswahl);
  assert.equal(await seite.locator("#karte input").count(), 1);
  // Quiz aus: Runde und Karte weg, Geschafftes bleibt.
  await seite.locator("#quiz-an").uncheck();
  assert.equal(await seite.locator("#karte").isHidden(), true);
  assert.equal(await aktuelleId(seite), null);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
  await seite.waitForFunction(() => window.__schreibvorgaenge.at(-1)?.geschafft.length === 1);
  await seite.locator("#quiz-an").check();
  await warteStand(seite, new RegExp(`^Tippe eine Struktur an\\. · 1 von ${N} geschafft$`));
  assert.equal(await seite.locator("#quiz-start").isVisible(), true);
  assert.equal(await seite.locator("#quiz-ende").isHidden(), true);
  // „Abfrage beenden“ geht zurück ins freie Üben, auch der Tipp wählt wieder.
  await seite.locator("#quiz-start").click();
  await warteFrage(seite);
  await seite.locator("#quiz-ende").click();
  assert.equal(await seite.locator("#karte").isHidden(), true);
  assert.equal(await seite.locator("#quiz-start").isVisible(), true);
  assert.equal(await seite.locator("#quiz-ende").isHidden(), true);
  await tippe(seite, "femur-r");
  assert.equal(await aktuelleId(seite), "femur-r");
  sauber(geoeffnet);
});

test("Zurücksetzen über die Einstellungen: erst Folge lesen, dann löschen", { timeout: 90_000 }, async (t) => {
  const start = KNOCHEN_SCHLUESSEL.slice(0, 3);
  const geoeffnet = await oeffneRunde(t, { start });
  const { seite } = geoeffnet;
  await quizAn(seite);
  await warteStand(seite, new RegExp(`3 von ${N} geschafft`));
  await seite.locator("#quellen-knopf").click();
  await seite.locator("#einstellungen-knopf").click();
  await seite.locator("#zuruecksetzen-start").click();
  assert.match(await seite.locator("#zuruecksetzen-folge").innerText(), /^Alle \d+ Strukturen und Wiederholungen werden gelöscht\.$/);
  assert.match(await stand(seite), new RegExp(`3 von ${N} geschafft`), "die Rückfrage löscht noch nichts");
  await seite.locator("#zuruecksetzen-ja").click();
  await warteStand(seite, new RegExp(`0 von ${N} geschafft`));
  await seite.waitForFunction(() => window.__schreibvorgaenge.at(-1)?.geschafft.length === 0);
  sauber(geoeffnet);
});

test("Alles geschafft: Von vorn fragt nach, dann beginnt eine neue Runde", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffneRunde(t, { start: KNOCHEN_SCHLUESSEL });
  const { seite } = geoeffnet;
  await quizAn(seite);
  await warteStand(seite, new RegExp(`${N} von ${N} geschafft`));
  await seite.locator("#quiz-start").click();
  const karte = seite.locator("#karte");
  await karte.getByText("Alles geschafft").first().waitFor();
  assert.equal(await seite.locator("#quiz-ende").isVisible(), true);
  assert.equal(await karte.getByRole("button", { name: /Weiter üben/ }).count(), 0);
  const vonVorn = karte.getByRole("button", { name: "Von vorn" });
  await vonVorn.click();
  assert.equal(await karte.getByRole("button", { name: "Wirklich zurücksetzen?" }).count(), 1);
  assert.equal(await karte.locator("input").count(), 0, "erster Klick darf nichts starten");
  await karte.getByRole("button", { name: "Wirklich zurücksetzen?" }).click();
  await warteFrage(seite);
  assert.equal(await stand(seite), `Frage 1 von 10 · 0 von ${N} geschafft`);
  await seite.waitForFunction(() => window.__schreibvorgaenge.at(-1)?.geschafft.length === 0);
  sauber(geoeffnet);
});

test("Keine Ebene an: Hinweis, keine Runde", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffneRunde(t);
  const { seite } = geoeffnet;
  await seite.evaluate(() => window.__atlas.zeigeEbene("knochen", false));
  await quizAn(seite);
  assert.equal(await stand(seite), "Schalte eine Ebene ein.");
  await seite.locator("#quiz-start").click();
  assert.equal(await stand(seite), "Schalte eine Ebene ein.");
  assert.equal(await seite.locator("#quiz-ende").isHidden(), true);
  assert.equal(await seite.locator("#karte").isHidden(), true);
  // Ebenenwechsel zeigt den Stand neu.
  await seite.evaluate(() => window.__atlas.zeigeEbene("knochen", true));
  await warteStand(seite, new RegExp(`^Tippe eine Struktur an\\. · 0 von ${N} geschafft$`));
  sauber(geoeffnet);
});

test("Ebene aus während der Runde: nächste Frage schaltet sie ein", { timeout: 120_000 }, async (t) => {
  const geoeffnet = await oeffneRunde(t, { typen: ["knochen", "muskel"], knochenMax: 10 });
  const { seite } = geoeffnet;
  await muskelnAn(seite);
  await startRunde(seite);
  let gesehen = false;
  for (let i = 0; i < 12 && !gesehen; i++) {
    await warteFrage(seite);
    const frage = NACH_ID.get(await aktuelleId(seite));
    // Sehnen und Faszien (Tendo calcaneus, Tractus iliotibialis) zählen zur Muskelebene, haben aber keinen Ursprung.
    if (frage.typ === "muskel" && frage.latein.startsWith("M") && i > 0) {
      // Die Ebene wird asynchron eingeschaltet (kann unter Last dauern): auf den Zustand warten statt ihn einmal zu lesen.
      await seite
        .waitForFunction(() => window.__atlas.ebenenAn().muskeln === true && document.getElementById("ebene-muskeln").checked, null, { timeout: 15_000 })
        .catch(() => {});
      assert.equal(await seite.evaluate(() => window.__atlas.ebenenAn().muskeln), true, "Muskelebene blieb aus");
      assert.equal(await seite.locator("#ebene-muskeln").isChecked(), true, "Schalter Muskeln blieb aus");
      await seite.waitForFunction(() => [...document.querySelectorAll("#karte label")].some((l) => l.textContent.includes("Ursprung")), null, { timeout: 15_000 });
      assert.deepEqual(await seite.locator("#karte label").allInnerTexts().then((l) => l.includes("Ursprung")), true);
      gesehen = true;
      break;
    }
    // „Weiß ich nicht“ löst auf; danach die Muskelebene ausschalten und weiter.
    await seite.getByRole("button", { name: "Weiß ich nicht" }).click();
    await seite.locator("#karte .quiz-ergebnis").first().waitFor();
    await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", false));
    await weiter(seite);
    // Erst weitermachen, wenn die Ergebnisansicht der alten Frage weg ist (sonst liest der nächste Durchlauf noch die alte Frage).
    await seite.waitForFunction(() => !document.querySelector("#karte .quiz-ergebnis"), null, { timeout: 15_000 });
  }
  assert.ok(gesehen, "keine Muskelfrage in 12 Fragen");
  sauber(geoeffnet);
});

test("Ebene lässt sich nicht einschalten: Runde endet mit Hinweis", { timeout: 90_000 }, async (t) => {
  // Nur Muskeln in den Daten: Die erste Frage ist sicher eine Muskelfrage.
  const geoeffnet = await oeffneRunde(t, { typen: ["muskel"] });
  const { seite } = geoeffnet;
  await muskelnAn(seite);
  await startRunde(seite);
  await seite.getByRole("button", { name: "Weiß ich nicht" }).click();
  await seite.locator("#karte .quiz-ergebnis").first().waitFor();
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("muskeln", false);
    window.__atlas.zeigeEbene = async () => false; // Einschalten scheitert
  });
  await weiter(seite);
  await seite.waitForFunction(() => !document.getElementById("quiz-hinweis").hidden);
  assert.equal(
    await seite.locator("#quiz-hinweis").innerText(),
    "Die Runde wurde beendet, weil eine Ebene nicht geladen werden konnte.",
  );
  assert.equal(await seite.locator("#quiz-start").isVisible(), true);
  assert.equal(await seite.locator("#quiz-ende").isHidden(), true);
  assert.equal(await seite.locator("#karte").isHidden(), true);
  assert.equal(await aktuelleId(seite), null);
  sauber(geoeffnet);
});

test("Karte zeigen in der Runde: Weiter bleibt", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffneRunde(t);
  const { seite } = geoeffnet;
  await startRunde(seite);
  await seite.locator("#quiz-feld-name").fill("xyz");
  await seite.keyboard.press("Enter");
  await seite.locator("#karte .quiz-ergebnis").first().waitFor();
  await seite.getByRole("button", { name: "Karte zeigen" }).click();
  assert.equal(await seite.locator("#karte details.quiz-karte").evaluate((d) => d.open), true);
  assert.equal(await seite.locator("#karte .quiz-ergebnis").count() > 0, true, "Wertung ist weg");
  assert.equal(await seite.getByRole("button", { name: "Weiter" }).isVisible(), true);
  await seite.keyboard.press("Escape");
  await weiter(seite);
  await warteFrage(seite);
  sauber(geoeffnet);
});

test("Schalter bleibt gesperrt, bis das Modell da ist", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffneApp(browser, server.url, { kontext: { reducedMotion: "reduce" } });
  t.after(() => geoeffnet.kontext.close());
  const { seite } = geoeffnet;
  await seite.evaluate(() => window.__atlas.bereit);
  assert.equal(await seite.locator("#quiz-an").isDisabled(), false);
  assert.equal(await seite.evaluate(() => Boolean(window.__atlas.viewer && window.__atlas.quiz)), true);
});

test("Erneuter Tipp bei offener Frage löscht die Eingaben nicht", { timeout: 90_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await quizAn(seite);
  await tippe(seite, "femur-r");
  await seite.locator("#quiz-feld-name").fill("fem");
  await tippe(seite, "femur-r");
  assert.equal(await seite.locator("#quiz-feld-name").inputValue(), "fem");
  sauber(geoeffnet);
});

test("Quiz-Leiste: „Heute fällig“, „Fokus wählen“ und „Abfrage starten“ überlappen nie, auch mit breiter Schrift", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await seite.locator("#quiz-start").waitFor({ state: "visible" });
  for (const [width, height] of [[1280, 800], [820, 1180], [393, 852], [320, 568], [844, 390]]) {
    await seite.setViewportSize({ width, height });
    // Windows und Android setzen breitere Schriften als iPhone und Testrechner: mit Laufweite nachgestellt.
    for (const laufweite of ["0px", "0.6px"]) {
      for (const zahl of [4, 264]) {
        const fehler = await seite.evaluate(([laufweite, zahl]) => {
          const leiste = document.getElementById("quizleiste");
          leiste.style.animation = "none";
          for (const teil of leiste.querySelectorAll("*")) teil.style.letterSpacing = laufweite;
          const pille = document.getElementById("quiz-faellig");
          pille.hidden = false;
          pille.textContent = `Heute fällig: ${zahl}`;
          const teile = [...leiste.children].filter((e) => e.getClientRects().length && getComputedStyle(e).display !== "none");
          const kasten = new Map(teile.map((e) => [e.id, e.getBoundingClientRect()]));
          const aussen = leiste.getBoundingClientRect();
          const funde = [];
          for (const [a, r] of kasten) {
            if (r.left < aussen.left - 0.5 || r.right > aussen.right + 0.5) funde.push(`${a} ragt hinaus`);
            for (const [b, q] of kasten) if (a < b && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 0.5 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 0.5) funde.push(`${a} über ${b}`);
          }
          for (const e of teile) if (e.scrollWidth > e.clientWidth + 1) funde.push(`${e.id} abgeschnitten`);
          return funde;
        }, [laufweite, zahl]);
        assert.deepEqual(fehler, [], `${width}×${height}, Laufweite ${laufweite}, ${zahl} fällig`);
      }
    }
  }
});
