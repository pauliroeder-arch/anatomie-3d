// Gefäßebene: Schalter im Ebenen-Blatt (aus), Laden erst bei Bedarf, Suche, Karte, Direktlink, Übungen ohne Gefäße.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneSuche, oeffneEbenenBlatt } from "./hilfen.mjs";

const HANDY = { breite: 390, hoehe: 844, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } };
let server, browser, geraet, seite;
let sperre = null; // Versprechen: so lange hält der Server gefaesse.glb zurück; "fehler": er liefert es nicht
const anfragen = [];
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)), {
    eingriff: async (pfad, antwort) => {
      anfragen.push(pfad);
      if (pfad !== "/models/gefaesse.glb" || !sperre) return false;
      if (sperre !== "fehler") return void (await sperre);
      antwort.writeHead(503).end();
      return true;
    },
  });
  browser = await chromium.launch();
  geraet = await oeffneApp(browser, server.url, HANDY);
  seite = geraet.seite;
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
});
after(async () => { await browser?.close(); await server?.stop(); });

/** Stehen die Gefäße im zuletzt gezeichneten Bild? Es wird kein Bild erzwungen: Die App muss selbst neu zeichnen. */
const wirdZuSehen = (soll, s = seite) =>
  s.waitForFunction((soll) => Boolean(window.__atlas.gefaesse.netz()?.gruppe.visible) === soll, soll, { timeout: 10_000 });
const schalte = async (an, s = seite) => {
  await s.evaluate((an) => { const k = document.getElementById("gefaesse-an"); if (k.checked !== an) k.click(); }, an);
  if (an) await s.waitForFunction(() => window.__atlas.gefaesse.netz());
};
const auswahl = (s = seite) => s.evaluate(() => window.__atlas.auswahl());
const vergleichbar = (s) => s.evaluate(() => { const v = window.__atlas.viewer; return v.kamera.position.toArray(); });
/** Freier Punkt im Bild, an dem dieses Gefäß vorn liegt; `ueber`: darunter liegt eine Struktur des Modells. */
const punktAuf = (id, s = seite) => s.evaluate((id) => {
  const { viewer, gefaesse } = window.__atlas;
  const r = viewer.renderer.domElement.getBoundingClientRect();
  for (let y = r.top + 80; y < r.bottom - 120; y += 3)
    for (let x = r.left + r.width * 0.2; x < r.left + r.width * 0.8; x += 2) {
      const t = gefaesse.netz().trefferBei(x, y);
      if (t?.id !== id || !document.elementFromPoint(x, y)?.closest("#ansicht")) continue;
      const k = viewer.strahl(x, y)[0];
      if (k && t.abstand < k.abstand) return { x, y, dahinter: k.id };
    }
  return null;
}, id);

test("Ohne Freischaltung: Knopf „Gefäße“ über den Nerven, aus; Schalter in deren Blatt; Suchdaten da, Modell nicht geladen; sechs Einträge in der Leiste", async () => {
  assert.equal(await seite.locator(".dock-item:visible").count(), 6);
  assert.equal(await seite.locator("#gefaesse-chip").isVisible(), false, "ohne Nerven kein Knopf");
  await seite.evaluate(() => window.__atlas.zeigeEbene("nerven", true));
  assert.equal(await seite.locator("#gefaesse-chip").getAttribute("aria-pressed"), "false");
  assert.equal((await seite.locator("#gefaesse-chip").innerText()).trim(), "Gefäße");
  await oeffneEbenenBlatt(seite, "nerven");
  assert.equal(await seite.locator("#gefaesse-an").isVisible(), true);
  assert.equal(await seite.locator("#gefaesse-an").isChecked(), false);
  assert.equal((await seite.locator(".blatt-gefaesse label").innerText()).trim(), "Gefäße");
  await seite.keyboard.press("Escape");
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("Aorta");
  assert.match(await seite.locator("#vorschlaege [role=option]").first().innerText(), /Aorta[\s\S]*Arterie · Hauptschlagader/);
  await seite.locator("#suche").fill("");
  assert.equal(anfragen.filter((p) => p.endsWith("gefaesse.glb")).length, 0, "das Modell lädt erst bei Bedarf");
});

