// Körper-Puzzle: Aufbauen und Abbauen durch Nennen, Tipps, gemerkter Stand, Lernauswahl, Tastatur, Aufräumen, Maße.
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

const bereit = async (seite) => {
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.waitForFunction(() => window.__atlas.puzzle?.bereit());
};
async function oeffne(t, { breite = 390, hoehe = 844, ...rest } = {}) {
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: breite < 1000, hasTouch: true, reducedMotion: "reduce" }, ...rest });
  t.after(() => g.kontext.close());
  await bereit(g.seite);
  return g;
}
const knopf = (seite, name) => seite.locator("#karte").getByRole("button", { name, exact: true });
const starte = async (seite, wahl) => {
  assert.equal(await seite.evaluate((w) => window.__atlas.puzzle.starte(w), wahl), true);
  await seite.locator("#puzzle-feld").waitFor();
};
const sag = async (seite, text) => {
  await seite.locator("#puzzle-feld").fill(text);
  if (await seite.locator("#puzzle-feld").inputValue()) await seite.locator("#puzzle-feld").press("Enter");
};
/** Namen aller Strukturen, die im Modell gerade zu sehen und antippbar sind (ohne Seite). */
const zuSehen = (seite) =>
  seite.evaluate(() => {
    const { viewer, daten } = window.__atlas;
    const da = (o) => { for (let k = o; k; k = k.parent) if (!k.visible) return false; return true; };
    return [...new Set(daten.strukturen.filter((s) => viewer.objekte.has(s.id) && da(viewer.objekte.get(s.id))).map((s) => s.latein))].sort();
  });
const meldung = (seite) => seite.locator(".puzzle-meldung").innerText();
const stand = (seite) => seite.evaluate(() => window.__atlas.puzzle.aktuell());
const lernstand = (seite) => seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1")));
const sauber = ({ konsolenfehler }) => assert.deepEqual(konsolenfehler, []);

test("Aufbauen: leeres Modell, „aufs Coxe“ setzt das Hüftbein ein, Tippen gilt sofort, Tipp in drei Stufen, Tagesziel zählt", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.heute.oeffne({ seite: "spiele" }));
  await seite.locator(".puzzle-zeile").click();
  await seite.locator('#karte[data-tast="puzzle-wahl"]').waitFor();
  await seite.locator('[data-wahl="huefte"]').click();
  await knopf(seite, "Los geht’s").click();
  await seite.locator("#puzzle-feld").waitFor();
  assert.deepEqual(await zuSehen(seite), [], "am Anfang ist nichts da");
  const karten = JSON.stringify((await lernstand(seite))?.karten ?? {});

  await sag(seite, "aufs Coxe");
  assert.deepEqual(await zuSehen(seite), ["Os coxae"]);
  assert.match(await meldung(seite), /Os coxae/);
  assert.match(await seite.locator(".puzzle-stand").innerText(), /^Hüfte & Becken: 1 von \d+$/);
  await seite.locator("#puzzle-feld").fill("femur"); // ohne Enter
  assert.deepEqual(await zuSehen(seite), ["Femur", "Os coxae"]);
  assert.equal(await seite.locator("#puzzle-feld").inputValue(), "");
  await sag(seite, "Musculus gluteus maximus und medius");
  assert.deepEqual(await zuSehen(seite), ["Femur", "M. gluteus maximus", "M. gluteus medius", "Os coxae"]);

  await sag(seite, "Femur");
  assert.match(await meldung(seite), /Femur steht schon da/);
  await sag(seite, "Musculus deltoideus");
  assert.match(await meldung(seite), /M\. deltoideus gehört nicht zu diesem Puzzle/);
  await sag(seite, "Adduktoren");
  assert.match(await meldung(seite), /^Adduktoren: Davon fehlen noch \d+\. Nenn sie einzeln\.$/);
  await sag(seite, "Quatschmuskel");
  assert.match(await meldung(seite), /kenne ich nicht/);
  assert.equal(await seite.locator("#puzzle-feld").inputValue(), "Quatschmuskel", "bleibt zum Verbessern stehen");
  assert.equal((await zuSehen(seite)).length, 4);

  await knopf(seite, "Tipp").click();
  const { tipp } = await stand(seite);
  assert.match(await meldung(seite), /leuchtet\. Wie heißt/);
  assert.ok(!(await seite.locator("#karte").innerText()).includes(tipp), "Der Tipp verrät den Namen nicht");
  assert.equal((await zuSehen(seite)).length, 5, "das gesuchte Teil ist zu sehen");
  await knopf(seite, "Anfang zeigen").click();
  assert.match(await meldung(seite), /…/);
  await knopf(seite, "Auflösen").click();
  assert.match(await meldung(seite), new RegExp(`Das war ${tipp.replaceAll(".", "\\.")}`));
  assert.ok((await stand(seite)).genannt.some((id) => id.endsWith(tipp)));
  const nachher = await lernstand(seite);
  const heute = Object.values(nachher.heute?.log ?? nachher.log ?? {}).at(-1);
  assert.equal(heute.a, 5, "fünf Teile zählen fürs Tagesziel");
  assert.equal(JSON.stringify(nachher.karten ?? {}), karten, "die Quiz-Karten bleiben, wie sie sind");
  sauber(g);
});

