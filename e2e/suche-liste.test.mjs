// Lange Trefferliste am Handy: „Kapsel“ zeigt alle Gelenkkapseln, die Liste rollt mit dem Finger und endet über der Bildschirmtastatur.
// Dazu die Zeilen mit den Knöpfen R und L: Größe, Tippen, Pfeiltasten, Rollen.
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

/** Ersatz für `window.visualViewport`: `window.__tastatur(px)` verkleinert die sichtbare Höhe wie die iOS-Tastatur. */
const tastaturErsatz = (seite) =>
  seite.addInitScript(() => {
    const vv = new EventTarget();
    let tastatur = 0;
    Object.defineProperties(vv, {
      width: { get: () => window.innerWidth }, height: { get: () => window.innerHeight - tastatur },
      offsetTop: { value: 0 }, offsetLeft: { value: 0 }, scale: { value: 1 },
    });
    Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
    window.__tastatur = (px) => { tastatur = px; vv.dispatchEvent(new Event("resize")); };
  });

const GERAETE = {
  "iPhone SE": { breite: 375, hoehe: 548, tastatur: 260 }, // Safari: Fenster ohne Adressleiste
  "iPhone 15": { breite: 393, hoehe: 659, tastatur: 336 },
  "iPhone 15 quer": { breite: 734, hoehe: 340, tastatur: 180 },
};

for (const [name, g] of Object.entries(GERAETE)) {
  test(`${name}: alle Kapseln sind mit dem Finger erreichbar, auch bei offener Tastatur`, { timeout: 120_000 }, async (t) => {
    const { kontext, seite, konsolenfehler } = await oeffneApp(browser, server.url, {
      breite: g.breite, hoehe: g.hoehe, skala: 2, vorher: tastaturErsatz, kontext: { hasTouch: true, isMobile: true },
    });
    t.after(() => kontext.close());
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    if (await seite.locator("#suche-knopf").isVisible()) await seite.locator("#suche-knopf").click();
    else await seite.locator("#suche").click();
    await seite.evaluate((px) => window.__tastatur(px), g.tastatur);
    await seite.waitForFunction(() => document.body.classList.contains("tastatur"));
    await seite.locator("#suche").fill("Kapsel");
    const liste = seite.locator("#vorschlaege");
    await liste.locator("[role=option]").first().waitFor({ state: "visible" });
    await seite.waitForTimeout(500); // Auffaltanimation
    assert.equal(await liste.locator(".haupt").count(), 13, "eine Zeile je Kapsel");
    const feld = await seite.locator("#suche").evaluate((e) => e.getBoundingClientRect().top);
    assert.ok(feld >= 0, `Suchfeld ragt oben aus dem Bild (${feld} px)`);
    const k = await liste.evaluate((e) => { const r = e.getBoundingClientRect(); return { oben: r.top, unten: r.bottom, h: e.clientHeight, ganz: e.scrollHeight }; });
    assert.ok(k.unten <= g.hoehe - g.tastatur, `Liste endet bei ${k.unten}, die Tastatur beginnt bei ${g.hoehe - g.tastatur}`);
    assert.ok(k.h >= 72, `Liste nur ${k.h} px hoch`);
    assert.ok(k.ganz > k.h, "Liste rollt");

    // Echte Wischbewegungen (Touch) bis ans Ende; das Suchfeld behält den Fokus, die Liste bleibt offen.
    const cdp = await kontext.newCDPSession(seite);
    const x = await liste.evaluate((e) => { const r = e.getBoundingClientRect(); return (r.left + r.right) / 2; });
    const wische = async (von, bis) => {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: von }] });
      for (let i = 1; i <= 6; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: von + ((bis - von) * i) / 6 }] });
        await seite.waitForTimeout(16);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const rest = () => liste.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop);
    for (let i = 0; i < 60 && (await rest()) >= 2; i++) await wische(k.unten - 8, k.oben + 8);
    await seite.waitForTimeout(400); // Nachrollen
    const letzte = liste.locator(".haupt").last();
    const l = await letzte.evaluate((e) => { const r = e.getBoundingClientRect(); return { oben: r.top, unten: r.bottom }; });
    assert.ok(l.unten <= k.unten + 1 && l.oben >= k.oben, `letzter Treffer ist sichtbar: ${JSON.stringify({ l, k })}`);
    assert.equal(await seite.evaluate(() => document.activeElement.id), "suche");

    // Neue Eingabe: die Liste beginnt wieder oben.
    await seite.locator("#suche").fill("Schleimbeutel");
    await seite.waitForFunction(() => document.querySelectorAll("#vorschlaege .haupt").length > 20);
    assert.equal(await liste.evaluate((e) => e.scrollTop), 0);

    // Ein Tipp auf den letzten Treffer wählt ihn.
    await seite.locator("#suche").fill("Kapsel");
    await letzte.scrollIntoViewIfNeeded();
    await letzte.tap();
    assert.match(await seite.evaluate(() => window.__atlas.auswahl()), /^capsulae?-/);
    assert.deepEqual(konsolenfehler, []);
  });
}

