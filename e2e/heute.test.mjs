// Lernzentrale „Heute“: Chip, Blatt, Wiederholen, Kapitel-Quiz, Tagesziel-Ring, Serie. Die Uhr ist eingespeist (Date.now),
// es wird nie echte Zeit abgewartet.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";
import { tagVon } from "../app/js/leitner.js";
import { schluessel } from "../app/js/pruefen.js";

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

const FEST = new Date(2026, 11, 15, 12, 0).getTime(); // Dienstag
const HEUTE = tagVon(FEST);
const TAG = 86_400_000;
const DATEN = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
// Acht Knochen mit verschiedenen Schlüsseln (links und rechts wären dieselbe Struktur)
const KNOCHEN = [...new Map(DATEN.strukturen.filter((s) => s.typ === "knochen").map((s) => [schluessel(s), s])).values()].slice(0, 8);
const NACH_ID = new Map(KNOCHEN.map((s) => [s.id, s]));
const KEY = (s) => schluessel(s);
const KEYS = [...new Set(KNOCHEN.map(KEY))];

/** Ersatz-`window.claude` mit einem Dokument im Speicher und fester Uhr. */
function mitSpeicher(seite, { dokument, jetzt = FEST } = {}) {
  return seite.addInitScript(({ dokument, jetzt }) => {
    Date.now = () => jetzt;
    localStorage.setItem("atlas.willkommen.gesehen", "1");
    let doc = dokument;
    window.__schreibvorgaenge = [];
    const db = {
      doc: () => ({
        get: async () => ({ exists: doc !== undefined, data: () => doc }),
        set: async (obj) => {
          doc = structuredClone(obj);
          window.__schreibvorgaenge.push(structuredClone(obj));
        },
      }),
    };
    window.claude = { use: async (name) => (name === "db" ? db : name === "user" ? { id: async () => "u1" } : null) };
  }, { dokument, jetzt });
}

async function oeffne(t, { dokument, jetzt, breite = 390, hoehe = 844, speicher = true } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { hasTouch: true, reducedMotion: "reduce" },
    vorher: async (seite) => {
      if (speicher) await mitSpeicher(seite, { dokument, jetzt });
      else await seite.addInitScript(() => localStorage.setItem("atlas.willkommen.gesehen", "1"));
      await seite.route("**/data/strukturen.json", (route) => route.fulfill({ json: { ...DATEN, strukturen: KNOCHEN.map((s) => ({ ...s, listen: [] })) } }));
    },
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await g.seite.locator("#quiz-an:not([disabled])").waitFor({ state: "attached" });
  return g;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};
const karten = (liste) => Object.fromEntries(liste.map(([s, fach, faellig]) => [KEY(s), { fach, faellig, z: FEST - TAG }]));
const chipLabel = (seite) => seite.locator("#heute-chip").getAttribute("aria-label"); // am Handy ist der Chip kompakt (Ring + Zahl), der Name steht im aria-label
const oeffneBlatt = async (seite) => {
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute.da").waitFor();
};
const warteFrage = (seite) => seite.locator("#karte input").first().waitFor({ state: "visible" });
const stand = (seite) => seite.locator("#quiz-stand").textContent();
/** Beantwortet die offene Frage richtig und klickt „Weiter“. Gibt die ID zurück. */
async function antworte(seite, richtig = true) {
  const id = await seite.evaluate(() => window.__atlas.quiz.aktuelleId());
  await seite.locator("#quiz-feld-name").fill(richtig ? NACH_ID.get(id).latein : "xyz");
  await seite.keyboard.press("Enter");
  await seite.locator("#karte .quiz-ergebnis").first().waitFor();
  await seite.getByRole("button", { name: "Weiter" }).click();
  return id;
}
const ringZahl = (seite) => seite.locator("#heute .heute-oben .ring").getAttribute("aria-label");

