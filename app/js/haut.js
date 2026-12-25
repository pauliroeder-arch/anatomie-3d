// Haut in 3D (P11): halbdurchsichtige Körperoberfläche über allem, Marker an den tastbaren Stellen und die Punkte der
// Tast-Übung. Die Haut steht bewusst nicht in den `ebenen` des Viewers: Tipps gehen durch sie hindurch auf das, was
// darunter liegt; nur die Tast-Übung fragt sie ausdrücklich (`trefferBei`).
import { formeNetz, hautpunkt } from "./koerperform.js";
import { istPuls } from "./tasten.js";

const HAUTTON = 0xd6ad93; // warm und neutral
const RING = [0.561, 0.816, 0.961]; // Marker: Eisblau
const RING_PULS = [1, 0.541, 0.525]; // Pulsstellen: das Rot der Arterien-Karten
export const STANDARD_DECKKRAFT = 0.35;
export const MIN_DECKKRAFT = 0.1;
export const MAX_DECKKRAFT = 0.7;
export const MARKER_PX = 15; // Durchmesser eines Rings in CSS-Pixeln
const FANG_PX = 20; // um einen Marker zählt ein Tipp noch

/** Lädt die Haut (ArrayBuffer eines GLB) in die Szene des Viewers. `punkte`: Tasteinträge ({ id, anker, haut }). */
export async function erstelleHaut(viewer, puffer, punkte) {
  const [THREE, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import("three"),
    import("three/addons/loaders/GLTFLoader.js"),
    import("three/addons/libs/meshopt_decoder.module.js"),
  ]);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(puffer, "");
  let netz = null;
  gltf.scene.traverse((objekt) => {
    if (!netz && objekt.isMesh) netz = objekt;
  });
  if (!netz) throw new Error("Haut: kein Netz");

  // Eigener kleiner Shader statt PBR: die Haut deckt viel Fläche, das hält die Bildzeit klein. Licht von der Kamera,
  // zum Rand hin etwas dichter: die Kontur ist klar, die Mitte lässt Knochen durchscheinen.
  const material = new THREE.ShaderMaterial({
    uniforms: { uFarbe: { value: new THREE.Color().setHex(HAUTTON, THREE.LinearSRGBColorSpace) }, uDeckung: { value: STANDARD_DECKKRAFT } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
varying float vZugewandt;
void main() {
  vec4 ort = modelViewMatrix * vec4(position, 1.0);
  vZugewandt = dot(normalize(normalMatrix * normal), normalize(-ort.xyz));
  gl_Position = projectionMatrix * ort;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uFarbe;
uniform float uDeckung;
varying float vZugewandt;
void main() {
  float z = clamp(abs(vZugewandt), 0.0, 1.0);
  float rand = 1.0 - z;
  gl_FragColor = vec4(uFarbe * (0.55 + 0.35 * z), uDeckung * (0.65 + 1.4 * rand * rand));
}`,
  });
  netz.material = material;
  netz.renderOrder = 3;
  netz.frustumCulled = false;
  const gruppe = gltf.scene;
  gruppe.visible = false;
  gruppe.name = "haut";
  viewer.szene.add(gruppe);
  gruppe.updateMatrixWorld(true);

  // ---------- Marker ----------
  const orte = punkte.flatMap((t) =>
    t.haut.map((p, i) => {
      const haut = new THREE.Vector3(...p);
      const aussen = haut.clone().sub(new THREE.Vector3(...(t.anker[i] ?? p)));
      return { id: t.id, puls: istPuls(t), haut, aussen: aussen.lengthSq() > 1e-10 ? aussen.normalize() : null };
    }),
  );
  // Ein Marker je Eintrag und Seite (nicht je Punkt eines Randes): der mittlere seiner Punkte.
  const marker = [];
  for (const t of punkte) {
    const eigene = orte.filter((o) => o.id === t.id);
    const seiten = [eigene.filter((o) => o.haut.x <= 0.004), eigene.filter((o) => o.haut.x > 0.004)];
    for (const liste of seiten) if (liste.length) marker.push(liste[Math.floor(liste.length / 2)]);
  }
  const zeigt = new Array(marker.length).fill(false);
  const ringe = punktwolke(THREE, marker.map((m) => m.haut), RING_SHADER, MARKER_PX, () => pruefeSeiten());
  ringe.geometry.setAttribute("an", new THREE.BufferAttribute(new Float32Array(marker.length), 1));
  ringe.geometry.setAttribute("farbe", new THREE.Float32BufferAttribute(marker.flatMap((m) => (m.puls ? RING_PULS : RING)), 3));
  ringe.visible = false;
  const blick = new THREE.Vector3();
  // Marker auf der abgewandten Seite bleiben weg (sonst leuchtete alles durch den ganzen Körper).
  const vorne = (m) => !m.aussen || blick.copy(viewer.kamera.position).sub(m.haut).normalize().dot(m.aussen) > 0.15;
  function pruefeSeiten() {
    const an = ringe.geometry.getAttribute("an");
    marker.forEach((m, i) => {
      zeigt[i] = vorne(m);
      an.array[i] = zeigt[i] ? 1 : 0;
    });
    an.needsUpdate = true;
  }
  viewer.szene.add(ringe);
  // Körperform: Haut, Marker und Tastpunkte wandern mit; bei der Frau hebt sich die Haut vor die Brust.
  for (const m of marker) m.urform = m.haut.clone();
  viewer.beiForm((feld) => {
    formeNetz(THREE, netz, feld, { danach: feld?.haut?.netz });
    const lage = ringe.geometry.getAttribute("position");
    marker.forEach((m, i) => {
      if (feld) m.haut.fromArray(hautpunkt(feld, m.urform.toArray()));
      else m.haut.copy(m.urform);
      lage.setXYZ(i, m.haut.x, m.haut.y, m.haut.z);
    });
    lage.needsUpdate = true;
  });

  // ---------- Punkte der Übung ----------
  const tipp = punktwolke(THREE, [new THREE.Vector3()], TIPP_SHADER, 18);
  const ziel = punktwolke(THREE, [new THREE.Vector3()], ZIEL_SHADER, 34);
  const linie = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0xf2ede2, transparent: true, opacity: 0.9, depthTest: false }),
  );
  linie.renderOrder = 4;
  linie.frustumCulled = false;
  for (const o of [tipp, ziel, linie]) {
    o.visible = false;
    viewer.szene.add(o);
  }
  const setze = (objekt, p) => {
    objekt.visible = Boolean(p);
    if (!p) return;
    objekt.geometry.getAttribute("position").setXYZ(0, ...p);
    objekt.geometry.getAttribute("position").needsUpdate = true;
  };

  const strahl = new THREE.Raycaster();
  const haut = {
    netz,
    sichtbar: () => gruppe.visible,
    zeige(an) {
      gruppe.visible = Boolean(an);
      if (!an) ringe.visible = false;
      viewer.zeichneBald();
    },
    marker(an) {
      ringe.visible = Boolean(an) && gruppe.visible;
      viewer.zeichneBald();
    },
    markerSichtbar: () => (ringe.visible ? marker.filter((_, i) => zeigt[i]).map((m) => ({ id: m.id, punkt: m.haut.toArray() })) : []),
    deckkraft(anteil) {
      material.uniforms.uDeckung.value = Math.min(MAX_DECKKRAFT, Math.max(MIN_DECKKRAFT, anteil));
      viewer.zeichneBald();
    },
    deckkraftWert: () => material.uniforms.uDeckung.value,
    /** Stelle der Haut unter einer Fensterposition (CSS-Pixel) als [x, y, z], sonst null. */
    trefferBei(x, y) {
      const rahmen = viewer.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(((x - rahmen.left) / rahmen.width) * 2 - 1, 1 - ((y - rahmen.top) / rahmen.height) * 2);
      viewer.kamera.updateMatrixWorld();
      strahl.setFromCamera(ndc, viewer.kamera);
      return strahl.intersectObject(netz, false)[0]?.point.toArray() ?? null;
    },
    /** Sichtbarer Marker unter einer Fensterposition ({ id, x }: x sagt die Seite), sonst null. */
    markerBei(x, y) {
      if (!ringe.visible) return null;
      let gefunden = null;
      let naechster = FANG_PX;
      marker.forEach((m, i) => {
        if (!zeigt[i]) return;
        const p = viewer.bildschirmPosition(m.haut);
        const d = Math.hypot(p.x - x, p.y - y);
        if (p.sichtbar && d <= naechster) {
          gefunden = { id: m.id, x: m.haut.x };
          naechster = d;
        }
      });
      return gefunden;
    },
    /** Auflösung der Übung: `getippt` (oder null), `richtig` (der echte Punkt) und die Linie dazwischen. */
    zeigeAufloesung(getippt, richtig) {
      setze(tipp, getippt);
      setze(ziel, richtig);
      linie.visible = Boolean(getippt && richtig);
      if (linie.visible) {
        const lage = linie.geometry.getAttribute("position");
        lage.setXYZ(0, ...getippt);
        lage.setXYZ(1, ...richtig);
        lage.needsUpdate = true;
      }
      viewer.zeichneBald();
    },
  };
  return haut;
}

/** Punkte mit fester Größe am Bildschirm, immer obenauf. */
function punktwolke(THREE, orte, fragment, px, vorZeichnen) {
  const geometrie = new THREE.BufferGeometry().setFromPoints(orte);
  const material = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: px } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
uniform float uPx;
attribute float an;
attribute vec3 farbe;
varying float vAn;
varying vec3 vFarbe;
void main() {
  vAn = an;
  vFarbe = farbe;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uPx;
}`,
    fragmentShader: fragment,
  });
  const punkte = new THREE.Points(geometrie, material);
  punkte.frustumCulled = false;
  punkte.renderOrder = 5;
  // Punktgröße in Geräte-Pixeln: folgt dem Pixelverhältnis (in Bewegung niedriger).
  punkte.onBeforeRender = (renderer) => {
    material.uniforms.uPx.value = px * renderer.getPixelRatio();
    vorZeichnen?.();
  };
  return punkte;
}

const RING_SHADER = /* glsl */ `
varying float vAn;
varying vec3 vFarbe;
void main() {
  if (vAn < 0.5) discard;
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float ring = smoothstep(0.46, 0.58, r) * (1.0 - smoothstep(0.74, 0.86, r));
  float saum = smoothstep(0.26, 0.4, r) * (1.0 - smoothstep(0.88, 1.0, r));
  float deckung = max(ring, saum * 0.55);
  if (deckung <= 0.02) discard;
  vec3 farbe = mix(vec3(0.075, 0.102, 0.129), vFarbe, ring);
  gl_FragColor = vec4(farbe, deckung * 0.95);
}`;
const TIPP_SHADER = /* glsl */ `
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float deckung = 1.0 - smoothstep(0.85, 1.0, r);
  if (deckung <= 0.0) discard;
  gl_FragColor = vec4(mix(vec3(0.97, 0.95, 0.9), vec3(0.075, 0.102, 0.129), smoothstep(0.5, 0.62, r)), deckung);
}`;
const ZIEL_SHADER = /* glsl */ `
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float kern = 1.0 - smoothstep(0.24, 0.32, r);
  float ring = smoothstep(0.58, 0.66, r) * (1.0 - smoothstep(0.8, 0.88, r));
  float dunkel = (1.0 - smoothstep(0.92, 1.0, r)) * (smoothstep(0.46, 0.56, r)) + (1.0 - smoothstep(0.4, 0.46, r));
  float deckung = max(max(kern, ring), dunkel * 0.5);
  if (deckung <= 0.02) discard;
  gl_FragColor = vec4(mix(vec3(0.075, 0.102, 0.129), vec3(0.42, 0.79, 1.0), max(kern, ring)), deckung);
}`;
