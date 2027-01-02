// Gefäßebene: große Arterien und Venen über dem übrigen Modell. Der Schalter „Gefäße“ steht im Ebenen-Blatt und ist beim
// Start aus. Die Texte liegen in einer eigenen Datei (data/gefaesse.json) und sind gleich da, damit Suche und Karten gehen;
// das 3D-Modell lädt erst beim ersten Einschalten oder beim ersten gewählten Gefäß. Quiz und Fortschritt kennen Gefäße
// nicht. Sie stehen nicht in den `ebenen` des Viewers; alle zusammen sind ein Netz (ein Zeichenaufruf, mit Muskeln ein
// zweiter für das Durchscheinen).
import { liesJson } from "./eingebettet.js";
import { GEFAESS_BEGRIFFE } from "./gefaessbegriffe.js";
import { karteModell } from "./karte.js";
import { baueIndex } from "./suche.js";
import { meldeZubehoer } from "./zubehoer.js";
import { entpackeZwillinge } from "./zwillinge.js";

export const FARBEN = { arterie: 0xd8323a, vene: 0x3f74c8 };
const GRUPPE = { Rumpf: "rumpf", Hals: "kopf", Arm: "obere", "Becken und Bein": "untere" }; // Region → Gruppe des Filters
const HINTER_MUSKEL = 0.02; // m: wie bei den Nerven, so weit hinter einem Muskel gewinnt ein Gefäß den Tipp
const TOLERANZ = 0.002; // m: Gefäß direkt am Knochen
const DAHINTER = 0.06; // Meter
const DURCHSCHEIN = 0.4; // Deckkraft über den Muskeln
const LADEHINWEIS_MS = 250; // erst nach so langem Laden: sonst blitzte der Hinweis nur auf

/** Inhalte einer Zusatzebene („gefaesse“, „faszien“): eingebettet (Einzeldatei, Web-Ausgabe) oder als Datei (Entwicklungsfassung). */
export async function ladeZusatz(name, dokument, holen = (adresse) => fetch(adresse)) {
  const eingebettet = dokument.getElementById(`daten-${name}`);
  if (eingebettet) return entpackeZwillinge(liesJson(eingebettet.textContent)).strukturen;
  const antwort = await holen(`data/${name}.json`);
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return (await antwort.json()).strukturen;
}
export const ladeGefaesse = (dokument, holen) => ladeZusatz("gefaesse", dokument, holen);

/** Dieselben Gefäße mit ihren gebräuchlichen Bezeichnungen für die Suche; beide Seiten bekommen dieselben. */
export const mitStichworten = (strukturen) =>
  strukturen.map((s) => ({ ...s, stichworte: GEFAESS_BEGRIFFE[s.id.replace(/-[rl]$/, "")] ?? [] }));

/** Gehört das Gefäß zur gewählten Region („alle“, „obere“, „untere“, „rumpf“, „kopf“)? */
export const inGruppe = (gefaess, gruppe) => !gruppe || gruppe === "alle" || GRUPPE[gefaess.region] === gruppe;

/** Gewinnt das Gefäß (Abstand `gefaess`) den Tipp gegen den ersten Treffer des Viewers ({ abstand, muskel }, null: keiner)?
 *  `hinterMuskel`: so weit darf es dabei hinter einem Muskel liegen. */
export function gewinnt(gefaess, anderer, hinterMuskel = HINTER_MUSKEL) {
  if (!anderer) return true;
  return gefaess <= anderer.abstand + (anderer.muskel ? hinterMuskel : TOLERANZ);
}

/** Kartenmodell eines Gefäßes: wie jede andere Karte, dazu Art und Quellen; ohne Abfrage. */
export function gefaessKarte(gefaess, nachId) {
  const modell = karteModell(gefaess, nachId);
  modell.artwort = gefaess.art === "arterie" ? "Arterie" : "Vene";
  return modell;
}

