// Teilfragen einzeln merken (Entwurf 2026-12-27-teilfragen-design.md): Falsch war nur ein Teil, dann kommt nur er wieder.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";
import { tagVon } from "../app/js/leitner.js";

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

const FEST = new Date(2026, 11, 14, 12, 0).getTime();
const HEUTE = tagVon(FEST);
const SUPINATOR = "muskel:M. supinator";
const offenI = { fach: 1, faellig: HEUTE, z: FEST - 86_400_000, offen: ["I"] };

async function oeffne(t, { antwortart = "frei", karten, breite = 393, hoehe = 852 } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite,
    hoehe,
    antwortart,
    kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) =>
      s.addInitScript(({ dokument, jetzt }) => {
        Date.now = () => jetzt;
        let stand = dokument;
        const db = { doc: () => ({ get: async () => ({ exists: stand !== undefined, data: () => stand }), set: async (o) => (stand = window.__stand = structuredClone(o)) }) };
        window.claude = { use: async (name) => (name === "db" ? db : name === "user" ? { id: async () => "u1" } : null) };
      }, { dokument: karten && { version: 1, geschafft: [], karten }, jetzt: FEST }),
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
async function runde(seite, schluessel) {
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#quiz-an").check();
  await seite.evaluate((k) => window.__atlas.quiz.starteRunde({ schluessel: k }), schluessel);
  await seite.locator("#karte[data-quiz]").waitFor();
}
const karte = (seite) => seite.locator("#karte");
const knopf = (seite, name) => karte(seite).getByRole("button", { name, exact: true });
const felder = (seite) => karte(seite).locator(".quiz-feld input").evaluateAll((l) => l.map((e) => e.id.replace("quiz-feld-", "")));
const gespeichert = (seite, key) => seite.evaluate((k) => window.__atlas.fortschritt?.karte(k) ?? window.__stand?.karten?.[k], key);
const weiter = async (seite) => {
  await seite.waitForTimeout(400); // die Sperre gegen Doppeltipps
  await knopf(seite, "Weiter").click();
};

test("Freitext: Nur die Innervation war falsch, dann wird nur sie noch einmal gefragt; danach ist nichts mehr offen", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await runde(seite, [SUPINATOR]);
  assert.deepEqual(await felder(seite), ["name", "U", "A", "I"]);
  await seite.locator("#quiz-feld-name").fill("M. supinator");
  for (const [feld, text] of [["U", "Ulna"], ["A", "Radius"], ["I", "N. ulnaris"]]) {
    await karte(seite).locator(`.quiz-schritt[data-feld="${feld}"]`).click();
    await seite.locator(`#quiz-feld-${feld}`).fill(text);
  }
  await knopf(seite, "Auflösen").click();
  for (const feld of ["U", "A"]) await karte(seite).locator(`[data-feld="${feld}"]`).getByRole("button", { name: "✓ richtig" }).click();
  assert.equal(await karte(seite).locator('[data-feld="I"]').getAttribute("data-richtig"), "nein");
  await weiter(seite);

  await seite.locator('#karte[data-quiz="frage"]').waitFor();
  assert.deepEqual(await felder(seite), ["I"]);
  assert.equal(await karte(seite).locator("h2").textContent(), "M. supinator");
  assert.deepEqual((await gespeichert(seite, SUPINATOR)).offen, ["I"]);
  await seite.locator("#quiz-feld-I").fill("N. radialis");
  await seite.keyboard.press("Enter");
  assert.equal(await karte(seite).locator(".quiz-gesamt").textContent(), "Richtig");
  await weiter(seite);

  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  const stand = await gespeichert(seite, SUPINATOR);
  assert.equal("offen" in stand, false);
  assert.equal(stand.fach, 2);
  assert.deepEqual(konsolenfehler, []);
});

test("Freitext: Ist nur die Funktion offen, wird sie gefragt und selbst bewertet; danach steigt die Karte", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { karten: { [SUPINATOR]: { ...offenI, offen: ["Funktion"] } } });
  await runde(seite, [SUPINATOR]);
  assert.deepEqual(await felder(seite), ["Funktion"]);
  assert.equal(await karte(seite).locator("h2").textContent(), "M. supinator");
  await seite.locator("#quiz-feld-Funktion").fill("Supination");
  await seite.keyboard.press("Enter");
  assert.match(await karte(seite).locator('[data-feld="Funktion"] .quiz-loesung').textContent(), /Supination/);
  await karte(seite).locator('[data-feld="Funktion"]').getByRole("button", { name: "✓ richtig" }).click();
  await weiter(seite);
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  const stand = await gespeichert(seite, SUPINATOR);
  assert.equal("offen" in stand, false);
  assert.equal(stand.fach, 2);
  assert.deepEqual(konsolenfehler, []);
});

