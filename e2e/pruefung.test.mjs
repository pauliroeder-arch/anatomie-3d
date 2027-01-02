// Mündliche Prüfung üben: Ablauf mit getippten Antworten, Zeigen-Schritt, Rückmeldung, Ende, ohne window.claude und mit
// nachgebildetem tts/sample. Die Uhr läuft echt, es wird nie gewartet.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, quizBereit } from "./hilfen.mjs";
import { setzeFrage } from "../app/js/eigenefragen.js";
import { heuteLeer } from "../app/js/heute.js";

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

async function oeffne(t, { zufall = 0.99, claude = false, breite = 390, hoehe = 844, kontext = {} } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { hasTouch: true, reducedMotion: "reduce", ...kontext },
    vorher: async (seite) => {
      await seite.addInitScript(({ zufall, claude }) => {
        localStorage.setItem("atlas.willkommen.gesehen", "1");
        window.__quizZufall = () => zufall;
        window.__aufrufe = { speak: [], sample: [] };
        if (claude) {
          window.claude = {
            use: async (name) => {
              if (name === "tts") return { speak: async (text) => void window.__aufrufe.speak.push(text), stop: () => {} };
              if (name === "sample") {
                const f = async (anfrage) => (window.__aufrufe.sample.push(anfrage), { text: "Dein Ansatz stimmt, der Ursprung fehlt." });
                return f;
              }
              return null;
            },
          };
        }
      }, { zufall, claude });
    },
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await quizBereit(g.seite);
  return g;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};
async function startePruefung(seite, { dauer = 5 } = {}) {
  if (!(await seite.evaluate(() => window.__atlas.heute.offen()))) await seite.locator("#heute-chip").click(); // nach einer Prüfung ist „Üben“ von selbst wieder da
  await seite.locator("#heute.da").waitFor();
  await seite.getByRole("button", { name: /^Mündliche Prüfung/ }).click();
  await seite.locator("#pruefung.da").waitFor();
  await seite.locator("[data-thema=kapitel]").click();
  await seite.locator("#pruefung-kapitel").selectOption({ label: "Muskeln: Hüft- und Gesäßmuskeln" });
  await seite.locator(`[data-dauer="${dauer}"]`).click();
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage").waitFor();
}

test("Ablauf ohne window.claude: Fragen, freie Antworten, Rückmeldung, Ende-Übersicht mit Wiederholen", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  assert.equal(await seite.evaluate(() => "claude" in window), false);
  await startePruefung(seite);
  assert.equal(await seite.locator("#pruefung-mic").count(), 0); // kein Diktat ohne Fähigkeit
  assert.equal(await seite.locator("#pruefung-spricht").count(), 0); // headless: keine deutsche Stimme
  let fragen = 0;
  let gesehenLuecke = false;
  for (let i = 0; i < 40 && (await seite.locator("#pruefung").getAttribute("data-phase")) === "gespraech"; i++) {
    const frage = await seite.locator("#pruefung-frage").innerText();
    assert.ok(frage.length > 3);
    if (/Was ist das\?/.test(frage)) {
      const ziel = await seite.evaluate(() => window.__atlas.pruefung.aktuell().struktur.latein);
      await seite.locator("#pruefung-antwort").fill(ziel);
    } else await seite.locator("#pruefung-antwort").fill("Ursprung Becken, Ansatz Femur");
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-rueck").waitFor();
    const text = await seite.locator("#pruefung-rueck").innerText();
    assert.ok(text.length > 5);
    if (/fehlt/.test(text)) gesehenLuecke = true;
    fragen += 1;
    await seite.locator("#pruefung-weiter").click();
  }
  assert.ok(fragen >= 3, `Fragen: ${fragen}`);
  assert.ok(gesehenLuecke);
  assert.equal(await seite.locator("#pruefung").getAttribute("data-phase"), "ende");
  assert.match(await seite.locator(".pruef-prozent").innerText(), /Kernbegriffe getroffen: \d+\s%/);
  assert.ok((await seite.locator(".pruef-uzeile").count()) >= 1);
  assert.equal(await seite.locator("#pruefung").innerText().then((x) => /Note|Punkte/.test(x)), false);
  assert.ok(await seite.locator("#pruefung-wiederholen").isVisible());
  await seite.locator("#pruefung-wiederholen").click();
  await seite.waitForFunction(() => window.__atlas.quiz.an());
  assert.equal(await seite.locator("#pruefung").isHidden(), true);
  sauber(g);
});

test("Zeigen-Schritt: Tippen auf das Ziel zählt, „Weiß ich nicht“ zeigt das Ziel", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0.6 }); // zeigen (unter 0,7), aber nicht erzählen (ab 0,5)
  const { seite } = g;
  await startePruefung(seite, { dauer: 10 });
  assert.match(await seite.locator("#pruefung-frage").innerText(), /Zeigen Sie mir/);
  const key = await seite.evaluate(() => window.__atlas.pruefung.aktuell().schritt.ziele[0]);
  await seite.evaluate((k) => window.__atlas.pruefung.zeigen.tippeSchluessel(k), key);
  await seite.locator("#pruefung-rueck").waitFor();
  assert.equal(await seite.locator("#pruefung-rueck .pruef-feld").getAttribute("data-sicher"), "ja");
  await seite.locator("#pruefung-weiter").click();
  // nächste Frage des Gesprächs ist eine freie Antwort
  await seite.locator("#pruefung-antwort").waitFor();
  await seite.locator("#pruefung-weiss-nicht").click();
  assert.match(await seite.locator("#pruefung-rueck").innerText(), /fehlt/);
  sauber(g);
});

test("Zeigen: „Weiß ich nicht“ gilt als nicht gewusst und zeigt das Ziel", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0 });
  const { seite } = g;
  await startePruefung(seite);
  await seite.locator("#pruefung-weiss-nicht").click();
  await seite.locator("#pruefung-rueck").waitFor();
  assert.equal(await seite.locator("#pruefung-rueck .pruef-feld").getAttribute("data-sicher"), "nein");
  sauber(g);
});

test("Mit nachgebildetem tts und sample: Prüfer spricht, ausführliche Rückmeldung schickt nur Frage, Antwort, Kartenzeilen", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { claude: true });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.pruefung.pruefeFaehigkeiten());
  await seite.locator("#heute-chip").click();
  await seite.getByRole("button", { name: /^Mündliche Prüfung/ }).click();
  await seite.locator("#pruefung-spricht").check();
  await seite.locator("[data-thema=kapitel]").click();
  await seite.locator("#pruefung-kapitel").selectOption({ label: "Muskeln: Hüft- und Gesäßmuskeln" });
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage").waitFor();
  assert.ok((await seite.evaluate(() => window.__aufrufe.speak)).length >= 1);
  await seite.locator("#pruefung-antwort").fill("Trochanter minor");
  await seite.locator("#pruefung-antworten").click();
  await seite.locator("#pruefung-sample").click();
  await seite.locator(".pruef-ki", { hasText: "Dein Ansatz stimmt" }).waitFor();
  const anfrage = (await seite.evaluate(() => window.__aufrufe.sample))[0];
  assert.match(anfrage, /Kartenzeilen:/);
  assert.match(anfrage, /Antwort: Trochanter minor/);
  assert.match(anfrage, /Ergänze nichts/);
  assert.doesNotMatch(anfrage, /pauliroeder|@/);
  sauber(g);
});

test("Mitnehmen: U, A, I auf „Was ist das?“ genannt – keine Verwechslung, später nicht erneut gefragt", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.locator("#heute-chip").click();
  await seite.getByRole("button", { name: /^Mündliche Prüfung/ }).click();
  await seite.locator("[data-thema=kapitel]").click();
  await seite.locator("#pruefung-kapitel").selectOption({ label: "Muskeln: Hüft- und Gesäßmuskeln" });
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage").waitFor();
  // erste Frage ist „Was ist das?“; die Karte des gefragten Muskels liefert die Antwort auf U, A und I
  const zeilen = await seite.evaluate(() => {
    const s = window.__atlas.pruefung.aktuell().struktur;
    const w = (f) => (s.kern.find((z) => z.startsWith(`**${f}:**`)) ?? "").replace(/^\*\*[^*]+\*\*\s*/, "");
    return `Ursprung ${w("U")}, Ansatz ${w("A")}, Innervation ${w("I")}`;
  });
  await seite.locator("#pruefung-antwort").fill(zeilen);
  await seite.locator("#pruefung-antworten").click();
  await seite.locator("#pruefung-rueck").waitFor();
  assert.equal(await seite.locator("#pruefung-rueck .pruef-zeile.verwechslung").count(), 0);
  assert.ok((await seite.locator("#pruefung-rueck .pruef-vorab .pruef-zeile").count()) >= 1);
  await seite.locator("#pruefung-weiter").click();
  await seite.locator("#pruefung-vorab").waitFor();
  assert.doesNotMatch(await seite.locator("#pruefung-frage").innerText(), /Nennen Sie (den )?Ursprung/);
  sauber(g);
});

/** Kugel um die gefragte Struktur auf dem Bildschirm und Oberkante des Blatts (CSS-px). */
const lageDerFrage = (seite) =>
  seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const s = window.__atlas.pruefung.aktuell().struktur;
    const { mitte, radius } = v.rahmenVonObjekten([s.id]);
    const p = v.bildschirmPosition(mitte);
    const h = v.container.clientHeight;
    const tan = Math.tan((v.kamera.fov * Math.PI) / 360);
    const px = (radius / v.kamera.position.distanceTo(p.punkt ?? v.steuerung.target) / tan) * (h / 2);
    const b = document.getElementById("pruefung").getBoundingClientRect();
    return { x: p.x, y: p.y, px, blatt: b.top, blattLinks: b.left, dock: document.querySelector("#ebenen .dock-leiste")?.getBoundingClientRect().right ?? 0, dockOben: Math.min(document.querySelector("#ebenen .dock-leiste")?.getBoundingClientRect().top ?? innerHeight, visualViewport.height), hoehe: innerHeight };
  });

for (const [geraet, breite, hoehe] of [["iPhone 15", 393, 852], ["iPhone SE", 375, 667], ["Handy quer", 852, 393]]) {
  test(`Der gefragte Knochen bleibt ganz über dem Blatt, auch bei der Rückmeldung (${geraet})`, { timeout: 90_000 }, async (t) => {
    const { seite } = await oeffne(t, { breite, hoehe });
    await seite.locator("#heute-chip").click();
    await seite.getByRole("button", { name: /^Mündliche Prüfung/ }).click();
    await seite.locator("[data-thema=kapitel]").click();
    await seite.locator("#pruefung-kapitel").selectOption({ label: "Knochen: Becken" });
    await seite.locator("#pruefung-start").click();
    await seite.locator("#pruefung-frage").waitFor();
    const pruefe = async (phase) => {
      await seite.waitForTimeout(500);
      const l = await lageDerFrage(seite);
      t.diagnostic(`${phase}: Mitte ${l.y.toFixed(0)}, Radius ${l.px.toFixed(0)}, Blatt ab ${l.blatt.toFixed(0)}`);
      // Hochformat: oben liegt die Kopfleiste (40 px); Handy quer: über dem freien Kasten steht nichts
      assert.ok(l.y - l.px >= (hoehe > 500 ? 40 : 0), `${phase}: oben abgeschnitten (${JSON.stringify(l)})`);
      // Handy quer: Das Blatt steht rechts daneben, das Modell hat die ganze Höhe zwischen Dock und Blatt.
      if (hoehe <= 500) assert.ok(l.x + l.px <= l.blattLinks + 4 && l.x - l.px >= l.dock - 4 && l.y + l.px <= l.hoehe, `${phase}: verdeckt (${JSON.stringify(l)})`);
      else assert.ok(l.y + l.px <= l.blatt + 4, `${phase}: liegt hinter dem Blatt (${JSON.stringify(l)})`);
    };
    await pruefe("Frage");
    await seite.locator("#pruefung-antwort").fill("Femur");
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-rueck").waitFor();
    await pruefe("Rückmeldung");
  });
}

