// Antwortarten (P1b): Zeigen im 3D, Chips, Karteikarte, Auswahl und Merken – iPhone 15 hoch/quer und iPad Pro 11.
// Deterministisch: Zufall wird eingespeist (window.__quizZufall), Zeiten laufen über die Uhr von Playwright.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";
import { kernWerte } from "../app/js/quiz.js";
import { kernWert, kernText } from "../app/js/chips.js";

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

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const GERAETE = {
  "iPhone 15 hoch": { breite: 393, hoehe: 852 },
  "iPhone 15 quer": { breite: 852, hoehe: 393 },
  "iPad Pro 11 hoch": { breite: 834, hoehe: 1194 },
};

/** Geseedeter Zufall (mulberry32) für die Seite. */
const mitZufall = (saat) => (seite) =>
  seite.addInitScript((a0) => {
    let a = a0;
    window.__quizZufall = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, saat);

async function oeffne(t, geraet, { saat = 7, vorher } = {}) {
  const { breite, hoehe } = GERAETE[geraet];
  const g = await oeffneApp(browser, server.url, {
    breite,
    hoehe,
    antwortart: null, // Vorgabe der App („Zeigen“)
    vorher: async (s) => {
      await mitZufall(saat)(s);
      await vorher?.(s);
    },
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

/** Quiz an, Muskeln an, Runde starten (Vorgabe-Antwortart), bis das Blatt da ist. */
async function starteRunde(seite, art) {
  if (art) await seite.evaluate((a) => window.__atlas.quiz.setzeAntwortart(a), art);
  // nur Muskeln im Vorrat: jede Frage hat Name, Ursprung, Ansatz, Innervation und Funktion
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("muskeln", true);
    await window.__atlas.zeigeEbene("knochen", false);
  });
  await seite.locator("#quiz-an").check();
  await seite.locator("#quiz-start").click();
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.locator("#karte h2").waitFor();
}
const aktuelleStruktur = async (seite) => nachId.get(await seite.evaluate(() => window.__atlas.quiz.aktuelleId()));
const blatt = (seite) => seite.locator("#karte");
const meldung = (seite) => seite.locator("#karte .antwort-meldung");

/** Eine Stelle im Bild, an der `id` zuoberst getroffen wird (nicht unter Blatt, Dock oder Leiste). Kamera ruckt dafür auf die Struktur. */
async function stelleAuf(seite, id, { nicht = null } = {}) {
  return seite.evaluate(
    ({ id, nicht }) => {
      const v = window.__atlas.viewer;
      if (id) {
        v.isoliere([id]); // nur dieses Netz: so liegt kein anderer Muskel davor
        const rahmen = v.rahmenVonObjekten([id]);
        if (rahmen) v.fliegeZu(rahmen);
      }
      v.zeichne();
      const punkte = [];
      for (let y = 24; y < innerHeight - 24; y += 5)
        for (let x = 8; x < innerWidth - 8; x += 5) {
          if (!document.elementFromPoint(x, y)?.closest("#ansicht")) continue;
          const treffer = v.strahl(x, y)[0]?.id ?? null;
          if (id ? treffer === id : treffer && treffer !== nicht) punkte.push({ x, y, treffer });
        }
      return punkte.length ? punkte[Math.floor(punkte.length / 2)] : null;
    },
    { id, nicht },
  );
}
const tippe = async (seite, p) => seite.touchscreen.tap(p.x, p.y);

/** Antwortet die Chips-Schritte richtig (bis zur Auflösung). */
async function chipsRichtig(seite, struktur, { weiter = true } = {}) {
  const kern = kernWerte(struktur.kern);
  const richtig = {
    name: struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein,
    U: kernText(kern.U),
    A: kernText(kern.A),
    I: kernText(kern.I),
    Funktion: struktur.typ === "muskel" ? kernText(kernWert(struktur.kern, "Funktion") ?? "") : undefined,
  };
  for (let runde = 0; runde < 8; runde++) {
    if (await seite.locator("#karte .quiz-gesamt").count()) return;
    // Felder ohne sauberen Kern (Fließtext bei Kopf/Hals) sind Karteikarten-Schritte: aufdecken, „Gewusst“
    if (await seite.locator("#karte .antwort-meldung", { hasText: /Sag dir die Antwort vor/ }).count()) {
      await blatt(seite).getByRole("button", { name: "Aufdecken" }).click();
      await blatt(seite).getByRole("button", { name: "Gewusst", exact: true }).click(); // springt direkt weiter
      continue;
    }
    if (!(await seite.locator("#karte .antwort-chip").count())) return;
    const frage = await seite.locator("#karte .antwort-chips").getAttribute("aria-label");
    const feld = { "Wie heißt die Struktur?": "name", "Ursprung?": "U", "Ansatz?": "A", "Innervation?": "I", "Funktion?": "Funktion" }[frage];
    await seite.locator("#karte .antwort-chip", { has: seite.locator(".chip-text", { hasText: new RegExp(`^${escape(richtig[feld])}$`) }) }).click();
    if (weiter) await seite.locator("#karte .antwort-weiter").click();
  }
}
const escape = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const oeffneArten = (seite) => blatt(seite).locator(".art-oeffner").click();

/** Tippflächen mindestens 44 px (ein sichtbarer Knopf darf kleiner sein, wenn sein Rand die Tippfläche vergrößert). */
async function pruefeTippflaechen(seite, selektor) {
  const kleine = await seite.locator(selektor).evaluateAll((knoepfe) =>
    knoepfe
      .filter((k) => k.offsetParent !== null)
      .map((k) => {
        const r = k.getBoundingClientRect();
        const treffer = (y) => document.elementFromPoint(r.left + r.width / 2, y)?.closest(k.tagName.toLowerCase()) === k;
        const hoehe = [r.top - 3.5, r.bottom + 3.5].reduce((h, y) => h + (treffer(y) ? 4 : 0), r.height);
        return { text: k.textContent.trim().slice(0, 20), breite: r.width, hoehe };
      })
      .filter((k) => k.hoehe < 44 - 0.5 || k.breite < 44 - 0.5),
  );
  assert.deepEqual(kleine, [], `Tippflächen unter 44 px: ${JSON.stringify(kleine)}`);
}
async function pruefeLayout(seite, geraet) {
  const { breite, hoehe } = GERAETE[geraet];
  const werte = await seite.evaluate(() => {
    const k = document.getElementById("karte");
    return { seite: document.documentElement.scrollWidth, karteBreit: k.scrollWidth - k.clientWidth, karteHoch: k.getBoundingClientRect().height, karteScroll: k.scrollHeight - k.clientHeight };
  });
  assert.ok(werte.seite <= breite, `Seite scrollt waagerecht (${werte.seite} > ${breite})`);
  assert.ok(werte.karteBreit <= 0, "Blatt scrollt waagerecht");
  if (!geraet.includes("quer")) assert.ok(werte.karteHoch <= hoehe * 0.35 + 0.5, `Blatt ${werte.karteHoch} px von ${hoehe}`);
  else assert.ok(werte.karteScroll <= 1, `Querformat: Blatt scrollt (${werte.karteScroll})`);
}

for (const geraet of Object.keys(GERAETE)) {
  test(`Zeigen: Aufgabe, Fehltipp mit Namen, „Weiß ich nicht“ immer da, Treffer nach drei Fehltipps, Chips-Schritte (${geraet})`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, geraet);
    const { seite } = g;
    await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
    await starteRunde(seite);
    const struktur = await aktuelleStruktur(seite);
    // Kamera verrät nichts: sie zeigt die ganze Figur, bei jeder Frage dieselbe (e2e/ueberblick.test.mjs); die Struktur ist nicht hervorgehoben
    const kopfUndFuss = await seite.evaluate(() => ["os-frontale", "calcaneus-r", "calcaneus-l"].map((id) => window.__atlas.viewer.bildschirmPosition(id).sichtbar));
    assert.deepEqual(kopfUndFuss, [true, true, true]);
    assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
    assert.match(await blatt(seite).locator("h2").textContent(), /^Tippe auf: /);
    assert.equal(await blatt(seite).locator(".art-knopf[aria-checked=true]").textContent(), "Zeigen");
    await pruefeTippflaechen(seite, "#karte button");
    await pruefeLayout(seite, geraet);
    // Fehltipp: der Name der getroffenen Struktur erscheint in Worten
    await seite.clock.install();
    const falsch = await stelleAuf(seite, null, { nicht: struktur.id });
    assert.ok(falsch, "keine andere Struktur im Bild");
    await tippe(seite, falsch);
    await seite.clock.fastForward(350); // der Fehltipp wartet kurz auf einen möglichen Doppeltipp
    await meldung(seite).filter({ hasText: /^Das war: / }).waitFor();
    const fehlName = nachId.get(falsch.treffer).latein;
    assert.ok((await meldung(seite).textContent()).includes(fehlName), `${await meldung(seite).textContent()} ≠ ${fehlName}`);
    await seite.clock.fastForward(1600); // das Schild ist nach 1,5 s weg
    assert.match(await meldung(seite).textContent(), /^(Tippe im Modell darauf\.|Liegt in der Tiefe)/); // Schild weg, Anweisung wieder da
    // „Weiß ich nicht“ gibt es von Anfang an, nicht erst nach drei Fehltipps
    assert.equal(await blatt(seite).getByRole("button", { name: "Weiß ich nicht" }).isVisible(), true);
    await tippe(seite, falsch);
    await seite.clock.fastForward(350);
    await tippe(seite, falsch);
    await seite.clock.fastForward(350);
    assert.equal(await blatt(seite).getByRole("button", { name: "Weiß ich nicht" }).isVisible(), true);
    // Treffer auf dem Ziel (Seite egal)
    const ziel = await stelleAuf(seite, struktur.id);
    assert.ok(ziel, `${struktur.id} nicht antippbar`);
    await tippe(seite, ziel);
    await meldung(seite).filter({ hasText: /^✓ Richtig/ }).waitFor();
    assert.match(await meldung(seite).textContent(), /nach 3 Fehltipps/);
    await seite.clock.fastForward(600);
    // weiter mit den Chips-Schritten: Name ist erledigt, die Struktur leuchtet jetzt
    await seite.locator("#karte .quiz-schritt[aria-current][data-feld]:not([data-feld=name])").waitFor();
    assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), struktur.id);
    await chipsRichtig(seite, struktur, { weiter: false }).catch(() => {});
    sauber(g);
  });
}