test("Zeigen: Ist nur ein Teil offen, steht der Name da und nur er wird gefragt; das Ende nennt ihn", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { antwortart: "zeigen", karten: { [SUPINATOR]: offenI } });
  await runde(seite, [SUPINATOR]);
  const falsch = async () => {
    assert.equal(await karte(seite).locator("h2").textContent(), "Innervation?");
    assert.equal(await karte(seite).locator(".untertitel").textContent(), "M. supinator");
    assert.equal(await karte(seite).locator(".quiz-schritt").count(), 0);
    const chips = karte(seite).locator(".antwort-chip");
    const texte = await chips.allTextContents();
    await chips.nth(texte.findIndex((x) => !/radialis/.test(x))).click();
    await karte(seite).locator(".antwort-weiter").click();
    await seite.locator('#karte[data-quiz="wertung"]').waitFor();
    assert.deepEqual(await karte(seite).locator(".quiz-ergebnis").evaluateAll((l) => l.map((e) => e.dataset.feld)), ["I"]);
    await weiter(seite);
  };
  await falsch();
  await karte(seite).locator(".antwort-chip").first().waitFor();
  await falsch();
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  assert.deepEqual(await karte(seite).locator(".quiz-fehler button").allTextContents(), ["M. supinator: Innervation"]);
  assert.deepEqual(konsolenfehler, []);
});

test("Quiz und Üben: „Innervation, bei 3 Muskeln offen“ fragt nur sie, auch wo noch mehr offen ist", { timeout: 60_000 }, async (t) => {
  const karten = { [SUPINATOR]: { ...offenI, offen: ["U", "I"] }, "muskel:M. sartorius": offenI, "muskel:M. brachialis": offenI };
  const { seite, konsolenfehler } = await oeffne(t, { antwortart: "chips", karten });
  await seite.evaluate(() => window.__atlas.heute.oeffne());
  const zeile = seite.locator("#heute .luecke");
  assert.match(await zeile.textContent(), /^Innervation\s*Bei 3 Muskeln offen$/);
  await zeile.scrollIntoViewIfNeeded();
  await zeile.click();
  for (let i = 0; i < 3; i++) {
    await karte(seite).locator(".antwort-chip").first().waitFor();
    assert.equal(await karte(seite).locator("h2").textContent(), "Innervation?");
    const name = await karte(seite).locator(".untertitel").textContent();
    const nerv = { "M. supinator": /radialis.*C5–C6/, "M. sartorius": /femoralis \(L2–L3\)/, "M. brachialis": /musculocutaneus \(C5–C6, ggf/ }[name];
    const chips = karte(seite).locator(".antwort-chip");
    await chips.nth((await chips.allTextContents()).findIndex((x) => nerv.test(x))).click();
    // Bei gekürzten Chips steht erst der ganze Text der Karte da, mit „Auflösung“
    await karte(seite).locator('.antwort-weiter, .quiz-gesamt').first().waitFor();
    if (await karte(seite).locator(".antwort-weiter").count()) await karte(seite).locator(".antwort-weiter").click();
    await seite.locator('#karte[data-quiz="wertung"]').waitFor();
    await weiter(seite);
  }
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  assert.deepEqual((await gespeichert(seite, SUPINATOR)).offen, ["U"], "der Ursprung wurde nicht gefragt und bleibt offen");
  assert.equal((await gespeichert(seite, SUPINATOR)).fach, 1, "solange etwas offen ist, steigt die Karte nicht");
  assert.equal((await gespeichert(seite, "muskel:M. sartorius")).fach, 2);
  assert.deepEqual(konsolenfehler, []);
});

test("Mündliche Prüfung: Was dort fehlte, steht danach als offener Teil an der Karte", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.pruefung.oeffne({ fokus: "scapula-r" }));
  await seite.getByRole("button", { name: "Prüfung starten" }).click();
  await seite.waitForFunction(() => window.__atlas.pruefung.aktuell());
  // Alles „Weiß ich nicht“, bis das erste Muskelthema durch ist, dann beenden
  let muskel = null;
  for (let i = 0; i < 60; i++) {
    const a = await seite.evaluate(() => {
      const x = window.__atlas.pruefung.aktuell();
      return x && { typ: x.struktur.typ, key: x.key, art: x.schritt.art, zugabe: Boolean(x.zugabe) };
    });
    if (!a || a.zugabe || (muskel && a.key !== muskel)) break;
    if (a.typ === "muskel" && ["uai", "frei"].includes(a.art)) muskel = a.key;
    // „Verlauf“ und „Vergleich“ beurteilt man selbst: aufdecken, dann das schwächste Urteil
    if (["verlauf", "vergleich"].includes(a.art)) {
      await seite.locator("#pruefung-aufdecken").click();
      await seite.locator('.pruef-urteil[data-urteil="fehlt"]').click();
      continue;
    }
    await seite.locator("#pruefung-weiss-nicht").click();
    if (a.art !== "erzaehlen") await seite.locator("#pruefung-weiter").click();
  }
  assert.ok(muskel, "ein Muskel kam dran");
  await seite.locator("#pruefung-beenden").click();
  await seite.locator(".pruef-uebersicht").waitFor();
  const { offen, fach } = await gespeichert(seite, muskel);
  assert.equal(fach, 1);
  assert.deepEqual(["U", "A", "I"].filter((f) => !offen.includes(f)), []);
  assert.deepEqual(konsolenfehler, []);
});

