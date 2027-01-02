// Ursprung und Ansatz am Knochen: Knopf „Am Knochen“ der Muskelkarte. Die Knochen mit Flächen stehen normal da, der Rest
// des Skeletts und der Muskel sind durchsichtig; der Ursprung ist rot, der Ansatz blau. Die Leiste oben ist die Legende.
// Zuordnung: content/ansatzflaechen.toml, Modell: pipeline/build_ansaetze.py (nur rechts, links wird gespiegelt).
import { ANSATZKNOCHEN } from "./ansatzknochen.js";
import { formeNetz } from "./koerperform.js";

export const FARBEN = { u: 0xf0524f, a: 0x3f9bff };
const NAME = { u: "Ursprung", a: "Ansatz" };
const FEHLT = "in der 3D-Vorlage nicht eingezeichnet";

/** „sartorius-r“ → „sartorius“ */
const ohneSeite = (id) => id.replace(/-[rl]$/, "");

/** Flächen eines Muskels: { name, seiten: ["r"], u: [Knochen-IDs], a: [...] }, sonst null. Ein Muskel ohne Seite
 *  (Diaphragma) zeigt beide Seiten. */
export function flaechenVon(id) {
  const name = ohneSeite(id);
  const eintrag = ANSATZKNOCHEN[name];
  if (!eintrag) return null;
  const seiten = name === id ? ["r", "l"] : [id.at(-1)];
  const knochen = (liste) => [...new Set((liste ?? []).flatMap((k) => seiten.map((s) => k.replace(/-r$/, `-${s}`))))];
  return { name, seiten, u: knochen(eintrag.u), a: knochen(eintrag.a) };
}

/** Text der Kartenzeile „**U:** …“ bzw. „**A:** …“; mehrere werden verbunden. */
export function kartenText(struktur, art) {
  const marke = `**${art.toUpperCase()}:**`;
  return (struktur.kern ?? []).filter((z) => z.startsWith(marke)).map((z) => z.slice(marke.length).replaceAll("**", "").trim()).join(" ");
}

const STIL = `
.ansatz-leiste {
  position: fixed; z-index: 7; left: var(--saum); right: var(--saum); top: calc(var(--sicher-oben, 10px) + var(--kopf-h, 56px) + 64px); max-width: 26rem; margin: 0 auto; padding: var(--a2) var(--a4) var(--a3);
  border-radius: 18px; max-height: 44svh; overflow: auto; overscroll-behavior: contain; color: var(--text, #eee8dc);
  background: var(--glas-flaeche, rgb(20 25 37 / .92)); border: 1px solid var(--haar); box-shadow: var(--schatten-glas, 0 8px 30px rgb(0 0 0 / .5));
}
.ansatz-leiste .kopfzeile { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); }
.ansatz-leiste h2 { margin: 0; font: 600 var(--s-gross)/1.25 var(--ui); color: var(--an, #fff); }
.ansatz-leiste button { flex: none; min-height: 44px; padding: 0 var(--a4); border-radius: 22px; font-weight: 600; }
.ansatz-leiste > button { width: 100%; margin-top: var(--a3); }
.ansatz-leiste dl { margin: var(--a2) 0 0; display: grid; gap: var(--a2); }
.ansatz-leiste dl > div { display: grid; grid-template-columns: 14px minmax(0, 1fr); gap: 0 var(--a2); }
.ansatz-leiste dl > div::before { content: ""; width: 14px; height: 14px; margin-top: 2px; border-radius: 4px; background: var(--flaeche); }
.ansatz-leiste dl > div[data-fehlt]::before { background: none; box-shadow: inset 0 0 0 1.5px var(--flaeche); }
.ansatz-leiste dt { font: 600 var(--s-text)/1.3 var(--ui, system-ui, sans-serif); }
.ansatz-leiste dd { grid-column: 2; margin: 0; font-size: var(--s-klein); line-height: 1.35; }
.ansatz-leiste dd + dd, .ansatz-leiste .stand { color: var(--leise, #9ba2b4); font-size: var(--s-klein); }
.ansatz-leiste .stand { margin: var(--a2) 0 0; }
.ansatz-leiste .stand:empty { display: none; }
body:has(.ansatz-leiste) .gesten { visibility: hidden; } /* die Gesten-Hilfe läge am Handy auf den Flächen */
@media (min-width: 900px) and (min-height: 501px) { .ansatz-leiste { right: calc(var(--panel, 20rem) + var(--rand, 12px) + 10px); } }
@media (orientation: landscape) and (max-height: 500px) {
  .ansatz-leiste { --oben: calc(var(--sicher-oben, 10px) + var(--kopf-h, 56px) + 58px); top: var(--oben); left: auto; right: var(--sq-rechts, 10px); margin: 0; width: var(--sq-spalte, 17rem); max-height: calc(100svh - var(--oben) - 10px); }
}
@media (max-width: 899.98px), (max-height: 500px) { body:is(.suche-offen, :has(:is(#heute, #ebenen-blatt):not([hidden]))) .ansatz-leiste { visibility: hidden; } }
`;