test("Abbauen: alles da, Genanntes verschwindet, ein angetipptes Teil bekommt den Tipp; am Ende die Liste „Mit Hilfe“ und der Wechsel", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await starte(seite, { spiel: "abbauen", thema: "huefte", arten: ["knochen", "muskeln"] });
  const alle = await zuSehen(seite);
  assert.ok(alle.includes("M. gracilis") && alle.includes("Os coxae"));
  assert.ok(!alle.includes("M. deltoideus"), "nur das Thema");
  await sag(seite, "Musculus Glacivis");
  assert.deepEqual(alle.filter((n) => n !== "M. gracilis"), await zuSehen(seite));
  await sag(seite, "Gracilis");
  assert.match(await meldung(seite), /M\. gracilis ist schon weg/);

  await seite.evaluate(() => void window.__atlas.tippZiel()("piriformis-l"));
  assert.equal(await meldung(seite), "Wie heißt das?");
  await knopf(seite, "Tipp").click();
  assert.equal((await stand(seite)).tipp, "M. piriformis");
  await sag(seite, "piriformis");
  assert.ok(!(await zuSehen(seite)).includes("M. piriformis"));

  const { offen } = await stand(seite);
  const letzter = offen.at(-1);
  await sag(seite, offen.slice(0, -1).join(", "));
  assert.deepEqual((await stand(seite)).offen, [letzter]);
  for (const name of ["Tipp", "Anfang zeigen", "Auflösen"]) await knopf(seite, name).click();
  await seite.locator('#karte[data-tast="puzzle-ende"]').waitFor();
  assert.equal(await seite.locator("#karte h2").innerText(), "Alles abgebaut");
  assert.deepEqual(await seite.locator("#karte li").allInnerTexts(), [letzter]);
  assert.deepEqual(await zuSehen(seite), []);
  await knopf(seite, "Jetzt aufbauen").click();
  await seite.locator("#puzzle-feld").waitFor();
  assert.equal(await seite.locator("#karte h2").innerText(), "Körper aufbauen");
  assert.equal((await stand(seite)).da, 0);
  await sag(seite, "Os coxae");
  assert.deepEqual(await zuSehen(seite), ["Os coxae"]);
  sauber(g);
});