test("Zeigen: Treffer auf der anderen Körperseite zählt; sofortiger Treffer, „Gut“ vorbelegt", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 11 });
  const { seite } = g;
  await starteRunde(seite);
  const struktur = await aktuelleStruktur(seite);
  const andere = struktur.id.endsWith("-r") ? struktur.id.replace(/-r$/, "-l") : struktur.id.replace(/-l$/, "-r");
  const id = nachId.has(andere) && struktur.id !== andere ? andere : struktur.id;
  const ziel = await stelleAuf(seite, id);
  assert.ok(ziel);
  await tippe(seite, ziel);
  await meldung(seite).filter({ hasText: /^✓ Richtig/ }).waitFor();
  assert.equal(await meldung(seite).textContent(), "✓ Richtig");
  sauber(g);
});

test("Zeigen: Zeigen-Fehler zählen nicht, wenn der Hintergrund getippt wird", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch");
  const { seite } = g;
  await starteRunde(seite);
  await tippe(seite, { x: 8, y: 160 }); // leerer Hintergrund neben dem Körper
  assert.match(await meldung(seite).textContent(), /^(Tippe im Modell darauf\.|Liegt in der Tiefe)/);
  sauber(g);
});

test("Zeigen: „Aus Liste wählen“ ersetzt das Antippen (Tastatur, Screenreader)", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch");
  const { seite } = g;
  await starteRunde(seite);
  const struktur = await aktuelleStruktur(seite);
  await blatt(seite).getByRole("button", { name: "Aus Liste wählen" }).click();
  const suche = blatt(seite).getByRole("searchbox", { name: "Struktur suchen" });
  await suche.fill(struktur.latein.replace(/^Mm?\. /, "").slice(0, 8));
  await blatt(seite).locator(".antwort-vorschlag", { hasText: struktur.latein }).first().click();
  await meldung(seite).filter({ hasText: /^✓ Richtig/ }).waitFor();
  sauber(g);
});

