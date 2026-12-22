// Quiz am Handy (P1a): kompaktes Blatt, einzeilige Leiste, Tastatur, Einstellungen mit Rückgängig, Ladezustand.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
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

const GERAETE = {
  "iPhone 15 hoch": { breite: 393, hoehe: 852 },
  "iPhone 15 quer": { breite: 852, hoehe: 393 },
  "iPhone SE hoch": { breite: 375, hoehe: 667 },
  "iPad Pro 11 hoch": { breite: 834, hoehe: 1194 },
};
const MUSKEL = "psoas-major-r"; // Name, Ursprung, Ansatz, Innervation

async function oeffne(t, geraet, { vorher } = {}) {
  const { breite, hoehe } = GERAETE[geraet];
  const g = await oeffneApp(browser, server.url, {
    breite,
    hoehe,
    vorher,
    kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};
const quizAn = (seite) => seite.locator("#quiz-an").check();
/** Freies Üben: Muskelfrage (vier Felder) öffnen. */
async function muskelFrage(seite) {
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await quizAn(seite);
  await seite.evaluate((id) => window.__atlas.quiz.tipp(id), MUSKEL);
  await seite.locator("#karte .quiz-frage").waitFor({ state: "visible" });
}
const kasten = (seite, selektor) =>
  seite.locator(selektor).evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { oben: r.top, unten: r.bottom, links: r.left, rechts: r.right, hoehe: r.height, breite: r.width };
  });

for (const geraet of ["iPhone 15 hoch", "iPhone SE hoch", "iPad Pro 11 hoch", "iPhone 15 quer"]) {
  test(`Frage-Blatt: hochkant höchstens 35 % der Höhe, quer voll benutzbar (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, geraet);
    await muskelFrage(g.seite);
    const karte = await kasten(g.seite, "#karte");
    if (!geraet.includes("quer")) assert.ok(karte.hoehe <= GERAETE[geraet].hoehe * 0.35 + 0.5, `Blatt ${karte.hoehe} px von ${GERAETE[geraet].hoehe}`);
    else {
      // Querformat: Frage und Knöpfe stehen ohne Scrollen im Blatt; nur die Auswahl der Antwortart (P1b, ganz unten) darf darunter liegen.
      const unten = await g.seite.locator("#karte").evaluate((k) => {
        const knoepfe = k.querySelector(".quiz-knoepfe").getBoundingClientRect().bottom;
        const fuss = k.querySelector(".antwort-fuss")?.getBoundingClientRect().height ?? 0;
        return { knoepfe, rand: k.getBoundingClientRect().bottom, ueberstand: k.scrollHeight - k.clientHeight, fuss };
      });
      assert.ok(karte.hoehe >= 150 && unten.knoepfe <= unten.rand && unten.ueberstand <= unten.fuss + 10, `Querformat: Blatt ${karte.hoehe} px, ${JSON.stringify(unten)}`);
    }
    assert.ok(karte.breite <= 600 + 0.5, `Blatt ${karte.breite} px breit`);
    // Die Knöpfe stehen in einer Reihe (kein Umbruch, der „Weiß ich nicht“ aus dem Blatt schiebt)
    const oben = await g.seite.locator("#karte .quiz-knoepfe button:visible").evaluateAll((k) => k.map((b) => Math.round(b.getBoundingClientRect().top)));
    assert.equal(new Set(oben).size, 1, `Knöpfe umgebrochen: ${oben}`);
    sauber(g);
  });
}

for (const geraet of ["iPhone 15 hoch", "iPhone 15 quer", "iPad Pro 11 hoch"]) {
  test(`Runde: Quizleiste ist eine Zeile (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, geraet);
    const { seite } = g;
    await quizAn(seite);
    await seite.locator("#quiz-start").click();
    await seite.locator("#karte input").first().waitFor({ state: "visible" });
    const leiste = await kasten(seite, "#quizleiste");
    assert.ok(leiste.hoehe <= 64, `Leiste ${leiste.hoehe} px hoch`);
    // Stand, Balken und „Beenden“ liegen in einer Zeile (gleiche Mittellinie)
    const mitten = [];
    for (const id of ["quiz-stand", "quiz-balken", "quiz-ende"]) {
      const k = await kasten(seite, `#${id}`);
      mitten.push((k.oben + k.unten) / 2);
    }
    assert.ok(Math.max(...mitten) - Math.min(...mitten) <= 4, `Mittellinien ${mitten}`);
    assert.equal(await seite.locator("#quiz-balken").isVisible(), true);
    // Stand bleibt als Ganzes lesbar
    assert.match(await seite.locator("#quiz-stand").textContent(), /^Frage 1 von 10 · \d+ von \d+ geschafft$/);
    sauber(g);
  });
}