/** Liegt die gefragte Struktur ganz im freien Teil: über dem Blatt, oder links davon, wenn es daneben steht? */
async function pruefeFrei(seite, was, { tippt = false } = {}) {
  await seite.waitForTimeout(500);
  const l = await lageDerFrage(seite);
  const breite = await seite.evaluate(() => innerWidth);
  if (l.hoehe <= 500 && !tippt) assert.ok(l.x + l.px <= l.blattLinks + 4 && l.x - l.px >= l.dock - 4 && l.y + l.px <= l.hoehe, `${was}: verdeckt (${JSON.stringify(l)})`);
  else if (breite >= 900) assert.ok(l.x + l.px <= l.blattLinks + 4 && l.x - l.px >= -4 && l.y - l.px >= -4 && l.y + l.px <= l.dockOben + 4, `${was}: verdeckt (${JSON.stringify(l)})`); // Seitenfeld rechts, unten Dock oder Tastatur
  else assert.ok(l.y - l.px >= -4 && l.y + l.px <= l.blatt + 4 && l.x > 0 && l.x < breite, `${was}: liegt hinter dem Blatt (${JSON.stringify(l)})`);
}

for (const [geraet, breite, hoehe, tastaturPx] of [
  ["Fenster 1280", 1280, 800], ["Fenster 1728", 1728, 1050], ["Fenster 1920", 1920, 1080], ["Fenster 2560", 2560, 1300],
  ["iPad hoch", 820, 1180, 400], ["iPad quer", 1180, 820, 420], ["Handy hoch", 393, 852, 336], ["Handy quer", 852, 393, 200],
]) {
  test(`Der gefragte Knochen bleibt frei: ${geraet}${tastaturPx ? ", mit Tastatur und nach dem Drehen" : ""}`, { timeout: 90_000 }, async (t) => {
    const { seite } = await oeffne(t, { breite, hoehe });
    await seite.evaluate(() => window.__atlas.pruefung.oeffne({ fokus: "os-coxae-r" }));
    await seite.locator("#pruefung-start").click();
    await seite.locator("#pruefung-frage").waitFor();
    await pruefeFrei(seite, "Frage");
    if (!tastaturPx) return;
    await tastatur(seite, tastaturPx);
    await pruefeFrei(seite, "Tastatur offen", { tippt: true });
    await tastatur(seite, 0);
    await pruefeFrei(seite, "Tastatur zu");
    await seite.setViewportSize({ width: hoehe, height: breite });
    await pruefeFrei(seite, "gedreht");
    await seite.setViewportSize({ width: breite, height: hoehe });
    await pruefeFrei(seite, "zurückgedreht");
  });
}

const HANDYS = [["iPhone 15", 393, 852], ["iPhone SE", 375, 667]];
const hoeheVon = (seite, sel) => seite.locator(sel).evaluate((e) => e.getBoundingClientRect().height);

for (const [geraet, breite, hoehe] of HANDYS) {
  test(`Kompaktes Blatt: niedrig, eine Kopfreihe, Textfeld wächst mit (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    await startePruefung(seite);
    const blatt = await hoeheVon(seite, "#pruefung");
    assert.ok(blatt <= 230, `Blatt bei der Frage ${blatt.toFixed(0)} px`);
    // Titel nur noch für Vorlesehilfen, ✕ weg, Zähler, Zeit und „Beenden“ in einer Reihe
    assert.ok((await hoeheVon(seite, "#pruefung-titel")) <= 1);
    assert.equal(await seite.locator("#pruefung-zu").isVisible(), false);
    const mitte = (sel) => seite.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; });
    const zeit = await mitte("#pruefung-zeit");
    assert.ok(Math.abs(zeit - (await mitte("#pruefung-beenden"))) < 6);
    assert.ok((await mitte("#pruefung-band")) > zeit);
    const vorher = await hoeheVon(seite, "#pruefung-antwort");
    assert.ok(vorher <= 52, `Textfeld anfangs ${vorher} px`);
    await seite.locator("#pruefung-antwort").fill("eins\nzwei\ndrei\nvier\nfünf");
    const nachher = await hoeheVon(seite, "#pruefung-antwort");
    assert.ok(nachher > vorher && nachher <= hoehe * 0.3 + 1, `Textfeld nachher ${nachher} px`);
    // Rückmeldung: ohne eigenes Textfeld, „Weiter“ ganz sichtbar, ohne deckenden Kasten darunter
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-rueck").waitFor();
    assert.equal(await seite.locator("#pruefung-antwort").count(), 0);
    const l = await seite.evaluate(() => {
      const w = document.getElementById("pruefung-weiter");
      const r = w.getBoundingClientRect();
      return { oben: r.top, unten: r.bottom, blatt: document.getElementById("pruefung").getBoundingClientRect().bottom, grund: getComputedStyle(w.parentElement).backgroundColor };
    });
    assert.ok(l.oben > 0 && l.unten <= Math.min(l.blatt, hoehe), JSON.stringify(l));
    assert.equal(l.grund, "rgba(0, 0, 0, 0)");
    // Ende: Titel und ✕ wieder da
    await seite.locator("#pruefung-beenden").click();
    assert.ok((await hoeheVon(seite, "#pruefung-titel")) > 10);
    assert.ok(await seite.locator("#pruefung-zu").isVisible());
    assert.equal(await seite.locator("#pruefung-weiter").count(), 0);
    assert.equal(await seite.locator("#pruefung-zeit").count(), 0);
    sauber(g);
  });
}

test("Ebenen-Leiste: am Handy hoch während des Gesprächs aus, danach wieder da, quer am iPad immer da", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { breite: 393, hoehe: 852 });
  const { seite } = g;
  const ebenen = seite.locator("#ebenen");
  assert.ok(await ebenen.isVisible());
  await startePruefung(seite);
  assert.equal(await ebenen.isVisible(), false);
  // ohne Leiste sitzt das Blatt am unteren Rand
  assert.ok((await seite.locator("#pruefung").evaluate((e) => innerHeight - e.getBoundingClientRect().bottom)) <= 20);
  // gedreht mitten in der Frage: Leiste wieder da, ohne das Blatt zu überlappen
  await seite.setViewportSize({ width: 852, height: 393 });
  assert.ok(await ebenen.isVisible());
  const ueber = await seite.evaluate(() => {
    const a = document.querySelector("#ebenen .dock-leiste").getBoundingClientRect();
    const b = document.getElementById("pruefung").getBoundingClientRect();
    return a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
  });
  assert.equal(ueber, false);
  await seite.setViewportSize({ width: 393, height: 852 });
  assert.equal(await ebenen.isVisible(), false);
  await seite.locator("#pruefung-beenden").click();
  assert.ok(await ebenen.isVisible());
  sauber(g);

  const quer = await oeffne(t, { breite: 1194, hoehe: 834 });
  await startePruefung(quer.seite);
  assert.ok(await quer.seite.locator("#ebenen").isVisible());
  sauber(quer);
});

/** Bildschirmtastatur nachbilden: der sichtbare Teil der Seite wird um `px` kleiner (0 = zu). */
const tastatur = (seite, px) =>
  seite.evaluate((px) => {
    Object.defineProperty(window.visualViewport, "height", { configurable: true, get: () => window.innerHeight - px });
    window.visualViewport.dispatchEvent(new Event("resize"));
  }, px);

for (const [geraet, breite, hoehe, px] of [["iPhone SE", 375, 667, 300], ["iPhone 15", 393, 852, 336]]) {
  test(`Tastatur offen: Frage, Feld und Knöpfe sichtbar, der Muskel darüber auch (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    await startePruefung(seite);
    await tastatur(seite, px);
    for (let frage = 1; frage <= 2; frage++) {
      await seite.waitForTimeout(500);
      const k = await seite.evaluate(() => {
        const r = (id) => document.getElementById(id).getBoundingClientRect();
        return { blatt: r("pruefung").top, blattUnten: r("pruefung").bottom, inhalt: r("pruefung-inhalt").bottom, frage: r("pruefung-frage").top, knopf: r("pruefung-weiss-nicht").bottom };
      });
      assert.ok(k.blattUnten <= hoehe - px, JSON.stringify(k));
      assert.ok(k.frage >= k.blatt && k.knopf <= k.inhalt + 1, `Knöpfe abgeschnitten: ${JSON.stringify(k)}`);
      const l = await lageDerFrage(seite);
      t.diagnostic(`Frage ${frage}: Blatt ab ${k.blatt.toFixed(0)}, Muskel ${(l.y - l.px).toFixed(0)}–${(l.y + l.px).toFixed(0)}`);
      assert.ok(k.blatt >= 124, JSON.stringify(k));
      assert.ok(l.y - l.px >= -4 && l.y + l.px <= k.blatt + 4, `Muskel nicht frei: ${JSON.stringify(l)}`);
      if (process.env.BILD) await seite.screenshot({ path: `${process.env.BILD}/tast-${breite}-${frage}.png` });
      if (frage === 2) break;
      await seite.locator("#pruefung-weiss-nicht").click();
      await seite.locator("#pruefung-weiter").click();
      await seite.locator("#pruefung-antwort").waitFor();
    }
    await tastatur(seite, 0);
    await seite.locator(".kopf").waitFor({ state: "visible" });
    sauber(g);
  });
}

for (const [name, breite, hoehe] of [["iPhone hoch", 390, 844], ["iPhone SE", 375, 667], ["iPhone quer", 844, 390], ["iPad quer", 1180, 820]]) {
  test(`Zu zweit (${name}): Lösung für die prüfende Person, ein Tipp führt weiter, das Ende zählt Fragen`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    await seite.evaluate(() => window.__atlas.pruefung.oeffne());
    await seite.locator("#pruefung.da").waitFor();
    await seite.locator("[data-zweit=ja]").click();
    assert.equal(await seite.locator("#pruefung-spricht").count(), 0);
    await seite.locator("#pruefung-zaehlt").uncheck();
    await seite.locator("[data-thema=kapitel]").click();
    await seite.locator("#pruefung-kapitel").selectOption({ label: "Muskeln: Hüft- und Gesäßmuskeln" });
    await seite.locator('[data-dauer="30"]').click();
    const rollt = await seite.locator("#pruefung-inhalt").evaluate((k) => k.scrollHeight - k.clientHeight);
    assert.ok(rollt <= 1, `alles ohne Rollen zu sehen, ${rollt} px zu viel`);
    await seite.locator('[data-dauer="5"]').click();
    await seite.locator("#pruefung-start").click();
    const frage = seite.locator("#pruefung-frage");
    assert.equal(await frage.innerText(), "Was ist das?");
    assert.equal(await seite.locator("#pruefung-loesung").isVisible(), false, "erst zugedeckt");
    const latein = await seite.evaluate(() => window.__atlas.pruefung.aktuell().struktur.latein);
    assert.equal((await seite.locator("#pruefung").innerText()).includes(latein), false);
    await seite.locator("#pruefung-aufdecken").click();
    assert.match(await seite.locator("#pruefung-loesung").innerText(), new RegExp(latein.replace(/[.()]/g, "\\$&")));
    assert.equal(await seite.locator("#pruefung-antwort").count(), 0);
    const urteile = ["luecke", "sass", "fehlt"];
    let n = 0;
    while ((await seite.locator("#pruefung").getAttribute("data-phase")) === "gespraech" && n < 40) {
      for (const u of ["sass", "luecke", "fehlt"]) {
        const k = await seite.locator(`[data-urteil=${u}]`).boundingBox();
        assert.ok(k.height >= 44 && k.y + k.height <= hoehe && k.x >= 0 && k.x + k.width <= breite, `${u} ganz zu sehen: ${JSON.stringify(k)}`);
      }
      await seite.locator(`[data-urteil=${urteile[n % 3]}]`).click();
      n += 1;
    }
    assert.equal(await seite.locator(".pruef-prozent").innerText(), `${Math.ceil((n - 1) / 3)} von ${n} Fragen saßen`);
    const stand = await seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1") ?? "{}"));
    assert.deepEqual([Object.keys(stand.karten ?? {}), Object.keys(stand.heute?.log ?? {})], [[], []], "zählt nicht für den eigenen Lernstand");
    sauber(g);
  });
}

