// Quiz „Tippe auf …“: ganze Figur zwischen Kopfleiste und Quizkarte, Knöpfe Kopf/Arm/Rumpf/Bein, „Weiß ich nicht“ von
// Anfang an; „Quiz und Üben“: Die Übungen stehen in drei Gruppen, „Für die Prüfung“ ist ohne Scrollen zu sehen. iPhone SE bis iPad quer.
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
  "iPhone SE hoch": [375, 667],
  "iPhone 15 hoch": [393, 852],
  "iPhone 15 quer": [852, 393],
  "iPad hoch": [820, 1180],
  "iPad quer": [1180, 820],
};
const TEILE = ["Kopf", "Arm", "Rumpf", "Bein"];

async function oeffne(t, geraet, { reducedMotion = "reduce" } = {}) {
  const [breite, hoehe] = GERAETE[geraet];
  const g = await oeffneApp(browser, server.url, { breite, hoehe, antwortart: null, kontext: { isMobile: true, hasTouch: true, reducedMotion } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await g.seite.locator("#quiz-an:not([disabled])").waitFor({ state: "attached" });
  return g;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};
/** Runde nur mit diesem Knochen (Knochenpunkte haben keinen Zeigen-Schritt). */
async function starteRunde(seite, id) {
  await seite.locator("#quiz-an").check();
  await seite.evaluate((id) => {
    const s = window.__atlas.struktur(id);
    return window.__atlas.quiz.starteRunde({ schluessel: [`${s.typ}:${s.latein}`] });
  }, id);
  await seite.locator("#karte h2", { hasText: "Tippe auf" }).waitFor();
  await seite.waitForTimeout(250); // der Hinweis „Liegt in der Tiefe“ kommt kurz nach der Frage und macht das Blatt höher
}
const aktuelle = (seite) => seite.evaluate(() => window.__atlas.quiz.aktuelleId());
const kamera = (seite) => seite.evaluate(() => window.__atlas.viewer.kameraZustand());
const gruppe = (seite) => seite.getByRole("group", { name: "Näher heran" });
const teil = (seite, name) => gruppe(seite).getByRole("button", { name, exact: true });
/** Knochen (IDs, die `muster` erfüllen), von denen ein Punkt der Oberfläche unter einem Bedienteil oder außerhalb des Bildes liegt. */
const verdeckte = (seite, muster = ".") =>
  seite.evaluate((muster) => {
    const v = window.__atlas.viewer;
    v.zeichne();
    const kaesten = ["#karte", ".kopf", "#quizleiste", ".titelzeile", ".dock-leiste", ".koerperwahl", "#ansicht-zurueck"]
      .flatMap((s) => [...document.querySelectorAll(s)].map((e) => [s, e]))
      .filter(([, e]) => e.offsetParent !== null || getComputedStyle(e).position === "fixed")
      .filter(([, e]) => getComputedStyle(e).visibility !== "hidden" && !e.hidden)
      .map(([s, e]) => [s, e.getBoundingClientRect()])
      .filter(([, r]) => r.width && r.height);
    const schlecht = {};
    for (const [id, netz] of v.objekte) {
      if (netz.userData.ebene !== "knochen" || !new RegExp(muster).test(id)) continue;
      const lage = netz.geometry.getAttribute("position");
      netz.updateWorldMatrix(true, false);
      const p = v.kamera.position.clone();
      for (let i = 0; i < lage.count; i += Math.max(1, Math.floor(lage.count / 60))) {
        const s = v.bildschirmPosition(p.fromBufferAttribute(lage, i).applyMatrix4(netz.matrixWorld).clone());
        const unter = s.x < 0 || s.y < 0 || s.x > innerWidth || s.y > innerHeight ? "Rand" : kaesten.find(([, r]) => s.x > r.left && s.x < r.right && s.y > r.top && s.y < r.bottom)?.[0];
        if (unter) schlecht[id] = unter;
      }
    }
    return schlecht;
  }, muster);
const groesseVon = (seite, id) =>
  seite.evaluate((id) => {
    const v = window.__atlas.viewer;
    const { mitte, radius } = v.rahmenVonObjekten([id]);
    return (radius / v.kamera.position.distanceTo(mitte)) * innerHeight;
  }, id);

for (const geraet of Object.keys(GERAETE)) {
  test(`„Tippe auf …“: ganze Figur frei, Kopf/Arm/Rumpf/Bein fahren heran und zurück (${geraet})`, { timeout: 150_000 }, async (t) => {
    const g = await oeffne(t, geraet);
    const { seite } = g;
    assert.equal(await gruppe(seite).count(), 0, "ohne Quizfrage keine Knöpfe");
    await starteRunde(seite, "os-lacrimale-r");
    assert.deepEqual(await verdeckte(seite), {}, "Knochen verdeckt");
    // Reihenfolge fest, keine Hervorhebung, groß genug zum Tippen
    const knoepfe = gruppe(seite).getByRole("button");
    assert.deepEqual(await knoepfe.allTextContents(), TEILE);
    assert.deepEqual(await knoepfe.evaluateAll((k) => k.map((b) => b.getAttribute("aria-pressed"))), TEILE.map(() => "false"));
    for (const m of await knoepfe.evaluateAll((k) => k.map((b) => [b.offsetWidth, b.offsetHeight]))) assert.ok(m[0] >= 44 && m[1] >= 44, `Tippfläche ${m}`);
    const ganz = await kamera(seite);
    const klein = await groesseVon(seite, "os-lacrimale-r");
    await teil(seite, "Kopf").tap();
    assert.equal(await teil(seite, "Kopf").getAttribute("aria-pressed"), "true");
    assert.ok((await groesseVon(seite, "os-lacrimale-r")) > klein * 3, "der Kopf wird deutlich größer");
    assert.deepEqual(await verdeckte(seite, "^os-(frontale|parietale|occipitale|temporale|nasale|lacrimale|zygomaticum)|^maxilla|^mandibula"), {}, "Kopf verdeckt");
    await teil(seite, "Arm").tap();
    assert.deepEqual(await knoepfe.evaluateAll((k) => k.map((b) => b.getAttribute("aria-pressed"))), ["false", "true", "false", "false"]);
    assert.deepEqual(await verdeckte(seite, "^(humerus|radius|ulna|scapula|clavicula)-r$"), {}, "Arm verdeckt");
    await teil(seite, "Bein").tap();
    assert.deepEqual(await verdeckte(seite, "^(femur|patella|tibia|fibula|calcaneus|talus)-"), {}, "Bein verdeckt");
    await teil(seite, "Rumpf").tap();
    assert.deepEqual(await verdeckte(seite, "^(costa|vertebra|corpus-sterni)"), {}, "Rumpf verdeckt");
    await teil(seite, "Rumpf").tap(); // nochmal: zurück zur ganzen Figur
    assert.equal(await teil(seite, "Rumpf").getAttribute("aria-pressed"), "false");
    const zurueck = await kamera(seite);
    for (const feld of ["position", "ziel"]) zurueck[feld].forEach((w, i) => assert.ok(Math.abs(w - ganz[feld][i]) < 0.01, `${feld}: ${zurueck[feld]} ≠ ${ganz[feld]}`));
    // Antwort gegeben: die Knöpfe verschwinden
    await seite.locator("#karte").getByRole("button", { name: "Weiß ich nicht" }).tap();
    assert.equal(await gruppe(seite).count(), 0, "nach der Antwort keine Knöpfe");
    sauber(g);
  });
}

test("Knöpfe und Kamera verraten das Ziel nicht: gleiche Ansicht bei jeder Frage", { timeout: 150_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch");
  const { seite } = g;
  const stand = async (id) => {
    await starteRunde(seite, id);
    const s = { kamera: await kamera(seite), html: await gruppe(seite).evaluate((e) => e.outerHTML) };
    await seite.evaluate(() => window.__atlas.quiz.beendeRunde());
    return s;
  };
  const [a, b, c] = [await stand("os-lacrimale-r"), await stand("femur-r"), await stand("costa-4-r")];
  assert.equal(a.html, b.html);
  assert.equal(a.html, c.html);
  for (const x of [b, c]) for (const feld of ["position", "ziel"]) x.kamera[feld].forEach((w, i) => assert.ok(Math.abs(w - a.kamera[feld][i]) < 0.02, `${feld}: ${x.kamera[feld]} ≠ ${a.kamera[feld]}`));
  sauber(g);
});

test("Mit Bewegung: aus gedrehter Ansicht fliegt die neue Frage nach vorne; selbst gedreht bleibt der Blick beim Heranfahren", { timeout: 150_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch", { reducedMotion: "no-preference" });
  const { seite } = g;
  const richtung = async () => {
    const { position: p, ziel: z } = await kamera(seite);
    const d = p.map((w, i) => w - z[i]);
    return d.map((w) => w / Math.hypot(...d));
  };
  const winkel = (a, b) => (Math.acos(Math.min(1, a.reduce((s, w, i) => s + w * b[i], 0))) * 180) / Math.PI;
  const ruht = () => seite.waitForFunction(() => {
    const jetzt = JSON.stringify(window.__atlas.viewer.kameraZustand());
    const gleich = window.__lage === jetzt;
    window.__lage = jetzt;
    return gleich;
  }, null, { polling: 400 });
  await ruht();
  const vorn = await richtung();
  const drehe = async () => {
    const [x, y] = [120, 400];
    await seite.mouse.move(x, y);
    await seite.mouse.down();
    await seite.mouse.move(x + 90, y, { steps: 5 });
    await seite.mouse.up();
    await ruht();
  };
  await drehe();
  assert.ok(winkel(await richtung(), vorn) > 20, "gedreht");
  await starteRunde(seite, "femur-r");
  await ruht();
  assert.ok(winkel(await richtung(), vorn) < 2, `neue Frage von vorne: ${winkel(await richtung(), vorn)}°`);
  assert.deepEqual(await verdeckte(seite), {});
  await drehe();
  const gedreht = await richtung();
  assert.ok(winkel(gedreht, vorn) > 20, "gedreht");
  await teil(seite, "Bein").tap();
  await ruht();
  assert.ok(winkel(await richtung(), gedreht) < 2, "Blick bleibt");
  sauber(g);
});

test("Fokus-Abfrage: der Bereich bleibt im Bild, keine Körperteil-Knöpfe; andere Antwortarten haben keine", { timeout: 150_000 }, async (t) => {
  const g = await oeffne(t, "iPhone SE hoch");
  const { seite } = g;
  // der Pool mischt auch andere Fragen: neu starten, bis die erste „Tippe auf …“ ist
  for (let i = 0; i < 12; i++) {
    await seite.evaluate(() => window.__atlas.starteFokus("os-lunatum-r"));
    await seite.locator("#karte h2").first().waitFor();
    if (/^Tippe auf/.test(await seite.locator("#karte h2").first().textContent())) break;
    await seite.evaluate(() => window.__atlas.quiz.beendeRunde());
  }
  assert.match(await seite.locator("#karte h2").first().textContent(), /^Tippe auf/);
  await seite.waitForTimeout(250);
  assert.equal(await gruppe(seite).count(), 0);
  assert.deepEqual(await verdeckte(seite, "^os-lunatum-r$"), {});
  await seite.evaluate(() => { window.__atlas.quiz.beendeRunde(); window.__atlas.quiz.setzeAntwortart("chips"); });
  await seite.evaluate(() => { const s = window.__atlas.struktur("femur-r"); return window.__atlas.quiz.starteRunde({ schluessel: [`${s.typ}:${s.latein}`] }); });
  await seite.locator("#karte .antwort-chip").first().waitFor();
  assert.equal(await gruppe(seite).count(), 0);
  sauber(g);
});

test("Region „Obere Extremität“: nur Teile, die es dort gibt", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone 15 hoch");
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.setzeRegion("obere"));
  await starteRunde(seite, "humerus-r");
  assert.deepEqual(await gruppe(seite).getByRole("button").allTextContents(), ["Arm"]);
  assert.deepEqual(await verdeckte(seite, "^(humerus|radius|ulna|scapula|clavicula)-"), {});
  sauber(g);
});