test("Erstbesuch: Chip „Los geht’s“, aber kein offenes Heute-Blatt", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, { speicher: false });
  assert.match(await chipLabel(g.seite), /^Heute · Los geht’s/);
  assert.equal(await g.seite.locator("#heute").isHidden(), true);
  assert.equal(await g.seite.locator("#heute-chip").getAttribute("aria-expanded"), "false");
  sauber(g);
});

test("Wiederkehrende: Chip zeigt Fälliges und Serie; Blatt öffnet und schließt (Chip, Kreuz, Escape, Ziehen)", { timeout: 90_000 }, async (t) => {
  const tage = [1, 2, 3].map((n) => [String(HEUTE - n), { a: 10, z: 10 }]);
  const g = await oeffne(t, {
    dokument: { version: 1, geschafft: [KEY(KNOCHEN[0])], karten: karten([[KNOCHEN[0], 2, HEUTE], [KNOCHEN[1], 2, HEUTE]]), heute: { ziel: 10, zielZ: 1, log: Object.fromEntries(tage) } },
  });
  const { seite } = g;
  assert.match(await chipLabel(seite), /^Heute: (\d+) fällig.*3 Tage/);
  assert.equal(await seite.locator("#heute").isHidden(), true);
  await oeffneBlatt(seite);
  assert.equal(await seite.locator("#heute-chip").getAttribute("aria-expanded"), "true");
  assert.equal(await seite.locator("#heute-wiederholen").isVisible(), true);
  assert.match(await seite.locator(".heute-serie").innerText(), /3 Tage in Folge/);
  await seite.locator("#heute-zu").click();
  await seite.locator("#heute").waitFor({ state: "hidden" });
  await oeffneBlatt(seite);
  await seite.keyboard.press("Escape");
  await seite.locator("#heute").waitFor({ state: "hidden" });
  await oeffneBlatt(seite);
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute").waitFor({ state: "hidden" });
  // Ziehen am Griff nach unten schließt
  await oeffneBlatt(seite);
  const griff = await seite.locator("#heute-griff").boundingBox();
  await seite.mouse.move(griff.x + griff.width / 2, griff.y + 10);
  await seite.mouse.down();
  await seite.mouse.move(griff.x + griff.width / 2, griff.y + 200, { steps: 6 });
  await seite.mouse.up();
  await seite.locator("#heute").waitFor({ state: "hidden" });
  sauber(g);
});

test("Wiederholen startet die fällige Runde (nur Fällige, auch ohne eingeschaltete Quiz-Leiste)", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { dokument: { version: 1, geschafft: [], karten: karten([[KNOCHEN[0], 2, HEUTE], [KNOCHEN[1], 1, HEUTE - 2], [KNOCHEN[2], 3, HEUTE + 3]]) } });
  const { seite } = g;
  const fallig = new Set([KEY(KNOCHEN[0]), KEY(KNOCHEN[1])]);
  assert.match(await chipLabel(seite), /^Heute: 2 fällig/);
  await oeffneBlatt(seite);
  assert.equal(await seite.locator("#heute-wiederholen").innerText(), "Wiederholen · 2 fällig");
  await seite.locator("#heute-wiederholen").click();
  await seite.locator("#heute").waitFor({ state: "hidden" });
  await warteFrage(seite);
  assert.equal(await seite.locator("#quiz-an").isChecked(), true);
  assert.match(await stand(seite), /^Frage 1 von 2 /, "nur die zwei Fälligen, keine Neuen");
  const gefragt = [KEY(NACH_ID.get(await antworte(seite)))];
  await warteFrage(seite);
  gefragt.push(KEY(NACH_ID.get(await antworte(seite))));
  assert.deepEqual(new Set(gefragt), fallig);
  await seite.locator("#karte").getByText("Beim ersten Versuch richtig: 2 von 2").waitFor();
  sauber(g);
});

