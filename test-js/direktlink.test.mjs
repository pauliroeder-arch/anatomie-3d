import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WEBSEITE, direktlink, erstelleLinkEingang, idAusHash, teiler } from "../app/js/direktlink.js";

test("idAusHash: nur #s=<id> mit Kleinbuchstaben, Ziffern und Bindestrich", () => {
  assert.equal(idAusHash("#s=femur-r"), "femur-r");
  assert.equal(idAusHash("#x=1&s=femur-r"), "femur-r");
  for (const h of ["", "#", "#s=", "#s", "#femur-r", "#tour-x", "#s=<img src=x>", "#s=%3Cimg%3E", "#s=Femur", "#s=a__b", "#s=%", "#s=../x", `#s=${"a".repeat(81)}`, null, undefined]) {
    assert.equal(idAusHash(h), null, String(h));
  }
});

test("idAusHash: jede ID der Inhalte passt durch einen Link und zurück", () => {
  const { strukturen } = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  const falsch = strukturen.filter((s) => idAusHash(new URL(direktlink(s.id, WEBSEITE)).hash) !== s.id);
  assert.deepEqual(falsch, []);
});

const fenster = (adresse, extra = {}) => {
  const f = { location: new URL(adresse), ...extra };
  f.self = f;
  f.top ??= f;
  return f;
};
test("direktlink: eigene Adresse auf der Webseite, sonst immer die Webseite", async () => {
  const { eigeneSeite } = await import("../app/js/direktlink.js");
  assert.equal(direktlink("femur-r", eigeneSeite(fenster("https://pauliroeder-arch.github.io/lernatlas/index.html?a=1#s=x"))), `${WEBSEITE}#s=femur-r`);
  assert.equal(eigeneSeite(fenster("https://schule.example/atlas/")), "https://schule.example/atlas/");
  assert.equal(eigeneSeite(fenster("https://claude.ai/x", { claude: {} })), WEBSEITE, "Artifact mit Claude-Fähigkeiten");
  assert.equal(eigeneSeite(fenster("https://frame.example/x", { top: {} })), WEBSEITE, "eingebettet");
  assert.equal(eigeneSeite(fenster("https://frame.example/x"), { einzeldatei: true }), WEBSEITE, "Einzeldatei");
  assert.equal(eigeneSeite(fenster("file:///tmp/index.html")), WEBSEITE);
});

/** Kleines Fenster mit Verlauf, wie ihn der Link-Eingang braucht. */
function mitVerlauf(adresse, state = null) {
  const hoerer = {};
  const f = fenster(adresse);
  f.addEventListener = (art, h) => (hoerer[art] = h);
  f.history = {
    state,
    replaceState(neu, _, ziel) {
      this.state = neu;
      if (ziel) f.location = new URL(ziel, f.location);
    },
  };
  f.wechsle = (hash) => {
    f.location = new URL(hash, f.location);
    f.history.state = null;
    hoerer.hashchange();
  };
  f.sende = (art) => hoerer[art]?.();
  return f;
}

test("Link-Eingang: merkt die ID, räumt die Adresse auf, öffnet genau einmal", () => {
  const f = mitVerlauf("https://x.example/lernatlas/?a=1#s=femur-r");
  const e = erstelleLinkEingang({ fenster: f });
  assert.equal(f.location.href, "https://x.example/lernatlas/?a=1");
  assert.equal(e.wartet(), true);
  const offen = [];
  e.oeffne((id) => offen.push(id));
  assert.deepEqual(offen, ["femur-r"]);
  assert.equal(e.wartet(), false);
  assert.equal(f.history.state?.lernatlasLink, undefined, "Neuladen öffnet sie nicht noch einmal");
});

test("Link-Eingang: Neuladen vor dem Öffnen verliert den Link nicht; andere Einträge im Zustand bleiben", () => {
  const f = mitVerlauf("https://x.example/", { lernatlasLink: "femur-r", lernatlasTiefe: 0 });
  const offen = [];
  erstelleLinkEingang({ fenster: f }).oeffne((id) => offen.push(id));
  assert.deepEqual(offen, ["femur-r"]);
  assert.deepEqual(f.history.state, { lernatlasTiefe: 0 });
});

test("Link-Eingang: neuer Link im offenen Fenster öffnet; fremde Hashes bleiben unberührt", () => {
  const f = mitVerlauf("https://x.example/");
  const offen = [];
  erstelleLinkEingang({ fenster: f }).oeffne((id) => offen.push(id));
  f.wechsle("#s=tibia-r");
  assert.deepEqual(offen, ["tibia-r"]);
  assert.equal(f.location.href, "https://x.example/");
  f.wechsle("#anderes");
  assert.deepEqual(offen, ["tibia-r"]);
  assert.equal(f.location.hash, "#anderes");
});

test("Link-Eingang: Ein verworfener oder erledigter Link kommt beim Neuladen nicht wieder, auch wenn etwas darüber lag", () => {
  for (const ende of ["verwirf", "oeffne"]) {
    const f = mitVerlauf("https://x.example/#s=femur-r");
    const e = erstelleLinkEingang({ fenster: f });
    const unten = f.history.state;
    f.history.state = { lernatlasTiefe: 1 }; // während des Ladens ging eine Karte oder „Heute“ auf
    e[ende](() => {});
    assert.deepEqual(f.history.state, { lernatlasTiefe: 1 });
    f.history.state = unten; // Zurück
    f.sende("popstate");
    assert.equal(erstelleLinkEingang({ fenster: f }).wartet(), false, ende);
  }
  // Ein noch wartender Link bleibt gemerkt.
  const f = mitVerlauf("https://x.example/#s=femur-r");
  erstelleLinkEingang({ fenster: f });
  f.sende("popstate");
  assert.equal(erstelleLinkEingang({ fenster: f }).wartet(), true);
});

test("Link-Eingang: ohne nutzbaren Verlauf geht es trotzdem", () => {
  const f = mitVerlauf("https://x.example/#s=femur-r");
  f.history.replaceState = () => {
    throw new Error("gesperrt");
  };
  const offen = [];
  erstelleLinkEingang({ fenster: f }).oeffne((id) => offen.push(id));
  assert.deepEqual(offen, ["femur-r"]);
});

test("teiler: nur mit System-Teilen auf Touch-Geräten; Abbruch ist kein Fehler", async () => {
  const f = (share, grob = true) => ({ navigator: { share }, matchMedia: () => ({ matches: grob }) });
  assert.equal(teiler(f(undefined)), null);
  assert.equal(teiler(f(async () => {}, false)), null, "Maus: Link kopieren");
  const geteilt = [];
  assert.equal(await teiler(f(async (d) => geteilt.push(d)))({ titel: "Femur", adresse: "https://x/#s=femur-r" }), true);
  assert.deepEqual(geteilt, [{ title: "Femur", url: "https://x/#s=femur-r" }]);
  const wirft = (name) => async () => {
    throw Object.assign(new Error(name), { name });
  };
  assert.equal(await teiler(f(wirft("AbortError")))({}), true, "abgebrochen: nichts weiter tun");
  assert.equal(await teiler(f(wirft("NotAllowedError")))({}), false, "gesperrt: dann kopieren");
});
