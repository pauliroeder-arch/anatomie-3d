// Gefäßebene: große Arterien und Venen über dem übrigen Modell. Der Schalter „Gefäße“ steht im Ebenen-Blatt und ist beim
// Start aus. Die Texte liegen in einer eigenen Datei (data/gefaesse.json) und sind gleich da, damit Suche und Karten gehen;
// das 3D-Modell lädt erst beim ersten Einschalten oder beim ersten gewählten Gefäß. Quiz und Fortschritt kennen Gefäße
// nicht. Sie stehen nicht in den `ebenen` des Viewers; alle zusammen sind ein Netz (ein Zeichenaufruf, mit Muskeln ein
// zweiter für das Durchscheinen).
import { GEFAESS_BEGRIFFE } from "./gefaessbegriffe.js";
import { karteModell } from "./karte.js";
import { baueIndex } from "./suche.js";

export const FARBEN = { arterie: 0xd8323a, vene: 0x3f74c8 };
const GRUPPE = { Rumpf: "rumpf", Hals: "kopf", Arm: "obere", "Becken und Bein": "untere" }; // Region → Gruppe des Filters
const HINTER_MUSKEL = 0.02; // m: wie bei den Nerven, so weit hinter einem Muskel gewinnt ein Gefäß den Tipp
const TOLERANZ = 0.002; // m: Gefäß direkt am Knochen
const DURCHSCHEIN = 0.4; // Deckkraft über den Muskeln
const LADEHINWEIS = "Gefäße werden geladen …";
const LADEHINWEIS_MS = 250; // erst nach so langem Laden: sonst blitzte der Hinweis nur auf

/** Inhalte der Gefäße: eingebettet (Einzeldatei, Web-Ausgabe) oder als Datei (Entwicklungsfassung). */
export async function ladeGefaesse(dokument, holen = (adresse) => fetch(adresse)) {
  const eingebettet = dokument.getElementById("daten-gefaesse");
  if (eingebettet) return JSON.parse(eingebettet.textContent).strukturen;
  const antwort = await holen("data/gefaesse.json");
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return (await antwort.json()).strukturen;
}

/** Dieselben Gefäße mit ihren gebräuchlichen Bezeichnungen für die Suche; beide Seiten bekommen dieselben. */
export const mitStichworten = (strukturen) =>
  strukturen.map((s) => ({ ...s, stichworte: GEFAESS_BEGRIFFE[s.id.replace(/-[rl]$/, "")] ?? [] }));

/** Gehört das Gefäß zur gewählten Region („alle“, „obere“, „untere“, „rumpf“, „kopf“)? */
export const inGruppe = (gefaess, gruppe) => !gruppe || gruppe === "alle" || GRUPPE[gefaess.region] === gruppe;

/** Gewinnt das Gefäß (Abstand `gefaess`) den Tipp gegen den ersten Treffer des Viewers ({ abstand, muskel }, null: keiner)? */
export function gewinnt(gefaess, anderer) {
  if (!anderer) return true;
  return gefaess <= anderer.abstand + (anderer.muskel ? HINTER_MUSKEL : TOLERANZ);
}

/** Kartenmodell eines Gefäßes: wie jede andere Karte, dazu Art und Quellen; ohne Abfrage. */
export function gefaessKarte(gefaess, nachId) {
  const modell = karteModell(gefaess, nachId);
  modell.artwort = gefaess.art === "arterie" ? "Arterie" : "Vene";
  return modell;
}

