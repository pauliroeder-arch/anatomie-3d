// Weibliches Becken: Knochen und Beckenorgane aus dem Human Reference Atlas, für sich allein zu sehen. Muskeln und Bänder der App
// stammen von einem Mann und passen nicht dazu; deshalb blendet diese Ansicht alles andere aus. Eine kleine Leiste wechselt
// am selben Ort zum männlichen Becken. Laden, Karte und Suche wie bei den Gefäßen (gefaesse.js); Quiz und Fortschritt
// kennen diese Ansicht nicht. Entwurf: docs/superpowers/specs/2026-12-25-weibliches-becken-design.md
import { ECKEN, erstelleZusatzebene, ladeZusatz } from "./gefaesse.js";
import { karteModell } from "./karte.js";

export const FARBEN = { knochen: 0xe9dfc9, uterus: 0xc9606f, cervix: 0xe08a93, ovar: 0xf0dcb4, tube: 0xe39a8f, blase: 0xd9b45f };
export const MANN = ["os-coxae-r", "os-coxae-l", "os-sacrum", "os-coccygis"];
const VORN = [0, 0.12, 1]; // leicht von oben: Schambeinwinkel und Organe zugleich
const DURCHSCHEIN = 0.55; // Organe durch den Knochen hindurch, das gewählte Teil kräftiger

export const ladeWeiblich = (dokument, holen) => ladeZusatz("weiblich", dokument, holen);

export function weiblichKarte(teil, nachId) {
  return { ...karteModell(teil, nachId), artwort: teil.art === "knochen" ? "Weibliches Becken" : "Weibliches Organ" };
}

// Gefäße und Faszien teilen sich eine Zeile: Mit dem neuen Schalter bliebe sonst am Handy zu wenig vom Modell zu sehen.
const STIL = `
:is(.blatt-gefaesse, .blatt-faszien) { display: inline-block; width: 50%; vertical-align: top; }
.karte[data-typ="weiblich"] { --ton: #f0a3ad; }
.eintrag[data-typ="weiblich"]::before { background: #f0a3ad; }
.vorschlaege .ebene[data-ebene="weiblich"] { color: #f0a3ad; }
.becken-wahl { position: absolute; z-index: 4; top: calc(var(--frei-oben, 0px) + 12px); left: 50%; transform: translateX(-50%); display: flex; gap: 2px; padding: 3px; border-radius: 999px; }
.becken-wahl button { min-height: 44px; min-width: 44px; padding: 0 14px; font-size: 14px; color: var(--text); background: transparent; border-color: transparent; border-radius: 999px; }
.becken-wahl button[aria-pressed="true"] { color: var(--eis); background: var(--eis-grund); border-color: rgb(143 208 245 / .4); }
body.tastatur .becken-wahl { display: none; }
body:has(.becken-wahl) .gesten { visibility: hidden; }
@media (orientation: landscape) and (max-height: 500px) { .becken-wahl { left: calc(var(--frei-links, 0px) + 12px); transform: none; } .becken-wahl button { padding: 0 11px; } }`;