// ---- Tastatur (Punkt 2) ----

/** Ersatz für `window.visualViewport`: `window.__tastatur(px)` lässt die sichtbare Höhe um px schrumpfen (wie die iOS-
 *  Tastatur, die das Layout-Fenster nicht verkleinert) und meldet das als resize; 0 schließt sie wieder. */
const mitFalscherTastatur = (seite) =>
  seite.addInitScript(() => {
    const vv = new EventTarget();
    let verdeckt = 0;
    Object.assign(vv, { offsetTop: 0, offsetLeft: 0, scale: 1 });
    Object.defineProperties(vv, { width: { get: () => innerWidth }, height: { get: () => innerHeight - verdeckt } });
    Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
    window.__tastatur = (hoehe) => {
      verdeckt = hoehe;
      vv.dispatchEvent(new Event("resize"));
    };
  });
const TASTATUR = { "iPhone 15 hoch": 336, "iPhone 15 quer": 200, "iPhone SE hoch": 300, "iPad Pro 11 hoch": 420 };

test("Kein Autofokus: eine neue Frage öffnet die Tastatur nicht (freies Üben und Runde)", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { vorher: mitFalscherTastatur });
  const { seite } = g;
  const fokus = () => seite.evaluate(() => document.activeElement?.tagName);
  await muskelFrage(seite);
  assert.notEqual(await fokus(), "INPUT", "freies Üben: Feld hat den Fokus");
  assert.equal(await seite.evaluate(() => document.body.classList.contains("tastatur")), false);
  // Erst ein Tipp ins Feld setzt den Fokus.
  await seite.locator("#quiz-feld-name").click();
  assert.equal(await fokus(), "INPUT");
  // Tastatur auf und wieder zu: die Klasse geht mit
  await seite.evaluate(() => window.__tastatur(336));
  await seite.waitForFunction(() => document.body.classList.contains("tastatur"));
  await seite.evaluate(() => window.__tastatur(0));
  await seite.waitForFunction(() => !document.body.classList.contains("tastatur"));
  // Runde: auch hier kein Autofokus
  await seite.locator("#quiz-an").uncheck();
  await seite.locator("#quiz-an").check();
  await seite.locator("#quiz-start").click();
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.notEqual(await fokus(), "INPUT", "Runde: Feld hat den Fokus");
  sauber(g);
});