/** `atlas` braucht: viewer, auswahl(), karteAn(an), zeigeEbene(name, an), ebenenAn(), rueckweg, tasten (Haut). `ladeModell()` gibt die
 *  Bytes des Modells, `isoliereZurueck()` stellt die Isolierung des Nutzers wieder her. */
export function erstelleAnsaetze({ atlas, dokument, ladeModell, isoliereZurueck }) {
  /** Modell in der Szene, einmal geladen; nach einem Fehler beim nächsten Mal neu. */
  const lade = () => (netze ??= ladeModell().then((puffer) => erstelleNetze(atlas.viewer, puffer)).catch((fehler) => {
    netze = null;
    throw fehler;
  }));
  let netze = null; // Versprechen auf das geladene Modell; nach einem Fehler wieder null
  let modus = null; // { id, leiste, ausloeser, knochenVorher }
  let zaehler = 0; // verwirft überholte Starts

  const neu = (tag, klasse, text) => {
    const knoten = dokument.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  };
  const stil = dokument.createElement("style");
  stil.textContent = STIL;
  dokument.head.append(stil);

  function legende(struktur, f) {
    const leiste = neu("section", "ansatz-leiste glas");
    leiste.setAttribute("aria-label", `Ursprung und Ansatz: ${struktur.latein}`);
    const kopf = neu("div", "kopfzeile");
    const titel = neu("h2", "", struktur.latein);
    titel.lang = "la";
    const fertig = neu("button", "leise-knopf", "Fertig");
    fertig.type = "button";
    fertig.addEventListener("click", () => (beende(), holeInsBild(struktur.id)));
    kopf.append(titel, fertig);
    const liste = neu("dl");
    for (const art of ["u", "a"]) {
      const block = neu("div");
      block.style.setProperty("--flaeche", `#${FARBEN[art].toString(16).padStart(6, "0")}`);
      block.append(neu("dt", "", NAME[art]), neu("dd", "", kartenText(struktur, art)));
      if (!f[art].length) {
        block.dataset.fehlt = "";
        block.append(neu("dd", "", FEHLT));
      }
      liste.append(block);
    }
    const stand = neu("p", "stand", "Flächen werden geladen …");
    stand.setAttribute("role", "status");
    leiste.append(kopf, liste, stand);
    if (atlas.ansatzuebung?.hat(struktur.id)) {
      const zeigen = neu("button", "leise-knopf", "Selbst zeigen");
      zeigen.type = "button";
      zeigen.addEventListener("click", () => (beende(), atlas.ansatzuebung.starte({ muskel: ohneSeite(struktur.id) })));
      leiste.append(zeigen);
    }
    dokument.body.append(leiste);
    return { leiste, stand, fertig };
  }

  async function starte(struktur, { tastatur = false, ausloeser = null } = {}) {
    const f = flaechenVon(struktur.id);
    if (!f || !atlas.viewer) return false;
    beende({ karteZeigen: false });
    const mein = ++zaehler;
    const { leiste, stand, fertig } = legende(struktur, f);
    modus = { id: struktur.id, leiste, ausloeser, knochenVorher: atlas.ebenenAn().knochen };
    atlas.karteAn(false);
    atlas.tasten?.hautRuhen("ansaetze", true);
    atlas.rueckweg?.halte("ansaetze", () => beende());
    if (tastatur) fertig.focus({ preventScroll: true });
    try {
      const modell = await lade();
      if (mein !== zaehler) return false; // inzwischen beendet
      if (!modus.knochenVorher) await atlas.zeigeEbene("knochen", true);
      if (mein !== zaehler) return false;
      atlas.viewer.holeAlleZurueck(); // sonst schwebten die Flächen eines weggenommenen Knochens frei
      atlas.regionAusser([...f.u, ...f.a]);
      const rahmen = modell.zeige(f);
      atlas.viewer.zeigeAnsaetze([...f.u, ...f.a], struktur.id);
      atlas.viewer.fliegeZuAus(rahmen, besterBlick(rahmen.proben, (p, r) => atlas.viewer.verdecktVon(p, r, [...f.u, ...f.a]), atlas.viewer.blickrichtung()));
      stand.textContent = "";
      return true;
    } catch (fehler) {
      console.error("Ansatzflächen nicht geladen:", fehler);
      if (mein === zaehler) stand.textContent = "Die Flächen konnten nicht geladen werden. Bitte später noch einmal versuchen.";
      return false;
    }
  }

  /** Die Karte ist wieder da und kann den Muskel verdecken: Dann rückt er darüber. Steht er schon frei, bleibt der Blick. */
  function holeInsBild(id) {
    const rahmen = atlas.auswahl?.() === id && atlas.viewer?.rahmenVonObjekten?.([id]);
    if (rahmen && !atlas.viewer.liegtFrei(rahmen)) atlas.viewer.fliegeZu(rahmen);
  }

  /** Zurück zur normalen Ansicht; die Muskelkarte kommt wieder (außer mit `karteZeigen: false`). */
  function beende({ karteZeigen = true } = {}) {
    zaehler += 1;
    if (!modus) return;
    const { leiste, ausloeser, knochenVorher } = modus;
    const hatteFokus = leiste.contains(dokument.activeElement);
    modus = null;
    leiste.remove();
    atlas.rueckweg?.loese("ansaetze");
    atlas.tasten?.hautRuhen("ansaetze", false);
    netze?.then((modell) => !modus && modell.verberge(), () => {});
    atlas.viewer?.zeigeAnsaetze(null);
    atlas.regionAusser([]);
    isoliereZurueck();
    if (!knochenVorher) atlas.zeigeEbene("knochen", false);
    if (karteZeigen) atlas.karteAn(true);
    if (hatteFokus && karteZeigen) (dokument.querySelector("#karte .art-ansaetze") ?? ausloeser)?.focus?.({ preventScroll: true });
  }

  return {
    hat: (id) => Boolean(flaechenVon(id)),
    starte,
    beende,
    offen: () => Boolean(modus),
    lade,
  };
}

