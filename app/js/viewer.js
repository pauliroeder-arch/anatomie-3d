// 3D-Ansicht: Laden mit Fortschritt, Knochenmaterial, Licht, Kamera und Steuerung.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const KNOCHEN = 0xdccfb2;
const KARMIN = 0xc1121f;
export const MAX_ANKER = 8;
const BLAESSE = 0.55;
// Von der Modellmitte zur Kamera: rechts vorne, leicht von oben (App-Achsen: y oben, z vorne, Körper rechts = −x).
const BLICK = new THREE.Vector3(-0.45, 0.12, 1).normalize();

/** Lädt das Modell und baut die Ansicht. Bei einem Fehler: `beiFehler(fehler)`, dann wird das Versprechen verworfen. */
export async function erstelleViewer(
  container,
  { beiFortschritt = () => {}, beiFehler = () => {}, modell = "models/knochen.glb" } = {},
) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    const puffer = await ladeMitFortschritt(modell, beiFortschritt);
    const gltf = await new GLTFLoader().parseAsync(puffer, "");
    return new Viewer(container, renderer, gltf.scene);
  } catch (fehler) {
    renderer?.dispose();
    beiFehler(fehler);
    throw fehler;
  }
}

/** fetch mit Fortschritt in Bytes; die Gesamtgröße ist 0, wenn der Server sie nicht verlässlich nennt. */
export async function ladeMitFortschritt(adresse, beiFortschritt) {
  const antwort = await fetch(adresse);
  if (!antwort.ok) throw new Error(`${adresse}: HTTP ${antwort.status}`);
  const kodiert = (antwort.headers.get("content-encoding") ?? "identity") !== "identity";
  let gesamt = kodiert ? 0 : Number(antwort.headers.get("content-length")) || 0;
  beiFortschritt(0, gesamt);
  if (!antwort.body) {
    const alles = await antwort.arrayBuffer();
    beiFortschritt(alles.byteLength, gesamt && alles.byteLength);
    return alles;
  }
  const leser = antwort.body.getReader();
  const stuecke = [];
  let geladen = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    stuecke.push(value);
    geladen += value.byteLength;
    if (gesamt && geladen > gesamt) gesamt = 0;
    beiFortschritt(geladen, gesamt);
  }
  const alles = new Uint8Array(geladen);
  let stelle = 0;
  for (const stueck of stuecke) {
    alles.set(stueck, stelle);
    stelle += stueck.byteLength;
  }
  return alles.buffer;
}

class Viewer {
  #geplant = false;

  constructor(container, renderer, modell) {
    this.container = container;
    this.renderer = renderer;
    this.szene = new THREE.Scene();
    this.kamera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
    this.grund = { value: new THREE.Vector3(1, 1, 1) };
    this.objekte = new Map();

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.append(renderer.domElement);

    // Licht: Himmel und Boden, dazu Haupt- und Gegenlicht, die mit der Kamera mitgehen.
    this.szene.add(new THREE.HemisphereLight(0xfff6ea, 0x4f4840, 1.2));
    const ziel = new THREE.Object3D();
    ziel.position.set(0, 0, -1);
    const haupt = new THREE.DirectionalLight(0xfffaf2, 2.4);
    haupt.position.set(1.2, 1.5, 1.2);
    haupt.target = ziel;
    const gegen = new THREE.DirectionalLight(0xe4ecff, 1.1);
    gegen.position.set(-1.2, 0.8, -2.5);
    gegen.target = ziel;
    this.kamera.add(ziel, haupt, gegen);
    this.szene.add(this.kamera);

    // Ein benannter Knoten je Knochen (Name = ID), das Netz hängt darunter.
    for (const knoten of modell.children) {
      let netz = null;
      knoten.traverse((objekt) => {
        if (!netz && objekt.isMesh) netz = objekt;
      });
      if (!netz || !knoten.name) continue;
      netz.material = knochenMaterial(this.grund);
      netz.userData.id = knoten.name;
      this.objekte.set(knoten.name, netz);
    }
    this.szene.add(modell);
    this.szene.updateMatrixWorld(true);
    this.box = new THREE.Box3().setFromObject(modell);

    this.steuerung = new OrbitControls(this.kamera, renderer.domElement);
    Object.assign(this.steuerung, {
      enableDamping: true,
      dampingFactor: 0.12,
      minDistance: 0.08,
      maxDistance: 3,
      rotateSpeed: 0.8,
      zoomSpeed: 0.9,
    });
    this.steuerung.addEventListener("change", () => this.zeichneBald());

    this.setzeHintergrund();
    new MutationObserver(() => this.setzeHintergrund()).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => this.setzeHintergrund());