test("Der Stand bleibt nach dem Neuladen, „Von vorn“ fängt neu an; die Lernauswahl ist vorgewählt", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await starte(seite, { spiel: "aufbauen", thema: "knie", arten: ["knochen"] });
  await sag(seite, "Femur, Patella");
  await seite.locator("#karte .schliessen").click();
  assert.equal(await seite.evaluate(() => window.__atlas.puzzle.aktiv()), false);
  await seite.reload();
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.startseite?.schliesse?.());
  await seite.evaluate(() => window.__atlas.puzzle.oeffne());
  assert.equal(await seite.locator('[data-wahl="knie"]').getAttribute("aria-pressed"), "true", "die letzte Wahl");
  assert.match(await seite.locator(".puzzle-stand").innerText(), /^2 von \d+ hast du schon\.$/);
  await knopf(seite, "Weiterspielen").click();
  await seite.locator("#puzzle-feld").waitFor();
  assert.deepEqual(await zuSehen(seite), ["Femur", "Patella"]);
  await seite.evaluate(() => window.__atlas.puzzle.oeffne());
  await knopf(seite, "Von vorn").click();
  await seite.locator("#puzzle-feld").waitFor();
  assert.deepEqual(await zuSehen(seite), []);

  await seite.evaluate(() => window.__atlas.puzzle.beende());
  await seite.evaluate(() => window.__atlas.heute.oeffne());
  await seite.locator("#heute-auswahl > summary").click();
  for (const id of ["schulter", "muskeln", "sichern"]) await seite.locator(`[data-fokus="auswahl-${id}"]`).click();
  await seite.evaluate(() => window.__atlas.puzzle.oeffne());
  assert.equal(await seite.locator('[data-wahl="meine"]').getAttribute("aria-pressed"), "true");
  await knopf(seite, "Los geht’s").click();
  await seite.locator("#puzzle-feld").waitFor();
  const { offen } = await stand(seite);
  assert.ok(offen.includes("M. deltoideus") && offen.every((n) => !/^Os |Scapula|gluteus/.test(n)), offen.join());
  assert.ok((await zuSehen(seite)).includes("Scapula"), "Knochen stehen als Gerüst da");
  sauber(g);
});

test("Beim Schließen ist alles wie vorher; Suche, Quiz und andere Übungen beenden das Puzzle", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("nerven", true);
    window.__atlas.viewer.nimmWeg("sternum-corpus") || window.__atlas.viewer.nimmWeg("femur-l");
  });
  const zustand = () => seite.evaluate(() => {
    const { viewer } = window.__atlas, { kamera } = viewer;
    return { ebenen: window.__atlas.ebenenAn(), weg: window.__atlas.weggenommen(), region: window.__atlas.region(), blick: JSON.parse(JSON.stringify(viewer.kameraZustand(), (_, x) => (typeof x === "number" ? Math.round(x * 1e6) / 1e6 : x))), versatz: kamera.view?.enabled ? kamera.view.offsetY : 0, tipp: window.__atlas.tippZiel() === null };
  });
  const vorher = await zustand(), sicht = await zuSehen(seite);
  await starte(seite, { spiel: "aufbauen", thema: "schulter", arten: ["muskeln", "knochen"] });
  assert.deepEqual(await zuSehen(seite), []);
  await sag(seite, "Scapula");
  await seite.locator("#karte .schliessen").click();
  await seite.waitForFunction((e) => JSON.stringify(window.__atlas.ebenenAn()) === e, JSON.stringify(vorher.ebenen));
  assert.deepEqual(await zustand(), vorher);
  assert.deepEqual(await zuSehen(seite), sicht);
  assert.ok(await seite.locator("#karte").isHidden());

  const aktiv = () => seite.evaluate(() => window.__atlas.puzzle.aktiv());
  for (const [was, tue] of [
    ["Auswahl", () => window.__atlas.waehle("femur-r")],
    ["Wer bin ich?", () => window.__atlas.werbinich.starte()],
    ["Rechts oder links?", () => window.__atlas.seitenuebung.starte()],
    ["Prüfung", () => void window.__atlas.pruefung.oeffne()],
    ["Quiz", () => window.__atlas.setzeQuiz(true)],
  ]) {
    await seite.evaluate(() => { window.__atlas.setzeQuiz(false); window.__atlas.pruefung.schliesse?.({ fokus: false }); });
    await starte(seite, { spiel: "abbauen", thema: "huefte", arten: ["knochen"] });
    assert.equal(await aktiv(), true, was);
    await seite.evaluate(tue);
    await seite.waitForFunction(() => !window.__atlas.puzzle.aktiv(), null, { timeout: 5000 });
    assert.equal(await seite.locator('#karte[data-tast^="puzzle"]').count(), 0, was);
  }
  sauber(g);
});

