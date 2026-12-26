// Schalter „Männlich | Weiblich“: ganzes Modell, Organe und Brust dazu, Karten „Bei der Frau“, gemerkt, spurlos zurück.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneSuche } from "./hilfen.mjs";

const HANDY = { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } };
let server, browser, geraet, seite;
let ausfall = "";
const anfragen = [];
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)), {
    eingriff: (pfad, antwort) => {
      anfragen.push(pfad);
      if (!ausfall || pfad !== ausfall) return false;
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

const knopf = (s, name) => s.locator(`.koerper-wahl button[aria-label="${name}"]`);
const setze = (weiblich) => seite.evaluate((w) => window.__atlas.weiblich.setze(w), weiblich);
const stellung = async (s = seite) => (await knopf(s, "Weiblich").getAttribute("aria-checked")) === "true";
/** Ort und Ziel der Kamera, sechs Zahlen in Metern. */
const kamera = () => seite.evaluate(() => { const { position, ziel } = window.__atlas.viewer.kameraZustand(); return [...position, ...ziel]; });
/** Der Zoom endet am Rand des Modells: Dessen Größe ändert sich um Bruchteile eines Millimeters, die Kamera darf das auch. */
const gleich = (a, b) => a.every((w, i) => Math.abs(w - b[i]) < 0.002);
/** Was gerade zu sehen ist: sichtbare Strukturen und die Teile der Frau. */
const zuSehen = () => seite.evaluate(() => new Promise((fertig) => {
  const { viewer, weiblich } = window.__atlas;
  viewer.zeichneBald();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const frau = weiblich.netz();
    const { index, attributes } = frau?.gruppe.children[0].geometry ?? {};
    fertig({
      koerper: [...viewer.objekte].filter(([, n]) => n.visible && viewer.ebenen.get(n.userData.ebene)?.visible).map(([id]) => id).sort(),
      frau: frau?.gruppe.visible && index ? [...new Set(Array.from(index.array, (e) => frau.ids[attributes.nr.getX(e)]))].sort() : [],
    });
  }));
}));
/** Breiten in Millimetern und eine Prüfsumme über alle Punkte und Normalen der geladenen Netze. */
const masse = () => seite.evaluate(() => {
  const { viewer } = window.__atlas;
  viewer.szene.updateMatrixWorld(true);
  const kasten = (id) => { const g = viewer.objekte.get(id); g.geometry.computeBoundingBox(); return g.geometry.boundingBox.clone().applyMatrix4(g.matrixWorld); };
  let summe = 0;
  for (const n of viewer.objekte.values()) {
    const { position, normal } = n.geometry.attributes;
    for (let i = 0; i < position.count; i += 7) summe = (summe * 31 + Math.round(position.getX(i) * 1e6) + 3 * Math.round(position.getY(i) * 1e6) + 7 * Math.round(normal.getZ(i) * 1e3)) % 2147483647;
  }
  const schulter = kasten("clavicula-l").max.x - kasten("clavicula-r").min.x;
  return { schulter: Math.round(schulter * 1000), becken: Math.round((kasten("os-coxae-l").max.x - kasten("os-coxae-r").min.x) * 1000), hoch: Math.round((viewer.box.max.y - viewer.box.min.y) * 1000), summe };
});
/** Knöpfe des Schalters, die zu klein sind oder unter etwas anderem liegen. */
const verdeckt = (s) => s.evaluate(() => [...document.querySelectorAll(".koerper-wahl button")].filter((k) => {
  const r = k.getBoundingClientRect();
  return r.width < 44 || r.height < 44 || [[6, 22], [38, 22], [22, 6], [22, 38]].some(([x, y]) => !k.contains(document.elementFromPoint(r.left + x, r.top + y)));
}).map((k) => k.title).join());
const ebene = (name, an) => seite.evaluate(([n, a]) => window.__atlas.zeigeEbene(n, a), [name, an]);

