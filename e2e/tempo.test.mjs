// Tempo: Pixelverhältnis in Bewegung, Notbremse, Verlust und Rückkehr des WebGL-Kontexts.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, bildAuswerten } from "./hilfen.mjs";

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

/** `bildzeit`: feste Bildzeit in ms für die Notbremse (die Bildzeit im Software-GL der Testumgebung sagt nichts über ein Gerät). */
async function oeffne(t, { bildzeit = 10, ...optionen } = {}) {
  const geoeffnet = await oeffneApp(browser, server.url, { skala: 2, ...optionen });
  t.after(() => geoeffnet.kontext.close());
  await geoeffnet.seite.evaluate((ms) => window.__atlas.bereit.then(() => (window.__atlas.viewer.bildzeitHaken = ms)), bildzeit);
  return geoeffnet;
}

// Die Notbremse zählt nur Bilder, die höchstens 250 ms auseinanderliegen. In voller Größe braucht das Software-GL der
// Testumgebung um 200 ms je Bild, unter Last mehr: kleines Fenster für die Tests, die 30 solcher Bilder in Folge brauchen.
const KLEIN = { breite: 420, hoehe: 480 };

const pause = (seite, ms) => seite.waitForTimeout(ms);
const pixel = (seite) => seite.evaluate(() => window.__atlas.viewer.renderer.getPixelRatio());
/** Wartet, bis das Pixelverhältnis `soll` erreicht (Dämpfung und 250 ms Ruhe; im Software-GL der Testumgebung dauert das länger). */
const wartePixel = (seite, soll) =>
  seite.waitForFunction((w) => window.__atlas.viewer.renderer.getPixelRatio() === w, soll, { timeout: 30000, polling: 100 });
const markerGroesse = (seite) => seite.evaluate(() => window.__atlas.viewer.markerMaterial.uniforms.uGroesse.value);

/** Zieht mit der Maus in `schritte` Schritten über die Ansicht; `waehrend()` läuft vor dem Loslassen. */
async function ziehe(seite, { schritte = 10, waehrend } = {}) {
  const r = await seite.locator("#ansicht").boundingBox();
  const x = r.x + r.width / 2;
  const y = r.y + r.height / 2;
  await seite.mouse.move(x, y);
  await seite.mouse.down();
  await seite.mouse.move(x + 200, y + 40, { steps: schritte });
  const wert = waehrend ? await waehrend() : undefined;
  await seite.mouse.up();
  return wert;
}

test("Pixelverhältnis sinkt beim Drehen, Marker bleiben gleich groß, danach wieder scharf mit einem Neuzeichnen", async (t) => {
  const { seite } = await oeffne(t);
  await pause(seite, 500);
  assert.equal(await pixel(seite), 2);
  assert.equal(await markerGroesse(seite), 24);

  const mitten = await ziehe(seite, { waehrend: async () => ({ pixel: await pixel(seite), marker: await markerGroesse(seite) }) });
  assert.ok(mitten.pixel < 2 && mitten.pixel >= 1, `Pixelverhältnis in Bewegung: ${mitten.pixel}`);
  assert.equal(mitten.marker, 12 * mitten.pixel, "Marker-Punktgröße folgt dem Pixelverhältnis");

  await wartePixel(seite, 2); // Dämpfung läuft aus, dann 250 ms Ruhe
  // Die Marker-Punktgröße folgt im selben Schritt; unter Last gemeinsam abwarten statt einmal zu lesen.
  await seite.waitForFunction(() => window.__atlas.viewer.markerMaterial.uniforms.uGroesse.value === 24, null, { timeout: 5000, polling: 50 });
  assert.equal(await markerGroesse(seite), 24);

  // Im Stand wird nichts mehr gezeichnet (kein Dauerlauf, kein zweites Nachzeichnen).
  const bilder = await seite.evaluate(async () => {
    const r = window.__atlas.viewer.renderer;
    const original = r.render.bind(r);
    let n = 0;
    r.render = (...a) => (n++, original(...a));
    await new Promise((fertig) => setTimeout(fertig, 600));
    r.render = original;
    return n;
  });
  assert.equal(bilder, 0);
});