/** `ruht()` wie bei den Gefäßen: Beginnt eine Übung, endet diese Ansicht. */
export function erstelleWeiblich(umgebung) {
  const { atlas, ruht } = umgebung;
  const dokument = umgebung.dokument ?? document;
  dokument.head.append(Object.assign(dokument.createElement("style"), { textContent: STIL }));
  let mann = false; // die Leiste steht auf „Männlich“
  let leiste = null;
  let vorher = null; // { kamera, haut }

  const ebene = erstelleZusatzebene(
    {
      name: "weiblich",
      titel: "Weibliches Becken",
      nach: ".blatt-faszien",
      fehltext: "Das weibliche Becken konnte nicht geladen werden.",
      ladetext: "Weibliches Becken wird geladen …",
      karte: weiblichKarte,
      verzeichnis: (strukturen) => strukturen,
      hinterMuskel: 0,
      form: { farbe: (t) => FARBEN[t.art], spiegeln: false, baue: (...args) => ({ ...baueBecken(...args), vorBild: pruefe }), gruppe: (t) => (t.art === "knochen" ? 0 : 1) },
      zeigt: () => !mann,
      vorDemZeigen: beginne,
      beiWechsel: (an) => (an ? zeigeWahl() : beende()),
    },
    umgebung,
  );

  /** Vor jedem Bild: Hat eine Übung begonnen, endet die Ansicht (nach dem Bild, nicht mitten darin). */
  function pruefe() {
    if (leiste && ruht()) queueMicrotask(() => leiste && ebene.setze(false));
  }

  function beginne() {
    if (vorher) return;
    if (atlas.isoliert?.()) atlas.allesZeigen();
    vorher = { kamera: atlas.viewer.kameraZustand(), haut: Boolean(atlas.tasten?.hautAn()) };
    if (vorher.haut) atlas.tasten.setzeHaut(false);
  }

  function zeigeWahl() {
    if (leiste) return;
    mann = false;
    atlas.viewer.setzeNur([]);
    leiste = dokument.createElement("div");
    leiste.className = "becken-wahl glas";
    leiste.setAttribute("role", "group");
    leiste.setAttribute("aria-label", "Becken vergleichen");
    const knopf = (text, aktion) => {
      const k = dokument.createElement("button");
      k.type = "button";
      k.textContent = text;
      k.addEventListener("click", aktion);
      leiste.append(k);
      return k;
    };
    knopf("Weiblich", () => wechsle(false)).setAttribute("aria-pressed", "true");
    knopf("Männlich", () => wechsle(true)).setAttribute("aria-pressed", "false");
    knopf("✕", () => {
      const { kamera } = vorher;
      ebene.setze(false);
      atlas.viewer.setzeKameraZustand(kamera);
    }).setAttribute("aria-label", "Zurück zum ganzen Körper");
    dokument.getElementById("buehne").append(leiste);
    atlas.viewer.heim = zeigeGanz;
    if (!ebene.auswahl()) zeigeGanz();
  }

  const zeigeGanz = () => atlas.viewer.fliegeZuAus(ebene.netz().rahmenAlle(), VORN, { rand: 0.98 });

  /** Gleiche Kamera, anderes Becken. */
  function wechsle(zuMann) {
    if (mann === zuMann) return;
    if (atlas.auswahl()) atlas.waehle(null);
    mann = zuMann;
    [...leiste.children].forEach((k, i) => i < 2 && k.setAttribute("aria-pressed", String((i === 1) === mann)));
    atlas.viewer.setzeNur(mann ? MANN : []);
  }

  function beende() {
    if (!vorher) return;
    leiste?.remove();
    leiste = null;
    mann = false;
    const { haut } = vorher;
    vorher = null;
    atlas.viewer.heim = null;
    atlas.viewer.setzeNur(null);
    if (haut && !ruht()) atlas.tasten.setzeHaut(true);
  }

  return {
    ...ebene,
    aktiv: () => vorher !== null,
    mann: () => mann,
    /** Vor jeder anderen Auswahl: Gehört sie nicht hierher, endet die Ansicht. */
    weiche(id) {
      if (vorher && id && !(mann && MANN.includes(id))) ebene.setze(false);
    },
  };
}

/** Knochen und Organe deckend; Organe und das Gewählte noch einmal durchscheinend über dem Knochen. */
function baueBecken(THREE, geometrie, uWahl) {
  const material = (deckung, durch) =>
    new THREE.ShaderMaterial({
      uniforms: { uWahl, uDeckung: { value: deckung }, uDurch: { value: durch ? 1 : 0 } },
      vertexShader: ECKEN.replace("attribute float nr;", "attribute float nr;\nattribute float gruppe;\nvarying float vGruppe;").replace("vFarbe = farbe;", "vFarbe = farbe;\n  vGruppe = gruppe;"),
      fragmentShader: FLAECHE,
      side: THREE.DoubleSide,
      ...(durch ? { transparent: true, depthTest: false, depthWrite: false } : {}),
    });
  const netz = new THREE.Mesh(geometrie, material(1, false));
  const durchschein = new THREE.Mesh(geometrie, material(DURCHSCHEIN, true));
  durchschein.renderOrder = 2;
  return { netze: [netz, durchschein] };
}

const FLAECHE = /* glsl */ `
uniform float uDeckung;
uniform float uDurch;
varying vec3 vFarbe;
varying vec3 vNormal;
varying vec3 vBlick;
varying float vWahl;
varying float vGruppe;
void main() {
  if (uDurch > 0.5 && (vWahl < -0.5 || (vGruppe < 0.5 && vWahl < 0.5))) discard;
  vec3 b = normalize(vBlick);
  vec3 n = normalize(vNormal);
  if (dot(n, b) < 0.0) {
    if (uDurch > 0.5) discard;
    n = -n;
  }
  vec3 l = normalize(vec3(-0.35, 0.55, 0.75));
  float hell = 0.4 + 0.66 * max(dot(n, l) * 0.65 + 0.35, 0.0);
  float glanz = pow(max(dot(n, normalize(l + b)), 0.0), 30.0) * 0.16;
  vec3 farbe = vFarbe * hell + glanz;
  if (vWahl > 0.5) farbe = mix(farbe, vec3(0.561, 0.816, 0.961), 0.3 + 0.55 * pow(1.0 - max(dot(n, b), 0.0), 1.5)) * 1.08;
  else if (vWahl < -0.5) farbe = mix(farbe, vec3(0.32, 0.36, 0.41), 0.4);
  gl_FragColor = vec4(farbe, uDurch > 0.5 && vWahl < 0.5 ? uDeckung * 0.6 : uDeckung);
}`;