test("Ladefehler: Schalter wieder aus, Hinweis; danach zeigt das Laden sich am Schalter und gelingt", async () => {
  sperre = "fehler";
  await seite.evaluate(() => document.getElementById("gefaesse-an").click());
  await seite.waitForFunction(() => /Gefäße konnten nicht geladen werden/.test(document.getElementById("hinweis").textContent));
  assert.deepEqual(await seite.evaluate(() => { const s = document.getElementById("gefaesse-an"); return [s.checked, s.disabled]; }), [false, false]);
  assert.equal(await seite.locator("#hinweis").isVisible(), true);
  let freigeben;
  sperre = new Promise((weiter) => (freigeben = weiter));
  await oeffneEbenenBlatt(seite, "nerven");
  await seite.locator("#gefaesse-an").tap();
  await seite.waitForFunction(() => document.getElementById("gefaesse-an").disabled);
  assert.equal(await seite.locator("#gefaesse-chip").getAttribute("aria-busy"), "true");
  assert.match(await seite.locator(".blatt-gefaesse").innerText(), /lädt/);
  await seite.waitForFunction(() => /Gefäße werden geladen/.test(document.getElementById("hinweis").textContent));
  sperre = null;
  freigeben();
  await seite.waitForFunction(() => window.__atlas.gefaesse.netz() && !document.getElementById("gefaesse-an").disabled);
  assert.equal(await seite.locator("#gefaesse-an").isChecked(), true);
  assert.equal(await seite.locator("#hinweis").isVisible(), false);
  assert.doesNotMatch(await seite.locator(".blatt-gefaesse").innerText(), /lädt/);
  await wirdZuSehen(true);
  await seite.keyboard.press("Escape");
  await seite.locator("#gefaesse-chip").tap();
  await wirdZuSehen(false);
  await seite.locator("#gefaesse-chip").tap();
  await wirdZuSehen(true);
  await seite.evaluate(() => window.__atlas.zeigeEbene("nerven", false));
  assert.equal(geraet.konsolenfehler.length, 2, "nur der nachgestellte Ausfall: Netz und Meldung der App");
  geraet.konsolenfehler.length = 0;
});

test("Ein Tipp auf die Aorta öffnet ihre Karte mit Quellen; ein Knochen löst sie ab", async () => {
  await schalte(true);
  await wirdZuSehen(true);
  const ort = await punktAuf("aorta");
  assert.ok(ort, "die Aorta liegt irgendwo frei");
  await seite.touchscreen.tap(ort.x, ort.y);
  await seite.waitForFunction(() => window.__atlas.auswahl() === "aorta");
  assert.match(await seite.locator("#karte").innerText(), /Aorta/);
  assert.equal(await seite.locator("#karte").getAttribute("data-art"), "Arterie");
  assert.ok((await seite.locator("#karte .gefaess-quellen a").count()) > 0);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  assert.equal(await auswahl(), "femur-r");
  assert.equal(await seite.evaluate(() => window.__atlas.gefaesse.auswahl()), null);
  assert.equal(await seite.locator("#karte .gefaess-quellen").count(), 0);
  await seite.evaluate(() => window.__atlas.waehle(null));
});

test("Doppeltipp auf ein Gefäß nimmt nichts weg, auch nicht den Knochen dahinter; einer auf den Knochen schon", async () => {
  // Beide Tipps in einem Zug (`dblclick`): Zwei einzelne lägen ohne Grafikkarte weiter als 300 ms auseinander (siehe feinschliff.test.mjs).
  const ruhig = async () => {
    await seite.evaluate(() => { window.__atlas.waehle(null); window.__atlas.viewer.setzeAnsichtZurueck(); window.__blick = null; });
    await seite.waitForFunction(() => {
      const k = window.__atlas.viewer.kamera.position.toArray().join();
      window.__blick = window.__blick?.k === k ? { k, n: window.__blick.n + 1 } : { k, n: 0 };
      return window.__blick.n >= 8;
    }, null, { polling: "raf" });
  };
  await ruhig();
  const ort = await punktAuf("aorta");
  assert.ok(ort?.dahinter, "hinter der Aorta liegt ein Knochen");
  await seite.mouse.dblclick(ort.x, ort.y);
  await seite.waitForFunction(() => window.__atlas.auswahl() === "aorta");
  assert.deepEqual(await seite.evaluate(() => window.__atlas.weggenommen()), []);
  await ruhig();
  const knochen = await seite.evaluate((id) => {
    const { viewer, gefaesse } = window.__atlas;
    const r = viewer.renderer.domElement.getBoundingClientRect();
    for (let y = r.top + 80; y < r.top + r.height / 2; y += 3)
      for (let x = r.left + r.width * 0.2; x < r.left + r.width * 0.8; x += 2)
        if (viewer.strahl(x, y)[0]?.id === id && !gefaesse.netz().trefferBei(x, y) && document.elementFromPoint(x, y)?.closest("#ansicht")) return { x, y };
    return null;
  }, ort.dahinter);
  assert.ok(knochen, `${ort.dahinter} liegt neben den Gefäßen frei`);
  await seite.mouse.dblclick(knochen.x, knochen.y);
  await seite.waitForFunction(() => window.__atlas.weggenommen().length === 1);
  assert.deepEqual(await seite.evaluate(() => window.__atlas.weggenommen()), [ort.dahinter]);
  await seite.evaluate(() => { window.__atlas.viewer.holeAlleZurueck(); window.__atlas.waehle(null); });
});