for (const geraet of Object.keys(TASTATUR)) {
  test(`Tastatur offen: „Auflösen“ ohne Scrollen erreichbar, Blatt über der Tastatur (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, geraet, { vorher: mitFalscherTastatur });
    const { seite } = g;
    await muskelFrage(seite);
    await seite.locator("#quiz-feld-name").click();
    await seite.evaluate((px) => window.__tastatur(px), TASTATUR[geraet]);
    await seite.waitForFunction(() => document.body.classList.contains("tastatur"));
    const sichtbar = GERAETE[geraet].hoehe - TASTATUR[geraet];
    // Auf jedem Schritt (Name, Ursprung, Ansatz, Innervation) liegt „Auflösen“ im sichtbaren Teil, ungedeckt und ohne Scrollen
    for (const feld of ["name", "U", "A", "I"]) {
      if (feld !== "name") await seite.locator(`#karte .quiz-schritt[data-feld="${feld}"]`).click();
      await seite.locator(`#quiz-feld-${feld}`).waitFor({ state: "visible" });
      const messung = await seite.evaluate(() => {
        const knopf = [...document.querySelectorAll("#karte button")].find((b) => b.textContent === "Auflösen");
        const r = knopf.getBoundingClientRect();
        const treffer = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
        const karte = document.getElementById("karte");
        const eingabe = karte.querySelector("input:not([hidden])").getBoundingClientRect();
        const leiste = document.getElementById("quizleiste").getBoundingClientRect();
        const k = karte.getBoundingClientRect();
        return {
          unten: r.bottom, oben: r.top, gedeckt: treffer !== knopf && !knopf.contains(treffer),
          scrollt: karte.scrollHeight > karte.clientHeight + 1, karteOben: k.top, karteUnten: k.bottom,
          eingabe: [eingabe.top, eingabe.bottom], leisteUnten: leiste.bottom, leisteSichtbar: leiste.height > 0,
        };
      });
      const ort = `${geraet} Schritt ${feld}: ${JSON.stringify(messung)}`;
      assert.ok(messung.unten <= sichtbar + 0.5, `Auflösen unter der Tastatur. ${ort}`);
      assert.ok(messung.oben >= 0, ort);
      assert.equal(messung.gedeckt, false, `Auflösen verdeckt. ${ort}`);
      assert.equal(messung.scrollt, false, `Blatt scrollt. ${ort}`);
      assert.ok(messung.eingabe[1] <= sichtbar + 0.5 && messung.eingabe[0] >= 0, `Eingabefeld nicht sichtbar. ${ort}`);
      if (messung.leisteSichtbar) assert.ok(messung.karteOben >= messung.leisteUnten - 0.5, `Blatt überlappt die Leiste. ${ort}`);
    }
    // Ein Tipp auf „Auflösen“ bei offener Tastatur löst auf; ohne Tastatur ist das Blatt wieder an der alten Stelle
    await seite.getByRole("button", { name: "Auflösen" }).click();
    await seite.locator("#karte .quiz-ergebnis").first().waitFor();
    await seite.evaluate(() => window.__tastatur(0));
    await seite.waitForFunction(() => !document.body.classList.contains("tastatur"));
    sauber(g);
  });
}

test("Verkleinertes Fenster (Android-Tastatur): Auflösen bleibt erreichbar", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch");
  const { seite } = g;
  await muskelFrage(seite);
  await seite.locator("#quiz-feld-name").click();
  await seite.setViewportSize({ width: 393, height: 500 });
  await seite.waitForFunction(() => document.body.classList.contains("tastatur"));
  for (const feld of ["name", "U", "I"]) {
    if (feld !== "name") await seite.locator(`#karte .quiz-schritt[data-feld="${feld}"]`).click();
    const r = await kasten(seite, '#karte button:has-text("Auflösen")');
    assert.ok(r.oben >= 0 && r.unten <= 500, `Auflösen bei ${r.oben}–${r.unten}`);
    assert.equal(await seite.locator("#karte").evaluate((k) => k.scrollHeight > k.clientHeight + 1), false);
  }
  sauber(g);
});