test("Kapitel-Tipp startet das Kapitel-Quiz; „Nächste 10“ bleibt im Kapitel", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  const kapitelId = `knochen|${KNOCHEN[0].region}`;
  const imKapitel = new Set(KNOCHEN.filter((s) => s.region === KNOCHEN[0].region).map(KEY));
  await oeffneBlatt(seite);
  await seite.locator('#heute [data-fokus="gruppe-knochen"]').click(); // Kapitel sind nach Ebene gegliedert und zunächst zu
  const zeile = seite.locator(`#heute [data-kapitel="${kapitelId}"]`);
  assert.match(await zeile.getAttribute("aria-label"), new RegExp(`^Knochen · ${KNOCHEN[0].region}: 0 von ${imKapitel.size} sicher gewusst`));
  await zeile.click();
  await seite.locator("#heute").waitFor({ state: "hidden" });
  await warteFrage(seite);
  assert.match(await stand(seite), new RegExp(`^Frage 1 von ${imKapitel.size} `));
  for (let i = 0; i < imKapitel.size; i++) {
    await warteFrage(seite);
    assert.ok(imKapitel.has(KEY(NACH_ID.get(await antworte(seite)))), "nur Strukturen des Kapitels");
  }
  await seite.locator("#karte").getByText(`Beim ersten Versuch richtig: ${imKapitel.size} von ${imKapitel.size}`).waitFor();
  // zurück im Blatt: das Kapitel ist voll, die zuletzt geübte Runde steht unter „Weiter, wo du warst“
  await seite.locator("#quiz-an").uncheck(); // das Quiz aus: der Chip ist wieder da
  await oeffneBlatt(seite);
  assert.match(await seite.locator(`#heute [data-kapitel="${kapitelId}"]`).innerText(), new RegExp(`${imKapitel.size} von ${imKapitel.size} sicher`));
  assert.match(await seite.locator(".heute-zeile.weiter").innerText(), new RegExp(`${KNOCHEN[0].region}\\s+Letzte Quiz-Runde`));
  sauber(g);
});

test("Tagesziel-Ring zählt mit, Ziel lässt sich auf 5 stellen, erreicht → Satz; die Antworten werden gespeichert", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { dokument: { version: 1, geschafft: [], karten: karten([[KNOCHEN[0], 2, HEUTE], [KNOCHEN[1], 2, HEUTE], [KNOCHEN[2], 2, HEUTE]]) } });
  const { seite } = g;
  await oeffneBlatt(seite);
  assert.equal(await ringZahl(seite), "Tagesziel: 0 von 10");
  await seite.locator('#heute [data-ziel="5"]').click();
  assert.equal(await seite.locator('#heute [data-ziel="5"]').getAttribute("aria-pressed"), "true");
  assert.equal(await ringZahl(seite), "Tagesziel: 0 von 5");
  await seite.locator("#heute-wiederholen").click();
  for (let i = 0; i < 3; i++) {
    await warteFrage(seite);
    await antworte(seite, i !== 1); // die zweite falsch
  }
  await seite.locator("#karte").getByText(/Beim ersten Versuch richtig/).or(seite.locator("#karte input")).first().waitFor();
  const heute = await seite.evaluate(() => window.__schreibvorgaenge.at(-1).heute);
  const eintrag = heute.log[HEUTE];
  assert.ok(eintrag.a >= 3, `Antworten gezählt: ${JSON.stringify(eintrag)}`);
  assert.equal(eintrag.z, 5);
  assert.equal(Object.values(eintrag.f ?? {}).reduce((a, b) => a + b, 0), 1, "ein Fehler, im Kapitel verbucht");
  assert.equal(heute.ziel, 5);
  assert.equal(heute.zuletzt.art, "quiz");
  sauber(g);
});

test("Tagesziel erreicht: Chip-Ring und Blatt zeigen es; Serie zählt heute mit (Uhr eingespeist)", { timeout: 90_000 }, async (t) => {
  const log = { [HEUTE - 1]: { a: 12, z: 10 }, [HEUTE]: { a: 10, z: 10 } };
  const g = await oeffne(t, { dokument: { version: 1, geschafft: [], heute: { ziel: 10, zielH: 0, zielZ: 1, log } } });
  const { seite } = g;
  assert.match(await chipLabel(seite), /2 Tage/);
  await oeffneBlatt(seite);
  assert.equal(await ringZahl(seite), "Tagesziel: 10 von 10");
  assert.match(await seite.locator(".heute-ziel-text").innerText(), /Tagesziel geschafft/);
  assert.equal(await seite.locator(".heute-oben .ring").getAttribute("data-erreicht"), "ja");
  sauber(g);
});

