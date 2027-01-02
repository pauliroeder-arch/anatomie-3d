// Schalter „Männlich | Weiblich“ für das ganze Modell. Es gibt kein zweites Skelett: Dasselbe Modell wird an weibliche Maße
// angepasst (koerperform.js), dazu kommen Beckenorgane und Brustdrüse aus dem Human Reference Atlas; was nur der Mann hat, geht
// weg. IDs, Quiz und Fortschritt bleiben dieselben. Entwurf: docs/superpowers/specs/2026-12-25-koerperform-design.md
import { ECKEN, erstelleZusatzebene, ladeZusatz } from "./gefaesse.js";
import { karteModell } from "./karte.js";
import { hautUeber, hautpunkt, liesFeld } from "./koerperform.js";

export const FARBEN = {
  uterus: 0xc9606f, cervix: 0xe08a93, ovar: 0xf0dcb4, tube: 0xe39a8f, blase: 0xd9b45f, vagina: 0xd97f86,
  mamma: 0xe9c79f, druese: 0xe0868f, gang: 0xf3e3cf, papille: 0xb8705f,
};
/** Gibt es nur im männlichen Modell. Die Harnblase kommt bei der Frau aus derselben Vorlage wie der Uterus, sonst lägen sie ineinander. */
export const NUR_MANN = ["prostata", "glandula-vesiculosa-r", "glandula-vesiculosa-l"];
const BLASE = { mann: "vesica-urinaria", frau: "weiblich-vesica-urinaria" };
const BRUST = new Set(["mamma", "druese", "gang", "papille"]);
const DURCHSCHEIN = 0.55; // Organe durch den Knochen hindurch, das gewählte Teil kräftiger
const FETTGEWEBE = 0.4; // der Brustkörper ist durchscheinend, darin liegen Drüsenlappen und Milchgänge
const SPEICHER = "atlas-koerper";
const HINWEIS = "Weiblicher Körper: dasselbe Modell, an gemessene Unterschiede angepasst. Mehr dazu unter Info.";
const HINWEIS_MS = 6000;

export const ladeWeiblich = (dokument, holen) => ladeZusatz("weiblich", dokument, holen);

export function weiblichKarte(teil, nachId) {
  return { ...karteModell(teil, nachId), artwort: BRUST.has(teil.art) ? "Weibliche Brust" : "Weibliches Organ" };
}