for (const [name, breite, hoehe] of [["iPhone SE", 375, 667], ["iPhone hoch", 390, 844], ["iPhone quer", 844, 390]]) {
  test(`Startblatt (${name}): allein mit Prüferstimme und zu zweit passt alles ohne Rollen, auch mit vielen eigenen Fragen`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe, claude: true }); // mit Stimme: So sieht das Blatt auf einem echten iPhone aus
    const { seite } = g;
    let heute = heuteLeer();
    for (let i = 0; i < 12; i += 1) heute = setzeFrage(heute, { frage: `Frage ${i}?`, antwort: "" }, Date.now() + i);
    await seite.evaluate((h) => localStorage.setItem("atlas.lernstand.v1", JSON.stringify({ version: 1, geschafft: [], karten: {}, heute: h })), heute);
    await seite.reload();
    await seite.evaluate(async () => {
      await window.__atlas.bereit;
      await window.__atlas.pruefung.pruefeFaehigkeiten();
      window.__atlas.pruefung.oeffne();
    });
    await seite.locator("#pruefung.da").waitFor();
    for (const [zweit, schalter] of [["nein", "#pruefung-spricht"], ["ja", "#pruefung-zaehlt"]]) {
      await seite.locator(`[data-zweit=${zweit}]`).click();
      await seite.locator("[data-thema=kapitel]").click();
      await seite.locator('[data-dauer="30"]').click();
      assert.equal(await seite.locator("#eigene-fragen > summary").innerText(), "Eigene Fragen (12)");
      const rollt = await seite.locator("#pruefung-inhalt").evaluate((k) => k.scrollHeight - k.clientHeight);
      assert.ok(rollt <= 1, `zu zweit ${zweit}: ${rollt} px zu viel`);
      const mitte = await seite.evaluate((s) => ["#eigene-fragen > summary", s].map((x) => { const r = document.querySelector(x).getBoundingClientRect(); return [r.top + r.height / 2, document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(x) !== null]; }), schalter);
      assert.ok(mitte.every(([, frei]) => frei) && Math.abs(mitte[0][0] - mitte[1][0]) < 2, `eine Zeile, beides antippbar: ${JSON.stringify(mitte)}`);
    }
    await seite.locator("#eigene-fragen > summary").click();
    const [feld, inhalt] = [await seite.locator("#eigene-frage").boundingBox(), await seite.locator("#pruefung-inhalt").boundingBox()];
    assert.ok(feld.width > inhalt.width * 0.75, `aufgeklappt über die ganze Breite: ${feld.width} von ${inhalt.width}`);
    sauber(g);
  });
}

test("Generalprobe: 30 Minuten mit Erklärung, Fragen kommen, „Allein“ bleibt wie bisher", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  assert.equal(await seite.locator("#pruefung-generalprobe").count(), 0);
  await seite.locator('[data-dauer="30"]').click();
  assert.match(await seite.locator("#pruefung-generalprobe").innerText(), /Generalprobe/);
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-antwort").waitFor();
  assert.match(await seite.locator("#pruefung-zeit").innerText(), /^(30:00|29:5\d)$/);
  assert.ok(Number((await seite.locator(".pruef-stand").innerText()).match(/von (\d+)/)[1]) >= 8);
  sauber(g);
});

test("Zu zweit: Mit „Zählt für mich“ landet das Urteil im eigenen Lernstand", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("[data-zweit=ja]").click();
  assert.equal(await seite.locator("#pruefung-zaehlt").isChecked(), true);
  await seite.locator("#pruefung-start").click();
  await seite.locator("[data-urteil=fehlt]").click();
  await seite.locator("#pruefung-beenden").click();
  assert.match(await seite.locator(".pruef-prozent").innerText(), /^0 von 1 Fragen saßen$/);
  await seite.waitForFunction(() => Object.values(JSON.parse(localStorage.getItem("atlas.lernstand.v1") ?? "{}").karten ?? {}).some((k) => k.fach === 1));
  sauber(g);
});

test("Aufzählen: Genanntes leuchtet beim Tippen auf, danach steht da, was fehlt und was nicht dazugehört", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(() => {
    const v = window.__atlas.viewer, alt = v.zeigeRollen.bind(v);
    v.zeigeRollen = (r) => { window.__rollen = r ? [...r] : []; alt(r); };
    window.__atlas.pruefung.oeffne();
  });
  await seite.locator("[data-thema=kapitel]").click();
  await seite.locator("#pruefung-kapitel").selectOption({ label: "Muskeln: Adduktoren" });
  await seite.locator('[data-dauer="5"]').click();
  await seite.locator("#pruefung-start").click();
  for (let i = 0; i < 12 && !/^Zählen Sie auf/.test(await seite.locator("#pruefung-frage").innerText()); i++) {
    await seite.locator("#pruefung-weiss-nicht").click();
    await seite.locator("#pruefung-weiter").click();
  }
  assert.equal(await seite.locator("#pruefung-frage").innerText(), "Zählen Sie auf: Adduktoren.");
  assert.equal(await seite.locator("#pruefung-genannt").innerText(), "0 von 6 genannt");
  await seite.locator("#pruefung-antwort").fill("Adductor longus, brevis, Gracilis, Sartorius");
  assert.equal(await seite.locator("#pruefung-genannt").innerText(), "3 von 6 genannt");
  assert.deepEqual((await seite.evaluate(() => window.__rollen)).map(([id, r]) => `${id} ${r}`).sort(), ["adductor-brevis-r agonist1", "adductor-longus-r agonist1", "gracilis-r agonist1"]);
  await seite.locator("#pruefung-antworten").click();
  await seite.waitForFunction(() => document.getElementById("pruefung-frage")?.textContent === "Es fehlen noch drei. Welche?");
  await seite.waitForFunction(() => document.getElementById("pruefung-genannt")?.textContent === "3 von 6 genannt"); // Genanntes bleibt stehen
  assert.equal(await seite.locator("#pruefung-rueck").count(), 0, "erst die Rückfrage, dann die Lösung");
  await seite.locator("#pruefung-weiss-nicht").click();
  const text = await seite.locator("#pruefung-rueck").innerText();
  assert.match(text, /Fehlen: M\.\sobturatorius externus, M\.\spectineus, M\.\sadductor magnus/);
  assert.match(text, /M\.\ssartorius: gehört zu „Kniegelenkmuskeln“/);
  const rollen = new Map(await seite.evaluate(() => window.__rollen));
  assert.equal(rollen.get("pectineus-r"), "antagonist");
  await seite.locator("#pruefung-weiter").click();
  assert.deepEqual(await seite.evaluate(() => window.__rollen), [], "die Farben enden mit der Frage");
  if ((await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende") await seite.locator("#pruefung-beenden").click();
  assert.match(await seite.locator(".pruef-uebersicht").innerText(), /Adduktoren/);
  assert.equal(await seite.evaluate(() => window.__atlas.ebenenAn().muskeln), false, "Ebenen wie vorher");
  await seite.waitForFunction(() => localStorage.getItem("atlas.lernstand.v1"));
  assert.equal(await seite.evaluate(() => localStorage.getItem("atlas.lernstand.v1").includes("gruppe:")), false);
  sauber(g);
});

test("Gespräch: Erzählen lässt Marken angehen, halbe Antwort bringt eine Rückfrage, am Ende kommt Verpatztes noch einmal", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0.3 }); // zeigen, dann erzählen
  const { seite } = g;
  await startePruefung(seite);
  const art = () => seite.evaluate(() => window.__atlas.pruefung.aktuell()?.schritt.art ?? null);
  const zeile = (f) => seite.evaluate((f) => (window.__atlas.pruefung.aktuell().struktur.kern.find((z) => z.startsWith(`**${f}:**`)) ?? "").replace(/^\*\*[^*]+\*\*\s*/, "").replaceAll("**", ""), f);
  /** „Weiß ich nicht“ bis zur Auflösung, dann weiter; nach der Erzählfrage kommt gleich die nächste Frage. */
  const ueberspringe = async () => {
    const erzaehlt = (await art()) === "erzaehlen";
    await seite.locator("#pruefung-weiss-nicht").click();
    if (!erzaehlt) await seite.locator("#pruefung-weiter").click();
  };
  for (let i = 0; i < 12 && (await art()) !== "erzaehlen"; i++) await ueberspringe();
  assert.equal(await art(), "erzaehlen");
  assert.match(await seite.locator("#pruefung-frage").innerText(), /^(Erzählen Sie mir etwas über d|Was wissen Sie hierüber: )/);
  assert.equal(await seite.locator('#pruefung-marken li[data-stand="offen"]').count(), await seite.locator("#pruefung-marken li").count());
  await seite.locator("#pruefung-antwort").fill(`Innervation ${await zeile("I")}`);
  await seite.locator('#pruefung-marken li[data-feld="I"][data-stand="sicher"]').waitFor();
  await seite.locator("#pruefung-antworten").click();
  await seite.locator("#pruefung-vorab").waitFor();
  assert.match(await seite.locator("#pruefung-vorab").innerText(), /Innervation hast du schon genannt/);
  assert.equal(await seite.locator("#pruefung-frage").innerText(), "Nennen Sie Ursprung und Ansatz.");

  await seite.locator("#pruefung-antwort").fill(`Ursprung ${await zeile("U")}`);
  await seite.locator("#pruefung-antworten").click();
  await seite.waitForFunction(() => /Und der Ansatz\?|Was fehlt noch/.test(document.getElementById("pruefung-frage")?.textContent));
  assert.equal(await seite.locator("#pruefung-rueck").count(), 0, "noch nicht aufgelöst");
  await seite.locator("#pruefung-antwort").fill(await zeile("A"));
  await seite.locator("#pruefung-antworten").click();
  await seite.locator("#pruefung-rueck").waitFor();
  assert.match(await seite.locator("#pruefung-rueck").innerText(), /Ansatz, mit Nachhaken/i);
  await seite.locator("#pruefung-weiter").click();

  for (let i = 0; i < 60 && !(await seite.evaluate(() => window.__atlas.pruefung.aktuell()?.zugabe)); i++) await ueberspringe();
  assert.equal(await seite.locator("#pruefung-zugabe").innerText(), "Drei Dinge noch einmal, dann sind wir fertig.");
  assert.match(await seite.locator(".pruef-stand").innerText(), /Noch einmal 1 von 3/);
  await seite.locator("#pruefung-weiss-nicht").click();
  await seite.locator("#pruefung-weiter").click();
  await seite.locator("#pruefung-ueberspringen").click();
  await seite.locator(".pruef-zugabe").waitFor();
  assert.equal(await seite.locator(".pruef-zugabe").innerText(), "Noch einmal versucht: 0 von 1 saß jetzt.");
  sauber(g);
});

test("Bewegung: „Welche Muskeln arbeiten bei …?“ zählt Hauptmuskeln, Mitspieler stehen daneben", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("[data-thema=querbeet]").click();
  await seite.locator('[data-dauer="10"]').click();
  await seite.locator("#pruefung-start").click();
  const art = () => seite.evaluate(() => window.__atlas.pruefung.aktuell()?.schritt.art ?? null);
  await seite.locator("#pruefung-frage").waitFor();
  for (let i = 0; i < 12 && (await art()) !== "gruppe"; i++) {
    const erzaehlt = (await art()) === "erzaehlen";
    await seite.locator("#pruefung-weiss-nicht").click();
    if (!erzaehlt) await seite.locator("#pruefung-weiter").click();
  }
  assert.equal(await seite.locator("#pruefung-frage").innerText(), "Welche Muskeln arbeiten bei der Flexion im Hüftgelenk?");
  assert.equal(await seite.locator("#pruefung-genannt").innerText(), "0 von 3 Hauptmuskeln");
  await seite.locator("#pruefung-antwort").fill("Iliopsoas, Rectus femoris, Sartorius");
  assert.equal(await seite.locator("#pruefung-genannt").innerText(), "3 von 3 Hauptmuskeln, dazu 1 Mitspieler");
  await seite.locator("#pruefung-antworten").click();
  assert.match(await seite.locator("#pruefung-rueck").innerText(), /Auch richtig: M\.\ssartorius hilft mit/);
  assert.equal(await seite.locator("#pruefung-rueck .pruef-feld").getAttribute("data-sicher"), "ja");
  sauber(g);
});