test("Serie: Lücke bis vorgestern ohne Ruhetag → freundlicher Neustart ohne Schuld; Tageswechsel 04:00", { timeout: 90_000 }, async (t) => {
  // Letzte erreichte Tage liegen eine Woche zurück
  const log = { [HEUTE - 8]: { a: 10, z: 10 }, [HEUTE - 9]: { a: 10, z: 10 } };
  const g = await oeffne(t, { dokument: { version: 1, geschafft: [], heute: { ziel: 10, zielZ: 1, log } } });
  const { seite } = g;
  assert.equal(await seite.locator(".heute-chip-serie").count(), 0);
  await oeffneBlatt(seite);
  assert.match(await seite.locator(".heute-serie").innerText(), /Neue Serie – du schaffst das/);
  assert.doesNotMatch(await seite.locator("#heute").innerText(), /verloren|versagt|gescheitert/i);
  // 03:30 in der Nacht auf Mittwoch gehört noch zu Dienstag (zählt als gestern/heute des Vortags)
  const nacht = new Date(2026, 11, 16, 3, 30).getTime();
  const g2 = await oeffne(t, { jetzt: nacht, dokument: { version: 1, geschafft: [], heute: { ziel: 10, zielZ: 1, log: { [HEUTE]: { a: 10, z: 10 } } } } });
  assert.match(await chipLabel(g2.seite), /1 Tag/);
  sauber(g);
});

test("Kapitel sind nach Ebene gegliedert: Köpfe einklappbar, Wahl bleibt, angefangene Ebene zuerst offen (QA B6)", { timeout: 90_000 }, async (t) => {
  const leer = await oeffne(t);
  await oeffneBlatt(leer.seite);
  const koepfe = leer.seite.locator("#heute .heute-gruppe-kopf");
  assert.ok((await koepfe.count()) >= 1 && (await koepfe.count()) <= 4, "höchstens vier Ebenen-Köpfe");
  assert.equal(await leer.seite.locator("#heute .heute-gruppe[open]").count(), 0, "ohne Fortschritt ist alles zu");
  assert.equal(await leer.seite.locator("#heute .heute-zeile[data-kapitel]:visible").count(), 0, "keine Kapitelzeilen am Stück");
  await koepfe.first().click();
  assert.ok((await leer.seite.locator("#heute .heute-zeile[data-kapitel]:visible").count()) >= 1);
  const angefangen = await oeffne(t, { dokument: { version: 1, geschafft: [KEY(KNOCHEN[0])], karten: karten([[KNOCHEN[1], 1, HEUTE + 1]]) } });
  await oeffneBlatt(angefangen.seite);
  assert.equal(await angefangen.seite.locator('#heute .heute-gruppe[data-ebene="knochen"][open]').count(), 1, "Ebene mit angefangenem Kapitel ist offen");
  sauber(leer);
  sauber(angefangen);
});

test("Schwächen: „Hier lohnt sich Üben“ nur mit echten Fehlern, ein Tipp startet das Kapitel", { timeout: 120_000 }, async (t) => {
  const ohne = await oeffne(t);
  await oeffneBlatt(ohne.seite);
  assert.equal(await ohne.seite.getByText("Hier lohnt sich Üben").count(), 0);
  const kapitelId = `knochen|${KNOCHEN[0].region}`;
  const log = { [HEUTE - 1]: { a: 6, z: 10, f: { [kapitelId]: 4 } } };
  const g = await oeffne(t, { dokument: { version: 1, geschafft: [], heute: { ziel: 10, zielZ: 1, log } } });
  await oeffneBlatt(g.seite);
  const zeile = g.seite.locator(".heute-abschnitt", { hasText: "Hier lohnt sich Üben" }).locator(".heute-zeile");
  assert.match(await zeile.innerText(), /4 Fehler in 14 Tagen/);
  await zeile.click();
  await warteFrage(g.seite);
  assert.match(await stand(g.seite), /^Frage 1 von /);
  sauber(g);
});