const BILDER = process.env.BILDER_SUCHE ? `${process.env.BILDER_SUCHE}/` : "";

async function suchfeldAuf(seite) {
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  if (await seite.locator("#suche-knopf").isVisible()) await seite.locator("#suche-knopf").click();
  else await seite.locator("#suche").click();
}
const zeilen = (seite) => seite.locator("#vorschlaege > li");
const auswahl = (seite) => seite.evaluate(() => window.__atlas.auswahl());

for (const [breite, hoehe, tastatur] of [[375, 667, 260], [393, 852, 0], [852, 393, 0], [1180, 820, 0]]) {
  test(`${breite}×${hoehe}: R und L sind 44 px groß und liegen in der Zeile, ein Tipp wählt die Seite`, { timeout: 120_000 }, async (t) => {
    const { kontext, seite, konsolenfehler } = await oeffneApp(browser, server.url, {
      breite, hoehe, skala: 2, vorher: tastaturErsatz, kontext: { hasTouch: true, isMobile: breite < 1000 },
    });
    t.after(() => kontext.close());
    await suchfeldAuf(seite);
    if (tastatur) await seite.evaluate((px) => window.__tastatur(px), tastatur);
    for (const text of ["Femur", "Tennisarm", "Schleimbeutel Knie", "femur links", "Karpaltunnel"]) {
      await seite.locator("#suche").fill(text);
      await zeilen(seite).first().waitFor();
      await seite.waitForTimeout(300);
      if (BILDER) await seite.screenshot({ path: `${BILDER}${breite}x${hoehe}-${text.toLowerCase().replaceAll(" ", "-")}.png` });
      const masse = await seite.locator("#vorschlaege").evaluate((liste) => {
        const k = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, o: r.top, u: r.bottom, b: r.width, h: r.height }; };
        return [...liste.querySelectorAll("li.paar")].map((li) => ({ zeile: k(li), haupt: k(li.querySelector(".haupt")), seiten: [...li.querySelectorAll(".seite")].map(k) }));
      });
      assert.ok(masse.length > 0, text);
      for (const m of masse) {
        assert.equal(m.seiten.length, 2);
        assert.ok(m.seiten.every((s) => s.b >= 44 && s.h >= 44 && s.o >= m.zeile.o && s.u <= m.zeile.u && s.r <= m.zeile.r), `${text}: ${JSON.stringify(m)}`);
        assert.ok(m.haupt.r <= m.seiten[0].l && m.seiten[0].r <= m.seiten[1].l, "nichts überlappt");
      }
    }
    // Zeile = Vorgabe, Knopf = Seite; danach steht der Name im Feld.
    for (const [text, ziel, soll] of [["Femur", ".haupt", "femur-r"], ["Femur", ".seite[aria-label=links]", "femur-l"], ["femur links", ".haupt", "femur-l"], ["femur l", ".seite[aria-label=rechts]", "femur-r"]]) {
      if (!(await seite.locator("#suche").isVisible())) await suchfeldAuf(seite);
      await seite.locator("#suche").fill(text);
      await zeilen(seite).first().locator(ziel).tap();
      assert.equal(await auswahl(seite), soll, `${text} ${ziel}`);
      assert.equal(await seite.locator("#vorschlaege").isVisible(), false);
    }
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Tastatur und Bildschirmleser: Pfeile wechseln Zeile und Seite, die Listbox enthält nur Gruppen und Optionen", { timeout: 120_000 }, async (t) => {
  const { kontext, seite, konsolenfehler } = await oeffneApp(browser, server.url, { breite: 1180, hoehe: 820 });
  t.after(() => kontext.close());
  await suchfeldAuf(seite);
  const feld = seite.locator("#suche");
  const aktiv = () => feld.getAttribute("aria-activedescendant");
  await feld.fill("Femur");
  await zeilen(seite).first().waitFor();
  // Ohne markierte Zeile bewegen die Pfeile nur die Schreibmarke.
  await feld.press("ArrowLeft");
  assert.equal(await aktiv(), null);
  assert.equal(await feld.evaluate((e) => e.selectionStart), 4);
  await feld.press("ArrowDown");
  assert.equal(await aktiv(), "vorschlag-0");
  await feld.press("ArrowRight");
  assert.equal(await aktiv(), "vorschlag-0-links");
  assert.equal(await seite.locator("#vorschlaege [aria-selected=true]").count(), 1);
  assert.equal(await feld.evaluate((e) => e.selectionStart), 4, "die Schreibmarke bleibt");
  await feld.press("ArrowLeft");
  assert.equal(await aktiv(), "vorschlag-0-rechts");
  await feld.press("ArrowDown");
  assert.equal(await aktiv(), "vorschlag-1");
  await feld.press("ArrowUp");
  await feld.press("ArrowRight");
  await feld.press("Enter");
  assert.equal(await auswahl(seite), "femur-l");
  await feld.fill("femur l");
  await zeilen(seite).first().waitFor();
  await feld.press("Enter");
  assert.equal(await auswahl(seite), "femur-l", "Enter nimmt die Vorgabe");
  // Aufbau für Bildschirmleser
  await feld.fill("Femur");
  await zeilen(seite).first().waitFor();
  const erste = zeilen(seite).first();
  assert.equal(await erste.getAttribute("role"), "group");
  assert.equal(await erste.getAttribute("aria-label"), "Femur");
  assert.equal(await seite.getByRole("option", { name: "links", exact: true }).first().getAttribute("id"), "vorschlag-0-links");
  assert.equal(await seite.getByRole("option", { name: "rechts", exact: true }).first().getAttribute("id"), "vorschlag-0-rechts");
  assert.equal(await seite.locator("#vorschlaege :is(button, a, input, [tabindex])").count(), 0);
  // Rollen im Baum, den Vorlesehilfen bekommen: listbox → option oder group → option, in einer Option nichts Bedienbares.
  const rollen = await seite.locator("#vorschlaege").evaluate((liste) => ({
    liste: liste.getAttribute("role"),
    kinder: [...new Set([...liste.children].map((e) => e.getAttribute("role")))].sort(),
    inGruppen: [...new Set([...liste.querySelectorAll("[role=group] > *")].map((e) => e.getAttribute("role")))],
    inOptionen: liste.querySelectorAll("[role=option] :is([role], button, a, input, [tabindex])").length,
  }));
  assert.deepEqual(rollen, { liste: "listbox", kinder: ["group"], inGruppen: ["option"], inOptionen: 0 });
  const cdp = await kontext.newCDPSession(seite);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const nachId = new Map(nodes.map((k) => [k.nodeId, k]));
  const kinder = (k) => (k.childIds ?? []).map((id) => nachId.get(id)).filter(Boolean).flatMap((x) => (x.ignored ? kinder(x) : [x]));
  const box = nodes.find((k) => k.role?.value === "listbox" && k.name?.value === "Vorschläge");
  const gruppe = kinder(box)[0];
  assert.deepEqual([gruppe.role.value, gruppe.name.value], ["group", "Femur"]);
  assert.deepEqual(kinder(gruppe).map((k) => [k.role.value, k.name.value.replace(/\s+/g, " ").trim()]), [["option", "Femur Oberschenkelknochen rechts"], ["option", "rechts"], ["option", "links"]]);
  // Mitte ohne Knöpfe; Alltagsbegriff steht dabei.
  await feld.fill("Adamsapfel");
  await seite.waitForFunction(() => document.querySelector("#vorschlaege strong")?.textContent === "Larynx");
  assert.equal(await seite.locator("#vorschlaege .seite").count(), 0);
  assert.equal(await seite.locator("#vorschlaege .grund").first().textContent(), "Passt zu „Adamsapfel“");
  assert.deepEqual(konsolenfehler, []);
});