test("Regionsfilter: nur die Gefäße der Region, eine fremde Auswahl geht zu; ein Treffer von außerhalb holt „Alle“ zurück", async () => {
  const dreiecke = () => seite.evaluate(() => window.__atlas.gefaesse.netz().gruppe.children[0].geometry.index.count / 3);
  const alle = await dreiecke();
  await seite.evaluate(() => { window.__atlas.waehle("a-brachialis-r"); window.__atlas.setzeRegion("untere"); });
  assert.equal(await auswahl(), null);
  assert.equal(await seite.locator("#karte").isVisible(), false);
  const bein = await dreiecke();
  assert.ok(bein > 0 && bein < alle);
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("A. brachialis");
  assert.match(await seite.locator("#vorschlaege li.ausserhalb").first().innerText(), /A\. brachialis[\s\S]*andere Region/);
  await seite.locator("#suche").press("Enter");
  assert.equal(await auswahl(), "a-brachialis-r");
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "alle");
  assert.equal(await dreiecke(), alle);
  await seite.evaluate(() => window.__atlas.waehle(null));
});

test("Isolieren blendet die Gefäße aus, „Alles zeigen“ holt sie zurück; ein Suchtreffer hebt die Isolierung auf; „Nur diese Ebene“ schaltet sie aus", async () => {
  await seite.evaluate(async () => { window.__atlas.waehle("femur-r"); await window.__atlas.isoliere(); });
  await wirdZuSehen(false);
  assert.equal(await seite.locator("#gefaesse-an").isChecked(), true);
  await seite.evaluate(() => window.__atlas.allesZeigen());
  await wirdZuSehen(true);
  await seite.evaluate(async () => { await window.__atlas.isoliere(); window.__atlas.waehle("a-femoralis-r"); });
  assert.equal(await seite.locator("#isoliert").isVisible(), false);
  await wirdZuSehen(true);
  await seite.evaluate(async () => { window.__atlas.waehle(null); await window.__atlas.nurEbene("knochen"); });
  assert.equal(await seite.locator("#gefaesse-an").isChecked(), false);
  await wirdZuSehen(false);
  await schalte(true);
});