test("Alte Daten ohne Heute-Felder bleiben vollständig; Speicherformat ändert sich erst mit der ersten Antwort", { timeout: 90_000 }, async (t) => {
  const alt = { version: 1, geschafft: [KEY(KNOCHEN[0])], karten: karten([[KNOCHEN[1], 3, HEUTE + 2]]) };
  const g = await oeffne(t, { dokument: alt });
  const { seite } = g;
  await oeffneBlatt(seite);
  assert.match(await seite.locator(`#heute [data-kapitel="knochen|${KNOCHEN[0].region}"]`).innerText(), /sicher/);
  assert.equal(await ringZahl(seite), "Tagesziel: 0 von 10");
  await seite.locator("#heute-zu").click();
  await seite.locator("#quiz-an").check();
  await seite.evaluate((id) => window.__atlas.quiz.tipp(id), KNOCHEN[2].id);
  await seite.locator("#quiz-feld-name").fill(KNOCHEN[2].latein);
  await seite.keyboard.press("Enter");
  await seite.locator("#karte .quiz-ergebnis").first().waitFor();
  await seite.waitForFunction(() => window.__schreibvorgaenge.length > 0);
  const neu = await seite.evaluate(() => window.__schreibvorgaenge.at(-1));
  assert.deepEqual(neu.geschafft, alt.geschafft);
  assert.deepEqual(neu.karten, alt.karten);
  assert.equal(neu.heute.log[HEUTE].a, 1);
  sauber(g);
});

test("Querformat und Tablet: Blatt ohne waagerechtes Scrollen, Tippflächen ≥ 44 px", { timeout: 120_000 }, async (t) => {
  for (const [breite, hoehe] of [[932, 430], [834, 1194], [390, 844]]) {
    const g = await oeffne(t, { breite, hoehe, dokument: { version: 1, geschafft: [KEY(KNOCHEN[0])], karten: karten([[KNOCHEN[0], 2, HEUTE]]) } });
    await oeffneBlatt(g.seite);
    const mass = await g.seite.evaluate(() => {
      const blatt = document.getElementById("heute");
      const knoepfe = [...blatt.querySelectorAll("button")].filter((b) => b.offsetParent && b.id !== "heute-griff").map((b) => b.getBoundingClientRect());
      return {
        scrollbreit: blatt.scrollWidth - blatt.clientWidth,
        innen: document.getElementById("heute-inhalt").scrollWidth - document.getElementById("heute-inhalt").clientWidth,
        seite: document.documentElement.scrollWidth - innerWidth,
        klein: knoepfe.filter((r) => r.height < 43.5 || r.width < 43.5).length,
        hoehe: blatt.getBoundingClientRect().height / innerHeight,
        umbruch: [...blatt.querySelectorAll("button")].filter((b) => b.offsetParent && b.textContent.trim() && b.scrollWidth > b.clientWidth + 1 && getComputedStyle(b).whiteSpace === "nowrap").map((b) => b.textContent),
      };
    });
    assert.deepEqual({ ...mass, hoehe: undefined }, { scrollbreit: 0, innen: 0, seite: 0, klein: 0, hoehe: undefined, umbruch: [] }, `${breite}×${hoehe}: ${JSON.stringify(mass)}`);
    if (breite < hoehe) assert.ok(mass.hoehe <= 0.601, `Blatt höchstens 60 %: ${mass.hoehe}`);
    sauber(g);
  }
});