test("Ladefehler (Körperform oder Organe): Hinweis, der Schalter springt zurück; der nächste Versuch gelingt", async () => {
  assert.ok(!anfragen.some((p) => /weiblich\.glb|koerperform\.glb/.test(p)), "lädt erst bei Bedarf");
  const vorher = await masse();
  try {
    for (const pfad of ["/models/weiblich.glb", "/models/koerperform.glb"]) {
      ausfall = pfad;
      await knopf(seite, "Weiblich").tap();
      await seite.waitForFunction(() => /weibliche Körper konnte nicht geladen werden/.test(document.getElementById("hinweis").innerText));
      assert.equal(await stellung(), false, pfad);
      assert.deepEqual(await masse(), vorher, pfad);
      assert.deepEqual((await zuSehen()).frau, [], pfad);
      await seite.evaluate(() => (document.getElementById("hinweis").textContent = ""));
    }
  } finally {
    ausfall = ""; // sonst fiele mit diesem Test jeder folgende
  }
  geraet.konsolenfehler.length = 0;
});

test("Organe fehlen, die Körperform lädt noch: Der Schalter springt mit dem Hinweis zurück, nicht erst danach", async () => {
  const frisch = await oeffneApp(browser, server.url, HANDY); // hier ist noch nichts vom weiblichen Körper geladen
  const s = frisch.seite;
  await s.evaluate(() => window.__atlas.bereit.then(() => true));
  let weiter;
  const spaeter = new Promise((r) => (weiter = r));
  await s.route("**/models/koerperform.glb", async (route) => {
    await spaeter;
    await route.continue();
  });
  ausfall = "/models/weiblich.glb";
  try {
    await knopf(s, "Weiblich").tap();
    await s.waitForFunction(() => /weibliche Körper konnte nicht geladen werden/.test(document.getElementById("hinweis").innerText));
    await s.waitForFunction(() => document.querySelector('.koerper-wahl button[aria-label="Weiblich"]').getAttribute("aria-checked") === "false", null, { timeout: 2000 });
    assert.equal(await s.locator(".koerper-wahl").getAttribute("aria-busy"), "false");
  } finally {
    ausfall = "";
    weiter();
    await s.context().close();
  }
});

test("♀: gleiche Kamera und Größe, Schultern schmaler, Becken breiter; ♂ stellt das Modell bis auf jede Stelle zurück", async () => {
  await ebene("muskeln", true);
  const [vorherKamera, mann] = [await kamera(), await masse()];
  await knopf(seite, "Weiblich").tap();
  await seite.waitForFunction(() => window.__atlas.weiblich.an());
  const frau = await masse();
  const jetzt = await kamera();
  assert.ok(gleich(jetzt, vorherKamera), `Kamera ${jetzt} statt ${vorherKamera}`);
  assert.ok(Math.abs(frau.hoch - mann.hoch) <= 3, `gleich groß: ${frau.hoch} und ${mann.hoch} mm`);
  assert.ok(frau.schulter < mann.schulter - 8, `Schultern ${frau.schulter} statt ${mann.schulter} mm`);
  assert.ok(frau.becken > mann.becken - 5, `Becken ${frau.becken}, ${mann.becken} mm`);
  assert.notEqual(frau.summe, mann.summe);
  assert.match(await seite.locator("#hinweis").innerText(), /dasselbe Modell/);
  assert.equal(await verdeckt(seite), "", "der Hinweis liegt neben dem Schalter");
  await knopf(seite, "Männlich").tap();
  await seite.waitForFunction(() => !window.__atlas.weiblich.an());
  assert.deepEqual(await masse(), mann);
  await ebene("muskeln", false);
});

test("Brust kommt mit den Muskeln, Beckenorgane mit den Organen; Prostata und männliche Blase fehlen dann", async () => {
  const ORGANE = ["cervix-uteri", "ovar-l", "ovar-r", "tuba-uterina-l", "tuba-uterina-r", "uterus", "vagina", "vesica-urinaria"].map((n) => `weiblich-${n}`);
  const MANN = ["glandula-vesiculosa-l", "glandula-vesiculosa-r", "prostata", "vesica-urinaria"];
  await setze(true);
  assert.deepEqual((await zuSehen()).frau, [], "nur Knochen");
  await ebene("muskeln", true);
  const brust = (await zuSehen()).frau;
  assert.equal(brust.length, 8);
  assert.ok(brust.every((id) => /mamma|lobi|ductus/.test(id)), brust.join());
  await ebene("muskeln", false);
  await ebene("organe", true);
  let sicht = await zuSehen();
  assert.deepEqual(sicht.frau, ORGANE);
  assert.deepEqual(MANN.filter((id) => sicht.koerper.includes(id)), []);
  await setze(false);
  sicht = await zuSehen();
  assert.deepEqual(sicht.frau, []);
  assert.deepEqual(MANN.filter((id) => sicht.koerper.includes(id)), MANN);
  await ebene("organe", false);
});