test("Bewegung: danach Ebene und Achse, mit Rückfrage; die Achse steht erst nach der Antwort am Gelenk", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("[data-thema=querbeet]").click();
  await seite.locator('[data-dauer="10"]').click();
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage").waitFor();
  const art = () => seite.evaluate(() => window.__atlas.pruefung.aktuell()?.schritt.art ?? null);
  for (let i = 0; i < 12 && (await art()) !== "gruppe"; i++) {
    const erzaehlt = (await art()) === "erzaehlen";
    await seite.locator("#pruefung-weiss-nicht").click();
    if (!erzaehlt) await seite.locator("#pruefung-weiter").click();
  }
  await seite.locator("#pruefung-weiss-nicht").click();
  await seite.locator("#pruefung-weiter").click();
  assert.equal(await seite.locator("#pruefung-frage").innerText(), "In welcher Ebene läuft die Flexion im Hüftgelenk ab, und um welche Achse?");
  assert.equal(await seite.locator(".w-achse").count(), 0, "die Achse verriete die Antwort");
  await seite.locator("#pruefung-antwort").fill("in der sagittalen Ebene um die sagittale Achse");
  await seite.locator("#pruefung-antworten").click();
  assert.equal(await seite.locator("#pruefung-frage").innerText(), "Richtig. Und um welche Achse?");
  assert.equal(await seite.locator(".w-achse").count(), 0);
  await seite.locator("#pruefung-antwort").fill("Querachse");
  await seite.locator("#pruefung-antworten").click();
  assert.equal(await seite.locator("#pruefung-rueck .pruef-feld").getAttribute("data-sicher"), "ja");
  assert.match(await seite.locator("#pruefung-rueck").innerText(), /Sagittalebene\s+Transversalachse/);
  await seite.locator(".w-achse-name", { hasText: "Transversalachse" }).waitFor();
  // Der Name liegt frei über dem Blatt, auch wenn die Kamera angekommen ist
  await seite.waitForTimeout(1500);
  const name = await seite.locator(".w-achse-name").boundingBox();
  const blatt = await seite.locator("#pruefung").boundingBox();
  assert.ok(name.x >= 0 && name.y >= 0 && (name.y + name.height <= blatt.y || name.x + name.width <= blatt.x), `Name ${JSON.stringify(name)}, Blatt ${JSON.stringify(blatt)}`);
  await seite.locator("#pruefung-weiter").click();
  await seite.locator("#pruefung-frage").waitFor();
  assert.equal(await seite.locator(".winkel-ebene").count(), 0, "bei der nächsten Frage ist sie weg");
  sauber(g);
});

test("Am Knochen: Tipp auf die Fläche zählt, danach ist das ganze Modell wieder da und ein Tipp wählt nichts", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0.3 }); // zeigen, erzählen, am Knochen zeigen
  const { seite } = g;
  await startePruefung(seite, { dauer: 10 });
  const art = () => seite.evaluate(() => window.__atlas.pruefung.aktuell()?.schritt.art ?? null);
  const ueberspringe = async () => {
    const erzaehlt = (await art()) === "erzaehlen";
    await seite.locator("#pruefung-weiss-nicht").click();
    if (!erzaehlt) await seite.locator("#pruefung-weiter").click();
  };
  for (let i = 0; i < 30 && (await art()) !== "knochen"; i++) await ueberspringe();
  assert.match(await seite.locator("#pruefung-frage").innerText(), /^Zeigen Sie mir den (Ursprung|Ansatz) des M\.\s.+ am Knochen\.$/);
  // Einen Punkt der Fläche auf den Bildschirm rechnen und dort tippen
  const ort = await seite.evaluate(async () => {
    const atlas = window.__atlas, a = atlas.pruefung.aktuell(), modell = await atlas.ansaetze.lade();
    await new Promise((f) => setTimeout(f, 1500)); // Ebene und Kameraflug
    const name = a.struktur.id.replace(/-[rl]$/, "");
    const flaeche = document.getElementById("pruefung").getBoundingClientRect();
    for (let y = 90; y < flaeche.top - 8; y += 2) { // fein: der Ursprung des Tensor fasciae latae ist nur wenige Pixel groß
      for (let x = 20; x < innerWidth - 20; x += 2) {
        const tr = atlas.viewer.strahl(x, y)[0];
        if (tr && modell.abstand(name, a.schritt.ansatz, tr.punkt).cm <= 0.3 && document.elementFromPoint(x, y)?.tagName === "CANVAS") return { x, y };
      }
    }
    return null;
  });
  assert.ok(ort, "die gefragte Fläche liegt frei über dem Blatt");
  await seite.touchscreen.tap(ort.x, ort.y);
  await seite.locator("#pruefung-rueck").waitFor();
  assert.match(await seite.locator("#pruefung-rueck").innerText(), /Sehr gut: /);
  assert.equal(await seite.evaluate(() => window.__atlas.ansaetze.lade().then((m) => m.gruppe.visible)), true, "die Fläche leuchtet");
  await seite.locator("#pruefung-weiter").click();
  await seite.waitForFunction(() => window.__atlas.pruefung.aktuell()?.schritt.art !== "knochen");
  assert.equal(await seite.evaluate(() => window.__atlas.ansaetze.lade().then((m) => m.gruppe.visible)), false);
  await seite.touchscreen.tap(ort.x, ort.y);
  assert.equal(await seite.locator("#karte").isVisible(), false);
  sauber(g);
});

test("Am Knochen: Eingeschaltete Haut ruht nur bei dieser Frage, danach und nach dem Schließen ist sie wieder da", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0.3 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  const haut = () => seite.evaluate(() => [window.__atlas.tasten.hautAn(), window.__atlas.tasten.haut().sichtbar()]);
  const art = () => seite.evaluate(() => window.__atlas.pruefung.aktuell()?.schritt.art ?? null);
  const bisKnochen = async () => {
    await startePruefung(seite, { dauer: 10 });
    for (let i = 0; i < 30 && (await art()) !== "knochen"; i++) {
      const erzaehlt = (await art()) === "erzaehlen";
      await seite.locator("#pruefung-weiss-nicht").click();
      if (!erzaehlt) await seite.locator("#pruefung-weiter").click();
    }
    assert.equal(await art(), "knochen");
    await seite.waitForTimeout(300);
  };
  await bisKnochen();
  assert.deepEqual(await haut(), [true, false], "Frage");
  await seite.locator("#pruefung-weiss-nicht").click();
  await seite.locator("#pruefung-rueck").waitFor();
  assert.deepEqual(await haut(), [true, false], "Auflösung");
  await seite.locator("#pruefung-weiter").click();
  await seite.waitForFunction(() => window.__atlas.pruefung.aktuell()?.schritt.art !== "knochen");
  assert.deepEqual(await haut(), [true, true], "nächste Frage");
  await seite.locator("#pruefung-beenden").click();
  await seite.locator("#pruefung-fertig").click();
  await seite.locator("#pruefung").waitFor({ state: "hidden" });
  await bisKnochen();
  assert.deepEqual(await haut(), [true, false], "zweites Gespräch");
  await seite.keyboard.press("Escape"); // wie „Beenden“: erst die Übersicht, nichts geht verloren
  await seite.locator('#pruefung[data-phase="ende"]').waitFor();
  assert.deepEqual(await haut(), [true, true], "Übersicht");
  await seite.keyboard.press("Escape");
  await seite.waitForFunction(() => !window.__atlas.pruefung.offen());
  assert.deepEqual(await haut(), [true, true], "geschlossen");
  sauber(g);
});

test("Häufigste Lücke: Satz und Knopf in der Übersicht, dann fünf Minuten nur diese eine Frage; der Wiederholungsplan bleibt", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0.3 });
  const { seite } = g;
  await seite.evaluate(() => localStorage.setItem("lernatlas:pruefung-luecken", JSON.stringify([{ I: [3, 4] }, { I: [3, 4], U: [1, 4] }])));
  await startePruefung(seite, { dauer: 5 });
  const eine = async () => {
    const vorher = await seite.locator("#pruefung-frage").innerText();
    const erzaehlt = (await seite.evaluate(() => window.__atlas.pruefung.aktuell().schritt.art)) === "erzaehlen";
    await seite.locator("#pruefung-weiss-nicht").click();
    if (!erzaehlt) await seite.locator("#pruefung-weiter").click();
    return vorher;
  };
  for (let i = 0; i < 3; i++) await eine();
  await seite.locator("#pruefung").getByRole("button", { name: "Beenden" }).click();
  await seite.getByText("In deinen letzten 3 Gesprächen fehlte am öftesten die Innervation.").waitFor();
  const karten = () => seite.evaluate(() => localStorage.getItem("atlas.lernstand.v1"));
  if (process.env.BILD) await seite.screenshot({ path: process.env.BILD });
  await seite.getByRole("button", { name: "5 Minuten nur Innervation" }).click();
  await seite.locator("#pruefung-frage").waitFor();
  const fragen = [];
  for (let i = 0; i < 4; i++) fragen.push(await eine());
  assert.match(fragen[0], /^Zeigen Sie mir/);
  assert.equal(fragen[1], "Nennen Sie die Innervation.");
  assert.equal(fragen[3], "Nennen Sie die Innervation.");
  const planVon = (roh) => JSON.stringify(JSON.parse(roh ?? "{}").karten ?? null);
  const vorher = planVon(await karten());
  await seite.locator("#pruefung").getByRole("button", { name: "Beenden" }).click();
  await seite.locator("#pruefung-fertig").waitFor();
  assert.equal(planVon(await karten()), vorher, "eine einzelne Frage bewertet nicht die ganze Karte");
  assert.equal(await seite.evaluate(() => JSON.parse(localStorage.getItem("lernatlas:pruefung-luecken")).length), 3, "die kurze Runde zählt nicht als Gespräch");
  sauber(g);
});

test("Ganzes Gelenk: oberes und unteres Sprunggelenk, Handgelenk, ISG: erst nur die Knochen, dann die Bänder und woran sie enden", { timeout: 170_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0.3 });
  const { seite } = g;
  const faelle = [
    ["osg", "obere Sprunggelenk", ["fibula-r", "talus-r", "tibia-r"], "Tibia, Fibula und Talus", ["lig-deltoideum-r", "calcaneus-r"], "Scharniergelenk"],
    ["usg-hinten", "untere Sprunggelenk", ["calcaneus-r", "os-naviculare-r", "talus-r"], "Talus, Calcaneus und Naviculare", ["lig-talocalcaneum-interosseum-r", "tibia-r"]],
    ["art-radiocarpalis", "proximale Handgelenk", ["os-lunatum-r", "os-scaphoideum-r", "os-triquetrum-r", "radius-r"], "Radius, Kahnbein, Mondbein, Dreiecksbein", ["lig-radiocarpale-dorsale-r", "ulna-r"], "Eigelenk"],
    ["isg", "Iliosakralgelenk", ["os-coxae-l", "os-coxae-r", "os-sacrum"], "Kreuzbein und Darmbein", ["lig-sacrotuberale-r", "vertebra-l5"], "Amphiarthrose"],
  ];
  const sichtbar = () => seite.evaluate(() => [...window.__atlas.viewer.objekte].filter(([, n]) => n.visible).map(([id]) => id).sort());
  for (const [id, das, knochen, antwort, dann, form] of faelle) {
    await seite.evaluate(() => window.__atlas.pruefung.oeffne());
    await seite.locator("[data-thema=fokus]").click();
    await seite.locator("#pruefung-fokus").selectOption(id);
    await seite.locator('[data-dauer="5"]').click();
    await seite.locator("#pruefung-start").click();
    await seite.locator("#pruefung-frage", { hasText: `Welche Knochen bilden das ${das}?` }).waitFor();
    await seite.waitForFunction((n) => [...window.__atlas.viewer.objekte.values()].filter((x) => x.visible).length === n, knochen.length);
    assert.deepEqual(await sichtbar(), knochen, `${id}: nur die Knochen, keine Bänder ohne Halt`);
    await seite.locator("#pruefung-antwort").fill(antwort);
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-weiter").click();
    if (form) {
      await seite.locator("#pruefung-frage", { hasText: `Was für ein Gelenk ist das ${das}?` }).waitFor();
      assert.deepEqual(await sichtbar(), knochen, `${id}: bei der Form noch dasselbe Bild`);
      await seite.locator("#pruefung-antwort").fill(form);
      await seite.locator("#pruefung-antworten").click();
      await seite.locator("#pruefung-rueck", { hasText: form }).waitFor();
      if (id === "isg") assert.equal(await seite.locator("#pruefung-rueck a").first().getAttribute("href"), "https://flexikon.doccheck.com/de/Iliosakralgelenk");
      await seite.locator("#pruefung-weiter").click();
    }
    await seite.locator("#pruefung-frage", { hasText: `Welche Bänder hat das ${das}? Nennen Sie drei.` }).waitFor();
    await seite.waitForFunction((n) => [...window.__atlas.viewer.objekte.values()].filter((x) => x.visible).length > n, knochen.length);
    const da = await sichtbar();
    for (const x of dann) assert.ok(da.includes(x), `${id}: ${x} ist zu sehen`);
    await seite.evaluate(() => window.__atlas.pruefung.schliesse());
  }
  assert.ok((await sichtbar()).length > 150, "danach ist alles wieder da");
  assert.deepEqual(g.konsolenfehler, []);
});