test("Felder einzeln: Enter und Weiter springen, Eingaben bleiben, letztes Feld löst auf", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch");
  const { seite } = g;
  await muskelFrage(seite);
  const sichtbareFelder = () => seite.locator("#karte .quiz-feld:not([hidden]) input").evaluateAll((e) => e.map((x) => x.id));
  assert.deepEqual(await sichtbareFelder(), ["quiz-feld-name"]);
  assert.deepEqual(await seite.locator("#karte .quiz-schritt").allTextContents(), ["Name", "Ursprung", "Ansatz", "Innervation"]);
  await seite.locator("#quiz-feld-name").fill("Psoas major");
  await seite.keyboard.press("Enter");
  assert.deepEqual(await sichtbareFelder(), ["quiz-feld-U"]);
  assert.equal(await seite.evaluate(() => document.activeElement.id), "quiz-feld-U", "Fokus wandert mit");
  await seite.getByRole("button", { name: "Weiter" }).click();
  assert.deepEqual(await sichtbareFelder(), ["quiz-feld-A"]);
  await seite.locator('#karte .quiz-schritt[data-feld="name"]').click();
  assert.equal(await seite.locator("#quiz-feld-name").inputValue(), "Psoas major", "Eingabe bleibt beim Zurückgehen");
  await seite.locator('#karte .quiz-schritt[data-feld="I"]').click();
  assert.equal(await seite.getByRole("button", { name: "Weiter" }).count(), 0, "im letzten Feld kein Weiter");
  await seite.locator("#quiz-feld-I").fill("N. femoralis");
  await seite.keyboard.press("Enter");
  await seite.locator('#karte .quiz-ergebnis[data-feld="name"]').waitFor();
  assert.equal(await seite.locator('#karte .quiz-ergebnis[data-feld="name"]').getAttribute("data-richtig"), "ja");
  sauber(g);
});

// ---- Einstellungen: Fortschritt zurücksetzen (Punkt 3) ----

/** Ersatz-`window.claude` mit einem Dokument im Speicher (wie in quiz.test.mjs); Schreibvorgänge in `window.__schreibvorgaenge`. */
const mitSpeicher = (start) => (seite) =>
  seite.addInitScript((start) => {
    let dokument = { version: 1, geschafft: start };
    window.__schreibvorgaenge = [];
    const db = {
      doc: () => ({
        get: async () => ({ exists: true, data: () => dokument }),
        set: async (obj) => {
          dokument = structuredClone(obj);
          window.__schreibvorgaenge.push(structuredClone(obj));
        },
      }),
    };
    window.claude = { use: async (name) => (name === "db" ? db : name === "user" ? { id: async () => "u1" } : null) };
  }, start);
const KNOCHEN = ["knochen:Os coxae", "knochen:Os sacrum", "knochen:Os coccygis"];
const geschafftText = (seite) => seite.locator("#quiz-stand").textContent();
const oeffneEinstellungen = async (seite) => {
  await seite.locator("#quellen-knopf").click();
  await seite.locator("#einstellungen-knopf").click();
  await seite.locator("#einstellungen").waitFor({ state: "visible" });
};