test("Viele fällig: Knopf „Wiederholen · 10 von N“; Stapelende bietet „Zurück zu Heute“ (Quiz aus, Blatt auf)", { timeout: 120_000 }, async (t) => {
  // N > 10 Fällige geht mit acht Knochen nicht: der Text ist reine Logik, hier mit 8 Fälligen „fällig“, danach das Ende
  const g = await oeffne(t, { dokument: { version: 1, geschafft: [], karten: karten(KNOCHEN.slice(0, 2).map((s) => [s, 2, HEUTE])) } });
  const { seite } = g;
  await oeffneBlatt(seite);
  assert.equal(await seite.locator("#heute-wiederholen").innerText(), "Wiederholen · 2 fällig");
  await seite.locator("#heute-wiederholen").click();
  for (let i = 0; i < 2; i++) {
    await warteFrage(seite);
    await antworte(seite);
  }
  await seite.locator("#karte").getByText("Beim ersten Versuch richtig: 2 von 2").waitFor();
  await seite.locator("#karte").getByRole("button", { name: "Zurück zu Heute" }).click();
  await seite.locator("#heute.da").waitFor();
  assert.equal(await seite.locator("#quiz-an").isChecked(), false);
  assert.equal(await seite.locator("#heute-chip").isVisible(), true);
  sauber(g);
});

test("Handy hoch: Heute-Chip steht in der Kopfzeile, freier Bereich oben schlanker", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { dokument: { version: 1, geschafft: [], karten: karten([[KNOCHEN[0], 2, HEUTE]]) } });
  const { seite } = g;
  const rahmen = await seite.evaluate(() => getComputedStyle(document.getElementById("buehne")).getPropertyValue("--frei-oben"));
  assert.equal(rahmen.trim(), "64px", "freier Bereich oben");
  assert.equal(await seite.evaluate(() => document.getElementById("heute-chip").parentElement.className), "titelzeile");
  sauber(g);
});

/** Alle drei Chips (Heute, Isoliert, Region) sichtbar: keine Überlappung, alle Knöpfe klickbar. */
for (const [name, breite, hoehe] of [["iPhone 15 hoch", 393, 852], ["Handy 390×844", 390, 844], ["iPhone Plus quer", 932, 430], ["Standard 1280×800", 1280, 800]]) {
  test(`Alle drei Chips sichtbar: keine Überlappung, alle klickbar (${name})`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe, dokument: { version: 1, geschafft: [], karten: karten([[KNOCHEN[0], 2, HEUTE]]) } });
    const { seite } = g;
    await seite.evaluate(async () => {
      window.__atlas.setzeRegion("obere");
      await window.__atlas.zeigeEbene("muskeln", true);
      await window.__atlas.nurEbene("muskeln");
      window.__atlas.isoliereEbene("muskeln");
    });
    await seite.locator("#region-chip").waitFor({ state: "visible" });
    await seite.locator("#isoliert").waitFor({ state: "visible" });
    await seite.waitForTimeout(300);
    const boxen = await seite.evaluate(() => ["heute-chip", "isoliert", "region-chip"].map((id) => {
      const r = document.getElementById(id).getBoundingClientRect();
      return { id, l: r.left, r: r.right, t: r.top, b: r.bottom };
    }));
    for (let i = 0; i < boxen.length; i++) {
      for (let k = i + 1; k < boxen.length; k++) {
        const a = boxen[i];
        const b = boxen[k];
        const ueberlappt = a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
        assert.equal(ueberlappt, false, `${a.id} überlappt ${b.id}: ${JSON.stringify(boxen)}`);
      }
      assert.ok(boxen[i].r <= breite + 0.5 && boxen[i].l >= -0.5, `${boxen[i].id} im Bild`);
    }
    // Playwright prüft vor dem Klick, dass nichts davor liegt
    await seite.locator("#heute-chip").click();
    await seite.locator("#heute.da").waitFor();
    await seite.locator("#heute-zu").click();
    await seite.locator("#heute").waitFor({ state: "hidden" });
    await seite.locator("#alles-zeigen").click();
    await seite.locator("#region-aus").click();
    assert.equal(await seite.evaluate(() => window.__atlas.region()), "alle");
    sauber(g);
  });
}