test("Ganzes Gelenk: Kniegelenk eröffnet das Gespräch, steht frei im Bild, Genanntes leuchtet; danach ist das ganze Modell wieder da", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0.3 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("[data-thema=fokus]").click();
  await seite.locator("#pruefung-fokus").selectOption("kniegelenk");
  await seite.locator('[data-dauer="5"]').click();
  await seite.locator("#pruefung-start").click();
  const frage = seite.locator("#pruefung-frage");
  await seite.locator("#pruefung-frage", { hasText: "Welche Knochen bilden das Kniegelenk?" }).waitFor();
  const sichtbar = () => seite.evaluate(() => [...window.__atlas.viewer.objekte].filter(([, n]) => n.visible).map(([id]) => id));
  await seite.waitForFunction(() => { const o = window.__atlas.viewer.objekte; return o.get("lig-patellae-r")?.visible && !o.get("humerus-r").visible; });
  assert.ok(!(await sichtbar()).includes("femur-l"), "nur das eine Knie");
  if (process.env.BILD) { await seite.waitForTimeout(900); await seite.screenshot({ path: `${process.env.BILD}1.png` }); }
  await seite.locator("#pruefung-antwort").fill("Femur, Schienbein, Patella");
  await seite.locator("#pruefung-antworten").click();
  await seite.locator("#pruefung-weiter").click();
  assert.equal(await frage.innerText(), "Was für ein Gelenk ist das Kniegelenk?");
  if (process.env.BILD) { await seite.waitForTimeout(900); await seite.screenshot({ path: `${process.env.BILD}form1.png` }); }
  await seite.locator("#pruefung-antwort").fill("Scharniergelenk");
  await seite.locator("#pruefung-antworten").click();
  assert.match(await seite.locator("#pruefung-rueck").innerText(), /Gelenkform[\s\S]*Richtig ist Drehscharniergelenk: Scharnierbewegung/i);
  if (process.env.BILD) { await seite.waitForTimeout(900); await seite.screenshot({ path: `${process.env.BILD}form2.png` }); }
  await seite.locator("#pruefung-weiter").click();
  assert.equal(await frage.innerText(), "Welche Bänder hat das Kniegelenk? Nennen Sie drei.");
  await seite.locator("#pruefung-antwort").fill("Kreuzbänder");
  await seite.locator("#pruefung-antworten").click();
  await seite.locator("#pruefung-frage", { hasText: "Richtig. Nennen Sie noch ein weiteres." }).waitFor();
  await seite.locator("#pruefung-antwort").fill("Innenband");
  await seite.locator("#pruefung-antworten").click();
  await seite.locator("#pruefung-rueck", { hasText: "Außerdem:" }).waitFor();
  const staerke = (id) => seite.evaluate((i) => window.__atlas.viewer.objekte.get(i).material.userData.uniforms.uRolleSt.value, id);
  assert.ok((await staerke("lig-cruciatum-anterius-r")) > 0);
  if (process.env.BILD) { await seite.waitForTimeout(900); await seite.screenshot({ path: `${process.env.BILD}2.png` }); }
  await seite.locator("#pruefung-weiter").click();
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("humerus-r").visible);
  assert.match(await frage.innerText(), /im Kniegelenk\?$/, "dann eine Bewegung dieses Gelenks");
  assert.equal(await staerke("lig-cruciatum-anterius-r"), 0);
  await seite.locator("#pruefung").getByRole("button", { name: "Beenden" }).click();
  await seite.locator("#pruefung-fertig").waitFor();
  assert.match(await seite.locator(".pruef-uebersicht").innerText(), /Art\. genus/);
  sauber(g);
});

/** Bis zur Frage „Worin unterscheiden sich …?“ durchtippen. */
/** Bis zur Vergleichsfrage: alles „saß“; Zeigen am Modell (auch der Fall) mit „Weiß ich nicht“. Gibt zurück, wie oft das war. */
async function bisVergleich(seite) {
  let gepasst = 0;
  const frage = seite.locator("#pruefung-frage");
  for (let i = 0; i < 40 && !/^Worin unterscheiden sich/.test(await frage.innerText()); i++) {
    if (await seite.locator("[data-urteil=sass]").count()) await seite.locator("[data-urteil=sass]").click();
    else {
      await seite.locator("#pruefung-weiss-nicht").click();
      await seite.locator("#pruefung-weiter").click();
      gepasst += 1;
    }
  }
  assert.match(await frage.innerText(), /^Worin unterscheiden sich/);
  return gepasst;
}
const merkeRollen = (seite) => seite.evaluate(() => {
  const v = window.__atlas.viewer, alt = v.zeigeRollen.bind(v);
  v.zeigeRollen = (r) => { window.__rollen = r ? [...r] : []; alt(r); };
});

for (const [name, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE", 320, 568], ["iPhone SE quer", 568, 320], ["iPad quer", 1180, 820]]) {
  test(`Zwei Muskeln vergleichen (${name}): im Quiz Vertauschtes kommt dran, beide leuchten, Tabelle erst auf Tipp, eigenes Urteil`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    await merkeRollen(seite);
    await seite.evaluate(() => {
      const key = (id) => window.__atlas.daten.strukturen.find((s) => s.id === id);
      const { verwechslungen, pruefung } = window.__atlas;
      const [a, b] = ["semitendinosus-r", "semimembranosus-r"].map((id) => `${key(id).typ}:${key(id).latein}`);
      window.__paar = [a, b];
      verwechslungen.merke(a, b, 2);
      pruefung.oeffne();
    });
    await seite.locator('[data-dauer="10"]').click();
    await seite.locator("#pruefung-start").click();
    await seite.locator("#pruefung-frage").waitFor();
    await bisVergleich(seite);
    assert.match(await seite.locator("#pruefung-frage").innerText(), /^Worin unterscheiden sich M\.\ssemi\w+ und M\.\ssemi\w+\?$/);
    assert.match(await seite.locator("#pruefung .pruef-hinweis").innerText(), /Im Quiz schon vertauscht/);
    assert.equal(await seite.locator("#pruefung .vergleich-zeile").count(), 0, "noch nichts verraten");
    assert.equal(await seite.locator("#pruefung-antwort").count(), 0);
    await seite.waitForFunction(() => window.__rollen?.length === 2);
    assert.deepEqual((await seite.evaluate(() => window.__rollen)).map(([, r]) => r), ["agonist1", "antagonist"]);
    assert.ok(await seite.evaluate(() => window.__atlas.viewer.blickrichtung()[2] < -0.5), "die Rückseite des Oberschenkels zeigt sich von hinten");
    const ganzDa = async (wahl) => {
      const k = await seite.locator(wahl).boundingBox();
      assert.ok(k && k.height >= 44 && k.x >= 0 && k.x + k.width <= breite && k.y >= 0 && k.y + k.height <= hoehe, `${wahl} ganz zu sehen: ${JSON.stringify(k)}`);
    };
    await ganzDa("#pruefung-aufdecken");
    await seite.locator("#pruefung-aufdecken").click();
    const zeilen = seite.locator("#pruefung .vergleich-zeile");
    assert.match(await zeilen.first().innerText(), /Ansatz[\s\S]*Pes anserinus superficialis/i, "der Unterschied zuerst");
    assert.equal(await seite.locator("#pruefung .vergleich-zeile.gleich").count(), (await zeilen.count()) - 1);
    assert.equal((await seite.evaluate(() => window.__rollen)).length, 2, "die Farben bleiben beim Aufdecken");
    for (const u of ["sass", "luecke", "fehlt"]) await ganzDa(`[data-urteil=${u}]`);
    const quer = await seite.locator("#pruefung-inhalt").evaluate((k) => k.scrollWidth - k.clientWidth);
    assert.ok(quer <= 0, `nichts ragt seitlich heraus (${quer} px)`);
    await seite.locator("[data-urteil=luecke]").click();
    assert.equal(await seite.locator("#pruefung-vergleich").count(), 0);
    assert.deepEqual(await seite.evaluate(() => window.__rollen), [], "die Farben enden mit der Frage");
    if ((await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende") await seite.locator("#pruefung-beenden").click();
    const zeile = seite.locator(".pruef-uzeile", { hasText: "M. semitendinosus" });
    assert.match(await zeile.innerText(), /lückenhaft: Unterschiede/);
    await seite.waitForFunction(() => localStorage.getItem("atlas.lernstand.v1"));
    assert.equal(await seite.evaluate(() => localStorage.getItem("atlas.lernstand.v1").includes("paar:")), false, "keine eigene Karteikarte");
    assert.equal(await seite.evaluate(() => window.__atlas.ebenenAn().muskeln), false, "Ebenen wie vorher");
    sauber(g);
  });
}

test("Zwei Muskeln vergleichen: im Kapitel nur Paare daraus, in fünf Minuten keins; zu zweit liegt die Tabelle gleich offen", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("[data-zweit=ja]").click();
  await seite.locator("[data-thema=kapitel]").click();
  await seite.locator("#pruefung-kapitel").selectOption({ label: "Muskeln: Schultergelenkmuskeln" });
  await seite.locator('[data-dauer="15"]').click();
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage").waitFor();
  const gepasst = await bisVergleich(seite);
  assert.equal(gepasst, 1, "nur der Fall wird auch zu zweit am Modell gezeigt");
  assert.match(await seite.locator("#pruefung-frage").innerText(), /(teres|spinatus|subscapularis|latissimus)/);
  assert.equal(await seite.locator("#pruefung-aufdecken").count(), 0);
  assert.ok(await seite.locator("#pruefung .vergleich-zeile").count() >= 3);
  await seite.locator("[data-urteil=sass]").click();
  await seite.locator("#pruefung-beenden").click({ timeout: 2000 }).catch(() => {}); // war es die letzte Frage, ist die Übersicht schon da
  const [, sassen, gestellt] = (await seite.locator(".pruef-prozent").innerText()).match(/^(\d+) von (\d+) Fragen saßen$/).map(Number);
  assert.equal(gestellt - sassen, gepasst);
  await seite.locator("#pruefung-nochmal").click();
  await seite.locator('[data-dauer="5"]').click();
  await seite.locator("#pruefung-start").click();
  let n = 0;
  while ((await seite.locator("#pruefung").getAttribute("data-phase")) === "gespraech" && n++ < 40) {
    assert.doesNotMatch(await seite.locator("#pruefung-frage").innerText(), /unterscheiden/);
    await seite.locator("[data-urteil=sass]").click();
  }
  sauber(g);
});

test("Nach einer Knochenfrage und nach einem Raum ist beim nächsten Thema wieder alles zu sehen", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: 0.99 });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator('[data-dauer="15"]').click();
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage").waitFor();
  const stand = () => seite.evaluate(() => {
    const { viewer, pruefung } = window.__atlas;
    const { struktur, schritt } = pruefung.aktuell();
    const gefragt = schritt.paar?.map((s) => s.id) ?? schritt.gruppe?.muskeln.flatMap((m) => m.ids) ?? [struktur.id];
    const da = (id) => { let n = viewer.objekte.get(id); if (!n) return false; for (; n; n = n.parent) if (!n.visible) return false; return true; };
    return { typ: struktur.typ, art: schritt.art, fehlt: gefragt.filter((id) => viewer.objekte.has(id) && !da(id)), sichtbar: [...viewer.objekte.keys()].filter(da).length };
  });
  let nachKnochen = 0;
  let raumDa = false;
  let nachRaum = 0;
  let vorher = null;
  for (let i = 0; i < 40 && (await seite.locator("#pruefung").getAttribute("data-phase")) === "gespraech"; i++) {
    if (vorher === "knochen") await seite.waitForFunction(() => window.__atlas.ebenenAn().muskeln || window.__atlas.pruefung.aktuell()?.struktur.typ === "knochen");
    const s = await stand();
    if (vorher === "knochen" && s.typ !== "knochen") nachKnochen += 1;
    // Gelenke und Räume zeigen mit Absicht nur ihre eigenen Teile; geprüft wird, dass danach alles zurück ist.
    const alles = !["knochen", "gelenk", "raum"].includes(s.typ) && s.art !== "zeigen";
    raumDa ||= s.typ === "raum";
    if (raumDa && alles) nachRaum += 1;
    if (alles) {
      await seite.waitForFunction(() => window.__atlas.ebenenAn().muskeln);
      const jetzt = await stand();
      assert.deepEqual(jetzt.fehlt, [], `${jetzt.typ}/${jetzt.art}: das Gefragte ist zu sehen`);
      assert.ok(jetzt.sichtbar > 50, `${jetzt.typ}/${jetzt.art}: nur ${jetzt.sichtbar} Teile zu sehen`);
    }
    vorher = s.typ;
    if (await seite.locator("#pruefung-aufdecken").count()) await seite.locator("#pruefung-aufdecken").click();
    if (await seite.locator("[data-urteil=sass]").count()) await seite.locator("[data-urteil=sass]").click();
    else {
      await seite.locator("#pruefung-weiss-nicht").click();
      await seite.locator("#pruefung-weiter").click();
    }
  }
  assert.ok(nachKnochen >= 1, "der Fall kam vor");
  assert.ok(nachRaum >= 1, "auch nach einem Raum geprüft");
  sauber(g);
});