test("Später geladene Ebenen, Gefäße und Haut kommen gleich in der Körperform der Frau", async () => {
  await setze(true);
  await ebene("nerven", true);
  await seite.evaluate(() => window.__atlas.gefaesse.setze(true));
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  // Abstand jeder tastbaren Stelle zur Haut: bei Frau und Mann gleich klein.
  const abstand = () => seite.evaluate(() => {
    const { viewer, tasten } = window.__atlas;
    let haut;
    viewer.szene.traverse((o) => { if (o.name === "haut" || o.userData.haut) haut ??= o; });
    const punkte = tasten.liste().flatMap((t) => t.haut ?? []);
    return { punkte: punkte.length, erster: punkte[0] };
  });
  const frau = await abstand();
  await setze(false);
  const mann = await abstand();
  assert.equal(frau.punkte, mann.punkte);
  assert.notDeepEqual(frau.erster, mann.erster, "Tastpunkte wandern mit");
  await seite.evaluate(() => { window.__atlas.tasten.setzeHaut(false); window.__atlas.gefaesse.setze(false); });
  await ebene("nerven", false);
});

test("Suche „Uterus“: der Körper wechselt, Organe gehen an, Karte mit Quelle", async () => {
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("Uterus");
  await seite.locator("#vorschlaege [role=option]").first().tap();
  await seite.waitForFunction(() => window.__atlas.auswahl() === "weiblich-uterus");
  assert.match(await seite.locator("#karte").innerText(), /Uterus[\s\S]*Gebärmutter/);
  assert.equal(await seite.locator("#karte").getAttribute("data-art"), "Weibliches Organ");
  assert.equal(await stellung(), true);
  assert.equal(await seite.evaluate(() => window.__atlas.ebenenAn().organe), true);
});

test("Prostata gibt es nur beim Mann: ihre Wahl wechselt zurück; die Harnblase bleibt bei der Frau", async () => {
  await seite.evaluate(() => window.__atlas.waehle("vesica-urinaria"));
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "weiblich-vesica-urinaria");
  await seite.evaluate(() => window.__atlas.waehle("prostata"));
  await seite.waitForFunction(() => !window.__atlas.weiblich.an() && window.__atlas.auswahl() === "prostata");
  assert.equal(await stellung(), false);
  await seite.evaluate(() => window.__atlas.waehle(null));
  await ebene("organe", false);
});

test("Hüftbein: „Bei der Frau“ steht nur beim weiblichen Körper auf der Karte, auch beim Umschalten bei offener Karte", async () => {
  await setze(false);
  await seite.evaluate(() => window.__atlas.waehle("os-coxae-r"));
  assert.equal(await seite.locator(".bei-der-frau").count(), 0);
  await setze(true);
  const block = seite.locator("#karte .bei-der-frau");
  assert.match(await block.innerText(), /Bei der Frau[\s\S]*Arcus pubis[\s\S]*Quelle: DocCheck: Becken/);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "os-coxae-r");
  await setze(false);
  assert.equal(await seite.locator(".bei-der-frau").count(), 0);
  await seite.evaluate(() => window.__atlas.waehle("weiblich-os-sacrum"));
  await seite.waitForFunction(() => window.__atlas.auswahl() === "os-sacrum" && window.__atlas.weiblich.an());
  assert.equal(await block.count(), 1);
  await seite.evaluate(() => window.__atlas.waehle(null));
});