    this.groesse();
    this.startansicht();
    new ResizeObserver(() => this.groesse()).observe(container);
  }

  /** Hintergrund der Szene = Hintergrund der Seite (CSS --bg); auch Ziel der Blässe. */
  setzeHintergrund() {
    const farbe = getComputedStyle(document.body).backgroundColor;
    const zahlen = (farbe.match(/[\d.]+/g) ?? ["255", "255", "255"]).slice(0, 3).map(Number);
    const [r, g, b] = farbe.startsWith("color(") ? zahlen : zahlen.map((z) => z / 255);
    this.szene.background = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
    this.grund.value.set(r, g, b);
    this.zeichneBald();
  }

  groesse() {
    const breite = this.container.clientWidth;
    const hoehe = this.container.clientHeight;
    if (!breite || !hoehe) return;
    this.renderer.setSize(breite, hoehe, false);
    this.kamera.aspect = breite / hoehe;
    this.kamera.updateProjectionMatrix();
    this.zeichneBald();
  }

  /** Ganzes Modell, schräg von vorne. */
  startansicht() {
    const mitte = this.box.getCenter(new THREE.Vector3());
    this.steuerung.target.copy(mitte);
    this.kamera.position.copy(mitte).addScaledVector(BLICK, this.passendeEntfernung(mitte, BLICK));
    this.kamera.lookAt(mitte);
    this.steuerung.update();
    this.zeichneBald();
  }

  /** Abstand, bei dem alle Ecken der Modellbox ins Bild passen. */
  passendeEntfernung(mitte, richtung) {
    const vorne = richtung.clone().negate();
    const rechts = new THREE.Vector3().crossVectors(vorne, this.kamera.up).normalize();
    const oben = new THREE.Vector3().crossVectors(rechts, vorne);
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2));
    const tanH = tanV * this.kamera.aspect;
    const ecke = new THREE.Vector3();
    let entfernung = 0;
    for (let i = 0; i < 8; i++) {
      ecke
        .set(i & 1 ? this.box.max.x : this.box.min.x, i & 2 ? this.box.max.y : this.box.min.y, i & 4 ? this.box.max.z : this.box.min.z)
        .sub(mitte);
      const tiefe = ecke.dot(richtung);
      entfernung = Math.max(entfernung, tiefe + Math.abs(ecke.dot(rechts)) / tanH, tiefe + Math.abs(ecke.dot(oben)) / tanV);
    }
    return THREE.MathUtils.clamp(entfernung * 1.06, this.steuerung.minDistance, this.steuerung.maxDistance);
  }

  /** Sofort zeichnen (für Tests und Bildschirmfotos). */
  zeichne() {
    this.steuerung.update();
    this.renderer.render(this.szene, this.kamera);
  }

  /** Im nächsten Bild zeichnen; läuft weiter, solange die Dämpfung die Kamera noch bewegt. */
  zeichneBald() {
    if (this.#geplant) return;
    this.#geplant = true;
    requestAnimationFrame(() => {
      this.#geplant = false;
      const bewegt = this.steuerung.update();
      this.renderer.render(this.szene, this.kamera);
      if (bewegt) this.zeichneBald();
    });
  }

  /** Bildschirmposition (CSS-Pixel im Fenster) eines Weltpunkts [x, y, z] oder der Mitte eines Knochens. */
  bildschirmPosition(ziel) {
    const punkt = typeof ziel === "string" ? this.mitteVon(ziel) : new THREE.Vector3(...ziel);
    if (!punkt) return { x: 0, y: 0, sichtbar: false };
    const ndc = punkt.project(this.kamera);
    const rahmen = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rahmen.left + ((ndc.x + 1) / 2) * rahmen.width,
      y: rahmen.top + ((1 - ndc.y) / 2) * rahmen.height,
      sichtbar: Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && Math.abs(ndc.z) <= 1,
    };
  }

  mitteVon(id) {
    const netz = this.objekte.get(id);
    return netz ? new THREE.Box3().setFromObject(netz).getCenter(new THREE.Vector3()) : null;
  }

  /** Durchsicht aller Knochen, 0 (undurchsichtig) bis 0,8. */
  setzeDurchsicht(wert) {
    const anteil = THREE.MathUtils.clamp(Number(wert) || 0, 0, 0.8);
    for (const netz of this.objekte.values()) {
      const material = netz.material;
      if (material.transparent !== anteil > 0) {
        material.transparent = anteil > 0;
        material.needsUpdate = true;
      }
      material.opacity = 1 - anteil;
    }
    this.zeichneBald();
  }
}