test("Notbremse: lange Bildzeit senkt die Obergrenze auf 1,5 und wird gemerkt", async (t) => {
  const { seite } = await oeffne(t, { bildzeit: 60, ...KLEIN });
  await ziehe(seite, { schritte: 10 });
  await wartePixel(seite, 1.5);
  assert.equal(await seite.evaluate(() => localStorage.getItem("atlas-pixel-obergrenze")), "1.5");
});

test("Notbremse: flotte Bilder lassen die Obergrenze bei 2", async (t) => {
  const { seite } = await oeffne(t);
  await ziehe(seite, { schritte: 10 });
  await wartePixel(seite, 2);
  assert.equal(await seite.evaluate(() => localStorage.getItem("atlas-pixel-obergrenze")), null);
});

/** Knochenmaterial: Relief (COLOR_0 im Netz) und Mikrostruktur-Schalter. */
const knochenMaterial = (seite) =>
  seite.evaluate(() => {
    const netz = window.__atlas.viewer.objekte.get("femur-r");
    return { farben: netz.geometry.hasAttribute("color"), vertexColors: netz.material.vertexColors, mikro: netz.material.userData.uniforms.uMikro.value };
  });

test("Knochen tragen das gebackene Relief; die Mikrostruktur ist an", async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  assert.deepEqual(await knochenMaterial(seite), { farben: true, vertexColors: true, mikro: 1 });
  assert.deepEqual(konsolenfehler, []);
});

test("Notbremse: schaltet die Mikrostruktur der Knochen ab, das Relief bleibt", async (t) => {
  const { seite } = await oeffne(t, { bildzeit: 60, ...KLEIN });
  await ziehe(seite, { schritte: 10 });
  await wartePixel(seite, 1.5);
  assert.deepEqual(await knochenMaterial(seite), { farben: true, vertexColors: true, mikro: 0 });
});

test("Gemerkte Notbremse: Knochen starten ohne Mikrostruktur", async (t) => {
  const { seite } = await oeffne(t, { vorher: (s) => s.addInitScript(() => localStorage.setItem("atlas-pixel-obergrenze", "1.5")) });
  assert.deepEqual(await knochenMaterial(seite), { farben: true, vertexColors: true, mikro: 0 });
});

test("Gemerkte Obergrenze gilt beim nächsten Start; nie unter 1 in Bewegung", async (t) => {
  const { seite } = await oeffne(t, { vorher: (s) => s.addInitScript(() => localStorage.setItem("atlas-pixel-obergrenze", "1.5")) });
  await pause(seite, 500);
  assert.equal(await pixel(seite), 1.5);
  const mitten = await ziehe(seite, { waehrend: () => pixel(seite) });
  assert.equal(mitten, 1);
});

test("Kontextverlust: Hinweis, nach restoreContext wieder ein Bild mit Modell", async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const vorher = await bildAuswerten(seite);
  assert.ok(vorher.anteil > 0.02);
  await seite.evaluate(() => (window.__lose = window.__atlas.viewer.renderer.getContext().getExtension("WEBGL_lose_context")).loseContext());
  await seite.locator("#hinweis").waitFor({ state: "visible", timeout: 3000 });
  assert.match(await seite.locator("#hinweis").textContent(), /neu aufgebaut/);
  await seite.evaluate(() => window.__lose.restoreContext());
  await seite.locator("#hinweis").waitFor({ state: "hidden", timeout: 3000 });
  await pause(seite, 300);
  const danach = await bildAuswerten(seite);
  assert.ok(danach.anteil > 0.02, `Modell nach Wiederherstellung sichtbar (Anteil ${danach.anteil})`);
  assert.ok(Math.abs(danach.anteil - vorher.anteil) < 0.01, "gleiches Bild wie vorher");
  // Auswahl und Ebenen gehen danach weiter.
  await seite.evaluate(() => window.__atlas.viewer.zeichneBald());
  assert.deepEqual(konsolenfehler.filter((f) => !/CONTEXT_LOST|context lost/i.test(f)), []);
});