const STIL = `
.karte[data-typ="arterie"] { --ton: #ff8a86; --ton-schrift: #ff9995; }
.karte[data-typ="vene"] { --ton: #8fb6f5; }
.eintrag[data-typ="arterie"]::before, .vorschlaege .ebene[data-ebene="arterie"] { color: #ff8a86; }
.eintrag[data-typ="vene"]::before, .vorschlaege .ebene[data-ebene="vene"] { color: #8fb6f5; }
.eintrag:is([data-typ="arterie"], [data-typ="vene"])::before { background: currentColor; }
.blatt-zusatz { display: flex; align-items: center; justify-content: space-between; margin: 0 0 var(--a2); padding: 0 0 var(--a2); border-bottom: 1px solid var(--haar); }
.blatt-zusatz label { display: flex; flex: 1; align-items: center; gap: var(--a2); min-height: 44px; font-weight: 600; font-size: var(--s-text); cursor: pointer; }
.blatt-zusatz output { color: var(--leise); font-size: var(--s-text); }
.gefaess-quellen { margin-top: var(--a3); font-size: var(--s-klein); color: var(--leise); }
.gefaess-quellen summary { min-height: 44px; display: flex; align-items: center; justify-content: space-between; cursor: pointer; font-weight: 600; color: var(--an); list-style: none; }
.gefaess-quellen summary::-webkit-details-marker { display: none; }
.gefaess-quellen summary::after { content: ""; width: 8px; height: 8px; margin-right: var(--a1); border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg) translateY(-3px); }
.gefaess-quellen[open] summary::after { transform: rotate(225deg) translateY(-2px); }
.gefaess-quellen a { color: var(--an); overflow-wrap: anywhere; }`;

/** Was die Gefäße von einer anderen Zusatzebene (faszien.js) unterscheidet: `name` für IDs und Dateien, `titel` am Schalter,
 *  `nach`: Zeile, unter der er steht, `karte(struktur, nachId)`, `verzeichnis(strukturen)` für die Suche, `form` (siehe erstelleNetz).
 *  Nur die weiblichen Organe (weiblich.js): ohne `nach` kein Schalter, `ladetext`, `fehltext`, `regel(struktur)`: gerade zu sehen? */
const GEFAESSE = {
  name: "gefaesse",
  titel: "Gefäße",
  nach: ".blatt-huellen",
  karte: gefaessKarte,
  verzeichnis: mitStichworten,
  hinterMuskel: HINTER_MUSKEL,
  form: { farbe: (g) => FARBEN[g.art], baue: baueRoehren },
};
export const erstelleGefaesse = (umgebung) => erstelleZusatzebene(GEFAESSE, umgebung);

/** Eine Ebene neben denen des Docks. `atlas` wie in main.js, `ui` = baueOberflaeche, `ladeModell()` → ArrayBuffer. `ruht()`: eine Übung läuft oder etwas ist
 *  isoliert, dann ist sie nicht zu sehen und nicht antippbar. `gesperrt()`: Quiz oder mündliche Prüfung, dann
 *  lässt sich auch nichts daraus wählen. `springe(id)`: Wahl aus einer Karte (mit Rückweg),
 *  `knoepfe(id, titel)` → { aussprache, link } für die Karte. */