const STIL = `
.karte:is([data-typ="arterie"], [data-typ="vene"]) { --ton: #ff8a86; }
.karte[data-typ="vene"] { --ton: #8fb6f5; }
.eintrag[data-typ="arterie"]::before, .vorschlaege .ebene[data-ebene="arterie"] { color: #ff8a86; }
.eintrag[data-typ="vene"]::before, .vorschlaege .ebene[data-ebene="vene"] { color: #8fb6f5; }
.eintrag:is([data-typ="arterie"], [data-typ="vene"])::before { background: currentColor; }
.blatt-gefaesse { display: flex; align-items: center; justify-content: space-between; margin: 0 0 10px; padding: 0 0 6px; border-bottom: 1px solid var(--haar); }
.blatt-gefaesse label { display: flex; flex: 1; align-items: center; gap: 10px; min-height: 44px; font-weight: 600; font-size: 14px; cursor: pointer; }
.blatt-gefaesse output { color: var(--leise); font-size: 14px; }
.gefaess-quellen { margin-top: 10px; font-size: 13.5px; color: var(--leise); }
.gefaess-quellen summary { min-height: 44px; display: flex; align-items: center; justify-content: space-between; cursor: pointer; font-weight: 600; color: var(--eis); list-style: none; }
.gefaess-quellen summary::-webkit-details-marker { display: none; }
.gefaess-quellen summary::after { content: ""; width: 8px; height: 8px; margin-right: 5px; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg) translateY(-3px); }
.gefaess-quellen[open] summary::after { transform: rotate(225deg) translateY(-2px); }
.gefaess-quellen a { color: var(--eis); overflow-wrap: anywhere; }`;

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `ladeModell()` → ArrayBuffer. `ruht()`: eine Übung läuft oder etwas ist
 *  isoliert, dann sind die Gefäße nicht zu sehen und nicht antippbar. `gesperrt()`: Quiz oder mündliche Prüfung, dann
 *  lassen sie sich auch nicht wählen. `springe(id)`: Wahl aus einer Karte (mit Rückweg),
 *  `knoepfe(id, titel)` → { aussprache, link } für die Karte. */