test("Ellenbogen: Teilgelenke mit ihrer Form; am kleinsten iPhone hoch und quer ist nichts abgeschnitten", { timeout: 110_000 }, async (t) => {
  for (const [breite, hoehe] of [[320, 568], [568, 320]]) {
    const { seite, kontext, konsolenfehler } = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { reducedMotion: "reduce", hasTouch: true, isMobile: true } });
    t.after(() => kontext.close());
    await seite.evaluate(() => window.__atlas.bereit.then(() => window.__atlas.pruefung.oeffne()));
    const passt = async (wo) => {
      const [weit, da] = await seite.locator("#pruefung-inhalt").evaluate((n) => [n.scrollWidth, n.clientWidth]);
      assert.ok(weit <= da + 1, `${breite}×${hoehe}, ${wo}: ${weit} von ${da}`);
    };
    await passt("Auswahl");
    const zu = await seite.locator("#pruefung-zu").boundingBox();
    const blatt = await seite.locator("#pruefung").boundingBox();
    assert.ok(zu.width >= 43 && zu.x + zu.width <= blatt.x + blatt.width, `Schließen ist rund und ganz da: ${zu.width}`);
    await seite.locator("[data-thema=fokus]").click();
    await seite.locator("#pruefung-fokus").selectOption("art-cubiti");
    await seite.locator('[data-dauer="5"]').click();
    await seite.locator("#pruefung-start").click();
    await seite.locator("#pruefung-frage", { hasText: "Welche Knochen bilden das Ellenbogengelenk?" }).waitFor();
    await passt("Knochen");
    await seite.locator("#pruefung-weiss-nicht").click();
    await seite.locator("#pruefung-weiter").click();
    await seite.locator("#pruefung-frage", { hasText: "Aus welchen Teilgelenken besteht das Ellenbogengelenk?" }).waitFor();
    await passt("Teilgelenke");
    await seite.locator("#pruefung-antwort").fill("Humeroulnargelenk und Humeroradialgelenk");
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-frage", { hasText: "Nennen Sie noch ein weiteres." }).waitFor();
    await seite.locator("#pruefung-weiss-nicht").click();
    await seite.locator("#pruefung-rueck", { hasText: "radioulnaris proximalis (Zapfengelenk, also ein Drehgelenk)" }).waitFor();
    await passt("Auflösung");
    const w = await seite.locator("#pruefung-weiter").boundingBox();
    assert.ok(w.y + w.height <= hoehe && w.x + w.width <= breite, "„Weiter“ ist ganz zu sehen");
    assert.deepEqual(konsolenfehler, []);
  }
});

/** Prüfung über ein Nervenkapitel starten und bis „Beschreiben Sie seinen Verlauf.“ durchtippen. */
async function bisVerlauf(seite, { zuZweit = false } = {}) {
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  if (zuZweit) await seite.locator("[data-zweit=ja]").click();
  await seite.locator("[data-thema=kapitel]").click();
  const nerven = await seite.locator("#pruefung-kapitel option").evaluateAll((o) => o.map((x) => x.textContent).find((x) => /^Nerven: .*(Arm|brachialis)/.test(x)));
  await seite.locator("#pruefung-kapitel").selectOption({ label: nerven });
  await seite.locator('[data-dauer="10"]').click();
  await seite.locator("#pruefung-start").click();
  const frage = seite.locator("#pruefung-frage");
  await frage.waitFor();
  for (let i = 0; i < 40 && !/seinen Verlauf/.test(await frage.innerText()); i++) {
    if (await seite.locator("[data-urteil=sass]").count()) await seite.locator("[data-urteil=sass]").click();
    else {
      await seite.locator("#pruefung-weiss-nicht").click();
      await seite.locator("#pruefung-weiter").click();
    }
  }
  assert.equal(await frage.innerText(), "Beschreiben Sie seinen Verlauf.");
}

for (const [name, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE", 320, 568], ["iPhone SE quer", 568, 320], ["iPad quer", 1180, 820]]) {
  test(`Verlauf eines Nervs (${name}): erst erzählen, auf Tipp der Wortlaut der Karte, dann das eigene Urteil`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    await bisVerlauf(seite);
    const nerv = await seite.evaluate(() => { const s = window.__atlas.pruefung.aktuell().struktur; return { id: s.id, typ: s.typ, karte: [...s.kern, ...(s.mehr ?? [])].join(" ").replace(/\*\*/g, "").replace(/\s*\((?:DC|WP)(?:, (?:DC|WP))*\)/g, "").toLowerCase() }; });
    assert.equal(nerv.typ, "nerv");
    assert.equal(await seite.locator("#pruefung-loesung").count(), 0, "noch nichts verraten");
    assert.equal(await seite.locator("#pruefung-antwort").count(), 0);
    assert.equal(await seite.locator("[data-urteil]").count(), 0);
    await seite.waitForFunction((id) => window.__atlas.ebenenAn().nerven && window.__atlas.viewer.objekte.get(id)?.visible, nerv.id);
    const ganzDa = async (wahl) => {
      const k = await seite.locator(wahl).boundingBox();
      assert.ok(k && k.height >= 44 && k.x >= 0 && k.x + k.width <= breite && k.y >= 0 && k.y + k.height <= hoehe, `${wahl} ganz zu sehen: ${JSON.stringify(k)}`);
    };
    await ganzDa("#pruefung-aufdecken");
    await seite.locator("#pruefung-aufdecken").click();
    const stationen = await seite.locator("#pruefung-loesung p").allInnerTexts();
    assert.ok(stationen.length >= 1);
    for (const z of stationen) assert.ok(nerv.karte.includes(z.toLowerCase()), z);
    assert.equal(await seite.evaluate(() => document.activeElement?.id), "pruefung-loesung");
    for (const u of ["sass", "luecke", "fehlt"]) await ganzDa(`[data-urteil=${u}]`);
    const quer = await seite.locator("#pruefung-inhalt").evaluate((k) => k.scrollWidth - k.clientWidth);
    assert.ok(quer <= 0, `nichts ragt seitlich heraus (${quer} px)`);
    await seite.locator("[data-urteil=luecke]").click();
    assert.equal(await seite.locator("#pruefung-loesung").count(), 0);
    if ((await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende") await seite.locator("#pruefung-beenden").click();
    assert.match(await seite.locator("#pruefung").innerText(), /Verlauf/);
    sauber(g);
  });
}

test("Verlauf eines Nervs zu zweit: Die prüfende Person sieht ihn sofort", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await bisVerlauf(seite, { zuZweit: true });
  assert.equal(await seite.locator("#pruefung-aufdecken").count(), 0);
  assert.ok(await seite.locator("#pruefung-loesung").isVisible());
  assert.equal(await seite.locator("[data-urteil]").count(), 3);
  sauber(g);
});

/** Bis zur ersten Frage des Raums oder Wirbels durchtippen; welcher, bestimmt `zufall` (raumfragen.js, wirbelfragen.js, grundfragen.js, zuletzt kennfragen.js). */
async function bisRaum(seite, { zuZweit = false } = {}) {
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  if (zuZweit) await seite.locator("[data-zweit=ja]").click();
  await seite.locator('[data-dauer="15"]').click();
  await seite.locator("#pruefung-start").click();
  const frage = seite.locator("#pruefung-frage");
  await frage.waitFor();
  for (let i = 0; i < 40 && !/^(Was begrenzt|Was zieht durch|Aus welchem Abschnitt|Nennen Sie den Kennmuskel|Das Knie ist ein echtes|Welche zwei Muskeln bilden)/.test(await frage.innerText()); i++) {
    if (await seite.locator("#pruefung-aufdecken").count()) await seite.locator("#pruefung-aufdecken").click();
    if (await seite.locator("[data-urteil=sass]").count()) await seite.locator("[data-urteil=sass]").click();
    else {
      // Nach „Erzählen Sie mir …“ führt „Weiß ich nicht“ gleich zur nächsten, engeren Frage, sonst zu „Weiter“.
      const vorher = await frage.innerText();
      await seite.locator("#pruefung-weiss-nicht").click();
      await seite.waitForFunction((alt) => document.querySelector("#pruefung-weiter") || document.querySelector("#pruefung-frage")?.innerText !== alt, vorher);
      if (await seite.locator("#pruefung-weiter").count()) await seite.locator("#pruefung-weiter").click();
    }
  }
}
const KNIEKEHLE = 2.5 / 17; // zufall → dritter von sieben Räumen, drei Wirbeln, sechs Grundlagen und einem Kennmuskel
const KARPALTUNNEL = 5.5 / 17;
const SKALENUS = 6.5 / 17;
const HALSWIRBEL = 7.5 / 17;
const LENDENWIRBEL = 9.5 / 17;
const ECHTES_GELENK = 10.5 / 17;
const SCHLINGEN = 13.5 / 17; // die hintere vertikale
const KENNMUSKEL = 16.5 / 17; // die letzte Wurzel: S1
const gefaesseZuSehen = (seite) => seite.evaluate(() => {
  const g = window.__atlas.gefaesse, netz = g.netz();
  if (!netz?.gruppe.visible) return [];
  const geo = netz.gruppe.children[0].geometry, nr = geo.attributes.nr;
  return [...new Set([...geo.index.array].map((i) => netz.ids[nr.getX(i)]))].sort();
});

for (const [name, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE", 320, 568], ["iPhone SE quer", 568, 320], ["iPad quer", 1180, 820]]) {
  test(`Raum (${name}): „Was begrenzt die Kniekehle?“, dann der Inhalt mit Gefäßen, danach alles wie vorher`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe, zufall: KNIEKEHLE });
    const { seite } = g;
    await merkeRollen(seite);
    const vorher = await seite.evaluate(() => window.__atlas.ebenenAn());
    await bisRaum(seite);
    const frage = seite.locator("#pruefung-frage");
    assert.equal(await frage.innerText(), "Was begrenzt die Kniekehle?");
    const da = (ids) => seite.waitForFunction((liste) => liste.every((id) => { let n = window.__atlas.viewer.objekte.get(id); if (!n) return false; for (; n; n = n.parent) if (!n.visible) return false; return true; }), ids);
    await da(["semitendinosus-r", "gastrocnemius-r", "femur-r"]);
    assert.deepEqual(await gefaesseZuSehen(seite), [], "der Inhalt ist noch nicht verraten");
    await seite.waitForFunction(() => window.__atlas.viewer.blickrichtung()[2] < -0.9); // von hinten
    await seite.locator("#pruefung-antwort").fill("ischiokrurale Muskeln und Gastrocnemius");
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-weiter").waitFor();
    assert.match(await seite.locator("#pruefung-inhalt").innerText(), /semitendinosus \(oben medial\)/);
    const rollen = new Map(await seite.evaluate(() => window.__rollen));
    assert.equal(rollen.get("gastrocnemius-r"), "agonist1");
    await seite.locator("#pruefung-weiter").click();
    assert.equal(await frage.innerText(), "Was zieht hindurch?");
    await da(["n-tibialis-r", "n-fibularis-communis-r"]);
    await seite.waitForFunction(() => window.__atlas.gefaesse.netz()?.gruppe.visible);
    assert.deepEqual(await gefaesseZuSehen(seite), ["a-poplitea-r", "v-poplitea-r"]);
    await seite.locator("#pruefung-weiss-nicht").click();
    await seite.locator("#pruefung-weiter").waitFor();
    const text = await seite.locator("#pruefung-inhalt").innerText();
    assert.match(text, /Fehlen: N\.\stibialis, N\.\sfibularis communis, V\.\spoplitea, A\.\spoplitea/);
    assert.match(text, /Von der Oberfläche in die Tiefe/);
    const quer = await seite.locator("#pruefung-inhalt").evaluate((k) => k.scrollWidth - k.clientWidth);
    assert.ok(quer <= 0, `nichts ragt seitlich heraus (${quer} px)`);
    const k = await seite.locator("#pruefung-weiter").boundingBox();
    assert.ok(k.height >= 44 && k.y >= 0 && k.y + k.height <= hoehe && k.x + k.width <= breite, JSON.stringify(k));
    await seite.locator("#pruefung-weiter").click();
    await seite.waitForFunction(() => !window.__atlas.gefaesse.netz().gruppe.visible);
    if ((await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende") await seite.locator("#pruefung-beenden").click();
    assert.match(await seite.locator("#pruefung").innerText(), /Fossa poplitea/);
    assert.deepEqual(await seite.evaluate(() => window.__atlas.ebenenAn()), vorher, "Ebenen wie vorher");
    assert.equal(await seite.evaluate(() => window.__atlas.gefaesse.an()), false);
    sauber(g);
  });
}

test("Karpaltunnel: nur der Inhalt wird gefragt, ohne das falsch sitzende Band; die Begrenzung steht in der Auflösung", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: KARPALTUNNEL });
  const { seite } = g;
  await bisRaum(seite);
  assert.equal(await seite.locator("#pruefung-frage").innerText(), "Was zieht durch den Karpaltunnel?");
  const sichtbar = (ids) => seite.evaluate((liste) => liste.filter((id) => { let n = window.__atlas.viewer.objekte.get(id); if (!n) return false; for (; n; n = n.parent) if (!n.visible) return false; return true; }), ids);
  await seite.waitForFunction(() => window.__atlas.viewer.blickrichtung()[2] > 0.9 && !window.__atlas.viewer.objekte.get("femur-r").visible); // Handfläche, der Rest ist weg
  assert.deepEqual(await sichtbar(["os-hamatum-r", "retinaculum-flexorum-manus-r", "femur-r"]), ["os-hamatum-r"]);
  await seite.locator("#pruefung-antwort").fill("Nervus medianus und die langen Fingerbeuger");
  await seite.locator("#pruefung-antworten").click();
  await seite.locator("#pruefung-antwort").fill("Flexor pollicis longus"); // es wird nachgehakt
  await seite.locator("#pruefung-antworten").click();
  await seite.locator("#pruefung-weiter").waitFor();
  assert.match(await seite.locator("#pruefung-inhalt").innerText(), /flexor pollicis longus[\s\S]*Hinten begrenzt ihn die Handwurzel, vorn das Retinaculum flexorum/);
  sauber(g);
});