// ---------- Kurzer Einstieg und Abbrechen (Bedienbericht 31.12.) ----------

const chip = async (seite, muster, richtig = true) => {
  const chips = karte(seite).locator(".antwort-chip");
  await chips.first().waitFor();
  const texte = await chips.allTextContents();
  const stelle = texte.findIndex((x) => muster.test(x) === richtig);
  assert.ok(stelle >= 0, `kein passender Chip: ${texte.join(" | ")}`); // nth(-1) träfe sonst still den letzten
  await chips.nth(stelle).click();
};
const balken = (seite) => seite.locator("#quiz-balken").evaluate((b) => Number(b.style.getPropertyValue("--anteil")));
const beende = (seite) => seite.locator("#quiz-ende").click();

test("Mittendrin beendet: Beantwortetes zählt, die Karte bleibt fällig und fragt nur den Rest", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { antwortart: "chips", karten: {} });
  await runde(seite, [SUPINATOR]);
  assert.equal(await balken(seite), 0);
  await chip(seite, /supinator/);
  const einTeil = await balken(seite);
  assert.ok(einTeil > 0 && einTeil < 0.5, `schon eine Teilantwort rückt den Balken vor: ${einTeil}`);
  await karte(seite).locator(".antwort-weiter").click();
  await chip(seite, /./); // Ursprung: die erste Antwort, richtig oder falsch
  await beende(seite);
  const k = await gespeichert(seite, SUPINATOR);
  assert.equal(k.faellig, HEUTE);
  assert.equal(k.fach, 1);
  assert.ok(!k.offen.includes("name"), "der Name saß");
  assert.deepEqual(k.offen.filter((x) => x !== "U"), ["A", "I", "Funktion"], "nicht Gefragtes bleibt offen");
  await seite.waitForFunction(() => window.__stand);
  assert.deepEqual(await seite.evaluate(() => window.__stand.geschafft), [], "nicht als geschafft gezählt");
  assert.deepEqual(konsolenfehler, []);
});

test("In der Auflösung beendet: die Antwort zählt wie mit „Weiter“, genau einmal", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { antwortart: "chips", karten: { [SUPINATOR]: { ...offenI, fach: 3 } } });
  await runde(seite, [SUPINATOR]);
  await chip(seite, /radialis/);
  await karte(seite).locator(".antwort-weiter").click();
  await seite.locator('#karte[data-quiz="wertung"]').waitFor();
  await beende(seite);
  const k = await gespeichert(seite, SUPINATOR);
  assert.deepEqual([k.fach, k.offen], [4, undefined]);
  await seite.waitForFunction(() => window.__stand);
  assert.deepEqual(await seite.evaluate(() => Object.values(JSON.parse(JSON.stringify(window.__stand)).heute.log).map((x) => x.a)), [1]);
  assert.deepEqual(konsolenfehler, []);
});

test("Vor der ersten Antwort beendet: nichts wird gemerkt", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t, { antwortart: "chips", karten: {} });
  await runde(seite, [SUPINATOR]);
  await karte(seite).locator(".antwort-chip").first().waitFor();
  await beende(seite);
  assert.equal(await gespeichert(seite, SUPINATOR) ?? null, null);
});