/** Bildschirmtastatur nachbilden: der sichtbare Teil der Seite wird um `px` kleiner (0 = zu). */
const tastatur = (seite, px) =>
  seite.evaluate((px) => {
    Object.defineProperty(window.visualViewport, "height", { configurable: true, get: () => window.innerHeight - px });
    window.visualViewport.dispatchEvent(new Event("resize"));
  }, px);
/** Bildschirmkasten aller sichtbaren Teile. */
const kasten = (seite) =>
  seite.evaluate(() => {
    const punkte = [];
    for (let y = 4; y < innerHeight; y += 6) for (let x = 4; x < innerWidth; x += 6) if (window.__atlas.viewer.strahl(x, y)[0]) punkte.push([x, y]);
    return punkte.length ? { oben: Math.min(...punkte.map((p) => p[1])), unten: Math.max(...punkte.map((p) => p[1])), links: Math.min(...punkte.map((p) => p[0])), rechts: Math.max(...punkte.map((p) => p[0])) } : null;
  });

// Aufbau aus Fasern: läuft nur mit Bewegung; die übrigen Tests hier haben „Bewegung reduzieren“ an.
const bewegt = { kontext: { isMobile: true, hasTouch: true, reducedMotion: "no-preference" } };
const bau = (seite) => seite.evaluate(() => window.__atlas.viewer.bauLaeuft());
const reste = (seite) => seite.evaluate(() => {
  const { viewer } = window.__atlas;
  const netze = [...viewer.objekte.values()];
  return { gruppe: Boolean(viewer.szene.getObjectByName("faserbau")), blass: netze.filter((n) => n.visible && ((n.userData.fade ?? 1) !== 1 || n.material.transparent)).length };
});
const AUFGERAEUMT = { gruppe: false, blass: 0 };
/** Nach Rückflug und Überblenden ist nichts mehr blass oder übrig. */
async function aufgeraeumt(seite) {
  for (let i = 0; i < 40 && JSON.stringify(await reste(seite)) !== JSON.stringify(AUFGERAEUMT); i += 1) await seite.waitForTimeout(150);
  assert.deepEqual(await reste(seite), AUFGERAEUMT);
}
/** Wie viel Platz das Modell im Bild hat und was die Kamera anschaut. */
const lage = (seite) => seite.evaluate(() => { const { position, ziel } = window.__atlas.viewer.kameraZustand(); return { ziel, weit: Math.hypot(...position.map((w, i) => w - ziel[i])) }; });
/** Wie lage, aber erst, wenn die Kamera steht: Ein Vergleichswert mitten im Anflug passt später nie. */
async function ruhelage(seite) {
  let alt = await lage(seite);
  for (let i = 0, gleich = 0; i < 100 && gleich < 3; i += 1) {
    await seite.waitForTimeout(100);
    const neu = await lage(seite);
    gleich = Math.abs(neu.weit - alt.weit) < 1e-4 ? gleich + 1 : 0;
    alt = neu;
  }
  return alt;
}

test("Aufbauen: Ein Muskel entsteht aus Fasern, sitzt danach am Platz und leuchtet; Knochen sind gleich da", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, bewegt);
  const { seite } = g;
  await starte(seite, { spiel: "aufbauen", thema: "huefte", arten: ["knochen", "muskeln"] });
  await sag(seite, "Femur");
  assert.equal(await bau(seite), null);
  const ganz = await ruhelage(seite);
  await sag(seite, "Gluteus maximus");
  const laeuft = await bau(seite);
  assert.deepEqual([laeuft.ids, laeuft.mit], [["gluteus-maximus-r"], ["gluteus-maximus-l"]]);
  assert.ok(laeuft.fasern > 40, String(laeuft.fasern));
  assert.deepEqual(await zuSehen(seite), ["Femur"], "der echte Muskel wartet noch");
  assert.match(await meldung(seite), /gluteus maximus/i);
  assert.equal(await seite.evaluate(() => document.activeElement?.id), "puzzle-feld");
  await seite.waitForFunction(() => !window.__atlas.viewer.bauLaeuft(), null, { timeout: 20_000 });
  const nah = await lage(seite);
  assert.ok(nah.weit < ganz.weit * 0.75 && nah.ziel[0] < -0.03, `die Kamera ist beim Muskel rechts: ${JSON.stringify({ ganz, nah })}`);
  assert.deepEqual(await zuSehen(seite), ["Femur", "M. gluteus maximus"]);
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("gluteus-maximus-r").material.userData.uniforms.uGlimm.value === 1);
  await seite.waitForFunction((weit) => { const { position, ziel } = window.__atlas.viewer.kameraZustand(); return Math.abs(Math.hypot(...position.map((w, i) => w - ziel[i])) - weit) < weit * 0.05; }, ganz.weit, { timeout: 20_000 }); // zurück beim Ganzen
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("gluteus-maximus-l").userData.fade === undefined || window.__atlas.viewer.objekte.get("gluteus-maximus-l").userData.fade === 1);
  await aufgeraeumt(seite);
  sauber(g);
});