export function erstelleGefaesse({ atlas, ui, meldungen, ladeModell, ruht, gesperrt, springe, knoepfe, dokument = document }) {
  const nachId = new Map();
  let index = baueIndex([]);
  let netz = null; // 3D, siehe erstelleNetz
  let ladung = null;
  let an = false;
  let auswahl = null;

  const stil = dokument.createElement("style");
  stil.textContent = STIL;
  dokument.head.append(stil);
  const zeile = dokument.createElement("div");
  zeile.className = "blatt-gefaesse";
  const beschriftung = dokument.createElement("label");
  const schalter = Object.assign(dokument.createElement("input"), { type: "checkbox", id: "gefaesse-an" });
  schalter.setAttribute("role", "switch");
  beschriftung.append(schalter, " Gefäße");
  const stand = dokument.createElement("output");
  stand.htmlFor = "gefaesse-an";
  zeile.append(beschriftung, stand);
  dokument.querySelector(".blatt-huellen")?.after(zeile);
  schalter.addEventListener("change", () => setze(schalter.checked));

  const zuSehen = () => an && !ruht();

  /** Beim Laden ist der Schalter gesperrt und sagt es; dauert es länger, auch ein Hinweis (das Blatt ist oft zu). */
  function zeigeLaden(laedt) {
    schalter.disabled = laedt;
    zeile.setAttribute("aria-busy", String(laedt));
    stand.textContent = laedt ? "lädt …" : "";
  }

  function laden() {
    ladung ??= (async () => {
      zeigeLaden(true);
      const hinweis = setTimeout(() => ui.zeigeHinweis(LADEHINWEIS), LADEHINWEIS_MS);
      try {
        netz = await erstelleNetz(atlas.viewer, await ladeModell(), nachId, zuSehen);
        netz.zeigeNur((g) => inGruppe(g, atlas.region()));
      } finally {
        clearTimeout(hinweis);
        ui.verbirgHinweis(LADEHINWEIS);
        zeigeLaden(false);
      }
    })().catch((fehler) => {
      ladung = null;
      throw fehler;
    });
    return ladung;
  }

  /** Gefäße an oder aus; false, wenn sie nicht gezeigt werden können (keine 3D-Ansicht, Laden gescheitert). */
  async function setze(neu) {
    an = Boolean(neu) && Boolean(atlas.viewer);
    schalter.checked = an;
    if (!an && auswahl) atlas.waehle(null);
    if (an && !netz) {
      try {
        if (!nachId.size) throw new Error("Inhalte fehlen");
        await laden();
      } catch (fehler) {
        if (an) console.error("Gefäße nicht geladen:", fehler);
        an = false;
        schalter.checked = false;
        ui.zeigeHinweis("Die Gefäße konnten nicht geladen werden.");
        return false;
      }
    }
    atlas.viewer?.zeichneBald();
    return an === Boolean(neu);
  }

  function markiere(id) {
    auswahl = id;
    netz?.markiere(id);
  }

  /** Gefäß wählen (über atlas.waehle): Karte gleich, die Ebene geht an, dann hervorheben und hinfliegen. Bei
   *  `fliegen: false` (Antippen) bleibt die Kamera; `punkt` rückt nur ins Freie, falls ihn die Karte verdeckt. Nicht, solange `gesperrt()`. */
  function waehle(id, { fliegen = true, punkt = null } = {}) {
    const gefaess = nachId.get(id);
    if (!gefaess || gesperrt()) return false;
    // Bewegungen und Prüfungsauswahl weichen: Solange sie offen sind, wäre das Gefäß nicht zu sehen (Fälle und Tast-Übung weichen selbst).
    atlas.bewegung?.schliesse();
    atlas.pruefung?.schliesse({ fokus: false });
    if (atlas.isoliert?.()) atlas.allesZeigen();
    if (!inGruppe(gefaess, atlas.region())) atlas.setzeRegion("alle");
    atlas.waehle(null, { karte: false }); // die bisherige Auswahl im Modell; die Karte wechselt gleich darunter
    markiere(id);
    const modell = gefaessKarte(gefaess, nachId);
    ui.zeigeKarte(modell, { beiAuswahl: springe, beiSchliessen: () => atlas.waehle(null), meldungen, ...knoepfe(id, modell.titel) });
    ergaenzeQuellen(gefaess);
    if (atlas.viewer) zeigeImModell(id, fliegen, punkt);
    return true;
  }

  async function zeigeImModell(id, fliegen, punkt) {
    if (!(an && netz) && !(await setze(true))) return;
    if (auswahl !== id) return; // inzwischen etwas anderes gewählt
    netz.markiere(id);
    if (fliegen) atlas.viewer.fliegeZu(netz.rahmen(id));
    else if (punkt) atlas.viewer.rueckeInsFreie(punkt);
  }

  // Gerät gedreht: wie bei den Strukturen des Viewers bleibt der Blick, nur ein jetzt verdecktes Gefäß rückt ins Freie.
  const fenster = dokument.defaultView;
  let breite = fenster?.innerWidth;
  fenster?.addEventListener("resize", () => {
    if (fenster.innerWidth === breite) return;
    breite = fenster.innerWidth;
    if (auswahl && netz && zuSehen()) atlas.viewer.rueckeInsFreie(netz.rahmen(auswahl).mitte);
  });

  function ergaenzeQuellen(gefaess) {
    const karte = dokument.getElementById("karte");
    const block = dokument.createElement("details");
    block.className = "gefaess-quellen";
    block.append(Object.assign(dokument.createElement("summary"), { textContent: "Quellen" }));
    for (const { titel, url } of gefaess.quellen) {
      const p = dokument.createElement("p");
      p.append(Object.assign(dokument.createElement("a"), { textContent: titel.replace(/^DC: /, "DocCheck: ").replace(/^WP: /, "Wikipedia: "), href: url, target: "_blank", rel: "noreferrer" }));
      block.append(p);
    }
    karte?.insertBefore(block, karte.querySelector(".karte-fuss"));
  }

  /** Tipp ins Modell (CSS-Pixel): trifft er ein Gefäß vor allem anderen, öffnet dessen Karte. */
  function tippe(ort) {
    if (!ort || !netz || !zuSehen()) return false;
    const treffer = netz.trefferBei(ort.x, ort.y);
    if (!treffer) return false;
    const erster = atlas.viewer.strahl(ort.x, ort.y)[0];
    const anderer = erster && { abstand: erster.abstand, muskel: atlas.struktur(erster.id)?.typ === "muskel" };
    return gewinnt(treffer.abstand, anderer) ? atlas.waehle(treffer.id, { fliegen: false, punkt: treffer.punkt }) : false;
  }

  return {
    setzeListe(strukturen) {
      for (const s of strukturen) nachId.set(s.id, s);
      index = baueIndex(mitStichworten(strukturen));
    },
    /** Verzeichnis für die Suche (siehe suche.js). */
    index: () => index,
    struktur: (id) => nachId.get(id) ?? null,
    an: () => an,
    netz: () => netz,
    auswahl: () => auswahl,
    setze,
    waehle,
    tippe,
    /** Auswahl aufheben, ohne die Karte anzurühren (atlas.waehle wählt gerade etwas anderes). */
    loese: () => auswahl && markiere(null),
    /** Der Regionsfilter hat gewechselt: andere Gefäße verschwinden, ein gewähltes von dort wird abgewählt. */
    region(gruppe) {
      netz?.zeigeNur((g) => inGruppe(g, gruppe));
      if (auswahl && !inGruppe(nachId.get(auswahl), gruppe)) atlas.waehle(null);
    },
  };
}