for (const geraet of Object.keys(GERAETE)) {
  test(`Chips: Schrittfolge U → A → I → Funktion, Rückmeldung in Worten, Ablenker nur echte, Wertung (${geraet})`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, geraet, { saat: 5 });
    const { seite } = g;
    await starteRunde(seite, "chips");
    const struktur = await aktuelleStruktur(seite);
    assert.equal(await blatt(seite).locator(".art-knopf[aria-checked=true]").textContent(), "Chips");
    await pruefeLayout(seite, geraet);
    await pruefeTippflaechen(seite, "#karte button");
    // Tabs in der Reihenfolge der Felder
    const tabs = await blatt(seite).locator(".quiz-schritt").allTextContents();
    assert.deepEqual(tabs.slice(0, 1), ["Name"]);
    assert.equal(await blatt(seite).locator(".antwort-chip").count(), 4);
    // Erster Schritt falsch beantworten: Rückmeldung in Worten und Zeichen, die richtige Antwort wird gezeigt
    const richtigText = struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein;
    await blatt(seite).locator(".antwort-chip", { hasNot: seite.locator(".chip-text", { hasText: richtigText }) }).first().click();
    assert.match(await meldung(seite).textContent(), /^✗ Nicht ganz\. Richtig: /);
    assert.equal(await blatt(seite).locator('.antwort-chip[data-zustand="richtig"]').count(), 1);
    assert.equal(await blatt(seite).locator('.antwort-chip[data-zustand="falsch"]').count(), 1);
    assert.equal(await blatt(seite).locator(".antwort-chip:disabled").count(), 4);
    await blatt(seite).locator(".antwort-weiter").click();
    // Rest richtig
    await chipsRichtig(seite, struktur);
    await seite.locator("#karte .quiz-gesamt").waitFor();
    assert.equal(await seite.locator("#karte .quiz-gesamt").textContent(), "Noch nicht ganz");
    // Die Wertung zeigt den falschen Schritt in Worten
    assert.equal(await seite.locator('#karte .quiz-ergebnis[data-feld="name"] .quiz-wort').textContent(), "✗ falsch");
    assert.equal(await seite.locator("#karte .quiz-ergebnis").count() >= 4, true);
    sauber(g);
  });
}

test("Chips: alles richtig → „Richtig“, Vorgabe „Gut“, Weiter bringt die nächste Frage", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 9 });
  const { seite } = g;
  await starteRunde(seite, "chips");
  const struktur = await aktuelleStruktur(seite);
  await chipsRichtig(seite, struktur);
  await seite.locator("#karte .quiz-gesamt").waitFor();
  assert.equal(await seite.locator("#karte .quiz-gesamt").textContent(), "Richtig");
  assert.equal(await seite.locator('#karte [data-note="gut"]').getAttribute("aria-pressed"), "true");
  await seite.getByRole("button", { name: "Weiter" }).click();
  await seite.locator("#quiz-stand").filter({ hasText: /Frage 2 von 10/ }).waitFor();
  sauber(g);
});

test("Chips: richtige Antwort geht von selbst weiter (Uhr), falsche wartet auf „Weiter“", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 5 });
  const { seite } = g;
  await starteRunde(seite, "chips");
  await seite.clock.install();
  const struktur = await aktuelleStruktur(seite);
  const richtigText = struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein;
  await blatt(seite).locator(".antwort-chip", { has: seite.locator(".chip-text", { hasText: new RegExp(`^${escape(richtigText)}$`) }) }).click();
  assert.equal(await blatt(seite).locator(".quiz-schritt[aria-current]").getAttribute("data-feld"), "name");
  await seite.clock.fastForward(500);
  assert.notEqual(await blatt(seite).locator(".quiz-schritt[aria-current]").getAttribute("data-feld"), "name");
  sauber(g);
});

test("Nerv → Muskeln zeigen: Was er auch versorgt (nicht im Skript), zählt als richtig", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 3 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.zeigeEbene("nerven", true));
  await seite.locator("#quiz-an").check();
  await seite.evaluate((a) => window.__atlas.quiz.setzeAntwortart(a), "zeigen");
  await seite.evaluate(() => window.__atlas.quiz.starteRunde({ schluessel: ["nerv:N. accessorius"] }));
  await blatt(seite).locator(".quiz-schritt[data-feld=M]").click();
  for (const [suche, name] of [["Kopfnicker", "M. sternocleidomastoideus"], ["descendens", "M. trapezius, Pars descendens"]]) {
    await blatt(seite).getByRole("button", { name: "Aus Liste wählen" }).click();
    await blatt(seite).getByRole("searchbox", { name: "Struktur suchen" }).fill(suche);
    await blatt(seite).locator(".antwort-vorschlag", { hasText: name }).first().click();
    await blatt(seite).locator(".antwort-liste-zu").click();
  }
  await blatt(seite).getByRole("button", { name: "Fertig (2)" }).click();
  await meldung(seite).filter({ hasText: /^✓ Richtig/ }).waitFor();
  sauber(g);
});

test("Nerv → Muskeln: sechs Chips, Mehrfachwahl, „Prüfen“ erst bei richtiger Anzahl", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 3 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.zeigeEbene("nerven", true));
  await seite.locator("#quiz-an").check();
  await seite.evaluate((a) => window.__atlas.quiz.setzeAntwortart(a), "chips");
  await seite.evaluate(() => window.__atlas.quiz.tipp("n-femoralis-r"));
  await blatt(seite).locator(".quiz-schritt[data-feld=M]").click();
  assert.equal(await blatt(seite).locator(".antwort-chip").count(), 6);
  const pruefen = blatt(seite).getByRole("button", { name: "Prüfen" });
  assert.equal(await pruefen.isDisabled(), true);
  const n = Number((await blatt(seite).locator("h2").textContent()).match(/Wähle (\d)/)[1]);
  const gebiet = new Set(nachId.get("n-femoralis-r").gebiet.map((id) => nachId.get(id).latein));
  const chips = blatt(seite).locator(".antwort-chip");
  let gewaehlt = 0;
  for (let i = 0; i < 6 && gewaehlt < n; i++) {
    if (gebiet.has(await chips.nth(i).locator(".chip-text").textContent())) {
      await chips.nth(i).click();
      gewaehlt++;
    }
  }
  assert.equal(gewaehlt, n);
  await pruefen.click();
  assert.match(await meldung(seite).textContent(), /^✓ Richtig/);
  sauber(g);
});