test("Skalenuslücke: Grenzen am Modell, der Inhalt steht in der Auflösung", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: SKALENUS });
  const { seite } = g;
  await merkeRollen(seite);
  await bisRaum(seite);
  assert.equal(await seite.locator("#pruefung-frage").innerText(), "Was begrenzt die Skalenuslücke?");
  await seite.locator("#pruefung-antwort").fill("Scalenus anterior, Scalenus medius, erste Rippe");
  await seite.locator("#pruefung-antworten").click();
  await seite.locator("#pruefung-weiter").waitFor();
  assert.match(await seite.locator("#pruefung-inhalt").innerText(), /Hindurch ziehen der Plexus brachialis und die A\.\ssubclavia/);
  assert.equal(new Map(await seite.evaluate(() => window.__rollen)).get("scalenus-medius-r"), "agonist1");
  sauber(g);
});

test("Raum: mitten in der Frage geschlossen, sind Gefäße und Isolierung weg; eingeschaltete Gefäße sind danach wieder alle da", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: KNIEKEHLE });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.gefaesse.setze(true));
  await seite.waitForFunction(() => window.__atlas.gefaesse.netz()?.gruppe.visible);
  const alle = (await gefaesseZuSehen(seite)).length;
  await bisRaum(seite);
  await seite.locator("#pruefung-weiss-nicht").click();
  await seite.locator("#pruefung-weiter").click();
  await seite.waitForFunction(() => window.__atlas.gefaesse.netz().gruppe.visible);
  assert.equal((await gefaesseZuSehen(seite)).length, 2);
  await seite.evaluate(() => window.__atlas.pruefung.schliesse());
  await seite.waitForFunction((n) => { const netz = window.__atlas.gefaesse.netz(); const nr = netz.gruppe.children[0].geometry; return netz.gruppe.visible && new Set([...nr.index.array].map((i) => nr.attributes.nr.getX(i))).size === n; }, alle);
  const sichtbar = await seite.evaluate(() => [...window.__atlas.viewer.objekte.values()].filter((n) => n.visible && n.userData.ebene === "knochen").length);
  assert.ok(sichtbar > 100, `nur ${sichtbar} Knochen zu sehen`);
  sauber(g);
});

test("Raum zu zweit: Die prüfende Person sieht Grenzen mit Richtung und den Hinweis", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: KNIEKEHLE });
  const { seite } = g;
  await bisRaum(seite, { zuZweit: true });
  assert.match(await seite.locator("#pruefung-loesung").innerText(), /M\.\sgastrocnemius \(unten, mit beiden Köpfen\)/);
  await seite.locator("[data-urteil=sass]").click();
  assert.match(await seite.locator("#pruefung-loesung").innerText(), /A\.\spoplitea[\s\S]*Von der Oberfläche/);
  sauber(g);
});

for (const [name, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE", 320, 568], ["iPhone SE quer", 568, 320], ["iPad quer", 1180, 820]]) {
  test(`Wirbel (${name}): Abschnitt, Merkmale und Bewegungssegment, danach alles wie vorher`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe, zufall: LENDENWIRBEL });
    const { seite } = g;
    await merkeRollen(seite);
    const vorher = await seite.evaluate(() => window.__atlas.ebenenAn());
    const knochen = () => seite.evaluate(() => [...window.__atlas.viewer.objekte.values()].filter((n) => n.visible && n.userData.ebene === "knochen").map((n) => n.userData.id));
    const zuvor = (await knochen()).length;
    await bisRaum(seite);
    const frage = seite.locator("#pruefung-frage");
    const inhalt = seite.locator("#pruefung-inhalt");
    assert.equal(await frage.innerText(), "Aus welchem Abschnitt der Wirbelsäule stammt dieser Wirbel?");
    await seite.waitForFunction(() => window.__atlas.viewer.blickrichtung()[1] > 0.8); // von oben
    assert.deepEqual(await knochen(), ["vertebra-l4"], "nur dieser eine Wirbel ist zu sehen");
    assert.doesNotMatch(await seite.locator("#pruefung").innerText(), /Lenden|lumbal/i);
    await seite.locator("#pruefung-antwort").fill("Lendenwirbelsäule");
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-weiter").waitFor();
    assert.equal(new Map(await seite.evaluate(() => window.__rollen)).get("vertebra-l4"), "agonist1");
    await seite.locator("#pruefung-weiter").click();
    assert.match(await frage.innerText(), /^Woran erkennen Sie das/);
    await seite.locator("#pruefung-weiss-nicht").click();
    await seite.locator("#pruefung-weiter").waitFor();
    assert.match(await inhalt.innerText(), /Möglich: Wirbelkörper besonders groß/);
    const quer = await inhalt.evaluate((k) => k.scrollWidth - k.clientWidth);
    assert.ok(quer <= 0, `nichts ragt seitlich heraus (${quer} px)`);
    const k = await seite.locator("#pruefung-weiter").boundingBox();
    assert.ok(k.height >= 44 && k.y >= 0 && k.y + k.height <= hoehe && k.x + k.width <= breite, JSON.stringify(k));
    await seite.locator("#pruefung-weiter").click();
    assert.match(await frage.innerText(), /Bewegungssegment/);
    await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("disci-intervertebrales")?.visible);
    await seite.locator("#pruefung-antwort").fill("zwei Wirbel, Bandscheibe und die Bänder");
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-weiter").waitFor();
    assert.match(await inhalt.innerText(), /Außerdem: Wirbelbogengelenke/);
    await seite.locator("#pruefung-weiter").click();
    if ((await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende") await seite.locator("#pruefung-beenden").click();
    assert.match(await seite.locator("#pruefung").innerText(), /Lendenwirbel/);
    assert.deepEqual(await seite.evaluate(() => window.__atlas.ebenenAn()), vorher, "Ebenen wie vorher");
    assert.equal((await knochen()).length, zuvor, "alle Knochen sind wieder da");
    sauber(g);
  });
}

for (const [name, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE", 320, 568], ["iPad quer", 1180, 820]]) {
  test(`Grundlagen (${name}): Muskeln einer Schlinge mit Rückfrage, dann der Ausfall mit dem M. serratus anterior`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe, zufall: SCHLINGEN });
    const { seite } = g;
    await merkeRollen(seite);
    const vorher = await seite.evaluate(() => window.__atlas.ebenenAn());
    const muskeln = () => seite.evaluate(() => [...window.__atlas.viewer.objekte.values()].filter((n) => n.visible && n.userData.ebene === "muskeln").map((n) => n.userData.id).sort());
    const rollen = async () => Object.fromEntries((await seite.evaluate(() => window.__rollen)) ?? []);
    await bisRaum(seite);
    const frage = seite.locator("#pruefung-frage");
    assert.equal(await frage.innerText(), "Welche zwei Muskeln bilden die hintere vertikale Schlinge der Scapula?");
    await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("levator-scapulae-r")?.visible);
    assert.deepEqual(await muskeln(), ["levator-scapulae-r", "trapezius-ascendens-r"]);
    await seite.locator("#pruefung-antwort").fill("Levator scapulae");
    await seite.locator("#pruefung-antworten").click();
    await seite.waitForFunction(() => /^Richtig\. Nennen Sie noch/.test(document.querySelector("#pruefung-frage").innerText));
    await seite.locator("#pruefung-antwort").fill("Trapezius, Pars ascendens");
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-weiter").waitFor();
    assert.deepEqual(await rollen(), { "levator-scapulae-r": "agonist1", "trapezius-ascendens-r": "agonist1" });
    const quer = await seite.locator("#pruefung-inhalt").evaluate((k) => k.scrollWidth - k.clientWidth);
    assert.ok(quer <= 0, `nichts ragt seitlich heraus (${quer} px)`);
    await seite.locator("#pruefung-weiter").click();
    assert.match(await frage.innerText(), /^Der N\. thoracicus longus fällt aus/);
    await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("serratus-anterior-r")?.visible);
    assert.deepEqual(await muskeln(), ["serratus-anterior-r"]);
    await seite.locator("#pruefung-antwort").fill("das Schulterblatt steht ab");
    await seite.locator("#pruefung-antworten").click();
    const weiter = seite.locator("#pruefung-weiter");
    await weiter.waitFor();
    assert.match(await seite.locator("#pruefung-inhalt").innerText(), /Scapula alata/);
    const k = await weiter.boundingBox();
    assert.ok(k.height >= 44 && k.y >= 0 && k.y + k.height <= hoehe && k.x + k.width <= breite, JSON.stringify(k));
    await weiter.click();
    if ((await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende") await seite.locator("#pruefung-beenden").click();
    assert.match(await seite.locator("#pruefung").innerText(), /Muskelschlingen der Scapula/);
    assert.deepEqual(await seite.evaluate(() => window.__atlas.ebenenAn()), vorher, "Ebenen wie vorher");
    sauber(g);
  });
}

test("Grundlagen zu zweit: Die Lösung nennt Teile und Hilfsstrukturen mit Zusatz und Hinweis", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: ECHTES_GELENK });
  const { seite } = g;
  await bisRaum(seite, { zuZweit: true });
  const loesung = seite.locator("#pruefung-loesung");
  assert.match(await loesung.innerText(), /3 davon genügen[\s\S]*Gelenkhöhle \(mit Synovia\)/i);
  await seite.locator("[data-urteil=sass]").click();
  assert.match(await loesung.innerText(), /3 davon genügen[\s\S]*Menisken[\s\S]*Labrum/i);
  sauber(g);
});

const schreibeFrage = async (seite, frage, antwort = "", bereich = "") => {
  await seite.locator("#eigene-frage").fill(frage);
  await seite.locator("#eigene-antwort").fill(antwort);
  if (bereich) await seite.locator(`#eigene-fragen [data-bereich="${bereich}"]`).click();
  await seite.locator("#eigene-sichern").click();
};
const oeffneFragen = async (seite) => {
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("#eigene-fragen > summary").click();
};
/** Das Gespräch bis zur eigenen Frage durchklicken. */
async function bisEigene(seite) {
  await seite.locator("#pruefung-frage").waitFor();
  for (let i = 0; i < 80; i++) {
    if (await seite.evaluate(() => window.__atlas.pruefung.aktuell()?.struktur?.typ === "eigen")) return;
    for (const w of ["[data-urteil=sass]", "#pruefung-aufdecken", "#pruefung-weiter", "#pruefung-weiss-nicht"]) {
      if (!(await seite.locator(w).count())) continue;
      await seite.locator(w).first().click();
      break;
    }
  }
  assert.fail("die eigene Frage kam nicht dran");
}