test("Zeigen: „Weiß ich nicht“ von Anfang an, zeigt das Ziel frei über dem Blatt und zählt nicht als gewusst", { timeout: 150_000 }, async (t) => {
  for (const geraet of ["iPhone SE hoch", "iPhone 15 quer"]) {
    const g = await oeffne(t, geraet);
    const { seite } = g;
    await starteRunde(seite, geraet.includes("SE") ? "calcaneus-r" : "os-lacrimale-r");
    const id = await aktuelle(seite);
    const knopf = seite.locator("#karte").getByRole("button", { name: "Weiß ich nicht", exact: true });
    assert.equal(await knopf.isVisible(), true, "von Anfang an da");
    const mass = await seite.evaluate(() => [...document.querySelectorAll("#karte .quiz-knoepfe button")].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.top), r.width, r.height, r.bottom <= document.getElementById("karte").getBoundingClientRect().bottom]; }));
    assert.equal(new Set(mass.map((m) => m[0])).size, 1, `eine Reihe: ${JSON.stringify(mass)}`);
    assert.ok(mass.every((m) => m[1] >= 44 && m[2] >= 44 && m[3]), JSON.stringify(mass));
    await knopf.tap();
    await seite.locator("#karte .antwort-meldung", { hasText: "Hier liegt es." }).waitFor();
    assert.deepEqual(await verdeckte(seite, `^${id}$`), {}, `${geraet}: Ziel verdeckt`);
    // Auch bei einem winzigen Knochen (Tränenbein) bleibt genug Umgebung im Bild, um zu sehen, wo man ist
    const hoehe = await seite.evaluate(() => { const v = window.__atlas.viewer; return 2 * v.kamera.position.distanceTo(v.steuerung.target) * Math.tan((v.kamera.fov * Math.PI) / 360); });
    assert.ok(hoehe >= 0.18, `${geraet}: nur ${(hoehe * 100).toFixed(1)} cm im Bild`);
    await seite.locator("#karte .antwort-weiter").tap();
    for (let i = 0; i < 6 && !(await seite.locator("#karte .quiz-gesamt").count()); i++) {
      if (await seite.locator("#karte .antwort-chip:enabled").count()) await seite.locator("#karte .antwort-chip").first().tap();
      await seite.locator("#karte .antwort-weiter").tap().catch(() => {});
    }
    assert.equal(await seite.locator('#karte [data-note="nochmal"]').getAttribute("aria-pressed"), "true", "vorbelegt: Nochmal");
    sauber(g);
  }
});