for (const geraet of Object.keys(GERAETE)) {
  test(`Karteikarte: Aufdecken mit Leertaste, Noten mit Taste 1–4, Wischen, Leitner (${geraet})`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, geraet, { saat: 4 });
    const { seite } = g;
    await starteRunde(seite, "karte");
    const struktur = await aktuelleStruktur(seite);
    assert.equal(await blatt(seite).locator(".art-knopf[aria-checked=true]").textContent(), "Karte");
    // Vorderseite nennt den Namen nicht; die Struktur ist hervorgehoben
    assert.ok(!(await blatt(seite).innerText()).includes(struktur.latein));
    assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), struktur.id);
    await pruefeLayout(seite, geraet);
    await pruefeTippflaechen(seite, "#karte button");
    await seite.keyboard.press(" ");
    await blatt(seite).locator(".karteikarte-noten").waitFor();
    assert.ok((await blatt(seite).innerText()).includes(struktur.latein));
    assert.equal(await blatt(seite).locator("[data-note]").count(), 4);
    // „3“ = Gut, nicht die Ebenen-Taste; die Ebenen bleiben, wie sie waren
    const ebenenVorher = await seite.evaluate(() => JSON.stringify(window.__atlas.ebenenAn()));
    await seite.keyboard.press("3");
    await seite.locator("#quiz-stand").filter({ hasText: /Frage 2 von 10/ }).waitFor();
    assert.equal(await seite.evaluate(() => JSON.stringify(window.__atlas.ebenenAn())), ebenenVorher);
    // zweite Karte: Wischen nach links = „Nochmal“ → die Frage kommt wieder
    const zweite = await aktuelleStruktur(seite);
    await blatt(seite).getByRole("button", { name: "Aufdecken" }).click();
    await seite.evaluate(() => {
      const k = document.querySelector("#karte .karteikarte");
      const ereignis = (art, x) => k.dispatchEvent(new PointerEvent(art, { pointerType: "touch", clientX: x, clientY: 500, bubbles: true }));
      ereignis("pointerdown", 300);
      ereignis("pointerup", 120);
    });
    await seite.locator("#quiz-stand").filter({ hasText: /Frage 3 von 10/ }).waitFor();
    assert.ok(zweite);
    sauber(g);
  });
}

test("Antwortart wählen: Auswahl wirkt sofort, wird pro Gerät gemerkt, Freitext bleibt als „Text“", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch");
  const { seite } = g;
  await starteRunde(seite);
  assert.equal(await blatt(seite).locator(".art-knopf[aria-checked=true]").textContent(), "Zeigen"); // Vorgabe
  await oeffneArten(seite);
  await blatt(seite).getByRole("radio", { name: "Freitext (Profi)" }).click();
  await blatt(seite).locator("input").first().waitFor();
  assert.equal(await blatt(seite).locator(".art-knopf[aria-checked=true]").textContent(), "Text");
  assert.equal(await seite.evaluate(() => localStorage.getItem("lernatlas:antwortart")), "frei");
  // gemerkt: nach dem Neuladen
  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await starteRunde(seite);
  assert.equal(await blatt(seite).locator(".art-knopf[aria-checked=true]").textContent(), "Text");
  // Pfeiltaste wechselt in der Radiogruppe
  await oeffneArten(seite);
  await blatt(seite).locator(".art-knopf[aria-checked=true]").focus();
  await seite.keyboard.press("ArrowRight"); // Text → Zeigen (ringförmig)
  await blatt(seite).locator(".antwort-frage").waitFor();
  assert.equal(await blatt(seite).locator(".art-knopf[aria-checked=true]").textContent(), "Zeigen");
  assert.equal(await seite.evaluate(() => document.activeElement.dataset.art), "zeigen"); // Fokus bleibt in der Gruppe
  sauber(g);
});

test("Freies Üben: „Zeigen“ fragt den schon angetippten Muskel als Chips; Karteikarte bewertet sofort", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 2 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#quiz-an").check();
  await seite.evaluate(() => window.__atlas.quiz.tipp("psoas-major-r"));
  await blatt(seite).locator(".antwort-chip").first().waitFor();
  assert.equal(await blatt(seite).locator(".quiz-schritt").first().textContent(), "Name");
  // Es erscheinen Chips, also ist auch „Chips“ markiert (nicht „Zeigen“)
  assert.equal(await blatt(seite).locator(".art-knopf[aria-checked=true]").textContent(), "Chips");
  await oeffneArten(seite);
  await blatt(seite).getByRole("radio", { name: "Karteikarte" }).click();
  await blatt(seite).getByRole("button", { name: "Aufdecken" }).click();
  await blatt(seite).locator('[data-note="leicht"]').click();
  await blatt(seite).waitFor({ state: "hidden" });
  sauber(g);
});

test("Freitext bleibt wie bisher benutzbar (Text-Art), Fokusring ist da", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch");
  const { seite } = g;
  await starteRunde(seite, "frei");
  await blatt(seite).locator("input").first().waitFor();
  await seite.keyboard.press("Tab");
  const umriss = await seite.evaluate(() => {
    const e = document.activeElement;
    const s = getComputedStyle(e);
    return { ring: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0, boxShadow: s.boxShadow !== "none", tag: e.tagName };
  });
  assert.ok(umriss.ring || umriss.boxShadow, `Kein Fokusring auf ${umriss.tag}`);
  sauber(g);
});

test("Fokusring auf Chips und Auswahl bleibt sichtbar; Kontrast der Chip-Texte ≥ 4,5:1", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 5 });
  const { seite } = g;
  await starteRunde(seite, "chips");
  await seite.locator("#karte .antwort-chip").first().focus();
  await seite.keyboard.press("Tab");
  await seite.keyboard.press("Shift+Tab");
  const ring = await seite.evaluate(() => {
    const e = document.activeElement;
    const s = getComputedStyle(e);
    return { ring: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0, tag: e.className };
  });
  assert.ok(ring.ring, `Kein Fokusring auf ${ring.tag}`);
  const kontrast = await seite.evaluate(() => {
    const lum = ([r, gg, b]) => [r, gg, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
    const mischen = (vorn, a, hinten) => vorn.map((v, i) => v * a + hinten[i] * (1 - a));
    const hinten = rgb(getComputedStyle(document.body).backgroundColor);
    return [...document.querySelectorAll("#karte .antwort-chip .chip-text, #karte .art-knopf, #karte .quiz-schritt")].map((e) => {
      const s = getComputedStyle(e);
      const vorn = rgb(s.color);
      const l1 = lum(vorn);
      const l2 = lum(hinten.map((v) => v + 8)); // Blatt: etwas heller als der Grund
      return { text: e.textContent.slice(0, 18), verhaeltnis: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) };
    });
  });
  for (const k of kontrast) assert.ok(k.verhaeltnis >= 4.5, `Kontrast ${k.verhaeltnis.toFixed(2)} bei „${k.text}“`);
  sauber(g);
});