export function erstelleZusatzebene(ebene, { atlas, ui, meldungen, ladeModell, ruht, gesperrt, springe, knoepfe, dokument = document }) {
  const { name, titel } = ebene;
  const ladehinweis = ebene.ladetext ?? `${titel} werden geladen …`;
  const nachId = new Map();
  let index = baueIndex([]);
  let netz = null; // 3D, siehe erstelleNetz
  let ladung = null;
  let an = false;
  let auswahl = null;
  let nur = null; // Set: im Prüfungsgespräch nur diese, auch wenn die Ebene sonst ruht oder aus ist

  if (!dokument.getElementById("zusatz-stil")) dokument.head.append(Object.assign(dokument.createElement("style"), { id: "zusatz-stil", textContent: STIL }));
  const zeile = dokument.createElement("div");
  zeile.className = `blatt-zusatz blatt-${name}`;
  const beschriftung = dokument.createElement("label");
  const schalter = Object.assign(dokument.createElement("input"), { type: "checkbox", id: `${name}-an` });
  schalter.setAttribute("role", "switch");
  beschriftung.append(schalter, ` ${titel}`);
  const stand = dokument.createElement("output");
  stand.htmlFor = schalter.id;
  zeile.append(beschriftung, stand);
  if (ebene.nach) dokument.querySelector(ebene.nach)?.after(zeile);
  schalter.addEventListener("change", () => setze(schalter.checked));

  const zuSehen = () => Boolean(nur) || (an && !ruht());
  /** Zeigt der Regions-Filter es? Beim Bereich („Knie“) zählt die Lage; sie steht erst mit dem Netz fest. */
  const erlaubt = (g) => atlas.zusatzErlaubt(g, netz?.kasten(g.id));
  const filtere = () => netz?.zeigeNur((g) => (nur ? nur.has(g.id) : erlaubt(g) && (ebene.regel?.(g) ?? true)));

  /** Beim Laden ist der Schalter gesperrt und sagt es; dauert es länger, auch ein Hinweis (das Blatt ist oft zu). */
  function zeigeLaden(laedt) {
    schalter.disabled = laedt;
    zeile.setAttribute("aria-busy", String(laedt));
    stand.textContent = laedt ? "lädt …" : "";
    meldeZubehoer(dokument);
  }

  function laden() {
    ladung ??= (async () => {
      zeigeLaden(true);
      const hinweis = setTimeout(() => ui.zeigeHinweis(ladehinweis), LADEHINWEIS_MS);
      try {
        netz = await erstelleNetz(atlas.viewer, await ladeModell(), nachId, zuSehen, ebene);
        filtere();
      } finally {
        clearTimeout(hinweis);
        ui.verbirgHinweis(ladehinweis);
        zeigeLaden(false);
      }
    })().catch((fehler) => {
      ladung = null;
      throw fehler;
    });
    return ladung;
  }

  /** Ebene an oder aus; false, wenn sie nicht gezeigt werden kann (keine 3D-Ansicht, Laden gescheitert). */
  async function setze(neu) {
    an = Boolean(neu) && Boolean(atlas.viewer);
    schalter.checked = an;
    meldeZubehoer(dokument);
    if (!an && auswahl) atlas.waehle(null);
    if (an && !netz) {
      try {
        if (!nachId.size) throw new Error("Inhalte fehlen");
        await laden();
      } catch (fehler) {
        if (an) console.error(`${titel} nicht geladen:`, fehler);
        an = false;
        schalter.checked = false;
        meldeZubehoer(dokument);
        ui.zeigeHinweis(ebene.fehltext ?? `Die ${titel} konnten nicht geladen werden.`);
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

  /** Gefäß (Faszie) wählen (über atlas.waehle): Karte gleich, die Ebene geht an, dann hervorheben und hinfliegen. Bei
   *  `fliegen: false` (Antippen) bleibt die Kamera; `punkt` rückt nur ins Freie, falls ihn die Karte verdeckt. Nicht, solange `gesperrt()`. */
  function waehle(id, { fliegen = true, punkt = null } = {}) {
    const gefaess = nachId.get(id);
    if (!gefaess || gesperrt()) return false;
    // Bewegungen und Prüfungsauswahl weichen: Solange sie offen sind, wäre das Gefäß nicht zu sehen (Fälle und Tast-Übung weichen selbst).
    atlas.bewegung?.schliesse();
    atlas.pruefung?.schliesse({ fokus: false });
    if (atlas.isoliert?.()) atlas.allesZeigen();
    if (!erlaubt(gefaess)) atlas.setzeRegion("alle");
    atlas.waehle(null, { karte: false }); // die bisherige Auswahl im Modell; die Karte wechselt gleich darunter
    markiere(id);
    const modell = ebene.karte(gefaess, nachId);
    ui.zeigeKarte(modell, { beiAuswahl: springe, beiSchliessen: () => atlas.waehle(null), meldungen, ...knoepfe(id, modell.titel) });
    ergaenzeQuellen(gefaess);
    if (atlas.viewer) zeigeImModell(id, fliegen, punkt);
    return true;
  }

  async function zeigeImModell(id, fliegen, punkt) {
    if (!(an && netz) && !(await setze(true))) return;
    if (auswahl !== id) return; // inzwischen etwas anderes gewählt
    if (!erlaubt(nachId.get(id))) atlas.setzeRegion("alle"); // erst mit dem Netz zu sehen: Es liegt außerhalb des Bereichs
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
    return gewinnt(treffer.abstand, anderer, treffer.daneben ? 0.003 : ebene.hinterMuskel) ? atlas.waehle(treffer.id, { fliegen: false, punkt: treffer.punkt }) : false;
  }

  return {
    setzeListe(strukturen) {
      for (const s of strukturen) nachId.set(s.id, s);
      index = baueIndex(ebene.verzeichnis(strukturen));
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
    /** Nur diese Gefäße zeigen (Raumfragen der Prüfung), null: wieder wie der Schalter. false, wenn das Modell nicht lädt. */
    async nurDiese(ids) {
      nur = ids?.length ? new Set(ids) : null;
      if (nur && !netz) {
        try {
          await laden();
        } catch (fehler) {
          console.error(`${titel} nicht geladen:`, fehler);
          nur = null;
          return false;
        }
      }
      filtere(); // `nur` kann beim Laden gewechselt haben
      atlas.viewer?.zeichneBald();
      return true;
    },
    /** Neu entscheiden, was zu sehen ist (`regel`). */
    filtere: () => filtere(),
    /** Auswahl aufheben, ohne die Karte anzurühren (atlas.waehle wählt gerade etwas anderes). */
    loese: () => auswahl && markiere(null),
    /** Der Regionsfilter hat gewechselt: andere Gefäße verschwinden, ein gewähltes von dort wird abgewählt. */
    region() {
      filtere();
      if (auswahl && !erlaubt(nachId.get(auswahl))) atlas.waehle(null);
    },
  };
}

/** Alle Gefäße als ein Netz. `sichtbar()` entscheidet vor jedem Bild. `form`: { farbe(struktur) → Hex, spiegeln(struktur): das
 *  Modell hat nur die rechte Seite, fest: folgt nicht der Körperform, gruppe(struktur) → Zahl für das Attribut `gruppe` (optional), durchlaessig(struktur): ein Tipp nimmt, was dahinter liegt (optional), fang: so viele px daneben zählt ein Tipp noch (optional), baue(THREE, geometrie, uWahl, viewer) → { netze (das erste fängt die Tipps), vorBild() } }. */
async function erstelleNetz(viewer, puffer, nachId, sichtbar, { name, titel, form }) {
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
  const gruppen = [];
  const flaechen = []; // je Gefäß seine Eckennummern
  const kaesten = [];
  const v = new THREE.Vector3();
  const farbe = new THREE.Color();
  const nimm = (id, quelle, x) => {
    const struktur = nachId.get(id);
    if (!struktur) return;
    const { position, normal } = quelle.geometry.attributes;
    const versatz = lagen.length / 3;
    const kasten = new THREE.Box3();
    farbe.setHex(form.farbe(struktur), THREE.LinearSRGBColorSpace);
    for (let i = 0; i < position.count; i += 1) {
      v.fromBufferAttribute(position, i).applyMatrix4(quelle.matrixWorld);
      v.x *= x;
      kasten.expandByPoint(v);
      lagen.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).transformDirection(quelle.matrixWorld);
      normalen.push(v.x * x, v.y, v.z);
      nummern.push(ids.length);
      farben.push(farbe.r, farbe.g, farbe.b);
      if (form.gruppe) gruppen.push(form.gruppe(struktur));
    }
    const ecken = Array.from(quelle.geometry.index.array, (k) => k + versatz);
    if (x < 0) for (let i = 0; i < ecken.length; i += 3) [ecken[i], ecken[i + 1]] = [ecken[i + 1], ecken[i]]; // gespiegelt: Umlaufsinn umkehren
    flaechen.push(ecken);
    kaesten.push(kasten);
    ids.push(id);
  };
  for (const knoten of gltf.scene.children) {
    let quelle = null;
    knoten.traverse((o) => (quelle ??= o.isMesh ? o : null));
    if (!quelle) continue;
    nimm(knoten.name, quelle, 1);
    if (form.spiegeln?.(nachId.get(knoten.name))) nimm(knoten.name.replace(/-r$/, "-l"), quelle, -1);
  }
  if (!ids.length) throw new Error(`${titel}: kein Netz`);

  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute("position", new THREE.Float32BufferAttribute(lagen, 3));
  geometrie.setAttribute("normal", new THREE.Float32BufferAttribute(normalen, 3));
  geometrie.setAttribute("farbe", new THREE.Float32BufferAttribute(farben, 3));
  geometrie.setAttribute("nr", new THREE.Float32BufferAttribute(nummern, 1));
  if (form.gruppe) geometrie.setAttribute("gruppe", new THREE.Float32BufferAttribute(gruppen, 1));
  const uWahl = { value: -1 };
  const { netze, vorBild } = form.baue(THREE, geometrie, uWahl, viewer);
  const [netz] = netze;
  const gruppe = new THREE.Group();
  gruppe.name = name;
  gruppe.add(...netze);
  for (const o of gruppe.children) o.frustumCulled = false;
  viewer.szene.add(gruppe);
  gruppe.updateMatrixWorld(true);
  const vorher = viewer.szene.onBeforeRender; // die andere Zusatzebene
  viewer.szene.onBeforeRender = (...bild) => {
    vorher?.(...bild);
    gruppe.visible = sichtbar();
    vorBild?.();
  };

  if (!form.fest) {
    const { position, normal } = geometrie.attributes;
    const urform = { position: position.array.slice(), normal: normal.array.slice() };
    viewer.beiForm((feld) => {
      position.array.set(urform.position);
      normal.array.set(urform.normal);
      feld?.verforme(position.array, normal.array);
      for (const kasten of kaesten) kasten.makeEmpty();
      for (let i = 0; i < position.count; i += 1) kaesten[nummern[i]].expandByPoint(v.fromBufferAttribute(position, i));
      position.needsUpdate = true;
      normal.needsUpdate = true;
      geometrie.computeBoundingSphere();
    });
  }

  const strahl = new THREE.Raycaster();
  let ecken = null; // die gerade gezeigten, siehe zeigeNur
  /** Daneben getippt: die sichtbare Ecke, die dem Tipp im Bild am nächsten liegt, höchstens `form.fang` px entfernt. */
  function naechste(ndc, rahmen) {
    const { position } = geometrie.attributes;
    let beste = null;
    let weit = form.fang ** 2;
    for (const k of (ecken ??= new Set(geometrie.index.array))) {
      v.fromBufferAttribute(position, k).project(viewer.kamera);
      if (Math.abs(v.z) > 1) continue;
      const d = (((v.x - ndc.x) * rahmen.width) / 2) ** 2 + (((v.y - ndc.y) * rahmen.height) / 2) ** 2;
      if (d < weit) [beste, weit] = [k, d];
    }
    if (beste === null) return null;
    const punkt = new THREE.Vector3().fromBufferAttribute(position, beste);
    return { id: ids[nummern[beste]], abstand: punkt.distanceTo(strahl.ray.origin), punkt, daneben: true };
  }
  return {
    ids,
    gruppe,
    /** Netz nur zum Rechnen, nicht in der Szene: die Teile, für die `regel(struktur)` gilt, in Weltkoordinaten. */
    auszug(regel) {
      const { position } = geometrie.attributes;
      const ecken = flaechen.flatMap((f, i) => (regel(nachId.get(ids[i])) ? f : []));
      const eigene = new THREE.BufferGeometry();
      eigene.setAttribute("position", new THREE.Float32BufferAttribute(ecken.flatMap((k) => [position.getX(k), position.getY(k), position.getZ(k)]), 3));
      return new THREE.Mesh(eigene, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    },
    /** Nur Gefäße zeigen, für die `regel(gefaess)` gilt (Regionsfilter); andere sind auch nicht antippbar. */
    zeigeNur(regel) {
      geometrie.setIndex(flaechen.flatMap((f, i) => (regel(nachId.get(ids[i])) ? f : [])));
      ecken = null;
      geometrie.computeBoundingSphere();
      viewer.zeichneBald();
    },
    markiere(id) {
      uWahl.value = id ? ids.indexOf(id) : -1;
      viewer.zeichneBald();
    },
    /** Box in Weltkoordinaten, null ohne Netz. */
    kasten: (id) => kaesten[ids.indexOf(id)] ?? null,
    /** Mitte und Radius für den Kameraflug. */
    rahmen(id) {
      const kugel = kaesten[ids.indexOf(id)].getBoundingSphere(new THREE.Sphere());
      return { mitte: kugel.center, radius: Math.max(kugel.radius, 0.05) };
    },
    /** Dasselbe für alle zusammen. */
    rahmenAlle() {
      const kugel = kaesten.reduce((k, x) => k.union(x), new THREE.Box3()).getBoundingSphere(new THREE.Sphere());
      return { mitte: kugel.center, radius: kugel.radius };
    },
    /** Vorderstes Gefäß unter einer Fensterposition: { id, abstand, punkt }, sonst null; `daneben`: knapp verfehlt (`fang`). */
    trefferBei(x, y) {
      const rahmen = viewer.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(((x - rahmen.left) / rahmen.width) * 2 - 1, 1 - ((y - rahmen.top) / rahmen.height) * 2);
      viewer.kamera.updateMatrixWorld();
      strahl.setFromCamera(ndc, viewer.kamera);
      const alle = strahl.intersectObject(netz, false);
      const durch = (t) => form.durchlaessig?.(nachId.get(ids[nummern[t.face.a]]));
      // Durch Durchscheinendes hindurch gewinnt, was gleich dahinter liegt (Drüsenlappen im Brustkörper).
      const t = (alle[0] && durch(alle[0]) && alle.find((x) => !durch(x) && x.distance - alle[0].distance < DAHINTER)) || alle[0];
      if (t) return { id: ids[nummern[t.face.a]], abstand: t.distance, punkt: t.point };
      return form.fang ? naechste(ndc, rahmen) : null;
    },
  };
}

/** Gefäße und Lymphknoten: deckend, über den Muskeln ein zweites Mal durchscheinend. */
export function baueRoehren(THREE, geometrie, uWahl, viewer) {
  const material = (deckung) =>
    new THREE.ShaderMaterial({ uniforms: { uWahl, uDeckung: { value: deckung } }, vertexShader: ECKEN, fragmentShader: FLAECHE });
  const netz = new THREE.Mesh(geometrie, material(1));
  const durchschein = new THREE.Mesh(geometrie, Object.assign(material(DURCHSCHEIN), { transparent: true, depthTest: false, depthWrite: false }));
  durchschein.renderOrder = 2;
  return { netze: [netz, durchschein], vorBild: () => (durchschein.visible = Boolean(viewer.ebenen.get("muskeln")?.visible)) };
}

export const ECKEN = /* glsl */ `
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
  gl_FragColor = vec4(farbe, vWahl > 0.5 ? max(uDeckung, 0.75) : uDeckung); // gewählt auch hinter Muskeln deutlich
}`;