/** Das Modell in der Szene. `zeige` blendet die Flächen eines Muskels ein und gibt ihren Rahmen mit Blickrichtung zurück. */
async function erstelleNetze(viewer, puffer) {
  const [THREE, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import("three"),
    import("three/addons/loaders/GLTFLoader.js"),
    import("three/addons/libs/meshopt_decoder.module.js"),
  ]);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(puffer, "");
  gltf.scene.updateMatrixWorld(true);
  const quellen = new Map();
  for (const knoten of gltf.scene.children) {
    knoten.traverse((o) => {
      if (o.isMesh && !quellen.has(knoten.name)) quellen.set(knoten.name, o);
    });
  }
  viewer.beiForm((feld) => {
    for (const quelle of quellen.values()) formeNetz(THREE, quelle, feld);
  });
  const material = Object.fromEntries(
    Object.entries(FARBEN).map(([art, farbe]) => [
      art,
      new THREE.ShaderMaterial({
        uniforms: { uFarbe: { value: new THREE.Color().setHex(farbe, THREE.LinearSRGBColorSpace) } },
        side: THREE.DoubleSide,
        // Knapp vor dem Knochen: ohne Flimmern, auch aus der Ferne
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        vertexShader: `
varying float vLicht;
void main() {
  vec4 ort = modelViewMatrix * vec4(position, 1.0);
  vLicht = abs(dot(normalize(normalMatrix * normal), normalize(-ort.xyz)));
  gl_Position = projectionMatrix * ort;
}`,
        fragmentShader: `
uniform vec3 uFarbe;
varying float vLicht;
void main() { gl_FragColor = vec4(uFarbe * (0.5 + 0.5 * vLicht), 1.0); }`,
      }),
    ]),
  );
  const tippKugel = new THREE.Mesh(new THREE.SphereGeometry(0.003, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd76a, depthTest: false, transparent: true, toneMapped: false }));
  tippKugel.renderOrder = 20;
  const gruppe = new THREE.Group();
  gruppe.name = "ansaetze";
  viewer.szene.add(gruppe);

  return {
    /** `arten`: nur Ursprung oder nur Ansatz; `tipp` [x, y, z]: Kugel an der getippten Stelle. */
    zeige({ name, seiten, arten = ["u", "a"], tipp = null }) {
      gruppe.clear();
      const kasten = new THREE.Box3();
      const proben = []; // je Fläche: [{ punkt, normale }]
      for (const seite of seiten) {
        for (const art of arten) {
          const quelle = quellen.get(`${name}__${art}`);
          if (!quelle) continue;
          const netz = new THREE.Mesh(quelle.geometry, material[art]);
          netz.matrixAutoUpdate = false;
          netz.matrix.copy(quelle.matrixWorld);
          if (seite === "l") netz.matrix.premultiply(new THREE.Matrix4().makeScale(-1, 1, 1));
          netz.frustumCulled = false;
          gruppe.add(netz);
          netz.updateMatrixWorld(true);
          kasten.expandByObject(netz, true);
          proben.push(probenVon(THREE, netz));
        }
      }
      if (tipp) {
        tippKugel.position.set(...tipp);
        gruppe.add(tippKugel);
      }
      gruppe.visible = true;
      viewer.zeichneBald();
      const kugel = kasten.getBoundingSphere(new THREE.Sphere());
      return { mitte: kugel.center, radius: Math.max(kugel.radius, 0.04), proben };
    },
    /** Abstand eines Weltpunkts zur Fläche: { cm, seite }, die nähere Körperseite zählt; ohne Fläche Infinity. */
    abstand(name, art, punkt) {
      const quelle = quellen.get(`${name}__${art}`);
      if (!quelle) return { cm: Infinity, seite: "r" };
      const { position } = quelle.geometry.attributes;
      const ecken = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(quelle.matrixWorld));
      const index = quelle.geometry.index.array;
      const dreieck = new THREE.Triangle();
      const naechster = new THREE.Vector3();
      const bis = (p) => {
        let beste = Infinity;
        for (let i = 0; i < index.length; i += 3) {
          dreieck.set(ecken[index[i]], ecken[index[i + 1]], ecken[index[i + 2]]).closestPointToPoint(p, naechster);
          beste = Math.min(beste, naechster.distanceTo(p));
        }
        return beste * 100;
      };
      const r = bis(new THREE.Vector3(...punkt));
      const l = bis(new THREE.Vector3(-punkt[0], punkt[1], punkt[2]));
      return r <= l ? { cm: r, seite: "r" } : { cm: l, seite: "l" };
    },
    /** Der von zwei Blicken (vom Punkt zur Kamera), aus dem mehr von der Fläche frei zu sehen ist; bei Gleichstand der erste. */
    freierBlick(name, art, [erster, zweiter], verdeckt) {
      const proben = probenVon(THREE, quellen.get(`${name}__${art}`));
      const [a, b] = [erster, zweiter].map((r) => sichtbare(proben, r, verdeckt));
      return b > a ? zweiter : erster;
    },
    verberge() {
      gruppe.clear();
      gruppe.visible = false;
      viewer.zeichneBald();
    },
    gruppe,
  };
}