test("Quiz, Tast-Übung, Fälle, mündliche Prüfung und Bewegungen: Gefäße weg, danach wieder da", async () => {
  await wirdZuSehen(true);
  const suchtGefaesse = () => seite.evaluate(() => {
    const feld = document.getElementById("suche");
    feld.focus(); feld.value = "A. femoralis"; feld.dispatchEvent(new Event("input", { bubbles: true }));
    const texte = [...document.querySelectorAll("#vorschlaege [role=option]")].map((o) => o.textContent);
    feld.value = ""; feld.dispatchEvent(new Event("input", { bubbles: true })); feld.blur();
    return texte.some((x) => /Arterie/.test(x));
  });
  assert.equal(await suchtGefaesse(), true);
  await seite.evaluate(() => window.__atlas.waehle("aorta"));
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await seite.waitForFunction(() => window.__atlas.quiz.an());
  await wirdZuSehen(false);
  assert.equal(await auswahl(), null);
  assert.equal(await seite.evaluate(() => window.__atlas.waehle("aorta")), false);
  assert.equal(await suchtGefaesse(), false);
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await wirdZuSehen(true);
  assert.equal(await seite.locator("#gefaesse-an").isChecked(), true);
  const uebungen = {
    tasten: [() => window.__atlas.tasten.starte({ ids: ["trochanter-major"] }), () => window.__atlas.tasten.beende()],
    faelle: [() => window.__atlas.faelle.oeffne(), () => window.__atlas.faelle.schliesse()],
    pruefung: [() => window.__atlas.pruefung.oeffne(), () => window.__atlas.pruefung.schliesse()],
    bewegung: [() => window.__atlas.bewegung.oeffne(window.__atlas.bewegung.liste()[0].id), () => window.__atlas.bewegung.schliesse()],
  };
  for (const [name, [auf, zu]] of Object.entries(uebungen)) {
    await seite.evaluate(auf);
    await wirdZuSehen(false).catch(() => assert.fail(`${name}: Gefäße bleiben zu sehen`));
    await seite.evaluate(zu);
    await wirdZuSehen(true).catch(() => assert.fail(`${name}: Gefäße kommen nicht wieder`));
  }
  // Ein Gefäß wählen, während Bewegungen oder die Prüfungsauswahl offen sind: Das Blatt weicht, sonst wäre es nicht zu sehen.
  for (const name of ["bewegung", "pruefung"]) {
    await seite.evaluate(uebungen[name][0]);
    await wirdZuSehen(false);
    assert.equal(await seite.evaluate(() => window.__atlas.waehle("a-brachialis-r")), true, name);
    assert.equal(await seite.evaluate((n) => window.__atlas[n].offen(), name), false, `${name} weicht`);
    await wirdZuSehen(true);
    assert.equal(await auswahl(), "a-brachialis-r");
    await seite.evaluate(() => window.__atlas.waehle(null));
  }
  // Mitten in der Prüfung gibt es keine Gefäße, wie im Quiz; das Gespräch geht weiter.
  await seite.evaluate(uebungen.pruefung[0]);
  await seite.locator("#pruefung-start").click();
  await seite.waitForFunction(() => window.__atlas.pruefung.laeuft());
  assert.equal(await suchtGefaesse(), false);
  assert.equal(await seite.evaluate(() => window.__atlas.waehle("aorta")), false);
  assert.equal(await seite.evaluate(() => window.__atlas.pruefung.laeuft()), true);
  await seite.evaluate(uebungen.pruefung[1]);
  await wirdZuSehen(true);

  await schalte(false);
  await wirdZuSehen(false);
  await seite.evaluate(uebungen.tasten[0]);
  await seite.evaluate(uebungen.tasten[1]);
  assert.equal(await seite.locator("#gefaesse-an").isChecked(), false, "ausgeschaltet bleibt ausgeschaltet");
  assert.deepEqual(geraet.konsolenfehler, []);
});

test("Physiologie-Lektion (?physio): Gefäße weg, danach wieder da; ein gewähltes kommt mit Karte zurück", { timeout: 120_000 }, async (t) => {
  const { seite: s, konsolenfehler } = await neu(t);
  await s.addInitScript(() => location.search || history.replaceState(null, "", "?physio"));
  await s.reload();
  await s.waitForFunction(() => window.__atlas?.physiologie?.liste().length);
  await s.evaluate(() => window.__atlas.bereit.then(() => true));
  await s.evaluate(() => window.__atlas.waehle("aorta"));
  await wirdZuSehen(true, s);
  await s.evaluate(() => window.__atlas.physiologie.oeffne(window.__atlas.physiologie.liste()[0].id));
  await wirdZuSehen(false, s);
  assert.equal(await s.evaluate(() => window.__atlas.auswahl()), null);
  await s.evaluate(() => window.__atlas.physiologie.schliesse());
  await wirdZuSehen(true, s);
  assert.equal(await s.evaluate(() => window.__atlas.auswahl()), "aorta");
  assert.equal(await s.locator("#karte .karte-kopf h2").textContent(), "Aorta");
  assert.deepEqual(konsolenfehler, []);
});

async function neu(t, hash = "", optionen = {}) {
  const g = await oeffneApp(browser, server.url, { ...HANDY, breite: 375, hoehe: 667, ...optionen });
  t.after(() => g.kontext.close());
  if (hash) {
    await g.seite.goto("about:blank");
    await g.seite.goto(server.url + hash);
  }
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}