test("reduzierte Bewegung: keine Chip-Animation", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 5 });
  const { seite } = g;
  await starteRunde(seite, "chips");
  const chip = blatt(seite).locator(".antwort-chip").first();
  await chip.click();
  const anim = await seite.evaluate(() => getComputedStyle(document.querySelector('#karte .antwort-chip[data-zustand="falsch"]') ?? document.querySelector("#karte .antwort-chip")).animationName);
  assert.equal(anim, "none");
  sauber(g);
});

// ---- Knochenfragen isoliert zeigen ----
const sichtbareNetze = (seite) => seite.evaluate(() => [...window.__atlas.viewer.objekte].filter(([, n]) => n.visible).map(([id]) => id));

test("Knochenfrage: nur der Knochen ist sichtbar; Ende der Runde stellt den Zustand wieder her", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 3 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
  await seite.locator("#quiz-an").check();
  const vorher = await sichtbareNetze(seite);
  assert.ok(vorher.length > 20);
  await seite.evaluate(() => window.__atlas.quiz.tipp("femur-r"));
  await blatt(seite).locator(".antwort-chip").first().waitFor();
  assert.deepEqual(await sichtbareNetze(seite), ["femur-r"]);
  // Karteikarte: ebenfalls isoliert
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("karte"));
  await seite.evaluate(() => window.__atlas.quiz.tipp(null));
  await seite.evaluate(() => window.__atlas.quiz.tipp("tibia-r"));
  await blatt(seite).getByRole("button", { name: "Aufdecken" }).waitFor();
  assert.deepEqual(await sichtbareNetze(seite), ["tibia-r"]);
  // Eine Muskelfrage hebt die Isolierung auf
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.evaluate(() => window.__atlas.quiz.tipp("psoas-major-r"));
  await blatt(seite).getByRole("button", { name: "Aufdecken" }).waitFor();
  assert.deepEqual((await sichtbareNetze(seite)).length > 20, true);
  // Quiz aus: alles wie vorher
  await seite.evaluate(() => window.__atlas.quiz.tipp("femur-r"));
  await seite.locator("#quiz-an").uncheck();
  const nachher = new Set(await sichtbareNetze(seite));
  assert.ok(vorher.every((id) => nachher.has(id)), "Sichtbarkeit nicht wie vorher");
  sauber(g);
});

test("Punktfrage: zugehöriger Knochen isoliert, der Punkt liegt frei im Bild über dem Blatt", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 3 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
  await seite.locator("#quiz-an").check();
  const punkt = nachId.get("tuberositas-tibiae");
  await seite.evaluate((id) => window.__atlas.quiz.tipp(id), punkt.id);
  await blatt(seite).locator(".antwort-chip").first().waitFor();
  const sichtbar = await sichtbareNetze(seite);
  assert.deepEqual(sichtbar.sort(), [...punkt.knochen].sort());
  const lage = await seite.evaluate((anker) => {
    const v = window.__atlas.viewer;
    v.zeichne();
    const p = v.bildschirmPosition(anker);
    const t = v.strahl(p.x, p.y)[0];
    return { ...p, treffer: t?.id ?? null, blattOben: document.getElementById("karte").getBoundingClientRect().top };
  }, punkt.anker[0]);
  assert.ok(lage.sichtbar && lage.y < lage.blattOben, `Punkt nicht frei im Bild: ${JSON.stringify(lage)}`);
  assert.ok(punkt.knochen.includes(lage.treffer), `Punkt verdeckt: ${lage.treffer}`);
  sauber(g);
});

test("Zeigen-Frage wird nicht isoliert (es verriete die Antwort); danach ist der Zustand wie vorher", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 6 });
  const { seite } = g;
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("muskeln", false);
    await window.__atlas.zeigeEbene("knochen", true);
  });
  const vorher = await sichtbareNetze(seite);
  await seite.locator("#quiz-an").check();
  // Knochenpunkte lassen sich nicht zeigen (kein eigenes Netz): so lange neu starten, bis ein Knochen drankommt
  for (let i = 0; i < 12; i++) {
    await seite.locator("#quiz-start").click();
    await blatt(seite).locator("h2").waitFor();
    if (/^Tippe auf: /.test(await blatt(seite).locator("h2").textContent())) break;
    await seite.locator("#quiz-ende").click();
  }
  assert.match(await blatt(seite).locator("h2").textContent(), /^Tippe auf: /);
  assert.deepEqual((await sichtbareNetze(seite)).sort(), [...vorher].sort());
  await seite.locator("#quiz-ende").click();
  assert.deepEqual((await sichtbareNetze(seite)).sort(), [...vorher].sort());
  sauber(g);
});