test("Eigene Fragen: aufschreiben, ändern, löschen und zurückholen; nach dem Neuladen noch da", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, {});
  const { seite } = g;
  await oeffneFragen(seite);
  const kopf = seite.locator("#eigene-fragen > summary");
  const liste = () => seite.locator(".eigene-liste button").allInnerTexts();
  assert.ok(await seite.locator("#eigene-sichern").isDisabled(), "ohne Frage gibt es nichts zu speichern");
  const lang = "Welche Muskeln halten den Humeruskopf <b>in der Pfanne</b>, und wie heißt die ganze Gruppe zusammen?";
  await schreibeFrage(seite, lang, "Rotatorenmanschette\nM. supraspinatus", "obere");
  await schreibeFrage(seite, "Wie prüfen Sie das vordere Kreuzband?", "", "untere");
  assert.equal(await kopf.innerText(), "Eigene Fragen (2)");
  assert.deepEqual((await liste()).sort(), [lang, "Wie prüfen Sie das vordere Kreuzband?"].sort(), "als Text, nie als Markup");
  assert.equal(await seite.locator("#eigene-frage").inputValue(), "", "bereit für die nächste");
  const breit = await seite.locator(".eigene-liste button").evaluateAll((alle) => Math.max(...alle.map((b) => b.scrollWidth - b.clientWidth)));
  assert.ok(breit <= 0, "lange Fragen brechen um");

  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await oeffneFragen(seite);
  await seite.locator(".eigene-liste button", { hasText: "Humeruskopf" }).click();
  assert.equal(await seite.locator("#eigene-antwort").inputValue(), "Rotatorenmanschette\nM. supraspinatus");
  assert.equal(await seite.locator('#eigene-fragen [aria-pressed="true"]').innerText(), "Arm");
  await seite.locator("#eigene-frage").fill("Was gehört zur Rotatorenmanschette?");
  await seite.locator("#eigene-sichern").click();
  assert.deepEqual((await liste()).sort(), ["Was gehört zur Rotatorenmanschette?", "Wie prüfen Sie das vordere Kreuzband?"]);

  await seite.locator(".eigene-liste button", { hasText: "Kreuzband" }).click();
  await seite.locator("#eigene-loeschen").click();
  assert.deepEqual(await liste(), ["Was gehört zur Rotatorenmanschette?"]);
  assert.match(await seite.locator("#eigene-status").innerText(), /^Gelöscht\./);
  await seite.locator("#eigene-sichern").click();
  assert.equal((await liste()).length, 2, "noch einmal speichern holt sie zurück");
  sauber(g);
});

test("Eigene Fragen: Wer beim Schreiben eine andere antippt, verliert nichts", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, {});
  const { seite } = g;
  await oeffneFragen(seite);
  const zeile = (text) => seite.locator(".eigene-liste button", { hasText: text });
  const wert = (id) => seite.locator(id).inputValue();
  await schreibeFrage(seite, "Was ist der Kreuzbandriss?", "Knie");
  await seite.locator("#eigene-frage").fill("Was zieht durch den Karpaltunnel?");
  await zeile("Kreuzband").click(); // die neue Frage war noch nicht gespeichert
  assert.equal(await wert("#eigene-frage"), "Was ist der Kreuzbandriss?");
  assert.equal(await seite.locator("#eigene-status").innerText(), "Deine andere Frage ist gespeichert.");
  assert.equal(await zeile("Karpaltunnel").count(), 1);

  await seite.locator("#eigene-antwort").fill("Knie, vorderes und hinteres");
  await zeile("Kreuzband").click(); // schon offen: Die Änderung bleibt stehen
  assert.equal(await wert("#eigene-antwort"), "Knie, vorderes und hinteres");
  await seite.locator("#eigene-neu").click();
  assert.equal(await wert("#eigene-frage"), "", "Platz für eine neue");
  await zeile("Kreuzband").click();
  assert.equal(await wert("#eigene-antwort"), "Knie, vorderes und hinteres", "auch die Änderung ist gespeichert");
  assert.equal(await seite.locator(".eigene-liste button").count(), 2, "nichts doppelt");
  sauber(g);
});

test("Eigene Fragen im Gespräch: Stichworte erst auf Tipp, eigenes Urteil, ganzes Modell; zählt nicht als Kernbegriff", { timeout: 150_000 }, async (t) => {
  const g = await oeffne(t, {});
  const { seite } = g;
  await oeffneFragen(seite);
  assert.deepEqual(await seite.evaluate(() => [...document.querySelectorAll("#eigene-fragen textarea")].map((n) => getComputedStyle(n).hyphens)), ["manual", "manual"], "beim Tippen trennt nichts");
  await schreibeFrage(seite, "Was gehört zur Rotatorenmanschette?", "Vier Muskeln\nM. supraspinatus");
  await seite.locator('[data-dauer="5"]').click();
  await seite.locator("#pruefung-start").click();
  await bisEigene(seite);
  const inhalt = seite.locator("#pruefung-inhalt");
  assert.equal(await seite.locator("#pruefung-frage").innerText(), "Was gehört zur Rotatorenmanschette?");
  assert.match(await inhalt.innerText(), /Deine Frage\./);
  assert.doesNotMatch(await inhalt.innerText(), /supraspinatus/);
  await seite.waitForFunction(() => !window.__atlas.viewer.weichtVonStartAb());
  await seite.locator("#pruefung-aufdecken").click();
  assert.match(await inhalt.innerText(), /Das hast du dir notiert:\s+Vier Muskeln\s+M\. supraspinatus/);
  await seite.waitForFunction(() => !window.__atlas.viewer.weichtVonStartAb());
  await seite.locator("[data-urteil=luecke]").click();
  if ((await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende") await seite.locator("#pruefung-beenden").click();
  const zeile = seite.locator(".pruef-uzeile", { hasText: "Rotatorenmanschette" });
  assert.match(await zeile.innerText(), /lückenhaft\s+50 %/);
  const schrift = await seite.evaluate(() => [...document.querySelectorAll(".pruef-uname > :first-child")].map((n) => getComputedStyle(n)).map((c) => `${c.fontWeight} ${c.fontSize} ${c.lineHeight}`));
  assert.ok(schrift.length > 1 && new Set(schrift).size === 1, `eigene Frage steht wie jede andere Zeile: ${schrift}`);
  assert.match(await inhalt.innerText(), /Kernbegriffe getroffen: 0\s%/, "alles andere war „Weiß ich nicht“: das eigene Urteil zählt hier nicht mit");
  sauber(g);
});

test("Eigene Fragen: nur im passenden Bereich, zu zweit mit Stichworten für die prüfende Person", { timeout: 150_000 }, async (t) => {
  const g = await oeffne(t, {});
  const { seite } = g;
  await oeffneFragen(seite);
  await schreibeFrage(seite, "Frage zum Bein?", "Beinantwort", "untere");
  await seite.locator('[data-thema="kapitel"]').click();
  const plan = async (kapitel) => {
    await seite.locator("#pruefung-kapitel").selectOption(kapitel);
    await seite.locator("#pruefung-start").click();
    await seite.locator("#pruefung-frage").waitFor();
  };
  await plan("muskeln|Schultergelenkmuskeln");
  for (let i = 0; i < 80 && (await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende"; i++) {
    assert.notEqual(await seite.evaluate(() => window.__atlas.pruefung.aktuell()?.struktur?.typ), "eigen", "Frage zum Bein beim Thema Schulter");
    for (const w of ["[data-urteil=sass]", "#pruefung-aufdecken", "#pruefung-weiter", "#pruefung-weiss-nicht"]) {
      if (!(await seite.locator(w).count())) continue;
      await seite.locator(w).first().click();
      break;
    }
  }
  await seite.locator("#pruefung-nochmal").click();
  await seite.locator('[data-zweit="ja"]').click();
  await plan("muskeln|Kniegelenkmuskeln");
  await bisEigene(seite);
  assert.match(await seite.locator("#pruefung-loesung").innerText(), /Beinantwort/);
  sauber(g);
});

for (const [geraet, breite, hoehe, px] of [["iPhone SE", 320, 568, 253], ["Handy quer", 844, 390, 200]]) {
  test(`Eigene Fragen mit offener Tastatur: Das Feld ist ganz zu sehen (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    await oeffneFragen(seite);
    await tastatur(seite, px);
    const feld = seite.locator("#eigene-antwort");
    await feld.focus();
    await feld.evaluate((e) => e.scrollIntoView({ block: "nearest" }));
    const [f, k] = await seite.evaluate(() => ["#eigene-antwort", "#pruefung-inhalt"].map((q) => document.querySelector(q).getBoundingClientRect().toJSON()));
    assert.ok(f.top >= k.top - 1 && f.bottom <= k.bottom + 1 && k.bottom <= hoehe - px, JSON.stringify([f, k]));
    assert.ok(await seite.locator("#pruefung-inhalt").evaluate((e) => e.scrollWidth <= e.clientWidth), "nichts ragt seitlich heraus");
    sauber(g);
  });
}

test("Wirbel zu zweit: Die Lösung nennt Abschnitt, Merkmale mit Hinweis zum Modell und Bänder", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { zufall: HALSWIRBEL });
  const { seite } = g;
  await bisRaum(seite, { zuZweit: true });
  const loesung = seite.locator("#pruefung-loesung");
  assert.match(await loesung.innerText(), /Halswirbel/);
  await seite.locator("[data-urteil=sass]").click();
  assert.match(await loesung.innerText(), /2 davon genügen[\s\S]*Foramina transversaria[\s\S]*kaum zu sehen/i);
  await seite.locator("[data-urteil=sass]").click();
  assert.match(await loesung.innerText(), /3 davon genügen[\s\S]*Lig\.\snuchae/i);
  sauber(g);
});

for (const [name, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE quer", 568, 320]]) {
  test(`Kennmuskel (${name}): „Nennen Sie den Kennmuskel für S1“, dann der Reflex; der Muskel leuchtet erst nach der Antwort`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe, zufall: KENNMUSKEL });
    const { seite } = g;
    await merkeRollen(seite);
    const vorher = await seite.evaluate(() => window.__atlas.ebenenAn());
    await bisRaum(seite);
    const frage = seite.locator("#pruefung-frage");
    const inhalt = seite.locator("#pruefung-inhalt");
    assert.equal(await frage.innerText(), "Nennen Sie den Kennmuskel für S1.");
    await seite.waitForFunction(() => ["gastrocnemius-r", "tibialis-anterior-r", "femur-r"].every((id) => { let n = window.__atlas.viewer.objekte.get(id); for (; n; n = n.parent) if (!n.visible) return false; return true; }));
    assert.doesNotMatch(await seite.locator("#pruefung").innerText(), /gastrocnemius|soleus|Achilles/i, "nichts verrät ihn");
    await seite.locator("#pruefung-antwort").fill("Wadenmuskel, also Gastrocnemius");
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-weiter").waitFor();
    assert.match(await inhalt.innerText(), /M\.\sgastrocnemius[\s\S]*Möglich auch: M\.\ssoleus[\s\S]*Wikipedia nennt/);
    const rollen = new Map(await seite.evaluate(() => window.__rollen));
    assert.deepEqual([rollen.get("gastrocnemius-r"), rollen.get("soleus-r")], ["agonist1", "antagonist"]);
    await seite.locator("#pruefung-weiter").click();
    assert.equal(await frage.innerText(), "Welchen Reflex prüfen Sie bei Verdacht auf eine Schädigung von S1?");
    await seite.locator("#pruefung-antwort").fill("Patellarsehnenreflex");
    await seite.locator("#pruefung-antworten").click();
    await seite.locator("#pruefung-weiter").waitFor();
    assert.match(await inhalt.innerText(), /Richtig ist: Achillessehnenreflex/);
    const quer = await inhalt.evaluate((k) => k.scrollWidth - k.clientWidth);
    assert.ok(quer <= 0, `nichts ragt seitlich heraus (${quer} px)`);
    const k = await seite.locator("#pruefung-weiter").boundingBox();
    assert.ok(k.height >= 44 && k.y >= 0 && k.y + k.height <= hoehe && k.x + k.width <= breite, JSON.stringify(k));
    await seite.locator("#pruefung-weiter").click();
    if ((await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende") await seite.locator("#pruefung-beenden").click();
    assert.match(await seite.locator("#pruefung").innerText(), /Nervenwurzel S1/);
    assert.deepEqual(await seite.evaluate(() => window.__atlas.ebenenAn()), vorher, "Ebenen wie vorher");
    sauber(g);
  });
}