const PROBEN = 10; // Punkte je Fläche, an denen geprüft wird, ob sie zu sehen ist
const GENAU = 14; // so viele der aussichtsreichsten Blickrichtungen werden auf Verdeckung geprüft

/** Gleichmäßig verteilte Punkte der Fläche mit Normale, als Zahlen in Weltkoordinaten. */
function probenVon(THREE, netz) {
  const { position, normal } = netz.geometry.attributes;
  const drehung = new THREE.Matrix3().getNormalMatrix(netz.matrixWorld);
  const v = new THREE.Vector3();
  return Array.from({ length: PROBEN }, (_, i) => {
    const k = Math.floor(((i + 0.5) / PROBEN) * position.count);
    const punkt = v.fromBufferAttribute(position, k).applyMatrix4(netz.matrixWorld).toArray();
    return { punkt, normale: v.fromBufferAttribute(normal, k).applyMatrix3(drehung).normalize().toArray() };
  });
}

const mal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Wie viele der Punkte aus dieser Richtung zu sehen sind: der Kamera zugewandt und kein Knochen davor. */
export const sichtbare = (proben, richtung, verdeckt) => proben.filter((p) => mal(p.normale, richtung) > 0 && !verdeckt(p.punkt, richtung)).length;

/** Blickrichtung (von der Mitte zur Kamera), aus der alle Flächen möglichst gut zu sehen sind: Die am schlechtesten
 *  sichtbare zählt am meisten. `proben`: je Fläche [{ punkt, normale }]; `verdeckt(punkt, richtung)`: Liegt ein Knochen davor?
 *  Bei Gleichstand gewinnt, was dem `jetzt`igen Blick näher ist. */