test("Kontext kommt nicht zurück: Fehlerzustand mit „Neu laden“", async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => {
    window.__atlas.viewer.kontextWartezeit = 300;
    window.__atlas.viewer.renderer.getContext().getExtension("WEBGL_lose_context").loseContext();
  });
  await seite.locator("#fehler").waitFor({ state: "visible", timeout: 3000 });
  assert.equal(await seite.locator("#neu-laden").isVisible(), true);
});

/** Zeichnet die Szene einmal und gibt die gezeichneten Netze (Name der Struktur, `kopie`: durchscheinende Nervenkopie) zurück. */
const gezeichnet = (seite) =>
  seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const aus = [];
    for (const netz of v.objekte.values()) {
      netz.onBeforeRender = () => aus.push({ id: netz.userData.id, kopie: false });
      if (netz.userData.durchschein) netz.userData.durchschein.onBeforeRender = () => aus.push({ id: netz.userData.id, kopie: true });
    }
    v.zeichne();
    for (const netz of v.objekte.values()) {
      netz.onBeforeRender = () => {};
      if (netz.userData.durchschein) netz.userData.durchschein.onBeforeRender = () => {};
    }
    return aus;
  });

test("Durchscheinende Nervenkopien: gezeichnet wird nur, was im Bild liegt", async (t) => {
  const { seite } = await oeffne(t, { breite: 390, hoehe: 844, kontext: { reducedMotion: "reduce" } });
  await seite.evaluate(async () => {
    const a = window.__atlas;
    for (const ebene of ["muskeln", "nerven"]) await a.zeigeEbene(ebene, true);
    a.viewer.fliegeZu(a.viewer.rahmenVonObjekten(["patella-r"]));
  });
  await pause(seite, 500);
  const netze = await gezeichnet(seite);
  const nerven = new Set(netze.filter((n) => !n.kopie).map((n) => n.id));
  const kopien = netze.filter((n) => n.kopie).map((n) => n.id);
  assert.ok(kopien.includes("n-tibialis-r"), "am Knie scheint der N. tibialis durch");
  assert.deepEqual(kopien.filter((id) => !nerven.has(id)), [], "Kopie ohne ihren Nerv gezeichnet: er liegt außerhalb des Bildes");
});

/** Muskeln und Bänder an, ein Muskel gewählt; dann langsam kreisen und je Bild festhalten, was gezeichnet wurde. */
async function kreiseMitAuswahl(seite, id) {
  await seite.evaluate(async (id) => {
    const a = window.__atlas;
    for (const ebene of ["muskeln", "baender"]) await a.zeigeEbene(ebene, true);
    a.waehle(id, { fliegen: false, karte: false });
    a.viewer.setzeAnsichtZurueck();
  }, id);
  await pause(seite, 900); // Röntgenblick und scharfes Bild sind durch
  return seite.evaluate(
    (id) =>
      new Promise((fertig) => {
        const v = window.__atlas.viewer;
        const r = v.renderer;
        const original = r.render;
        const pixelRuhe = r.getPixelRatio();
        const bilder = [];
        let gewaehlt = false;
        const netz = v.objekte.get(id);
        netz.onBeforeRender = () => (gewaehlt = true);
        r.render = function (...a) {
          gewaehlt = false;
          original.apply(r, a);
          const bild = { bewegt: r.getPixelRatio() < pixelRuhe, gewaehlt, aufrufe: r.info.render.calls, dreiecke: r.info.render.triangles };
          bilder.push(bild);
          if (bilder.length === 5) v.steuerung.autoRotate = false;
          if (bilder.length > 5 && !bild.bewegt) {
            r.render = original;
            netz.onBeforeRender = () => {};
            // Zwischen den Bildern ist nichts verborgen: antippbar bleibt alles.
            setTimeout(() => fertig({ bilder, verborgen: [...v.objekte.values()].filter((n) => !n.visible && !v.istHuelle(n.userData.id)).map((n) => n.userData.id) }), 0);
          }
        };
        v.steuerung.autoRotate = true;
        v.steuerung.autoRotateSpeed = 20;
        v.zeichneBald();
      }),
    id,
  );
}