test("Gemerkt, Touren und Bewegungen haben keine Seitenknöpfe", { timeout: 120_000 }, async (t) => {
  const { kontext, seite } = await oeffneApp(browser, server.url, { breite: 1180, hoehe: 820 });
  t.after(() => kontext.close());
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.evaluate(() => window.__atlas.waehle("femur-l", { fliegen: false }));
  await seite.locator("#karte .merken, #karte [aria-label=Merken]").first().click();
  await seite.locator("#suche").focus();
  await zeilen(seite).first().waitFor();
  assert.equal(await seite.locator("#vorschlaege .seite").count(), 0);
  assert.match(await seite.locator("#vorschlaege .haupt").first().innerText(), /Femur\s+Oberschenkelknochen, links/);
  await seite.locator("#vorschlaege .haupt").first().click();
  assert.equal(await auswahl(seite), "femur-l");
  await seite.locator("#suche").fill("Knieflexion");
  const bewegung = seite.locator("#vorschlaege .haupt", { hasText: "Bewegung" }).first();
  await bewegung.waitFor();
  assert.equal(await bewegung.evaluate((e) => e.tagName), "LI");
});

test("Die Suche findet auch Filme, Touren, Übungen und Wörter auf den Karten; im Quiz nicht", { timeout: 120_000 }, async (t) => {
  const geoeffnet = await oeffneApp(browser, server.url, { kontext: { reducedMotion: "reduce" } });
  t.after(() => geoeffnet.kontext.close());
  const { seite, konsolenfehler } = geoeffnet;
  await seite.evaluate(() => Promise.all([window.__atlas.bereit, window.__atlas.filme]).then(() => true));
  const lies = async (text) => {
    await seite.locator("#suche").fill(text);
    return seite.evaluate(() => [...document.querySelectorAll("#vorschlaege > li")].map((li) => (li.className === "gruppe" ? `[${li.textContent}]` : li.querySelector("strong")?.textContent ?? li.textContent)));
  };
  assert.deepEqual(await lies("Trendelenburg"), ["[Steht auf der Karte]", "M. gluteus medius", "M. gluteus minimus", "N. gluteus superior"]);
  assert.equal(await seite.locator("#vorschlaege .grund").first().textContent(), "„Trendelenburg-Zeichen“");
  await seite.locator("#vorschlaege [data-seite=links]").first().click();
  assert.equal(await auswahl(seite), "gluteus-medius-l");
  const puzzle = await lies("Puzzle");
  assert.deepEqual(puzzle, ["[Üben]", "Körper-Puzzle"]);
  const niere = await lies("Niere");
  assert.equal(niere[0], "Ren", "ein passender Name steht vorn");
  assert.ok(niere.includes("Wie die Niere filtert"));
  const reflex = await lies("Reflex");
  assert.deepEqual(reflex.slice(0, 4), ["[Erklärungen]", "Patellarsehnenreflex", "[Üben]", "Kennmuskeln"]);
  await seite.keyboard.press("Enter");
  await seite.locator('#physiologie[data-lektion="patellarsehnenreflex"]').waitFor();
  assert.equal(await seite.locator("#suche").inputValue(), "", "ein Film ist keine Struktur: das Feld bleibt leer");
  await seite.locator("#physio-zu").click();
  await seite.locator("#physiologie").waitFor({ state: "hidden" });
  await lies("Rechts oder links");
  await seite.keyboard.press("Enter");
  await seite.waitForFunction(() => window.__atlas.seitenuebung.aktiv());
  await seite.evaluate(() => { window.__atlas.seitenuebung.beende(); window.__atlas.heute.schliesse(); window.__atlas.setzeQuiz(true); });
  const imQuiz = await seite.evaluate(() => { const f = document.getElementById("suche"); f.value = "Trendelenburg"; f.dispatchEvent(new Event("input", { bubbles: true })); return [...document.querySelectorAll("#vorschlaege .gruppe")].length; });
  assert.equal(imQuiz, 0, "im Quiz verriete der Kartentext die Lösung");
  assert.deepEqual(konsolenfehler, []);
});