for (const geraet of ["iPhone 15 hoch", "iPhone 15 quer"]) {
  test(`Zurücksetzen: nur in den Einstellungen, nur mit Bestätigung, danach 10 s Rückgängig (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, geraet, { vorher: mitSpeicher(KNOCHEN) });
    const { seite } = g;
    await quizAn(seite);
    await seite.waitForFunction(() => /^Tippe eine Struktur an\. · 3 von \d+ geschafft$/.test(document.getElementById("quiz-stand").textContent));
    // Raus aus der Quizleiste
    assert.equal(await seite.locator("#quizleiste").getByText("Fortschritt zurücksetzen").count(), 0);
    assert.equal(await seite.locator("#quiz-start").isVisible(), true);
    await oeffneEinstellungen(seite);
    const dialog = await kasten(seite, "#einstellungen");
    assert.ok(dialog.oben >= 0 && dialog.unten <= GERAETE[geraet].hoehe && dialog.rechts <= GERAETE[geraet].breite, JSON.stringify(dialog));
    // Ein Tipp allein löscht nichts: es kommt die Folge, mit Zahl
    assert.equal(await seite.locator("#zuruecksetzen-frage").isHidden(), true);
    await seite.locator("#zuruecksetzen-start").click();
    assert.match(await seite.locator("#zuruecksetzen-folge").innerText(), /^Alle \d+ Strukturen und Wiederholungen werden gelöscht\.$/);
    await seite.waitForTimeout(300);
    assert.match(await geschafftText(seite), /3 von \d+ geschafft/);
    // Abbrechen löscht nichts und nimmt die Rückfrage zurück
    await seite.locator("#zuruecksetzen-nein").click();
    assert.equal(await seite.locator("#zuruecksetzen-frage").isHidden(), true);
    assert.equal(await seite.locator("#zuruecksetzen-start").isVisible(), true);
    assert.match(await geschafftText(seite), /3 von \d+ geschafft/);
    assert.equal(await seite.locator("#rueckgaengig").isHidden(), true);
    // Schließen und wieder öffnen: wieder erst die Frage
    await seite.keyboard.press("Escape");
    await oeffneEinstellungen(seite);
    assert.equal(await seite.locator("#zuruecksetzen-frage").isHidden(), true);
    // Ja: gelöscht, Blatt zu, 10 s Rückgängig
    await seite.locator("#zuruecksetzen-start").click();
    await seite.locator("#zuruecksetzen-ja").click();
    await seite.waitForFunction(() => /^Tippe eine Struktur an\. · 0 von \d+ geschafft$/.test(document.getElementById("quiz-stand").textContent));
    await seite.waitForFunction(() => window.__schreibvorgaenge.at(-1)?.geschafft.length === 0);
    assert.equal(await seite.locator("#einstellungen").isVisible(), false);
    const rueck = seite.locator("#rueckgaengig");
    assert.equal(await rueck.isVisible(), true);
    assert.equal(await rueck.evaluate((e) => e.style.getPropertyValue("--dauer")), "10000ms");
    const lage = await kasten(seite, "#rueckgaengig");
    assert.ok(lage.unten <= GERAETE[geraet].hoehe && lage.oben >= 0 && lage.links >= 0 && lage.rechts <= GERAETE[geraet].breite, JSON.stringify(lage));
    // Rückgängig stellt alles wieder her, auch im Speicher
    await seite.getByRole("button", { name: "Rückgängig" }).click();
    await seite.waitForFunction(() => /^Tippe eine Struktur an\. · 3 von \d+ geschafft$/.test(document.getElementById("quiz-stand").textContent));
    await seite.waitForFunction(() => window.__schreibvorgaenge.at(-1)?.geschafft.length === 3);
    assert.equal(await rueck.isHidden(), true);
    sauber(g);
  });
}

test("Rückgängig verfällt nach 10 Sekunden; die Runde endet beim Zurücksetzen", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { vorher: mitSpeicher(KNOCHEN) });
  const { seite } = g;
  await quizAn(seite);
  await seite.locator("#quiz-start").click();
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  await seite.clock.install();
  await oeffneEinstellungen(seite);
  await seite.locator("#zuruecksetzen-start").click();
  await seite.locator("#zuruecksetzen-ja").click();
  await seite.locator("#rueckgaengig").waitFor({ state: "visible" });
  assert.equal(await seite.locator("#quiz-ende").isHidden(), true, "die Runde läuft nicht mit gelöschtem Stand weiter");
  assert.equal(await seite.locator("#karte").isHidden(), true);
  await seite.clock.fastForward(9_000);
  assert.equal(await seite.locator("#rueckgaengig").isVisible(), true, "nach 9 s noch da");
  await seite.clock.fastForward(1_500);
  assert.equal(await seite.locator("#rueckgaengig").isHidden(), true, "nach 10 s weg");
  assert.equal((await seite.evaluate(() => window.__schreibvorgaenge.at(-1).geschafft)).length, 0, "gelöscht bleibt gelöscht");
  sauber(g);
});

// ---- „Abfrage starten“ wartet auf den Speicher (Punkt 4) ----

/** Ersatz-`window.claude`, dessen Datenbank nie antwortet. Von sich aus gibt die App den Speicher 3 s nach dem Öffnen auf
 *  und startet dann mit dem lokalen Stand (e2e/fehlerfaelle.test.mjs). Hier geht es um das Netz darunter, den Abbruch beim
 *  Start selbst: dafür liegt jene Frist so weit weg, dass sie auch auf langsamen Rechnern nicht dazwischenkommt. */
const mitHaengendemSpeicher = (seite) =>
  seite.addInitScript(() => {
    window.__speicherZeitlimit = 600_000;
    window.claude = { use: () => new Promise(() => {}) };
  });

test("Abfrage starten: sofort Ladezustand, nach 8 s Hinweis und Abbruch", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { vorher: mitHaengendemSpeicher });
  const { seite } = g;
  await quizAn(seite);
  // Die Uhr steht und läuft nur mit fastForward weiter: sonst zählte die Rechenzeit des Tests zu den 8 s dazu.
  await seite.clock.install();
  await seite.clock.pauseAt(new Date(Date.now() + 10_000));
  const start = seite.locator("#quiz-start");
  assert.equal(await start.innerText(), "Abfrage starten");
  assert.equal(await start.getAttribute("aria-busy"), "false");
  await start.click();
  // Sofort: Ring, „Lädt …“, gesperrt
  assert.equal(await start.getAttribute("aria-busy"), "true");
  assert.equal(await start.isDisabled(), true);
  assert.equal(await start.innerText(), "Lädt …");
  const ring = await start.evaluate((e) => {
    const stil = getComputedStyle(e, "::before");
    return { inhalt: stil.content, breite: stil.width };
  });
  // (Der Test läuft mit „weniger Bewegung“: der Ring steht dann still, der Text „Lädt …“ bleibt.)
  assert.deepEqual(ring, { inhalt: '""', breite: "16px" });
  assert.equal(await seite.locator("#quiz-ende").isHidden(), true);
  await seite.clock.fastForward(7_500);
  assert.equal(await start.getAttribute("aria-busy"), "true", "nach 7,5 s wartet er noch");
  await seite.clock.fastForward(1_000);
  // Nach 8 s: Hinweis, Knopf wieder frei, keine Runde
  await seite.waitForFunction(() => document.getElementById("quiz-start").getAttribute("aria-busy") === "false");
  assert.match(await seite.locator("#quiz-hinweis").innerText(), /^Der Speicher antwortet nicht\. Die Abfrage wurde abgebrochen/);
  assert.equal(await start.isEnabled(), true);
  assert.equal(await start.innerText(), "Abfrage starten");
  assert.equal(await seite.locator("#quiz-ende").isHidden(), true);
  assert.equal(await seite.locator("#karte").isHidden(), true);
  // Ein neuer Versuch zeigt den Ring wieder und räumt den Hinweis weg
  await start.click();
  assert.equal(await start.getAttribute("aria-busy"), "true");
  assert.doesNotMatch((await seite.locator("#quiz-hinweis").textContent()) ?? "", /abgebrochen/);
  sauber(g);
});

test("Abfrage starten mit schnellem Speicher: kein hängender Ladezustand", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { vorher: mitSpeicher([]) });
  const { seite } = g;
  await quizAn(seite);
  await seite.locator("#quiz-start").click();
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.equal(await seite.locator("#quiz-start").isHidden(), true);
  assert.equal(await seite.locator("#quiz-start").getAttribute("aria-busy"), "false");
  assert.equal(await seite.locator("#quiz-ende").isVisible(), true);
  sauber(g);
});

// ---- Quiz kompakt (Variante A): eine Zeile oben, keine Ebenen-Leiste, Schritte ohne Überlappung ----
const SCHMAL = [["iPhone 15", 393, 852], ["iPhone SE", 375, 667]];
async function oeffneGroesse(t, breite, hoehe) {
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const dockSichtbar = (seite) => seite.locator("#ebenen").isVisible();

for (const [name, breite, hoehe] of SCHMAL) {
  test(`Offene Frage: Quizleiste höchstens 60 px, auch im freien Üben (${name})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffneGroesse(t, breite, hoehe);
    const { seite } = g;
    await muskelFrage(seite); // freies Üben
    let leiste = await kasten(seite, "#quizleiste");
    assert.ok(leiste.hoehe <= 60, `freies Üben: Leiste ${leiste.hoehe} px`);
    assert.equal(await seite.locator("#quiz-start").isVisible(), false);
    // Frage zu: die Leiste ist wieder die volle
    await seite.evaluate(() => window.__atlas.quiz.tipp(null));
    assert.equal(await seite.locator("#quiz-start").isVisible(), true);
    await seite.locator("#quiz-start").click(); // Runde
    await seite.locator("#karte input").first().waitFor({ state: "visible" });
    leiste = await kasten(seite, "#quizleiste");
    assert.ok(leiste.hoehe <= 60, `Runde: Leiste ${leiste.hoehe} px`);
    sauber(g);
  });
}

