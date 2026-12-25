// Faszien und Septen: milchig durchscheinende Hüllen um die Muskeln und die Trennwände dazwischen. Schalter „Faszien“ im
// Ebenen-Blatt, beim Start aus; Steuerung, Karte und Laden wie bei den Gefäßen (gefaesse.js). Das Modell hat nur die rechte
// Seite, die linke wird gespiegelt. Quiz und Fortschritt kennen Faszien nicht.
import { ECKEN, erstelleZusatzebene, ladeZusatz } from "./gefaesse.js";
import { karteModell } from "./karte.js";

export const FARBEN = { huelle: 0xefe6d2, septum: 0xf0b45c }; // Septen wärmer, damit man sie durch die Hülle hindurch erkennt
const DECKUNG = 0.5; // Aufsicht; zum Rand hin dichter
const DURCHSCHEIN = 0.5; // die gewählte Faszie durch Muskeln hindurch, sonst wären Septen nicht zu sehen
const HINTER_MUSKEL = 0.003; // m: Die Muskeln sind vereinfacht und stoßen stellenweise durch ihre Hülle

export const ladeFaszien = (dokument, holen) => ladeZusatz("faszien", dokument, holen);

/** Kartenmodell: wie jede andere Karte, dazu die Art. */
export function faszienKarte(faszie, nachId) {
  return { ...karteModell(faszie, nachId), artwort: /^Septum/.test(faszie.latein) ? "Muskelseptum" : "Faszie" };
}

const STIL = `
.karte[data-typ="faszie"] { --ton: #e6d3a8; }
.eintrag[data-typ="faszie"]::before { background: #e6d3a8; }
.vorschlaege .ebene[data-ebene="faszien"] { color: #e6d3a8; }`;

export function erstelleFaszien(umgebung) {
  const dokument = umgebung.dokument ?? document;
  dokument.head.append(Object.assign(dokument.createElement("style"), { textContent: STIL }));
  return erstelleZusatzebene(
    {
      name: "faszien",
      titel: "Faszien",
      nach: ".blatt-gefaesse",
      karte: faszienKarte,
      verzeichnis: (strukturen) => strukturen, // die anderen Namen stehen schon in den Daten
      hinterMuskel: HINTER_MUSKEL,
      form: { farbe: (f) => FARBEN[f.art], spiegeln: () => true, baue: baueHuellen },
    },
    umgebung,
  );
}

/** Flächen ohne Dicke, von beiden Seiten zu sehen; dazu die gewählte durch alles hindurch. */
function baueHuellen(THREE, geometrie, uWahl) {
  const material = (deckung, nurWahl) =>
    new THREE.ShaderMaterial({
      uniforms: { uWahl, uDeckung: { value: deckung }, uNurWahl: { value: nurWahl ? 1 : 0 } },
      vertexShader: ECKEN,
      fragmentShader: FLAECHE,
      transparent: true,
      depthWrite: false,
      depthTest: !nurWahl,
      side: THREE.DoubleSide,
      forceSinglePass: false, // erst die Rückseiten, dann die Vorderseiten: sonst lägen die Wände einer Hülle fleckig übereinander
    });
  const netz = new THREE.Mesh(geometrie, material(DECKUNG, false));
  const durchschein = new THREE.Mesh(geometrie, material(DURCHSCHEIN, true));
  netz.renderOrder = 2.5; // nach Muskeln und Gefäßen, vor der Haut
  durchschein.renderOrder = 2.6;
  return { netze: [netz, durchschein], vorBild: () => (durchschein.visible = uWahl.value >= 0) };
}

// Aufsicht zart, am Rand dichter: So liest man die Form, und die Muskeln bleiben darunter zu sehen.
const FLAECHE = /* glsl */ `
uniform float uDeckung;
uniform float uNurWahl;
varying vec3 vFarbe;
varying vec3 vNormal;
varying vec3 vBlick;
varying float vWahl;
void main() {
  if (uNurWahl > 0.5 && vWahl < 0.5) discard;
  vec3 b = normalize(vBlick);
  vec3 n = normalize(vNormal);
  float z = dot(n, b);
  if (z < 0.0) n = -n; // Rückseite
  z = abs(z);
  float rand = 1.0 - z;
  float hell = 0.5 + 0.55 * max(dot(n, normalize(vec3(-0.35, 0.55, 0.75))), 0.0);
  float glanz = pow(max(dot(n, normalize(normalize(vec3(-0.35, 0.55, 0.75)) + b)), 0.0), 24.0) * 0.18;
  vec3 farbe = vFarbe * hell + glanz;
  float deckung = uDeckung * (0.8 + 0.9 * rand * rand);
  if (vWahl > 0.5) farbe = mix(vec3(0.561, 0.816, 0.961) * (hell + 0.15), farbe, 0.15);
  else if (vWahl < -0.5) deckung *= 0.4;
  gl_FragColor = vec4(farbe, min(deckung, 0.9));
}`;