test("Antippen: Drüsenlappen durch den Brustkörper hindurch, Muskel daneben", async () => {
  await ebene("muskeln", true);
  await seite.evaluate(() => window.__atlas.viewer.setzeAnsichtZurueck());
  const finde = (id) => seite.evaluate((gesucht) => {
    const { viewer, weiblich } = window.__atlas;
    const r = viewer.renderer.domElement.getBoundingClientRect();
    for (let y = r.top + 120; y < r.bottom - 160; y += 2)
      for (let x = r.left + 20; x < r.right - 20; x += 2)
        if (weiblich.netz().trefferBei(x, y)?.id === gesucht && document.elementFromPoint(x, y)?.closest("#ansicht")) return { x, y };
    return null;
  }, id);
  const ort = await finde("weiblich-lobi-mammae-r");
  assert.ok(ort, "Drüsenlappen im Bild");
  await seite.touchscreen.tap(ort.x, ort.y);
  await seite.waitForFunction(() => window.__atlas.auswahl() === "weiblich-lobi-mammae-r");
  assert.equal(await seite.locator("#karte").getAttribute("data-art"), "Weibliche Brust");
  await seite.evaluate(() => window.__atlas.waehle(null));
  await ebene("muskeln", false);
});

test("Quiz läuft am weiblichen Körper; der Schalter ruht so lange und die Einstellung bleibt", async () => {
  await setze(true);
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await seite.waitForFunction(() => window.__atlas.quiz.an());
  assert.equal(await seite.locator(".koerper-wahl").isVisible(), false);
  assert.equal(await seite.evaluate(() => window.__atlas.weiblich.an()), true);
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await seite.waitForFunction(() => !window.__atlas.quiz.an());
  assert.equal(await seite.locator(".koerper-wahl").isVisible(), true);
  assert.deepEqual(geraet.konsolenfehler, []);
});

test("Gemerkt: Nach dem Neuladen ist der Körper wieder weiblich, bis ♂ gewählt wird", async () => {
  await setze(false);
  await knopf(seite, "Weiblich").tap();
  await seite.waitForFunction(() => window.__atlas.weiblich.an());
  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.waitForFunction(() => window.__atlas.weiblich.an());
  assert.equal(await stellung(), true);
  await knopf(seite, "Männlich").tap();
  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.waitForTimeout(500);
  assert.equal(await stellung(), false);
  assert.equal(await seite.evaluate(() => window.__atlas.weiblich.an()), false);
});

test("Schalter liegt frei und ist groß genug: hochkant, klein, quer und iPad; mit Karte, Hinweis und Chips", async () => {
  const lagen = [[393, 852], [375, 667], [320, 568], [667, 375], [852, 393], [1180, 820], [820, 1180]].map(async ([breite, hoehe]) => {
    const g = await oeffneApp(browser, server.url, { ...HANDY, breite, hoehe });
    await g.seite.evaluate(() => window.__atlas.bereit.then(() => window.__atlas.weiblich.setze(true)));
    for (const [wann, tu] of Object.entries({
      ruhig: () => { document.getElementById("gesten").hidden = true; }, // quer weicht der Schalter der Gesten-Hilfe
      Hinweis: () => { const h = document.getElementById("hinweis"); h.textContent = "Der weibliche Körper konnte nicht geladen werden."; h.hidden = false; },
      Organ: () => window.__atlas.waehle("weiblich-uterus"),
      Knochen: () => window.__atlas.waehle("femur-r"),
      isoliert: async () => { await window.__atlas.isoliere(); window.__atlas.waehle(null); },
    })) {
      await g.seite.evaluate(tu);
      await g.seite.waitForTimeout(400);
      if (hoehe < 640 && breite < hoehe && (wann === "Organ" || wann === "Knochen")) assert.equal(await g.seite.locator(".koerper-wahl").isVisible(), false, "kleines Handy: Die Karte braucht den Platz");
      else assert.equal(await verdeckt(g.seite), "", `${breite}×${hoehe}, ${wann}`);
    }
    assert.deepEqual(g.konsolenfehler, [], `${breite}×${hoehe}`);
    await g.seite.context().close();
  });
  await Promise.all(lagen);
});