test("Ebenen-Leiste: am Handy hoch während Runde und offener Frage weg, danach wieder da; gedreht sichtbar", { timeout: 90_000 }, async (t) => {
  const g = await oeffneGroesse(t, 393, 852);
  const { seite } = g;
  await quizAn(seite);
  assert.equal(await dockSichtbar(seite), true, "Quiz an, noch keine Frage");
  await seite.evaluate(() => window.__atlas.quiz.tipp("femur-r"));
  await seite.locator("#karte .quiz-frage").waitFor();
  assert.equal(await dockSichtbar(seite), false, "offene Frage (freies Üben)");
  // Das Blatt rückt in den frei gewordenen Platz
  assert.ok((await kasten(seite, "#karte")).unten >= 852 - 30, "Blatt bleibt über dem unsichtbaren Dock hängen");
  await seite.evaluate(() => window.__atlas.quiz.tipp(null));
  assert.equal(await dockSichtbar(seite), true, "Frage zu");
  await seite.locator("#quiz-start").click();
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.equal(await dockSichtbar(seite), false, "Runde");
  // Mitten in der Frage gedreht: quer steht das Dock links, ohne das Blatt zu berühren; zurück wieder weg
  await seite.setViewportSize({ width: 852, height: 393 });
  assert.equal(await dockSichtbar(seite), true, "quer");
  const [dock, karte] = [await kasten(seite, "#ebenen"), await kasten(seite, "#karte")];
  assert.ok(dock.rechts <= karte.links, `Dock ${dock.rechts} überlappt Blatt ${karte.links}`);
  await seite.setViewportSize({ width: 393, height: 852 });
  assert.equal(await dockSichtbar(seite), false, "wieder hoch");
  await seite.locator("#quiz-ende").click();
  assert.equal(await dockSichtbar(seite), true, "Runde beendet");
  // Quiz mitten in der Runde ausschalten: auch dann ist das Dock wieder da
  await seite.locator("#quiz-start").click();
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  await seite.locator("#quiz-an").uncheck();
  assert.equal(await dockSichtbar(seite), true, "Quiz aus");
  sauber(g);
});