/** Alle Gefäße als ein Netz. `sichtbar()` entscheidet vor jedem Bild. */
async function erstelleNetz(viewer, puffer, nachId, sichtbar) {
  const [THREE, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import("three"),
    import("three/addons/loaders/GLTFLoader.js"),
    import("three/addons/libs/meshopt_decoder.module.js"),
  ]);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(puffer, "");
  gltf.scene.updateMatrixWorld(true);
  const ids = [];
  const lagen = [];
  const normalen = [];
  const nummern = [];
  const farben = [];
  const flaechen = []; // je Gefäß seine Eckennummern
  const kaesten = [];
  const v = new THREE.Vector3();
  const farbe = new THREE.Color();
  for (const knoten of gltf.scene.children) {
    const gefaess = nachId.get(knoten.name);
    let quelle = null;
    knoten.traverse((o) => (quelle ??= o.isMesh ? o : null));
    if (!gefaess || !quelle) continue;
    const { position, normal } = quelle.geometry.attributes;
    const versatz = lagen.length / 3;
    const kasten = new THREE.Box3();
    farbe.setHex(FARBEN[gefaess.art], THREE.LinearSRGBColorSpace);
    for (let i = 0; i < position.count; i += 1) {
      v.fromBufferAttribute(position, i).applyMatrix4(quelle.matrixWorld);
      kasten.expandByPoint(v);
      lagen.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).transformDirection(quelle.matrixWorld);
      normalen.push(v.x, v.y, v.z);
      nummern.push(ids.length);
      farben.push(farbe.r, farbe.g, farbe.b);
    }
    flaechen.push(Array.from(quelle.geometry.index.array, (k) => k + versatz));
    kaesten.push(kasten);
    ids.push(knoten.name);
  }
  if (!ids.length) throw new Error("Gefäße: kein Netz");

  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute("position", new THREE.Float32BufferAttribute(lagen, 3));
  geometrie.setAttribute("normal", new THREE.Float32BufferAttribute(normalen, 3));
  geometrie.setAttribute("farbe", new THREE.Float32BufferAttribute(farben, 3));
  geometrie.setAttribute("nr", new THREE.Float32BufferAttribute(nummern, 1));
  const uWahl = { value: -1 };
  const material = (deckung) =>
    new THREE.ShaderMaterial({ uniforms: { uWahl, uDeckung: { value: deckung } }, vertexShader: ECKEN, fragmentShader: FLAECHE });
  const netz = new THREE.Mesh(geometrie, material(1));
  const durchschein = new THREE.Mesh(geometrie, Object.assign(material(DURCHSCHEIN), { transparent: true, depthTest: false, depthWrite: false }));
  durchschein.renderOrder = 2;
  const gruppe = new THREE.Group();
  gruppe.name = "gefaesse";
  gruppe.add(netz, durchschein);
  for (const o of gruppe.children) o.frustumCulled = false;
  viewer.szene.add(gruppe);
  gruppe.updateMatrixWorld(true);
  viewer.szene.onBeforeRender = () => {
    gruppe.visible = sichtbar();
    durchschein.visible = Boolean(viewer.ebenen.get("muskeln")?.visible);
  };

  const strahl = new THREE.Raycaster();
  return {
    ids,
    gruppe,
    /** Nur Gefäße zeigen, für die `regel(gefaess)` gilt (Regionsfilter); andere sind auch nicht antippbar. */
    zeigeNur(regel) {
      geometrie.setIndex(flaechen.flatMap((f, i) => (regel(nachId.get(ids[i])) ? f : [])));
      geometrie.computeBoundingSphere();
      viewer.zeichneBald();
    },
    markiere(id) {
      uWahl.value = id ? ids.indexOf(id) : -1;
      viewer.zeichneBald();
    },
    /** Mitte und Radius für den Kameraflug. */
    rahmen(id) {
      const kugel = kaesten[ids.indexOf(id)].getBoundingSphere(new THREE.Sphere());
      return { mitte: kugel.center, radius: Math.max(kugel.radius, 0.05) };
    },
    /** Vorderstes Gefäß unter einer Fensterposition: { id, abstand, punkt }, sonst null. */
    trefferBei(x, y) {
      const rahmen = viewer.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(((x - rahmen.left) / rahmen.width) * 2 - 1, 1 - ((y - rahmen.top) / rahmen.height) * 2);
      viewer.kamera.updateMatrixWorld();
      strahl.setFromCamera(ndc, viewer.kamera);
      const t = strahl.intersectObject(netz, false)[0];
      return t ? { id: ids[nummern[t.face.a]], abstand: t.distance, punkt: t.point } : null;
    },
  };
}