test("Aufbauen: Der nächste Name, ein Tipp aufs Modell und Schließen kürzen den Faseraufbau ab", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, bewegt);
  const { seite } = g;
  // Uhr anhalten: Der Aufbau bleibt stehen, bis etwas ihn beendet.
  const halte = (an) => seite.evaluate((an) => {
    window.__uhr ??= performance.now.bind(performance);
    const fest = window.__uhr();
    performance.now = an ? () => fest : window.__uhr;
  }, an);
  await starte(seite, { spiel: "aufbauen", thema: "huefte", arten: ["knochen", "muskeln"] });
  await sag(seite, "Femur");
  await halte(true);
  await sag(seite, "Gluteus maximus");
  assert.deepEqual((await bau(seite)).ids, ["gluteus-maximus-r"]);
  await sag(seite, "Piriformis");
  assert.deepEqual((await bau(seite)).ids, ["piriformis-r"]);
  assert.ok((await zuSehen(seite)).includes("M. gluteus maximus"), "der erste sitzt schon");
  const ort = await seite.locator("#buehne canvas").first().boundingBox();
  await seite.touchscreen.tap(ort.x + 40, ort.y + ort.height / 3);
  await seite.waitForFunction(() => !window.__atlas.viewer.bauLaeuft());
  assert.ok((await zuSehen(seite)).includes("M. piriformis"));
  await sag(seite, "Gluteus medius");
  assert.ok(await bau(seite));
  await seite.evaluate(() => window.__atlas.puzzle.beende());
  assert.equal(await bau(seite), null);
  await halte(false);
  await aufgeraeumt(seite);
  sauber(g);
});

test("Faseraufbau: Was davorliegt, tritt zurück und kommt wieder; wer selbst dreht, behält seinen Blick", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, bewegt);
  const { seite } = g;
  const deckkraft = (soll) => seite.waitForFunction((soll) => { const w = window.__atlas.viewer.objekte.get("gluteus-medius-r").material.opacity; return soll ? w === 1 : w < 0.2; }, soll, { timeout: 20_000 });
  await starte(seite, { spiel: "aufbauen", thema: "huefte", arten: ["knochen", "muskeln"] });
  for (const name of ["Femur", "Os coxae", "Gluteus medius"]) {
    await sag(seite, name);
    await seite.evaluate(() => window.__atlas.viewer.beendeBau());
  }
  await deckkraft(1);
  await sag(seite, "Gluteus minimus"); // liegt unter dem medius
  await deckkraft(0);
  await seite.waitForFunction(() => !window.__atlas.viewer.bauLaeuft(), null, { timeout: 20_000 });
  await deckkraft(1);
  await seite.waitForTimeout(900);
  await sag(seite, "Piriformis");
  await seite.waitForFunction(() => !window.__atlas.viewer.bauLaeuft(), null, { timeout: 20_000 });
  await seite.evaluate(() => { const { viewer } = window.__atlas; viewer.steuerung.dispatchEvent({ type: "start" }); viewer.kamera.position.x += 0.4; });
  const selbst = await lage(seite);
  await seite.waitForTimeout(1600);
  const danach = await lage(seite);
  assert.ok(Math.abs(danach.weit - selbst.weit) < 0.1 * selbst.weit, JSON.stringify({ selbst, danach }));
  await aufgeraeumt(seite);
  sauber(g);
});