test("Ebenen-Leiste bleibt auf dem iPad quer immer sichtbar", { timeout: 90_000 }, async (t) => {
  const g = await oeffneGroesse(t, 1194, 834);
  const { seite } = g;
  await quizAn(seite);
  await seite.locator("#quiz-start").click();
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.equal(await dockSichtbar(seite), true);
  sauber(g);
});

for (const [geraet, id, ebene] of [["iPhone SE hoch", "femur-r", null], ["iPhone SE hoch", MUSKEL, "muskeln"], ["iPhone 15 hoch", "os-coxae-r", null]]) {
  test(`Auflösung: das Gefragte liegt über dem Blatt, Ebenen-Leiste erst danach wieder da (${geraet}, ${id})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, geraet);
    const { seite } = g;
    if (ebene) await seite.evaluate((e) => window.__atlas.zeigeEbene(e, true), ebene);
    await quizAn(seite);
    await seite.evaluate((x) => window.__atlas.quiz.tipp(x), id);
    await seite.locator("#karte .quiz-frage").waitFor({ state: "visible" });
    await seite.getByRole("button", { name: "Auflösen" }).click();
    await seite.locator('#karte[data-quiz="wertung"]').waitFor();
    await seite.waitForTimeout(500);
    const l = await seite.evaluate((x) => {
      const v = window.__atlas.viewer;
      return { y: v.bildschirmPosition(v.rahmenVonObjekten([x]).mitte).y, blatt: document.getElementById("karte").getBoundingClientRect().top, dock: getComputedStyle(document.querySelector(".ebenen")).visibility };
    }, id);
    if (process.env.BILD) await seite.screenshot({ path: `${process.env.BILD}/aufl-${geraet.slice(7, 9)}-${id}.png` });
    assert.ok(l.y > 60 && l.y < l.blatt - 20, `verdeckt: ${JSON.stringify(l)}`);
    assert.ok(l.blatt >= GERAETE[geraet].hoehe * 0.38, `Blatt zu hoch: ${JSON.stringify(l)}`);
    assert.equal(l.dock, "hidden");
    const loesung = await kasten(seite, "#karte .quiz-ergebnis:first-of-type p:nth-of-type(3)");
    const fuss = await kasten(seite, "#karte .quiz-fuss");
    assert.ok(loesung.unten <= fuss.oben + 6, `Lösung unter der Fußzeile: ${loesung.unten} > ${fuss.oben}`);
    await seite.evaluate(() => window.__atlas.quiz.tipp(null));
    assert.equal(await seite.locator(".ebenen").evaluate((e) => getComputedStyle(e).visibility), "visible");
    sauber(g);
  });
}

// ---- Lange Rückmeldung aufgeklappt („Mehr“): „Weiter“ bleibt ohne Scrollen frei, das Gefragte bleibt sichtbar ----
GERAETE["iPhone SE quer"] = { breite: 667, hoehe: 375 };
for (const geraet of ["iPhone SE hoch", "iPhone 15 quer", "iPhone SE quer"]) {
  test(`„Mehr“ in der Rückmeldung: „Weiter“ steht sofort und beim Scrollen frei (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, geraet);
    const { seite } = g;
    await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
    await quizAn(seite);
    await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
    await seite.evaluate((id) => window.__atlas.quiz.tipp(id), MUSKEL);
    await seite.locator('#karte .quiz-schritt[data-feld="Funktion"]').click();
    // immer eine falsche Antwort: nur dann steht die lange Rückmeldung da (richtige Lösung und ganze Karte)
    await seite.locator("#karte .antwort-chip", { hasNotText: "stärkster" }).first().click();
    await seite.locator("#karte .antwort-mehr").click();
    const messen = () =>
      seite.evaluate((id) => {
        const karte = document.getElementById("karte");
        const k = karte.getBoundingClientRect();
        const knopf = karte.querySelector(".antwort-weiter");
        const w = knopf.getBoundingClientRect();
        const text = karte.querySelector(".antwort-text").getBoundingClientRect();
        const v = window.__atlas.viewer;
        const p = v.bildschirmPosition(v.rahmenVonObjekten([id]).mitte);
        return {
          weiter: [w.top, w.bottom], karte: [k.top, k.bottom], textRechts: text.right, weiterLinks: w.left, ueberstand: karte.scrollHeight - karte.clientHeight,
          frei: knopf.contains(document.elementFromPoint((w.left + w.right) / 2, (w.top + w.bottom) / 2)),
          gefragtesFrei: p.y > 0 && (p.y < k.top || p.x < k.left),
        };
      }, MUSKEL);
    for (const anteil of [0, 0.5, 1]) {
      await seite.locator("#karte").evaluate((k, a) => (k.scrollTop = (k.scrollHeight - k.clientHeight) * a), anteil);
      const m = await messen();
      const ort = `${geraet}, gescrollt ${anteil}: ${JSON.stringify(m)}`;
      assert.ok(m.ueberstand > 0, `Text zu kurz für den Test. ${ort}`);
      assert.ok(m.frei && m.weiter[0] >= m.karte[0] && m.weiter[1] <= m.karte[1] + 0.5, `„Weiter“ nicht frei. ${ort}`);
      assert.ok(m.textRechts <= m.weiterLinks, `„Weiter“ liegt über dem Text. ${ort}`);
      assert.ok(m.gefragtesFrei, `Gefragtes verdeckt. ${ort}`);
    }
    await seite.locator("#karte .antwort-weiter").click();
    sauber(g);
  });
}