test("Nerv: nach „Weiß ich nicht“ verrät der Muskel-Schritt nichts; „Fertig“, Liste und „Weiß ich nicht“ stehen in einer Reihe", { timeout: 150_000 }, async (t) => {
  for (const geraet of ["iPhone SE hoch", "iPhone 15 quer"]) {
    const g = await oeffne(t, geraet);
    const { seite } = g;
    const id = await seite.evaluate(() => window.__atlas.daten.strukturen.find((s) => s.typ === "nerv" && /femoralis/i.test(s.latein)).id);
    await starteRunde(seite, id);
    const weissNicht = seite.locator("#karte").getByRole("button", { name: "Weiß ich nicht", exact: true });
    await weissNicht.tap();
    await seite.locator("#karte .antwort-weiter").tap();
    await seite.locator("#karte h2", { hasText: "Tippe auf die Muskeln" }).waitFor();
    assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null, "der Nerv (und sein Gebiet) darf nicht mehr gewählt sein");
    assert.equal(await gruppe(seite).count(), 1);
    const reihe = () => seite.evaluate(() => {
      const karte = document.getElementById("karte").getBoundingClientRect();
      return [...document.querySelectorAll("#karte .antwort-zeigen-knoepfe button")].filter((b) => b.offsetParent).map((b) => {
        const r = b.getBoundingClientRect();
        return { text: b.textContent, oben: Math.round(r.top), drin: r.bottom <= karte.bottom && r.right <= karte.right, gross: r.width >= 44 && r.height >= 44, passt: b.scrollWidth <= b.clientWidth + 1 };
      });
    });
    await seite.evaluate(() => { document.querySelector("#karte .antwort-zeigen-knoepfe .haupt").textContent = "Fertig (12)"; });
    const m = await reihe();
    assert.equal(m.length, 3);
    assert.ok(new Set(m.map((k) => k.oben)).size === 1 && m.every((k) => k.drin && k.gross && k.passt), `${geraet}: ${JSON.stringify(m)}`);
    sauber(g);
  }
});