test("Kurzer Einstieg: je Karte eine Antwort, Lücken zuerst; der Rest bleibt fällig", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { antwortart: "chips", karten: { [SUPINATOR]: { ...offenI, offen: ["I", "Funktion"] } } });
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#quiz-an").check();
  await seite.evaluate((k) => window.__atlas.quiz.starteRunde({ schluessel: k, groesse: 3, einTeil: true }), [SUPINATOR, "muskel:M. sartorius"]);
  // zuerst das Fällige: nur seine erste Lücke
  assert.equal(await karte(seite).locator(".quiz-schritt").count(), 0, "keine weiteren Schritte");
  await chip(seite, /radialis/);
  await karte(seite).locator(".antwort-weiter").click();
  await weiter(seite);
  let k = await gespeichert(seite, SUPINATOR);
  assert.deepEqual([k.fach, k.faellig, k.offen], [1, HEUTE, ["Funktion"]]);
  // dann das Neue: nur der Name
  await chip(seite, /sartorius/);
  assert.equal(await karte(seite).locator(".quiz-schritt").count(), 0);
  await karte(seite).locator(".antwort-weiter").click();
  await weiter(seite);
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  await karte(seite).getByText("Beim ersten Versuch richtig: 2 von 2").waitFor();
  k = await gespeichert(seite, "muskel:M. sartorius");
  assert.deepEqual([k.fach, k.faellig, k.offen], [1, HEUTE, ["U", "A", "I", "Funktion"]]);
  assert.deepEqual(konsolenfehler, []);
});

// ---------- Kleine Handys: Auflösung und „Tippe auf …“ ----------

for (const [breite, hoehe] of [[375, 667], [852, 393]]) {
  test(`Auflösung: Falsches steht oben und ganz da, „Weiter“ daneben (${breite}×${hoehe})`, { timeout: 90_000 }, async (t) => {
    const { seite } = await oeffne(t, { antwortart: "chips", karten: {}, breite, hoehe });
    await runde(seite, ["muskel:M. rectus femoris"]);
    await chip(seite, /rectus femoris/); // nur der Name stimmt
    for (let i = 0; i < 4; i++) {
      await karte(seite).locator(".antwort-weiter").click();
      const falsch = await seite.evaluate(() => {
        const k = [...document.querySelectorAll("#karte .antwort-chip")];
        return k.length ? "chips" : "selbst";
      });
      if (falsch === "selbst") await knopf(seite, "Weiß ich nicht").or(knopf(seite, "Nicht gewusst")).first().click();
      else await chip(seite, [/SIAI/, /patellae/, /femoralis/, /^Knie: Extension$/][i], false);
    }
    await karte(seite).locator(".antwort-weiter").click();
    await seite.locator('#karte[data-quiz="wertung"]').waitFor();
    await seite.waitForTimeout(300);
    const lage = await karte(seite).evaluate((k) => {
      const rolle = k.querySelector(".quiz-rolle").getBoundingClientRect();
      const zeilen = [...k.querySelectorAll(".quiz-ergebnis")];
      return {
        richtig: zeilen.map((z) => z.dataset.richtig),
        ersteGanz: zeilen[0].getBoundingClientRect().bottom <= rolle.bottom + 1,
        mehr: k.querySelector(".quiz-rolle").hasAttribute("data-mehr"),
        weiter: k.querySelector(".quiz-fuss .haupt").getBoundingClientRect().bottom <= k.getBoundingClientRect().bottom,
      };
    });
    assert.equal(lage.richtig.at(-1), "ja", "was saß, steht unten");
    assert.ok(lage.richtig.slice(0, -1).every((r) => r === "nein"), JSON.stringify(lage.richtig));
    assert.deepEqual([lage.ersteGanz, lage.mehr, lage.weiter], [true, true, true]);
  });
}

test("„Tippe auf …“ mit langem Namen: Aufgabe und Knöpfe stehen auf dem iPhone SE ganz im Blatt", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t, { antwortart: "zeigen", karten: {}, breite: 375, hoehe: 667 });
  for (const name of ["M. coccygeus", "M. levator labii superioris alaeque nasi"]) {
    await runde(seite, [`muskel:${name}`]);
    await karte(seite).locator("h2", { hasText: `Tippe auf: ${name}` }).waitFor();
    const m = await karte(seite).evaluate((k) => ({ innen: k.scrollHeight, blatt: k.clientHeight }));
    assert.ok(m.innen <= m.blatt + 1, `${name}: ${JSON.stringify(m)}`);
    await beende(seite);
  }
});