const ECKEN = /* glsl */ `
attribute vec3 farbe;
attribute float nr;
uniform float uWahl;
varying vec3 vFarbe;
varying vec3 vNormal;
varying vec3 vBlick;
varying float vWahl;
void main() {
  vec4 ort = modelViewMatrix * vec4(position, 1.0);
  vFarbe = farbe;
  vNormal = normalMatrix * normal;
  vBlick = -ort.xyz;
  vWahl = uWahl < -0.5 ? 0.0 : (abs(nr - uWahl) < 0.5 ? 1.0 : -1.0); // 1 gewählt, -1 ein anderes ist gewählt
  gl_Position = projectionMatrix * ort;
}`;
// Licht von schräg oben neben der Kamera, ein schmaler Glanz; gewählt heller, die übrigen etwas blasser.
const FLAECHE = /* glsl */ `
uniform float uDeckung;
varying vec3 vFarbe;
varying vec3 vNormal;
varying vec3 vBlick;
varying float vWahl;
void main() {
  vec3 n = normalize(vNormal);
  vec3 b = normalize(vBlick);
  vec3 l = normalize(vec3(-0.35, 0.55, 0.75));
  float hell = 0.42 + 0.68 * max(dot(n, l) * 0.6 + 0.4, 0.0);
  float glanz = pow(max(dot(n, normalize(l + b)), 0.0), 40.0) * 0.35;
  vec3 farbe = vFarbe * hell + glanz;
  if (vWahl > 0.5) farbe = mix(farbe, vec3(0.561, 0.816, 0.961), 0.25 + 0.6 * pow(1.0 - max(dot(n, b), 0.0), 1.5)) * 1.1;
  else if (vWahl < -0.5) farbe = mix(farbe, vec3(0.32, 0.36, 0.41), 0.45);
  gl_FragColor = vec4(farbe, uDeckung);
}`;