// Die Übungen stehen in drei Gruppen. „Für die Prüfung“ ist überall ohne Scrollen zu sehen, der Rest, sobald das Gerät hoch genug ist.
const GRUPPEN = {
  "Für die Prüfung": ["Mündliche Prüfung", "Fälle", "Hör-Runde"],
  "Am Modell zeigen": ["Ursprung & Ansatz", "Rechts oder links?", "Kennmuskeln", "Tasten", "Bewegungen", "Bewegungskette"],
  Spielen: ["Wer bin ich?", "Körper-Puzzle"],
};
const SOFORT_DA = { "iPhone 15 quer": 1, "iPhone SE hoch": 2 }; // so viele Gruppen ganz, sonst alle drei
for (const geraet of Object.keys(GERAETE)) {
  test(`Quiz und Üben: drei Gruppen, „Für die Prüfung“ ohne Scrollen sichtbar (${geraet})`, { timeout: 120_000 }, async (t) => {
    const g = await oeffne(t, geraet);
    const { seite } = g;
    await seite.waitForFunction(() => { const a = window.__atlas; return a.tasten?.liste().length && a.faelle?.liste().length && a.bewegung?.liste().length && a.ansatzuebung?.liste().length && a.seitenuebung?.kapitel().length && a.werbinich?.vorrat().length && a.puzzle?.bereit(); });
    await seite.locator("#heute-chip").tap();
    await seite.locator("#heute.da").waitFor();
    for (const [i, [gruppe, namen]] of Object.entries(GRUPPEN).entries()) {
      const arten = seite.locator("#heute").getByRole("group", { name: gruppe, exact: true });
      const mass = await arten.getByRole("button").evaluateAll((knoepfe) => {
        const kasten = document.getElementById("heute-inhalt").getBoundingClientRect();
        return knoepfe.map((k) => {
          const r = k.getBoundingClientRect();
          return { text: k.querySelector("strong").textContent, x: Math.round(r.left), y: Math.round(r.top), b: Math.round(r.width), sichtbar: r.top >= kasten.top && r.bottom <= kasten.bottom + 1, gross: r.width >= 44 && r.height >= 44, schmal: k.scrollWidth > k.clientWidth + 1 };
        });
      });
      assert.deepEqual(mass.map((m) => m.text), namen);
      assert.ok(mass.every((m) => m.gross && !m.schmal), JSON.stringify(mass));
      if (i < (SOFORT_DA[geraet] ?? 3)) assert.ok(mass.every((m) => m.sichtbar), `${gruppe} ohne Scrollen: ${JSON.stringify(mass)}`);
      assert.deepEqual([new Set(mass.map((m) => m.x)).size, new Set(mass.map((m) => m.y)).size], [2, Math.ceil(namen.length / 2)], `zwei Spalten: ${JSON.stringify(mass)}`);
      const flaeche = await arten.evaluate((a) => a.getBoundingClientRect().width);
      if (namen.length % 2) assert.ok(mass.at(-1).b >= flaeche - 4, `die letzte Zeile hat kein leeres Feld: ${JSON.stringify(mass.at(-1))}`);
      for (const name of namen) assert.equal(await arten.getByRole("button", { name: `${name} üben` }).count(), 1, name);
    }
    assert.equal(await seite.locator("#heute .heute-serie").isHidden(), true, "ohne Serie keine Zeile dazu");
    // Reihenfolge für Tastatur und Vorlesehilfe: Lernauswahl, Hauptknopf, kurzer Einstieg (nur vor der ersten Antwort des Tages), Übungen, dann der Rest
    const reihe = await seite.locator("#heute-inhalt :is(button, summary)").evaluateAll((k) => k.filter((b) => b.checkVisibility()).map((b) => b.dataset.fokus));
    assert.deepEqual(reihe.slice(0, 14), ["auswahl", "neu", "kurz", "pruefung", "faelle", "hoeren", "ansaetze", "seiten", "kennmuskeln", "tasten", "bewegung", "kette", "werbinich", "puzzle"], String(reihe.slice(0, 15)));
    sauber(g);
  });
}

test("Heute: Kachel „Bewegungen“ startet eine Runde", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, "iPhone SE hoch");
  const { seite } = g;
  await seite.waitForFunction(() => window.__atlas.bewegung?.liste().length);
  await seite.locator("#heute-chip").tap();
  await seite.locator('#heute [data-fokus="bewegung"]').tap();
  await seite.locator("#karte .bw-runde").waitFor();
  await seite.locator("#karte").getByRole("button", { name: "Weiß ich nicht", exact: true }).waitFor();
  sauber(g);
});