const RAUSCHEN = /* glsl */ `
varying vec3 vWelt;
uniform vec3 uMarkPunkte[${MAX_ANKER}];
uniform int uMarkAnzahl;
uniform float uMarkRadius;
uniform vec3 uMarkFarbe;
uniform float uBlass;
uniform vec3 uGrund;
float zufall3(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float rauschen3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 w = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(zufall3(i), zufall3(i + vec3(1, 0, 0)), w.x), mix(zufall3(i + vec3(0, 1, 0)), zufall3(i + vec3(1, 1, 0)), w.x), w.y);
  float b = mix(mix(zufall3(i + vec3(0, 0, 1)), zufall3(i + vec3(1, 0, 1)), w.x), mix(zufall3(i + vec3(0, 1, 1)), zufall3(i + vec3(1, 1, 1)), w.x), w.y);
  return mix(a, b, w.z) * 2.0 - 1.0;
}
// Feine Knochenstruktur in Weltkoordinaten (Meter); verblasst, sobald ein Muster kleiner als ein Pixel wird.
float knochenStruktur(vec3 p) {
  float spur = length(fwidth(p));
  float grob = rauschen3(p * 180.0) * (1.0 - smoothstep(0.35, 1.0, spur * 180.0));
  float fein = rauschen3(p * 700.0) * (1.0 - smoothstep(0.35, 1.0, spur * 700.0));
  return clamp(0.65 * grob + 0.35 * fein, -1.0, 1.0);
}
`;

/** Knochenmaterial mit feiner Oberflächenstruktur, Markierung um bis zu 8 Anker (Task 7) und Blässe. */
function knochenMaterial(grund) {
  const material = new THREE.MeshStandardMaterial({ color: KNOCHEN, roughness: 0.8, metalness: 0 });
  const uniforms = {
    uMarkPunkte: { value: Array.from({ length: MAX_ANKER }, () => new THREE.Vector3()) },
    uMarkAnzahl: { value: 0 },
    uMarkRadius: { value: 0.01 },
    uMarkFarbe: { value: new THREE.Color(KARMIN) },
    uBlass: { value: 0 },
    uGrund: grund,
  };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWelt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${RAUSCHEN}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float struktur = knochenStruktur(vWelt);
diffuseColor.rgb *= 1.0 + 0.03 * struktur;
float abstand = 1e6;
for (int i = 0; i < ${MAX_ANKER}; i++) {
  if (i >= uMarkAnzahl) break;
  abstand = min(abstand, distance(vWelt, uMarkPunkte[i]));
}
float markierung = uMarkAnzahl > 0 ? 1.0 - smoothstep(uMarkRadius * 0.7, uMarkRadius, abstand) : 0.0;
diffuseColor.rgb = mix(diffuseColor.rgb, uMarkFarbe, markierung);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + 0.08 * struktur, 0.0, 1.0);",
      )
      .replace(
        "#include <colorspace_fragment>",
        `#include <colorspace_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uGrund, uBlass * ${BLAESSE.toFixed(2)});`,
      );
  };
  material.customProgramCacheKey = () => "knochen-1";
  return material;
}