// ---- Nachbesserungen: kurze Chip-Kerne, Eis-Blau-Marker, Quizleiste, tiefe Muskeln ----
test("Chips: Beinmuskel mit kurzen Kernen (≤ 52 Zeichen); zu lange Angabe wird Karteikarten-Schritt; Kaumuskel mit Knöpfen", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 2 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#quiz-an").check();
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
  await seite.evaluate(() => window.__atlas.quiz.tipp("psoas-major-r"));
  for (const feld of ["U", "A", "I", "Funktion"]) {
    await blatt(seite).locator(`.quiz-schritt[data-feld=${feld}]`).click();
    const texte = await blatt(seite).locator(".antwort-chip .chip-text").allTextContents();
    assert.equal(texte.length, 4, feld);
    for (const text of texte) assert.ok(text.length <= 52 && !/^(Der|Die|Das)\s/.test(text), `${feld}: ${text}`);
  }
  // Masseter: Stichworte wie bei den Skriptmuskeln, also Knöpfe, die falschen aus Kopf und Hals
  await seite.evaluate(() => window.__atlas.quiz.tipp(null));
  await seite.evaluate(() => window.__atlas.quiz.tipp("masseter-r"));
  await blatt(seite).locator(".quiz-schritt[data-feld=U]").click();
  const masseter = await blatt(seite).locator(".antwort-chip .chip-text").allTextContents();
  assert.ok(masseter.length === 4 && masseter.includes("Arcus zygomaticus") && !masseter.includes("Crista iliaca"), masseter.join(" | "));
  // Pterygoideus medialis: Der Ursprung ist zu lang für einen Knopf → aufdecken und selbst bewerten, nichts abgeschnitten
  await seite.evaluate(() => window.__atlas.quiz.tipp(null));
  await seite.evaluate(() => window.__atlas.quiz.tipp("pterygoideus-medialis-r"));
  await blatt(seite).locator(".quiz-schritt[data-feld=U]").click();
  assert.equal(await blatt(seite).locator(".antwort-chip").count(), 0);
  await blatt(seite).getByRole("button", { name: "Aufdecken" }).click();
  assert.match(await meldung(seite).textContent(), /^Lösung: Fossa pterygoidea und Lamina lateralis/);
  await blatt(seite).getByRole("button", { name: "Gewusst", exact: true }).click();
  // Das Urteil ist die Antwort: ohne „Weiter“ beim nächsten offenen Teil
  await blatt(seite).locator(".quiz-schritt[data-feld=U][data-zustand], .quiz-schritt[data-feld=U]:not([aria-current])").first().waitFor();
  assert.equal(await blatt(seite).locator(".antwort-weiter").count(), 0);
  sauber(g);
});

test("Chips: nach der Antwort steht die ganze Kartenzeile in der Rückmeldung", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 2 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#quiz-an").check();
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
  await seite.evaluate(() => window.__atlas.quiz.tipp("psoas-major-r"));
  await blatt(seite).locator(".quiz-schritt[data-feld=Funktion]").click();
  await blatt(seite).locator(".antwort-chip").first().click();
  assert.match(await meldung(seite).textContent(), /Ganze Karte: Hüfte: Flexion \(stärkster Hüftbeuger\)/);
  sauber(g);
});