test("Faseraufbau: Weibliche Form mittendrin, letzter Name und Abbauen", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, bewegt);
  const { seite } = g;
  await starte(seite, { spiel: "aufbauen", thema: "huefte", arten: ["muskeln"] });
  await sag(seite, "Gluteus maximus");
  assert.ok(await bau(seite));
  await seite.evaluate(() => window.__atlas.weiblich.setze(true));
  await seite.waitForFunction(() => !window.__atlas.viewer.bauLaeuft(), null, { timeout: 20_000 });
  assert.ok((await zuSehen(seite)).includes("M. gluteus maximus"));
  await sag(seite, "Gluteus medius");
  assert.ok(await bau(seite), "auch in der weiblichen Form");
  await seite.waitForFunction(() => !window.__atlas.viewer.bauLaeuft(), null, { timeout: 20_000 });
  await aufgeraeumt(seite);
  await seite.evaluate(() => window.__atlas.puzzle.beende());
  await starte(seite, { spiel: "abbauen", thema: "huefte", arten: ["muskeln"] });
  await sag(seite, "Gluteus maximus");
  assert.equal(await bau(seite), null, "Abbauen blendet nur aus");
  sauber(g);
});

for (const [geraet, breite, hoehe, px] of [["iPhone SE", 375, 667, 300], ["iPhone 15", 393, 852, 336], ["iPhone quer", 852, 393, 200], ["iPad quer", 1180, 820, 0], ["iPad hoch", 820, 1180, 0]]) {
  test(`Karte und Modell passen nebeneinander: ${geraet}${px ? ", auch mit Tastatur" : ""}`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    const pruefe = async (was, unten = hoehe) => {
      const m = await seite.evaluate(() => {
        const r = (e) => { const b = e.getBoundingClientRect(); return { oben: b.top, unten: b.bottom, links: b.left, rechts: b.right, hoehe: b.height }; };
        const k = document.getElementById("karte");
        return { karte: r(k), knoepfe: [...k.querySelectorAll(".tast-aktionen button, .puzzle-eingabe button, .puzzle-eingabe input, .schliessen")].filter((b) => !b.hidden).map((b) => ({ ...r(b), text: b.textContent, breit: !b.classList.contains("schliessen") && b.scrollWidth > b.clientWidth + 1 })), quer: k.scrollWidth > k.clientWidth + 1 };
      });
      assert.ok(m.karte.oben >= 0 && m.karte.unten <= unten + 1, `${was}: ${JSON.stringify(m.karte)}`);
      assert.equal(m.quer, false, was);
      for (const b of m.knoepfe) assert.ok(b.hoehe >= 43.5 && b.oben >= m.karte.oben && b.unten <= m.karte.unten + 1 && b.rechts <= m.karte.rechts && !b.breit, `${was}: ${JSON.stringify(b)}`);
      return m.karte;
    };
    await seite.evaluate(() => window.__atlas.puzzle.oeffne());
    await pruefe("Wahl");
    await starte(seite, { spiel: "abbauen", thema: "huefte", arten: ["knochen", "muskeln"] });
    await seite.waitForTimeout(300);
    const frei = async (karte) => {
      const k = await kasten(seite);
      assert.ok(k && k.oben > 0 && k.links >= 4, JSON.stringify(k));
      const daneben = karte.links >= k.rechts - 6 || karte.oben >= k.unten - 6;
      assert.ok(daneben, `Modell unter der Karte: ${JSON.stringify({ k, karte })}`);
    };
    await frei(await pruefe("Spiel"));
    await knopf(seite, "Tipp").click();
    await pruefe("Tipp");
    if (px) {
      await seite.locator("#puzzle-feld").focus();
      await tastatur(seite, px);
      await seite.waitForTimeout(500);
      await frei(await pruefe("mit Tastatur", hoehe - px));
      if (process.env.BILD) await seite.screenshot({ path: `${process.env.BILD}/puzzle-tast-${breite}.png` });
      await tastatur(seite, 0);
    }
    sauber(g);
  });
}