test("Suche bei ausgeschalteter Ebene: Treffer schaltet ein, zeigt die Karte und fliegt hin; Karte → Karte → Zurück-Chip → Zurück-Geste", { timeout: 120_000 }, async (t) => {
  const { seite: s, konsolenfehler } = await neu(t);
  const vorher = await vergleichbar(s);
  await oeffneSuche(s);
  await s.locator("#suche").fill("A. femoralis");
  const erster = s.locator("#vorschlaege [role=option]").first();
  assert.match(await erster.innerText(), /A\. femoralis\s+Arterie\s+rechts/); // die Seite nur für Vorlesehilfen, sichtbar sind R und L
  const zeile = s.locator("#vorschlaege li").first();
  assert.deepEqual(await zeile.locator("[data-seite]").allInnerTexts(), ["R", "L"]);
  await zeile.locator('[data-seite="links"]').tap();
  assert.equal(await auswahl(s), "a-femoralis-l");
  await s.evaluate(() => { window.__atlas.waehle(null); window.__atlas.gefaesse.setze(false); });
  await wirdZuSehen(false, s);
  await oeffneSuche(s);
  await s.locator("#suche").fill("A. femoralis");
  assert.equal(await erster.locator("svg.ebene").getAttribute("data-ebene"), "arterie");
  await erster.tap();
  assert.equal(await s.locator("#karte h2").textContent(), "A. femoralis", "die Karte wartet nicht auf das Modell");
  await wirdZuSehen(true, s);
  assert.equal(await s.locator("#gefaesse-an").isChecked(), true);
  await s.waitForFunction((v) => Math.hypot(...window.__atlas.viewer.kamera.position.toArray().map((k, i) => k - v[i])) > 0.3, vorher);
  // Aus der Karte weiter zur A. poplitea, zurück über den Chip
  await s.evaluate(() => { for (const k of document.querySelectorAll("#karte .mehr-knopf")) k.click(); });
  await s.locator('#karte .eintrag[data-typ="arterie"]', { hasText: "A. poplitea" }).first().click();
  assert.equal(await auswahl(s), "a-poplitea-r");
  assert.equal(await s.locator("#zurueck-name").textContent(), "A. femoralis");
  await s.evaluate(() => document.getElementById("zurueck-chip").click());
  assert.equal(await auswahl(s), "a-femoralis-r");
  // Zurück-Geste: schließt die Karte, die App bleibt, die Ebene auch
  await s.waitForFunction(() => window.__atlas.rueckweg.ruhig());
  await s.evaluate(() => history.back());
  await s.locator("#karte").waitFor({ state: "hidden" });
  assert.equal(await auswahl(s), null);
  assert.equal(await s.evaluate(() => Boolean(window.__atlas)), true);
  assert.equal(await s.locator("#gefaesse-an").isChecked(), true);
  // „Heute“ bietet das Gefäß nicht zum Weiterlernen an (es wird nie abgefragt)
  await s.evaluate(() => window.__atlas.waehle("femur-r"));
  await s.evaluate(() => window.__atlas.waehle("aorta"));
  await s.evaluate(() => window.__atlas.waehle(null));
  await s.evaluate(() => window.__atlas.heute.oeffne());
  await s.waitForFunction(() => /Weiter, wo du warst[\s\S]*Femur/i.test(document.getElementById("heute").textContent));
  assert.deepEqual(konsolenfehler, []);
});

test("Direktlink auf ein Gefäß öffnet Karte und Ebene; die Karte hat Lautsprecher und Link", { timeout: 120_000 }, async (t) => {
  const { seite: s, konsolenfehler } = await neu(t, "#s=v-saphena-magna-r", {
    vorher: (x) => x.addInitScript(() => {
      window.__gesprochen = [];
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
      const synthese = Object.assign(new EventTarget(), {
        getVoices: () => [{ lang: "de-DE", name: "Anna", localService: true }], speak: (u) => window.__gesprochen.push(u.text), cancel: () => window.__gesprochen.push("STOPP"),
      });
      Object.defineProperty(window, "speechSynthesis", { value: synthese, configurable: true });
      window.__kopiert = [];
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async (x) => void window.__kopiert.push(x) }, configurable: true });
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    }),
  });
  assert.equal(await s.locator("#karte h2").textContent(), "V. saphena magna");
  assert.equal(await s.locator("#karte").getAttribute("data-art"), "Vene");
  await wirdZuSehen(true, s);
  await s.locator("#karte .aussprache-knopf").tap();
  assert.deepEqual(await s.evaluate(() => window.__gesprochen), ["Vena saphena magna"]);
  await s.evaluate(() => document.querySelector("#karte .karte-link").click());
  assert.deepEqual(await s.evaluate(() => window.__kopiert), [`${server.url}#s=v-saphena-magna-r`]);
  await s.evaluate(() => window.__atlas.waehle("femur-r"));
  assert.equal((await s.evaluate(() => window.__gesprochen)).at(-1), "STOPP");
  assert.deepEqual(konsolenfehler, []);
});

test("Ohne 3D-Ansicht: Suche und Karte der Gefäße gehen trotzdem", { timeout: 120_000 }, async (t) => {
  const { seite: s } = await neu(t, "", { vorher: (x) => x.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; }) });
  await s.evaluate(() => window.__atlas.waehle("a-radialis-r"));
  assert.equal(await s.locator("#karte h2").textContent(), "A. radialis");
  assert.equal(await s.locator("#gefaesse-an").isChecked(), false);
});