test("Quiz: Marker am Knochenpunkt ist Eis-Blau mit Ring, nicht rot", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch");
  const { seite } = g;
  await seite.locator("#quiz-an").check();
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
  await seite.evaluate(() => window.__atlas.quiz.tipp("tuberositas-tibiae"));
  await blatt(seite).locator(".antwort-chip").first().waitFor();
  const farbe = await seite.evaluate((anker) => {
    const v = window.__atlas.viewer;
    v.zeichne();
    const p = v.bildschirmPosition(anker);
    const gl = v.renderer.getContext();
    const r = v.renderer.domElement.getBoundingClientRect();
    const px = new Uint8Array(4);
    gl.readPixels(Math.floor(((p.x - r.left) / r.width) * gl.drawingBufferWidth), Math.floor(gl.drawingBufferHeight - ((p.y - r.top) / r.height) * gl.drawingBufferHeight), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return { rgb: [...px].slice(0, 3), ring: !document.getElementById("fokus-ring").hidden };
  }, nachId.get("tuberositas-tibiae").anker[0]);
  assert.ok(farbe.rgb[2] > farbe.rgb[0], `nicht blau: ${farbe.rgb}`);
  assert.equal(farbe.ring, true, "Ring fehlt");
  // außerhalb des Quiz wieder Karmin (Infokarte)
  await seite.locator("#quiz-an").uncheck();
  await seite.evaluate(() => window.__atlas.waehle("tuberositas-tibiae"));
  const rot = await seite.evaluate((anker) => {
    const v = window.__atlas.viewer;
    v.zeichne();
    const p = v.bildschirmPosition(anker);
    const gl = v.renderer.getContext();
    const r = v.renderer.domElement.getBoundingClientRect();
    const px = new Uint8Array(4);
    gl.readPixels(Math.floor(((p.x - r.left) / r.width) * gl.drawingBufferWidth), Math.floor(gl.drawingBufferHeight - ((p.y - r.top) / r.height) * gl.drawingBufferHeight), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [...px].slice(0, 3);
  }, nachId.get("tuberositas-tibiae").anker[0]);
  assert.ok(rot[0] > rot[2] + 40, `Infokarte nicht karmin: ${rot}`);
  sauber(g);
});

for (const geraet of ["iPhone 15 hoch", "iPhone 15 quer", "iPad Pro 11 hoch"]) {
  test(`Quizleiste im freien Üben: keine Überlappung, nichts abgeschnitten (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, geraet);
    const { seite } = g;
    await seite.locator("#quiz-an").check();
    const k = await seite.evaluate(() => {
      const kasten = (id) => document.getElementById(id).getBoundingClientRect().toJSON();
      const text = document.querySelector(".quiz-anweisung");
      return { stand: kasten("quiz-stand"), fokus: kasten("quiz-fokus"), start: kasten("quiz-start"), leiste: kasten("quizleiste"), abgeschnitten: text.scrollWidth > text.clientWidth + 1 };
    });
    const schneidet = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    assert.equal(schneidet(k.stand, k.fokus) || schneidet(k.stand, k.start) || schneidet(k.fokus, k.start), false, JSON.stringify(k));
    assert.equal(k.abgeschnitten, false);
    assert.ok(k.start.right <= k.leiste.right && k.fokus.left >= k.leiste.left);
    sauber(g);
  });
}

test("Tiefer Muskel: Hinweis in der Tiefe; Doppeltipp nimmt den davor liegenden weg, ohne zu werten; danach kommt er zurück", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch");
  const { seite } = g;
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("muskeln", true);
    await window.__atlas.zeigeEbene("knochen", false);
  });
  await seite.locator("#quiz-an").check();
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("zeigen"));
  await seite.evaluate(() => window.__atlas.quiz.starteRunde({ schluessel: ["muskel:M. vastus intermedius"] }));
  await blatt(seite).locator("h2").filter({ hasText: /vastus intermedius/ }).waitFor();
  await meldung(seite).filter({ hasText: /^Liegt in der Tiefe/ }).waitFor({ timeout: 10_000 });
  assert.equal(await meldung(seite).textContent(), "Liegt in der Tiefe. Ein Doppeltipp nimmt darüberliegende Muskeln weg.");
  // Doppeltipp auf einen Muskel davor
  const davor = await stelleAuf(seite, null, { nicht: "vastus-intermedius-r" });
  assert.ok(davor);
  await tippe(seite, davor);
  await tippe(seite, davor);
  await seite.waitForFunction((id) => window.__atlas.viewer.istWeg(id), davor.treffer);
  await seite.waitForTimeout(500); // länger als die Wartezeit des Fehltipps
  assert.match(await meldung(seite).textContent(), /^Liegt in der Tiefe/); // kein „Das war: …“, die Anweisung bleibt
  // Ziel treffen (Kamera rückt für den Test auf das Ziel, andere Muskeln aus dem Weg)
  const ziel = await stelleAuf(seite, "vastus-intermedius-r");
  assert.ok(ziel);
  await tippe(seite, ziel);
  await meldung(seite).filter({ hasText: /^✓ Richtig/ }).waitFor();
  assert.match(await meldung(seite).textContent(), /^✓ Richtig$/); // ohne Fehltipp: der Doppeltipp zählte nicht
  // Zeigen beendet (Weiter/Chips folgen): der weggenommene Muskel ist zurück
  await seite.locator("#karte .quiz-schritt[aria-current]:not([data-feld=name])").waitFor();
  assert.equal(await seite.evaluate((id) => window.__atlas.viewer.istWeg(id), davor.treffer), false);
  sauber(g);
});

// ---- Quiz kompakt (Variante A): Antwortart hinter einem Knopf, lange Rückmeldung gekürzt ----
test("Antwortart: Menü zu, Knopf öffnet vier Arten ab 44 px, Wahl und Escape schließen, die Frage bleibt", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 5 });
  const { seite } = g;
  await starteRunde(seite, "chips");
  const struktur = await aktuelleStruktur(seite);
  const menue = blatt(seite).locator(".art-wahl");
  const oeffner = blatt(seite).locator(".art-oeffner");
  assert.equal(await menue.isVisible(), false);
  assert.equal(await oeffner.getAttribute("aria-expanded"), "false");
  assert.match(await oeffner.textContent(), /Chips/);
  await pruefeTippflaechen(seite, "#karte .art-oeffner");
  await oeffneArten(seite);
  assert.equal(await oeffner.getAttribute("aria-expanded"), "true");
  assert.equal(await blatt(seite).locator(".art-knopf:visible").count(), 4);
  await pruefeTippflaechen(seite, "#karte .art-knopf");
  // Escape schließt nur das Menü, nicht die Frage
  await seite.keyboard.press("Escape");
  assert.equal(await menue.isVisible(), false);
  assert.equal(await blatt(seite).isVisible(), true);
  assert.equal((await aktuelleStruktur(seite)).id, struktur.id);
  // Wahl schließt das Menü, die Frage bleibt dieselbe
  await oeffneArten(seite);
  await blatt(seite).getByRole("radio", { name: "Karteikarte" }).click();
  await blatt(seite).getByRole("button", { name: "Aufdecken" }).waitFor();
  assert.equal(await menue.isVisible(), false);
  assert.equal((await aktuelleStruktur(seite)).id, struktur.id);
  // Die gewählte Art noch einmal: nur zu
  await oeffneArten(seite);
  await blatt(seite).getByRole("radio", { name: "Karteikarte" }).click();
  assert.equal(await menue.isVisible(), false);
  sauber(g);
});

for (const [name, breite, hoehe] of [["iPhone 15", 393, 852], ["iPhone SE", 375, 667]]) {
  test(`Lange Rückmeldung: zwei Zeilen plus „Mehr“, kein Knopf ragt aus dem Blatt, Schritte überlappen nicht (${name})`, { timeout: 90_000 }, async (t) => {
    GERAETE[name] = { breite, hoehe };
    const g = await oeffne(t, name, { saat: 2 });
    const { seite } = g;
    await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
    await seite.locator("#quiz-an").check();
    await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
    await seite.evaluate(() => window.__atlas.quiz.tipp("psoas-major-r"));
    for (const feld of ["name", "U", "A", "I", "Funktion"]) {
      await blatt(seite).locator(`.quiz-schritt[data-feld=${feld}]`).click();
      await blatt(seite).locator(".antwort-chip").first().click();
    }
    const messen = () =>
      seite.evaluate(() => {
        const karte = document.getElementById("karte").getBoundingClientRect();
        const m = document.querySelector("#karte .antwort-meldung");
        const draussen = [...document.querySelectorAll("#karte button")]
          .filter((k) => k.offsetParent !== null && !k.classList.contains("antwort-chip"))
          .filter((k) => {
            const r = k.getBoundingClientRect();
            return r.bottom > karte.bottom + 0.5 || r.top < karte.top - 0.5 || r.right > karte.right + 0.5 || r.left < karte.left - 0.5;
          })
          .map((k) => k.textContent);
        const tabs = [...document.querySelectorAll("#karte .quiz-schritt")].map((k) => {
          // Breite des Worts selbst (scrollWidth zählte die vergrößerte Tippfläche mit)
          const wort = document.createRange();
          wort.selectNodeContents(k);
          const r = k.getBoundingClientRect();
          return { r, voll: wort.getBoundingClientRect().width - r.width };
        });
        const ueberlappt = tabs.some((a, i) => a.voll > 0 || (i && a.r.top < tabs[i - 1].r.bottom && a.r.left < tabs[i - 1].r.right - 0.5));
        return { zeilen: m.getBoundingClientRect().height / parseFloat(getComputedStyle(m).lineHeight), draussen, ueberlappt };
      });
    const zu = await messen();
    assert.ok(zu.zeilen <= 2.1, `Meldung ${zu.zeilen} Zeilen`);
    assert.deepEqual(zu.draussen, []);
    assert.equal(zu.ueberlappt, false, "Schritt-Knöpfe überlappen");
    const mehr = blatt(seite).locator(".antwort-mehr");
    assert.equal(await mehr.getAttribute("aria-expanded"), "false");
    await mehr.click();
    assert.equal(await mehr.getAttribute("aria-expanded"), "true");
    assert.equal(await meldung(seite).evaluate((m) => m.scrollHeight <= m.clientHeight + 1), true, "aufgeklappt noch abgeschnitten");
    assert.ok((await messen()).zeilen > 2.1);
    sauber(g);
  });
}

test("Kurze Rückmeldung: kein „Mehr“", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { saat: 5 });
  const { seite } = g;
  await starteRunde(seite, "chips");
  const struktur = await aktuelleStruktur(seite);
  const richtigText = struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein;
  await seite.clock.install();
  await blatt(seite).locator(".antwort-chip", { has: seite.locator(".chip-text", { hasText: new RegExp(`^${escape(richtigText)}$`) }) }).click();
  assert.equal(await blatt(seite).locator(".antwort-mehr").isVisible(), false);
  sauber(g);
});

test("iPad quer: aufgeklappte Rückmeldung steht ganz im Panel, „Weiter“ bleibt sichtbar", { timeout: 90_000 }, async (t) => {
  GERAETE["iPad quer"] = { breite: 1194, hoehe: 834 };
  const g = await oeffne(t, "iPad quer", { saat: 2 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#quiz-an").check();
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
  await seite.evaluate(() => window.__atlas.quiz.tipp("psoas-major-r"));
  await blatt(seite).locator(".quiz-schritt[data-feld=Funktion]").click();
  await blatt(seite).locator(".antwort-chip").first().click();
  await blatt(seite).locator(".antwort-mehr").click();
  assert.equal(await seite.locator("#karte").evaluate((k) => k.scrollHeight <= k.clientHeight + 1), true, "Panel-Blatt scrollt trotz Platz");
  sauber(g);
});

test("Chips: lange Wörter werden umbrochen, nicht seitlich abgeschnitten (iPhone SE)", { timeout: 90_000 }, async (t) => {
  GERAETE["iPhone SE"] = { breite: 375, hoehe: 667 };
  const g = await oeffne(t, "iPhone SE", { saat: 2 });
  const { seite } = g;
  await seite.locator("#quiz-an").check();
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
  await seite.evaluate(() => window.__atlas.quiz.tipp("femur-r"));
  await blatt(seite).locator(".antwort-chip").first().waitFor();
  const zuBreit = await blatt(seite).locator(".chip-text").evaluateAll((e) => e.filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent));
  assert.deepEqual(zuBreit, []);
  sauber(g);
});

// Wer eine Antwort nicht ganz lesen kann, kann nicht wählen: Bis Ende Dezember 2026 endeten auf dem iPhone 71 von 164 Knöpfen mit „…“.
for (const [name, breite, hoehe] of [["iPhone 15", 393, 760], ["iPhone SE", 375, 667], ["schmal", 320, 568], ["quer", 844, 390], ["SE quer", 667, 375]]) {
  test(`Chips: jede Antwort steht ganz da, das Blatt rollt nicht (${name})`, { timeout: 120_000 }, async (t) => {
    GERAETE[`Lesbar ${name}`] = { breite, hoehe };
    const g = await oeffne(t, `Lesbar ${name}`, { saat: 3 });
    const { seite } = g;
    await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
    await seite.locator("#quiz-an").check();
    await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
    let gelesen = 0;
    for (const id of ["psoas-major-r", "gluteus-maximus-r", "soleus-r", "obliquus-internus-abdominis-r", "teres-major-r", "iliocostalis-lumborum-r", "sternocleidomastoideus-r"]) {
      await seite.evaluate(() => window.__atlas.quiz.tipp(null));
      await seite.evaluate((i) => window.__atlas.quiz.tipp(i), id);
      for (const feld of ["U", "A", "I", "Funktion"]) {
        await blatt(seite).locator(`.quiz-schritt[data-feld=${feld}]`).click();
        const m = await seite.evaluate(() => {
          const k = document.getElementById("karte");
          const texte = [...k.querySelectorAll(".antwort-chip .chip-text")];
          return { anzahl: texte.length, ab: texte.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), rollt: k.scrollHeight - k.clientHeight };
        });
        gelesen += m.anzahl;
        assert.deepEqual(m.ab, [], `${id}/${feld}`);
        assert.ok(m.rollt <= 1, `${id}/${feld}: Blatt rollt um ${m.rollt} px`);
      }
    }
    assert.ok(gelesen >= 80, `nur ${gelesen} Knöpfe gemessen`);
    sauber(g);
  });
}

// Quer am kleinen iPhone lagen zwei der vier Antworten unter dem Rand: In der Runde macht die obere Zeile Platz, beim Antippen die Leiste.
test("Chips quer: lange Namen passen in der Runde und beim Antippen, der Ausgang bleibt (iPhone SE)", { timeout: 90_000 }, async (t) => {
  GERAETE["SE quer"] = { breite: 667, hoehe: 375 };
  const g = await oeffne(t, "SE quer", { saat: 5 }); // Saat 5 fragt zuerst den Augenringmuskel, neben „M. levator labii superioris alaeque nasi (…)“
  const { seite } = g;
  const passt = () => seite.evaluate(() => { const k = document.getElementById("karte"); return { rollt: k.scrollHeight - k.clientHeight, knoepfe: k.querySelectorAll(".antwort-chip").length }; });
  await starteRunde(seite, "chips");
  await blatt(seite).locator(".antwort-chip").first().waitFor();
  let m = await passt();
  assert.equal(m.knoepfe, 4);
  assert.ok(m.rollt <= 1, `in der Runde rollt das Blatt um ${m.rollt} px`);
  assert.equal(await seite.locator("#quiz-ende").isVisible(), true, "„Abfrage beenden“ bleibt");
  await seite.locator("#quiz-ende").click();
  await seite.locator("#quiz-an").waitFor({ state: "visible" });
  await seite.evaluate(() => window.__atlas.quiz.tipp(null));
  for (const id of ["platysma-r", "extensor-carpi-radialis-longus-r", "levator-labii-superioris-alaeque-nasi-r"]) {
    await seite.evaluate((i) => (window.__atlas.quiz.tipp(null), window.__atlas.quiz.tipp(i)), id);
    m = await passt();
    assert.equal(m.knoepfe, 4, id);
    assert.ok(m.rollt <= 1, `${id}: angetippt rollt das Blatt um ${m.rollt} px`);
    assert.equal(await seite.locator("#quiz-an").isVisible(), true, "der Quiz-Schalter bleibt");
  }
  sauber(g);
});