export function besterBlick(proben, verdeckt, jetzt) {
  const richtungen = [];
  for (const hoehe of [0, 0.35, -0.35]) {
    for (let i = 0; i < 16; i += 1) {
      const winkel = (i * Math.PI) / 8;
      richtungen.push([Math.sin(winkel) * Math.cos(hoehe), Math.sin(hoehe), Math.cos(winkel) * Math.cos(hoehe)]);
    }
  }
  const note = (richtung, frei) => {
    const anteile = proben.map((liste) => liste.reduce((s, p) => s + Math.min(1, Math.max(0, mal(p.normale, richtung) * 1.6)) * (frei(p) ? 1 : 0), 0) / liste.length);
    return 2 * Math.min(...anteile) + anteile.reduce((s, a) => s + a, 0) / anteile.length + 0.05 * mal(richtung, jetzt) - 0.1 * Math.abs(richtung[1]);
  };
  const vorauswahl = richtungen.map((richtung) => ({ richtung, note: note(richtung, () => true) })).sort((a, b) => b.note - a.note).slice(0, GENAU);
  let bester = null;
  for (const { richtung, note: hoechstens } of vorauswahl) {
    if (bester && hoechstens <= bester.note) break; // verdeckt wird es nur schlechter
    const wert = note(richtung, (p) => mal(p.normale, richtung) > 0 && !verdeckt(p.punkt, richtung));
    if (!bester || wert > bester.note) bester = { richtung, note: wert };
  }
  return bester.richtung;
}