/** Merkt sich den Körper auf diesem Gerät; ohne Speicher gilt er für die Sitzung. */
export function koerperSpeicher(speicher) {
  const lager = () => {
    try {
      return speicher ?? globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  };
  return {
    lies: () => {
      try {
        return lager()?.getItem(SPEICHER) === "weiblich";
      } catch {
        return false;
      }
    },
    schreibe: (weiblich) => {
      try {
        lager()?.setItem(SPEICHER, weiblich ? "weiblich" : "maennlich");
      } catch {
        /* dann gilt es nur jetzt */
      }
    },
  };
}

const WEICHT = ":is(#heute, #pruefung, #vergleich, #faelle, #tour, #quizleiste, #vorschlaege):not([hidden])"; // solange eins davon offen ist, ist der Schalter weg
const STIL = `
.karte[data-typ="weiblich"], .bei-der-frau { --ton: #f0a3ad; }
.eintrag[data-typ="weiblich"]::before { background: #f0a3ad; }
.vorschlaege .ebene[data-ebene="weiblich"] { color: #f0a3ad; }
.bei-der-frau { margin: var(--a4) 0 var(--a1); padding: var(--a2) var(--a4) var(--a3); border: 1px solid color-mix(in srgb, var(--ton) 45%, transparent); border-radius: 16px; }
.bei-der-frau h3 { margin: 0 0 var(--a1); color: color-mix(in srgb, var(--ton) 60%, #fff); font: 600 var(--s-text)/1.3 var(--ui); }
.bei-der-frau ul { margin-bottom: var(--a2); }
.bei-der-frau p { margin: 0; font-size: var(--s-klein); color: var(--leise); }
.bei-der-frau a { color: var(--an); }
.koerper-wahl[hidden] { display: none; }
.koerper-wahl {
  position: absolute; z-index: 4; right: var(--saum); top: calc(var(--sicher-oben) + var(--kopf-h) + 8px); display: flex; flex-direction: column; gap: 2px; padding: 2px; border-radius: 999px;
}
.koerper-wahl button { display: grid; place-items: center; width: 44px; height: 44px; min-height: 0; padding: 0; color: var(--leise); background: transparent; border-color: transparent; border-radius: 50%; }
.koerper-wahl button[aria-checked="true"] { color: var(--an); background: var(--an-grund); }
.koerper-wahl[aria-busy="true"] button { opacity: .55; }
.koerper-wahl svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
@media (max-width: 899.98px) and (orientation: portrait) { body:has(:is(#isoliert, #region-chip):not([hidden])) .koerper-wahl { top: calc(var(--sicher-oben) + var(--kopf-h) + 68px); } } /* unter den Chips „Isoliert“ und „Region“, die bis zum Rand reichen */
body.tastatur .koerper-wahl, body:has(${WEICHT}) .koerper-wahl { display: none; }
@media (max-width: 899.98px) and (orientation: portrait) { body:not(.tastatur):not(:has(${WEICHT})) .hinweis { left: var(--saum); right: 64px; width: auto; max-width: none; transform: none; } } /* neben dem Schalter, nicht darauf */
@media (min-width: 900px) and (min-height: 501px) { .koerper-wahl { right: var(--rand); top: var(--rand); } }
@media (orientation: portrait) and (max-height: 640px) { body:has(#karte:not([hidden])) .koerper-wahl { display: none; } } /* niedrig: dort liegt die Karte */
@media (orientation: portrait) and (max-height: 700px) { body:has(#karte:not([hidden])):has(:is(#isoliert, #region-chip, #weg-chip):not([hidden])) .koerper-wahl { display: none; } } /* unter einem Chip reicht der Platz nicht mehr */
@media (max-width: 899.98px) and (orientation: portrait) { body:has(.ansatz-leiste) .koerper-wahl { display: none; } } /* „Am Knochen“: dort liegt die Legende */
@media (orientation: portrait) and (max-height: 640px) { body:has(#weg-chip:not([hidden])):has(:is(#isoliert, #region-chip, #zurueck-chip):not([hidden])) .koerper-wahl { display: none; } }
@media (max-width: 429.98px) and (orientation: portrait) { /* schmal: unter „N ausgeblendet“, das hier die ganze Breite braucht */
  body:has(#weg-chip:not([hidden])) .koerper-wahl { top: calc(var(--sicher-oben) + var(--kopf-h) + 68px); }
  body:has(#weg-chip:not([hidden])):has(:is(#isoliert, #region-chip, #zurueck-chip):not([hidden])) .koerper-wahl { top: calc(var(--sicher-oben) + var(--kopf-h) + 128px); }
  body:has(#weg-chip:not([hidden])):has(:is(#isoliert, #region-chip):not([hidden])):has(#zurueck-chip:not([hidden])) .koerper-wahl { top: calc(var(--sicher-oben) + var(--kopf-h) + 188px); }
}
@media (orientation: landscape) and (max-height: 500px) { .koerper-wahl { left: calc(var(--kasten-l) + var(--saum)); right: auto; top: auto; bottom: var(--saum); } body:has(#gesten:not([hidden])):not(:has(#karte:not([hidden]))) .koerper-wahl { visibility: hidden; } }`;

const ZEICHEN = {
  maennlich: '<circle cx="10" cy="14" r="5.600"/><path d="M14.200 9.800 20 4M15 4h5v5"/>',
  weiblich: '<circle cx="12" cy="8.600" r="5.600"/><path d="M12 14.200V21M8.800 17.800h6.400"/>',
};

/** `ladeModell()` → Organe und Brust (GLB), `ladeFeld()` → Verschiebungsfeld, `punkte()` → Listen von Einträgen mit `anker` und
 *  `haut` (feste Punkte am Körper, sie wandern mit), `nachWechsel()`: Karte und Marker neu. */
export function erstelleWeiblich({ ladeFeld, punkte, nachWechsel, speicher = koerperSpeicher(), ...umgebung }) {
  const { atlas, ui } = umgebung;
  const dokument = umgebung.dokument ?? document;
  dokument.head.append(Object.assign(dokument.createElement("style"), { textContent: STIL }));
  let gewollt = false; // zuletzt verlangt; `an` folgt, sobald alles geladen ist
  let an = false;
  let feld = null;
  let ladung = null;
  let filmBlase = false; // ein Film zeigt gerade die weibliche Harnblase
  let gezeigt = false; // der Hinweis, was dieser Körper ist: einmal je Sitzung
  const urform = new WeakMap(); // Eintrag → { anker, haut } wie geladen

  const ebene = erstelleZusatzebene(
    {
      name: "weiblich",
      titel: "Weiblicher Körper",
      ladetext: "Weiblicher Körper wird geladen …",
      fehltext: "Der weibliche Körper konnte nicht geladen werden.",
      karte: weiblichKarte,
      verzeichnis: (strukturen) => strukturen,
      hinterMuskel: 0,
      form: { farbe: (t) => FARBEN[t.art], spiegeln: (t) => t?.gespiegelt, fest: true, gruppe: (t) => (t.art === "mamma" ? 2 : BRUST.has(t.art) ? 0 : 1), durchlaessig: (t) => t.art === "mamma", baue: baueOrgane },
      regel: (t) => an && (BRUST.has(t.art) ? atlas.ebenenAn().muskeln || Boolean(atlas.tasten?.hautAn()) : atlas.ebenenAn().organe),
    },
    umgebung,
  );

  // ---------- Schalter ----------
  const wahl = dokument.createElement("div");
  wahl.className = "koerper-wahl glas";
  wahl.setAttribute("role", "radiogroup");
  wahl.setAttribute("aria-label", "Körper");
  const knoepfe = [["Männlich", "maennlich", false], ["Weiblich", "weiblich", true]].map(([text, zeichen, wert]) => {
    const k = dokument.createElement("button");
    k.type = "button";
    k.setAttribute("role", "radio");
    k.setAttribute("aria-label", text);
    k.title = text;
    k.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ZEICHEN[zeichen]}</svg>`;
    k.addEventListener("click", () => setze(wert, { gewaehlt: true }));
    wahl.append(k);
    return k;
  });
  wahl.addEventListener("keydown", (e) => {
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    setze(!gewollt, { gewaehlt: true });
    knoepfe[gewollt ? 1 : 0].focus();
  });
  function zeigeStand(laedt = false) {
    wahl.setAttribute("aria-busy", String(laedt));
    knoepfe.forEach((k, i) => {
      const gilt = (i === 1) === gewollt;
      k.setAttribute("aria-checked", String(gilt));
      k.tabIndex = gilt ? 0 : -1;
    });
  }
  zeigeStand();
  wahl.hidden = true; // bis das Modell da ist
  dokument.getElementById("buehne")?.append(wahl);

  // ---------- Wechsel ----------
  /** Feld und Organe zusammen; die Haut braucht die Brust, um sich davor zu heben. */
  function lade() {
    ladung ??= (async () => {
      const organe = ebene.setze(true).then((da) => {
        if (!da) throw new Error("Organe fehlen"); // sofort: Der Hinweis steht schon da, der Schalter wartet nicht auf das Feld
      });
      const [puffer] = await Promise.all([ladeFeld(), organe]);
      const THREE = await import("three");
      const basis = liesFeld(puffer);
      feld = { ...basis, haut: hautUeber(THREE, [ebene.netz().auszug((t) => t.art === "mamma" || t.art === "papille")], new THREE.Raycaster()) };
    })().catch((fehler) => {
      ladung = null;
      throw fehler;
    });
    return ladung;
  }

  function verschiebePunkte() {
    for (const eintrag of punkte().flat()) {
      if (!eintrag.anker?.length && !eintrag.haut?.length) continue;
      if (!urform.has(eintrag)) urform.set(eintrag, { anker: eintrag.anker, haut: eintrag.haut });
      const { anker, haut } = urform.get(eintrag);
      if (anker) eintrag.anker = an ? anker.map((p) => feld.punkt(p)) : anker;
      if (haut) eintrag.haut = an ? haut.map((p) => hautpunkt(feld, p)) : haut;
    }
  }

  /** Körper wechseln. `gewaehlt`: über den Schalter, dann merkt ihn sich die App. → true, wenn er jetzt so steht. */
  async function setze(neu, { gewaehlt = false } = {}) {
    neu = Boolean(neu) && Boolean(atlas.viewer);
    gewollt = neu;
    zeigeStand(neu && !feld);
    if (gewaehlt) speicher.schreibe(neu);
    if (neu && !feld) {
      try {
        await lade();
      } catch (fehler) {
        console.error("Weiblicher Körper nicht geladen:", fehler);
        ebene.setze(false);
        gewollt = an;
        zeigeStand();
        ui.zeigeHinweis("Der weibliche Körper konnte nicht geladen werden.");
        return false;
      }
      if (gewollt !== neu) return false; // inzwischen zurückgeschaltet
    }
    zeigeStand();
    if (an === neu) return true;
    an = neu;
    verschiebePunkte();
    atlas.viewer.setzeForm(an ? feld : null, { ohne: an ? [...NUR_MANN, BLASE.mann] : [] });
    const blase = !an && ebene.auswahl() === BLASE.frau; // ihre Karte wechselt mit, statt zuzugehen
    await ebene.setze(an);
    ebene.filtere();
    nachWechsel();
    if (blase && !an && !atlas.auswahl()) atlas.waehle(BLASE.mann, { fliegen: false });
    if (an && gewaehlt && !gezeigt) {
      gezeigt = true;
      ui.zeigeHinweis(HINWEIS);
      setTimeout(() => ui.verbirgHinweis(HINWEIS), HINWEIS_MS);
    }
    return true;
  }

  /** Abschnitt „Bei der Frau“ für die Karte eines Knochens, an dem man den Unterschied sieht (siehe karte.js), sonst null. */
  function unterschied(id) {
    const teil = an && teile.find((t) => t.knochen?.includes(id));
    if (!teil) return null;
    const { kern, mehr } = karteModell(teil, new Map());
    return { zeilen: [...kern, ...mehr], quellen: teil.quellen };
  }

  let teile = [];
  return {
    ...ebene,
    setzeListe(strukturen) {
      teile = strukturen;
      ebene.setzeListe(strukturen);
    },
    setze,
    an: () => an,
    /** Was zuletzt eingestellt war, gilt beim nächsten Öffnen weiter. */
    stelleWiederHer() {
      wahl.hidden = !atlas.viewer;
      return speicher.lies() ? setze(true) : Promise.resolve(false);
    },
    unterschied,
    /** Eine Struktur dieser Ebene wählen: der Körper wird weiblich, die nötige Ebene geht an. */
    waehle(id, optionen) {
      const teil = teile.find((t) => t.id === id);
      if (!teil) return false;
      const knochen = teil.knochen?.[0];
      if (!knochen && an) return zeigeTeil(teil, optionen);
      setze(true).then((da) => da && (knochen ? atlas.waehle(knochen, optionen) : zeigeTeil(teil, optionen)));
      return true;
    },
    /** Nach dem Wechsel: welche Struktur für `id` gilt. Die Harnblase hat ihr Gegenstück, null: Die gibt es hier nicht. */
    gegenstueck: (id) => (!an ? id : id === BLASE.mann ? BLASE.frau : NUR_MANN.includes(id) ? null : id),
    /** Film: Zeigt der Schritt die Harnblase, kommt am weiblichen Körper dessen eigene; ohne Schritt wieder wie vorher. */
    imFilm(schritt = null) {
      const blase = Boolean(an && schritt?.zeigen?.includes(BLASE.mann));
      if (!blase && !filmBlase) return;
      filmBlase = blase;
      ebene.nurDiese(blase ? [BLASE.frau] : null);
      ebene.netz()?.markiere(blase && schritt.hervor?.includes(BLASE.mann) ? BLASE.frau : null);
    },
    /** Vor jeder anderen Auswahl: Gibt es die Struktur nur beim Mann, wechselt der Körper. → ID, die stattdessen gilt. */
    fuerKoerper(id) {
      if (!an) return id;
      if (id === BLASE.mann) return BLASE.frau;
      if (NUR_MANN.includes(id)) setze(false);
      return id;
    },
  };

  function zeigeTeil(teil, optionen) {
    const noetig = BRUST.has(teil.art) ? "muskeln" : "organe";
    if (!atlas.ebenenAn()[noetig]) atlas.zeigeEbene(noetig, true).then(() => ebene.filtere());
    ebene.filtere();
    return ebene.waehle(teil.id, optionen);
  }
}

/** Alles deckend bis auf den Brustkörper (Gruppe 2, durchscheinend); die Beckenorgane (Gruppe 1) und das Gewählte noch einmal
 *  durchscheinend über dem Knochen. */
function baueOrgane(THREE, geometrie, uWahl) {
  const [FEST, FETT, DURCH] = [0, 1, 2];
  const material = (teil, deckung) =>
    new THREE.ShaderMaterial({
      uniforms: { uWahl, uDeckung: { value: deckung }, uTeil: { value: teil } },
      vertexShader: ECKEN.replace("attribute float nr;", "attribute float nr;\nattribute float gruppe;\nvarying float vGruppe;").replace("vFarbe = farbe;", "vFarbe = farbe;\n  vGruppe = gruppe;"),
      fragmentShader: FLAECHE,
      side: THREE.DoubleSide,
      ...(teil === FEST ? {} : { transparent: true, depthWrite: false, depthTest: teil !== DURCH }),
    });
  const netz = new THREE.Mesh(geometrie, material(FEST, 1));
  const fett = new THREE.Mesh(geometrie, material(FETT, FETTGEWEBE));
  const durchschein = new THREE.Mesh(geometrie, material(DURCH, DURCHSCHEIN));
  fett.renderOrder = 1;
  durchschein.renderOrder = 2;
  return { netze: [netz, fett, durchschein] };
}

const FLAECHE = /* glsl */ `
uniform float uDeckung;
uniform float uTeil;
varying vec3 vFarbe;
varying vec3 vNormal;
varying vec3 vBlick;
varying float vWahl;
varying float vGruppe;
void main() {
  bool fett = vGruppe > 1.5;
  if (uTeil < 0.5 ? fett : uTeil < 1.5 ? !fett : (vWahl < -0.5 || fett || (vGruppe < 0.5 && vWahl < 0.5))) discard;
  vec3 b = normalize(vBlick);
  vec3 n = normalize(vNormal);
  if (dot(n, b) < 0.0) {
    if (uTeil > 0.5) discard;
    n = -n;
  }
  vec3 l = normalize(vec3(-0.35, 0.55, 0.75));
  float hell = 0.4 + 0.66 * max(dot(n, l) * 0.65 + 0.35, 0.0);
  float glanz = pow(max(dot(n, normalize(l + b)), 0.0), 30.0) * 0.16;
  vec3 farbe = vFarbe * hell + glanz;
  if (vWahl > 0.5) farbe = mix(farbe, vec3(0.561, 0.816, 0.961), 0.3 + 0.55 * pow(1.0 - max(dot(n, b), 0.0), 1.5)) * 1.08;
  else if (vWahl < -0.5) farbe = mix(farbe, vec3(0.32, 0.36, 0.41), 0.4);
  float deckung = uTeil > 1.5 && vWahl < 0.5 ? uDeckung * 0.6 : uDeckung;
  if (uTeil > 0.5 && uTeil < 1.5) deckung = mix(deckung, 0.85, pow(1.0 - max(dot(n, b), 0.0), 2.0)); // zum Rand hin dichter
  gl_FragColor = vec4(farbe, deckung);
}`;