test("In Bewegung fehlen winzige Geister, die Auswahl nie; in Ruhe ist wieder alles da", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { breite: 390, hoehe: 844, kontext: { reducedMotion: "reduce" } });
  const { bilder, verborgen } = await kreiseMitAuswahl(seite, "rectus-femoris-r");
  const bewegt = bilder.filter((b) => b.bewegt);
  const ruhe = bilder.at(-1);
  assert.ok(bewegt.length >= 5, `Bilder in Bewegung: ${bewegt.length}`);
  assert.ok(bilder.every((b) => b.gewaehlt), "die gewählte Struktur ist in jedem Bild");
  for (const b of bewegt) assert.ok(b.aufrufe < ruhe.aufrufe * 0.8, `Zeichenaufrufe in Bewegung ${b.aufrufe}, in Ruhe ${ruhe.aufrufe}`);
  assert.deepEqual(verborgen, []);
  assert.deepEqual(konsolenfehler, []);
});

test("In Bewegung sieht das Bild aus wie voll gezeichnet: kein Bildpunkt weicht sichtbar ab", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 390, hoehe: 844, kontext: { reducedMotion: "reduce" } });
  await seite.evaluate(async () => {
    const a = window.__atlas;
    for (const ebene of ["muskeln", "baender", "nerven"]) await a.zeigeEbene(ebene, true);
    a.waehle("rectus-femoris-r", { fliegen: false, karte: false });
    a.viewer.setzeAnsichtZurueck();
  });
  await pause(seite, 900);
  const wert = await seite.evaluate(
    () =>
      new Promise((fertig) => {
        const v = window.__atlas.viewer;
        const r = v.renderer;
        const gl = r.getContext();
        const original = r.render;
        const bewegt = v.objekte.get("rectus-femoris-r").material.userData.uniforms.uBewegt;
        const teile = [...v.objekte.values()].flatMap((n) => [n, n.userData.durchschein].filter(Boolean));
        const sichtbar = new Set(teile.filter((o) => o.visible));
        const lies = () => {
          const p = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
          gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, p);
          return p;
        };
        const ruhe = bewegt.value;
        let nr = 0;
        r.render = function (...a) {
          original.apply(r, a);
          if (++nr !== 3) return;
          const inBewegung = bewegt.value;
          const sparsam = lies();
          const weg = [...sichtbar].filter((o) => !o.visible);
          for (const o of weg) o.visible = true;
          bewegt.value = 0;
          original.apply(r, a);
          const voll = lies();
          for (const o of weg) o.visible = false;
          bewegt.value = inBewegung;
          let groesste = 0;
          let summe = 0;
          let anders = 0;
          for (let i = 0; i < voll.length; i++) {
            const d = sparsam[i] - voll[i];
            if (!d) continue;
            anders += 1;
            summe += d;
            groesste = Math.max(groesste, Math.abs(d));
          }
          v.steuerung.autoRotate = false;
          r.render = original;
          fertig({ ruhe, inBewegung, weg: weg.length, groesste, mittel: summe / anders });
        };
        v.steuerung.autoRotate = true;
        v.steuerung.autoRotateSpeed = 20;
        v.zeichneBald();
      }),
  );
  assert.equal(wert.ruhe, 0, "in Ruhe volle Beleuchtung");
  assert.equal(wert.inBewegung, 1, "in Bewegung einfache Beleuchtung der Geister");
  assert.ok(wert.weg > 100, `ausgelassen: ${wert.weg}`);
  assert.ok(wert.groesste <= 24, `größte Abweichung ${wert.groesste} von 255`);
  assert.ok(Math.abs(wert.mittel) < 1, `mittlere Helligkeit verschiebt sich um ${wert.mittel} von 255`);
});
