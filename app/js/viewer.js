// 3D-Ansicht: Laden mit Fortschritt, Knochenmaterial, Licht, Kamera und Steuerung.
import { EIGENES_NETZ } from "./isolieren.js";
import { einpassung } from "./ueberblick.js";
import { faerbung } from "./kapselband.js";
import { formeNetz } from "./koerperform.js";
import { bauStand, erstelleFaserbau, hatFasern, HOECHSTENS } from "./faserbau.js";

// three.js kommt erst mit der Ansicht (dynamischer Import). So hängen Suche und Karten nicht daran, auch nicht in der
// Einzeldatei: Dort zöge esbuild statische Importe an den Anfang des Bündels.
let THREE;
let GLTFLoader;
let OrbitControls;
let MeshoptDecoder;
let RoomEnvironment;
async function ladeDrei() {
  [THREE, { GLTFLoader }, { OrbitControls }, { MeshoptDecoder }, { RoomEnvironment }] = await Promise.all([
    import("three"),
    import("three/addons/loaders/GLTFLoader.js"),
    import("three/addons/controls/OrbitControls.js"),
    import("three/addons/libs/meshopt_decoder.module.js"),
    import("three/addons/environments/RoomEnvironment.js"),
  ]);
}
// Die Modelle sind mit meshopt gepackt (gltfpack -cc): Die Seite bleibt so klein, dass sie in der Claude-App öffnet
// (scripts/einzeldatei.mjs, GROESSEN_GRENZE).
const neuerLader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

const KNOCHEN = 0xdccfb2;
const MUSKEL = 0x9e3b35;
const SEHNE = 0xd9d5ca; // silbrig-weiß
const SEHNE_RAUHEIT = 0.4; // Sehnen glänzen etwas mehr als der Muskelbauch
const SCHLEIER_MS = 420; // so lange treten Muskeln vor dem wachsenden zurück und wieder vor
const GLUT_MS = 260; // so lange braucht Markiertes, bis es leuchtet, und bis es wieder aus ist
const ROENTGEN = 0.2; // Deckkraft der Strukturen, die die gewählte verdecken (Röntgenblick)
const KOPF_RADIUS = 0.07; // m: kurze Hirnnerven mit so viel Schädel drumherum, sonst ist nicht zu erkennen, wo man ist
const GELENK_RADIUS = 0.06; // m: kleine Strukturen im Gelenk (Bänder, Menisken, Knorpel) rahmen mindestens so viel
const GEIST = 0.15; // Deckkraft der übrigen Muskeln, solange etwas gewählt ist
const BEGLEITER = 0.45; // Deckkraft dessen, was eine isolierte Auswahl als Bezug begleitet (Augapfel, Kehlkopf)
const LUECKE = 0.32; // Deckkraft eines Knochens, dessen Platz gesucht wird („Knochen einsetzen“)
const GEIST_GROB = 0.16; // Deckkraft, unter der blasse Netze in Bewegung nur einfach beleuchtet werden
const GEIST_WINZIG = 8; // CSS-Pixel: Geister mit kleinerem Radius fehlen, solange sich die Kamera bewegt
// Aussehen je Gewebe: Farbe, Rauheit, eigene Deckkraft (Schleimbeutel scheinen durch), Versatz zur Kamera (dünner
// Gelenkknorpel auf dem Knochen zeichnet vor ihm).
const AUSSEHEN = {
  knochen: { farbe: KNOCHEN, rauheit: 0.8 },
  muskel: { farbe: MUSKEL, rauheit: 0.55 },
  sehne: { farbe: SEHNE, rauheit: SEHNE_RAUHEIT },
  band: { farbe: 0xd9d5cb, rauheit: 0.45 },
  faserknorpel: { farbe: 0xd2e0ea, rauheit: 0.45 },
  fett: { farbe: 0xe5c46a, rauheit: 0.6 },
  schleimbeutel: { farbe: 0xbcd6ea, rauheit: 0.3, deckkraft: 0.45 },
  // Hüllen (Gelenkkapsel, Sehnenscheide): durchscheinend und beim Start aus, sonst verdecken sie alles darin.
  kapsel: { farbe: 0xa98bdc, rauheit: 0.4, deckkraft: 0.55, huelle: true },
  sehnenscheide: { farbe: 0x9fd0d6, rauheit: 0.3, deckkraft: 0.55, huelle: true },
  knorpel: { farbe: 0xc9dcef, rauheit: 0.25, versatz: true },
  rippenknorpel: { farbe: 0xcddbe6, rauheit: 0.4 },
  nerv: { farbe: 0xe3bd3f, rauheit: 0.45 },
  // Konstruierter Nervenabschnitt (Knoten `<id>__konstruiert`): heller und halb durchscheinend, damit er sich abhebt.
  konstruiert: { farbe: 0xf0db94, rauheit: 0.45, deckkraft: 0.55 },
  // Organe: ruhige Gewebetöne je System (Schlüssel `organ-<system>`, siehe organe.js); ohne System der Grundton.
  organ: { farbe: 0xcf9a95, rauheit: 0.6 },
  "organ-brustraum": { farbe: 0xd98a8f, rauheit: 0.6 }, // rötlich-rosa
  "organ-oberbauch": { farbe: 0x94503a, rauheit: 0.6 }, // rotbraun
  "organ-darm": { farbe: 0xe8a98f, rauheit: 0.6 }, // hell lachs
  "organ-harnorgane": { farbe: 0x7a2a45, rauheit: 0.55 }, // dunkelrot-violett
  "organ-becken": { farbe: 0xb59aa0, rauheit: 0.6 }, // grau-rosa
  // Kopf und Hals (P5b): ruhige Töne, das Gehirn dezent (rosé-grau), das Auge matt (Sklera)
  // Nervenebene: ZNS (Gehirn, Rückenmark) in hellem Elfenbein, dezent anders als das gelbe PNS; Wurzeln, Ganglien und
  // Cauda equina (System „Spinalnerven“) haben den Ton der Nerven.
  "organ-gehirn": { farbe: 0xe9dcc2, rauheit: 0.6 },
  "organ-rückenmark": { farbe: 0xf4ecd4, rauheit: 0.5 },
  "organ-spinalnerven": { farbe: 0xe3bd3f, rauheit: 0.45 },
  "organ-auge": { farbe: 0xe4ddd0, rauheit: 0.8 },
  "organ-zunge": { farbe: 0xc9737a, rauheit: 0.6 },
  "organ-speicheldrüsen": { farbe: 0xd7a07a, rauheit: 0.6 },
  "organ-kehlkopf": { farbe: 0xd6cdc3, rauheit: 0.5 },
  "organ-rachen": { farbe: 0xd48a89, rauheit: 0.6 },
  "organ-schilddrüse": { farbe: 0xa6594c, rauheit: 0.55 },
  // Pleura umhüllt die Lunge: dauerhaft durchscheinend (Schlüssel aus organGewebe(…, true)).
  "organ-durchsichtig": { farbe: 0xe2c4c6, rauheit: 0.35, deckkraft: 0.25 },
};
// Aussehen eines Netzes ohne eigenen Eintrag, je Ebene
const AUSSEHEN_DER_EBENE = { knochen: "knochen", baender: "band", nerven: "nerv", muskeln: "muskel", organe: "organ" };
// Die Knochen laden vor den Inhalten: Was dort kein Knochen ist, erkennt die Ansicht an der ID.
const IM_KNOCHENMODELL = [["cartilago-costalis-", "rippenknorpel"]];
const KONSTRUIERT = "__konstruiert"; // Endung des Knotens mit dem konstruierten Teil eines Nervs
const DURCHSCHEIN = 0.35; // Deckkraft der Nerven, die über den Muskeln durchscheinen
const NERV_TIEFE = 0.02; // m: so weit darf ein Nerv hinter dem ersten Treffer liegen und trotzdem den Tipp gewinnen
// Bewegungs-Modus: Farbe, Stärke und Muster je Rolle (Rolle steht zusätzlich als Text und Muster, nie nur als Farbe)
const ROLLEN_LOOK = {
  agonist1: { farbe: "#3fb4ff", st: 0.9, muster: 0 },
  agonist2: { farbe: "#79c6f5", st: 0.68, muster: 0 },
  synergist: { farbe: "#a9d8f2", st: 0.34, muster: 0 },
  antagonist: { farbe: "#d99a5b", st: 0.6, muster: 1 },
};
const HANDY_QUER = "(orientation: landscape) and (max-height: 500px)";
const GLEITZEIT = 320; // ms: das Bild rückt neben das Blatt „Üben“
const PRUEFBLAETTER = ["pruefung", "vergleich"]; // Blätter in der Form der mündlichen Prüfung: das Modell bleibt darüber frei
const SCHWACH = 0.5; // Blässe der Muskeln, die ein Nerv nur über seine Äste versorgt
const KARMIN = 0xc1121f;
const MARK_EIS = 0x8fd0f5; // Quiz: Eis-Blau statt Karmin (Rot wirkt dort wie ein Fehler)
let markFarbeObjekt = null; // eine Farbe für alle Netze: `setzeMarkStil` ändert sie für alle (three.js ist hier noch nicht geladen)
const markFarbe = () => (markFarbeObjekt ??= new THREE.Color(KARMIN));
const WARN = 0xff8a3d; // Lähmungsbild: ausfallende Muskeln leuchten in dieser Warnfarbe
export const MAX_ANKER = 8;
const BLAESSE = 0.55;
// Von der Modellmitte zur Kamera: rechts vorne, leicht von oben (App-Achsen: y oben, z vorne, Körper rechts = −x).
export const BLICK = [-0.232, 0.12, 1.072]; // als Zahlen: THREE gibt es erst nach ladeDrei()
const BLATTBLICK = [-0.45, 0.12, 1]; // Startblatt: 12° mehr von der Seite; beim Öffnen dreht sich das Modell dorthin

/** Gerät oder Browser bieten kein WebGL 2 (three.js braucht es): kein Fehler der App, die Oberfläche sagt es so. */
export class KeinWebGL extends Error {
  constructor() {
    super("Gerät oder Browser bietet kein WebGL 2");
    this.name = "KeinWebGL";
  }
}

/** WebGL 2 vorhanden? Prüft mit einer Probe-Leinwand und gibt deren Kontext gleich wieder frei. */
export function hatWebGL2(dokument) {
  try {
    const gl = dokument.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

function leseObergrenze() {
  try {
    return Number(localStorage.getItem(OBERGRENZE_SCHLUESSEL)) === OBERGRENZE_NOT ? OBERGRENZE_NOT : OBERGRENZE_START;
  } catch {
    return OBERGRENZE_START;
  }
}

function speichereObergrenze(wert) {
  try {
    localStorage.setItem(OBERGRENZE_SCHLUESSEL, String(wert));
  } catch {
    /* privater Modus o. Ä.: gilt dann nur für diese Sitzung */
  }
}

/** Lädt das Modell (Adresse oder ArrayBuffer) und baut die Ansicht. Bei einem Fehler: `beiFehler(fehler)`, dann wird das Versprechen verworfen. */
export async function erstelleViewer(
  container,
  { beiFortschritt = () => {}, beiFehler = () => {}, modell = "models/knochen.glb" } = {},
) {
  let renderer;
  try {
    if (!hatWebGL2(container.ownerDocument)) throw new KeinWebGL();
    await ladeDrei();
    renderer = new THREE.WebGLRenderer({ antialias: true });
    // Eine Adresse wird geladen; die Einzeldatei reicht das eingebettete Modell gleich als ArrayBuffer herein.
    const puffer = typeof modell === "string" ? await ladeMitFortschritt(modell, beiFortschritt) : modell;
    const gltf = await neuerLader().parseAsync(puffer, "");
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

const RUHE_MS = 250; // so lange Ruhe, bevor das Bild wieder scharf gezeichnet wird
const OBERGRENZE_START = 2; // höchstes Pixelverhältnis im Stand
const UMGEBUNG = 0.25; // Stärke der Umgebungsspiegelung (scene.environmentIntensity)
const OBERGRENZE_NOT = 1.5; // nach der Notbremse
const NOTBREMSE_MS = 40; // mittlere Bildzeit in Bewegung, ab der die Notbremse greift
const NOTBREMSE_BILDER = 30;
const BEWEGT_SCHWELLE = 3e-4; // Kamerabewegung pro Bild (Bruchteil des Abstands), ab der es als Bewegung zählt (≈ 0,5 px)
const OBERGRENZE_SCHLUESSEL = "atlas-pixel-obergrenze";
const MARKER_PX = 12; // Durchmesser eines Markers in CSS-Pixeln
const TIPP_WEG = 8; // px: mehr Bewegung ist Drehen, kein Tipp
const TIPP_ZEIT = 500; // ms
const DOPPEL_ZEIT = 300; // ms: zweiter Tipp auf leere Fläche setzt die Ansicht zurück, auf dieselbe Struktur nimmt sie weg
const WEG_MS = 280; // ms: Feder-Ausblenden einer weggenommenen Struktur (Deckkraft und leichtes Schrumpfen)
const WEG_SCHRUMPF = 0.06; // so viel kleiner ist eine Struktur am Ende des Ausblendens
const DOPPEL_WEG = 24; // px: so weit dürfen die beiden Tipps auseinanderliegen (Finger treffen nicht auf 8 px genau)
const MARKER_FANG = 22; // px um einen Marker, die noch als Tipp auf ihn zählen
const MARKER_TIEFE = 0.006; // m: so weit darf der erste Strahltreffer vor einem Marker liegen
const FLUGZEIT = 650; // ms
const ZOOMZEIT = 1200; // ms: Herauszoomen beim Öffnen vom Startbildschirm (wie ZOOM in oeffnen.js)
const GRENZE_MAX = 8; // m: härteste Obergrenze des Abstands
const NAH = 0.08; // m: so nah darf die Kamera an ihr Ziel
const NAH_ISOLIERT = 0.03; // m: isoliert näher, damit auch Sesambeine und Endglieder groß werden
const SVG = "http://www.w3.org/2000/svg";

class Viewer {
  #geplant = false;
  // Tempo: Pixelverhältnis in Bewegung niedrig, nach Ruhe zurück; Notbremse senkt die Obergrenze (siehe #bewegt).
  #obergrenze = leseObergrenze();
  #ruheTimer = 0;
  #bildzeiten = [];
  #letzteBewegung = 0;
  #verloren = false;
  #kontextTimer = 0;
  #beiKontext = null;
  #umgebung = null;
  #umgebungsMaterialien = new Set();
  #ausSchleife = false;
  #letztePosition = new THREE.Vector3();
  #grob = false; // Kamera in Bewegung (bis das Bild wieder scharf gezeichnet wird): Geister sparsamer zeichnen
  /** Testhaken: feste Bildzeit in ms statt der gemessenen (simuliert ein langsames oder schnelles Gerät). */
  bildzeitHaken = null;
  /** So lange darf der Kontext fehlen, bevor „Neu laden“ erscheint (ms). */
  kontextWartezeit = 8000;
  #flug = null;
  #vorhang = null; // Startblatt, siehe setzeVorhang
  #vorhangLaeuft = false;
  #blattVersatz = null; // Bildversatz des Startblatts in px, siehe rahmeBlatt
  #sprang = false; // die Hand auf dem Modell hat den Zoom beim Öffnen übersprungen
  #letzterFlug = null; // [rahmen, optionen] des letzten Flugs, solange niemand selbst gedreht oder gezoomt hat
  #passend = 0; // Abstand der eingepassten Figur (passeEin): so weit darf man mindestens heraus
  #grenze = null; // weich nachgeführter größter Abstand: ganzes Skelett gerade im freien Bereich
  #drehpunktOffen = false; // Zoomen/Verschieben ist zu Ende, der Drehpunkt muss noch auf die Bildmitte
  #glimm = false; // die gewählte Struktur leuchtet in Eis-Blau (Lernmodus Fokus)
  #eis = new Set(); // „Zeigen“ (Quiz): getroffene Netze leuchten in Eis-Blau
  #warm = new Set(); // „Zeigen“: Fehltipp, kurz in Warnfarbe
  #pruefOben = null; // Oberkante des Prüfungsblatts beim letzten Nachziehen
  #pruefUnten = ""; // Rand unten dabei (die Tastatur ändert ihn, auch wenn das Blatt daneben steht)
  #pruefRahmen = null; // letzter Flug während der Prüfung: [rahmen, optionen]
  #frei = null; // {oben, unten} in px: Teil der Bühne, den Karte oder Dock nicht verdecken; null: ganze Bühne
  #beiTipp = null;
  #fokusBeimTipp = null; // Element mit dem Fokus, als der letzte Tipp erkannt wurde
  #beiKamera = null;
  #letzterTipp = null; // {x, y, zeit, id, netz, blick} des letzten Tipps (id null: leere Fläche; netz: Struktur darunter; blick: Lage der Kamera)
  #zweiterTipp = null; // {x, y, zeit}: ein schneller zweiter Tipp, der auf der Karte statt im Modell aufsetzt
  #schlucktBis = 0; // bis zu diesem Zeitstempel gehört ein click noch zu diesem zweiten Tipp
  #beiDoppeltipp = null;
  #weg = new Set(); // IDs der weggenommenen Strukturen in der Reihenfolge der Wegnahme (unabhängig von Isolierung und Ebenen)
  #wegAnim = new Map(); // Netz → {beginn, rein}: läuft gerade das Aus- oder Einblenden
  #beiWeg = null;
  #zeiger = new Map();
  #strahl = new THREE.Raycaster();
  #luecken = new Set(); // Knochen, deren Platz gesucht wird: blass, aber antippbar
  #roentgen = new Set(); // IDs der Netze vor der gewählten Struktur, die für die Dauer der Auswahl durchsichtig sind
  #mit = [];
  #roentgenTimer = null;
  #schwerpunkte = new Map();
  #lose = null; // aus dem Skelett gelöster Knochen, siehe stelleFrei
  #schildAnker = null;
  #auswahl = null; // zuletzt gewählte Struktur, auch für später geladene Ebenen
  #eigen = null; // IDs, die im Fokus normal bleiben; null: nichts gewählt
  #regionAus = new Set(); // IDs der Strukturen anderer Regionen (Regions-Filter): nicht zu sehen, nicht antippbar
  #kapselband = null; // { zuordnung, farbe } der mit einer Gelenkkapsel verwachsenen Bänder (siehe kapselband.js)
  #huellen = new Set(); // IDs der Gelenkkapseln und Sehnenscheiden
  #huellenAn = false; // Schalter „Kapseln und Sehnenscheiden“
  #huellenRuhen = false; // Quiz und „Zeigen“: eingeschaltete Hüllen treten zurück, sonst fangen sie die Tipps ab
  #ganzeEbene = false; // isoliert ist eine Ebene, nicht einzelne Strukturen: über Hüllen entscheidet dann der Schalter
  #bau = null; // Körper-Puzzle: Muskeln, die gerade aus Fasern entstehen: { bild, ids, mit, beginn, fertig, da }
  #glut = { wert: new Map(), zuletzt: 0 }; // wie hell Markiertes schon leuchtet (0–1 je ID)
  #schleier = { ziel: new Set(), wert: new Map(), zuletzt: 0 }; // was den wachsenden Muskel verdeckt und solange zurücktritt (0–1 je ID)
  #nachzug = new Set(); // die andere Seite: kommt erst mit dem Rückflug (hebeSchleier)
  #eingepasst = null; // Kameraort nach passeEin: Steht sie noch dort, hat niemand eingegriffen
  #nur = null; // Körper-Puzzle: nur diese IDs (auch gar keine) sind zu sehen; null: kein Puzzle
  #ohne = new Set(); // IDs, die es in dieser Körperform nicht gibt (weiblich: Prostata …); unabhängig vom Isolieren
  #form = null; // Körperform: Feld aus koerperform.js, null: wie geladen (männlich)
  #beiForm = []; // was außer den Ebenen mitwandert (Gefäße, Faszien, Haut, Ansatzflächen)
  #isoliert = null; // IDs der isolierten Objekte; null: alles zu sehen
  #durchsicht = new Map(); // Ebene → Anteil 0–0,8
  #schwach = new Set(); // IDs, die nur halb hervorgehoben sind (Gebiet eines Nervs über seine Äste)
  #laehmung = null; // {ausfall: Set, schwach: Set}: Lähmungsbild, ausfallende Muskeln in Warnfarbe; null: aus
  #beiBild = null;
  #beiBilder = []; // weitere Rückrufe nach jedem Bild (Winkelmesser u. a.)
  #ansatz = null; // Knochen mit Ursprungs- oder Ansatzfläche (zeigeAnsaetze)
  #rollen = null; // Bewegungs-Modus: Map ID → Rolle (agonist1 | agonist2 | synergist | antagonist); null: aus

  constructor(container, renderer, modell) {
    this.container = container;
    this.renderer = renderer;
    this.szene = new THREE.Scene();
    this.kamera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
    this.grund = { value: new THREE.Vector3(1, 1, 1) };
    this.objekte = new Map();
    this.marker = [];
    this.markerSichtbar = [];
    /** Ob ein durchscheinender Nerv den Tipp vor dem Muskel gewinnt; main.js schaltet das im Quiz aus. */
    this.nervVorrang = () => true;
    this.markerPunkte = null;
    this.markerMaterial = markerMaterial();

    renderer.setPixelRatio(this.#pixelRuhe());
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.05;
    this.#baueUmgebung(renderer);
    container.append(renderer.domElement);
    this.#baueSchild();

    // Licht wie in einer Vitrine: warmes Hauptlicht von rechts oben, kühle Kante von hinten, ruhige Schattenseite; alle gehen mit der
    // Kamera mit, das Präparat ist also von jeder Seite gleich gut ausgeleuchtet. Mehr Blau in Kante und Füllung machte gewählte Muskeln violett.
    this.szene.add(new THREE.HemisphereLight(0xe6edf5, 0x2b241f, 0.55));
    const ziel = new THREE.Object3D();
    ziel.position.set(0, 0, -1);
    const haupt = new THREE.DirectionalLight(0xffe9cf, 3.4);
    haupt.position.set(1.6, 1.5, 1.1);
    haupt.target = ziel;
    const fuell = new THREE.DirectionalLight(0xffe3cf, 0.55);
    fuell.position.set(-1.4, -0.2, 0.8);
    fuell.target = ziel;
    const kante = new THREE.DirectionalLight(0x9db8ff, 2);
    kante.position.set(-0.9, 1.0, -2.4);
    kante.target = ziel;
    this.kamera.add(ziel, haupt, fuell, kante);
    this.szene.add(this.kamera);

    // Ebenen: je eine Gruppe; die Knochen sind von Anfang an da, die übrigen kommen mit ladeEbene.
    this.ebenen = new Map();
    this.#nimmEbene("knochen", modell, [modell]);
    this.modell = modell;
    this.szene.add(modell);
    this.szene.updateMatrixWorld(true);
    this.box = new THREE.Box3().setFromObject(modell);
    this.schatten = kontaktSchatten(this.box);
    this.szene.add(this.schatten);

    this.steuerung = new OrbitControls(this.kamera, renderer.domElement);
    Object.assign(this.steuerung, {
      enableDamping: true,
      dampingFactor: 0.12,
      minDistance: NAH,
      maxDistance: GRENZE_MAX,
      rotateSpeed: 0.8,
      zoomSpeed: 0.9,
      zoomToCursor: true, // Pinch und Mausrad zoomen auf den Punkt unter Fingern bzw. Zeiger
    });
    this.steuerung.addEventListener("change", () => {
      this.zeichneBald();
      this.#beiKamera?.();
    });
    this.steuerung.addEventListener("start", () => {
      this.#letzterFlug = null;
      if (this.#flug?.zoom) {
        this.#zoomSchritt(Infinity); // eingreifen heißt überspringen: nicht auf halbem Weg stehen bleiben
        this.#sprang = true;
        return;
      }
      if (!this.#flug) return;
      this.#flug = null;
      this.#beiKamera?.();
    });
    // Nach Zoomen oder Verschieben: der Drehpunkt wandert (sobald die Bewegung ausgeklungen ist) auf den Modellpunkt in
    // der Bildmitte des freien Bereichs, damit man um das dreht, was man sieht.
    this.steuerung.addEventListener("end", () => {
      this.#drehpunktOffen = true;
      this.#sprang = false;
    });

    // WebGL-Kontext weg (iOS bei Speicherdruck, Tab im Hintergrund): Standardverhalten verhindern, sonst kommt er nie
    // zurück. three.js baut bei „restored“ Programme, Puffer und Texturen selbst neu auf (alles hängt am Renderer).
    renderer.domElement.addEventListener("webglcontextlost", (ereignis) => {
      ereignis.preventDefault();
      this.#verloren = true;
      this.#beiKontext?.("verloren");
      clearTimeout(this.#kontextTimer);
      this.#kontextTimer = setTimeout(() => this.#verloren && this.#beiKontext?.("fehler"), this.kontextWartezeit);
    });
    renderer.domElement.addEventListener("webglcontextrestored", () => {
      clearTimeout(this.#kontextTimer);
      this.#verloren = false;
      this.#baueUmgebung(renderer); // der Inhalt der Spiegelungskarte geht mit dem Kontext verloren
      this.#beiKontext?.("zurueck");
      this.zeichneBald();
    });

    const flaeche = renderer.domElement;
    flaeche.addEventListener("pointerdown", this.#zeigerRunter);
    flaeche.addEventListener("pointermove", this.#zeigerBewegt);
    flaeche.addEventListener("pointerup", this.#zeigerHoch);
    flaeche.addEventListener("pointercancel", this.#zeigerWeg);
    flaeche.addEventListener("touchend", this.#fingerHoch, { passive: false });
    window.addEventListener("pointerdown", this.#deckelRunter, true);
    window.addEventListener("pointerup", this.#deckelHoch, true);
    for (const art of ["touchend", "click"]) window.addEventListener(art, this.#deckelRest, { capture: true, passive: false });

    this.setzeHintergrund();
    new MutationObserver(() => this.setzeHintergrund()).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => this.setzeHintergrund());

    this.groesse();
    this.startansicht();
    new ResizeObserver(() => this.groesse() && this.#nachDrehen()).observe(container);
    // Karte auf oder zu: Handy quer ändert dabei den freien Rand rechts (Bühne selbst behält ihre Größe).
    const karteEl = document.getElementById("karte");
    const blattEl = document.getElementById("ebenen-blatt");
    // Blatt auf oder zu: der Bildausschnitt folgt (die Kamera selbst bleibt).
    if (blattEl) {
      new MutationObserver(() => {
        this.#frei = this.#freiBereich();
        this.aktualisiereRand();
      }).observe(blattEl, { attributes: true, attributeFilter: ["hidden"] });
    }
    if (karteEl) new MutationObserver(() => this.aktualisiereRand()).observe(karteEl, { attributes: true, attributeFilter: ["hidden"] });
    // Handy quer: „Üben“ geht neben dem Modell auf, das Bild gleitet in den freien Teil (und zurück).
    const ueben = document.getElementById("heute");
    if (ueben) new MutationObserver(() => window.matchMedia(HANDY_QUER).matches && this.gleiteInsFreie()).observe(ueben, { attributes: true, attributeFilter: ["class"] });
    // Prüfungsblatt auf, zu, höher (Rückmeldung) oder über der Tastatur: das Gefragte bleibt ganz im freien Teil darüber.
    for (const pruefung of PRUEFBLAETTER.map((id) => document.getElementById(id)).filter(Boolean)) {
      const folge = () => this.#folgePruefung();
      new ResizeObserver(folge).observe(pruefung);
      new MutationObserver(folge).observe(pruefung, { attributes: true, attributeFilter: ["hidden", "style"] });
      this.steuerung.addEventListener("start", () => (this.#pruefRahmen = null)); // selbst gedreht oder gezoomt: nicht dazwischenfunken
    }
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

  /** Zeichenfläche und Bildwinkel an die Größe des Containers anpassen (nur wenn sie sich geändert hat). true: neue Breite. */
  groesse() {
    const breite = this.container.clientWidth;
    const hoehe = this.container.clientHeight;
    if (!breite || !hoehe) return;
    const pixel = this.renderer.getPixelRatio();
    const flaeche = this.renderer.domElement;
    if (flaeche.width === Math.floor(breite * pixel) && flaeche.height === Math.floor(hoehe * pixel) && this.kamera.aspect === breite / hoehe) return;
    const neueBreite = flaeche.width !== Math.floor(breite * pixel);
    this.renderer.setSize(breite, hoehe, false);
    this.kamera.aspect = breite / hoehe;
    this.kamera.updateProjectionMatrix();
    this.markerMaterial.uniforms.uGroesse.value = MARKER_PX * this.renderer.getPixelRatio();
    if (this.#frei) this.#frei = this.#freiBereich(); // Karte oder Blatt deckt jetzt anderes ab
    this.#wendeFreiAn();
    this.zeichneBald();
    return neueBreite;
  }

  /** Gerät gedreht: Der Blick bleibt, wie er war; nur wenn das Gewählte jetzt unter der Karte läge, rückt es ins Freie. */
  #nachDrehen() {
    if (!this.#auswahl || this.#flug || this.#pruefungOben() !== null) return; // das Prüfungsblatt führt selbst nach (#folgePruefung)
    const rahmen = this.#rahmenVon(this.#auswahl);
    if (rahmen) this.rueckeInsFreie(rahmen.mitte);
  }

  /** Wie `#seitenRand`, für Schilder über dem Modell: Sie bleiben dazwischen. */
  seitenRand() {
    return this.#seitenRand();
  }

  /** Ränder der Bühne in px, die Dock oder Kartenspalte verdecken (Handy quer: links das Dock, rechts die Karte). */
  #seitenRand() {
    const css = getComputedStyle(this.container.closest(".buehne") ?? this.container);
    let links = parseFloat(css.paddingLeft) || 0;
    // Querformat: Das Ebenen-Blatt liegt neben dem Dock über der Bühne; frei ist der Teil rechts davon.
    const blatt = this.#blatt();
    if (blatt && getComputedStyle(blatt).position === "absolute") {
      links = Math.max(links, blatt.getBoundingClientRect().right - this.container.getBoundingClientRect().left + 8);
    }
    let rechts = parseFloat(css.paddingRight) || 0;
    const legende = this.#legende();
    if (legende?.daneben) rechts = Math.max(rechts, this.container.getBoundingClientRect().right - legende.rahmen.left + 8);
    return { links, rechts };
  }

  /** Rahmen der Bühne ohne das Panel: Ab 900 px läuft das Bild (`container`) darunter weiter, sonst ist beides gleich. */
  buehne() {
    return (this.container.closest(".buehne") ?? this.container).getBoundingClientRect();
  }

  /** Legende „Am Knochen“ über der Bühne; am quer gehaltenen Handy steht sie rechts daneben. */
  #legende() {
    const rahmen = document.querySelector(".ansatz-leiste")?.getBoundingClientRect();
    if (!rahmen) return null;
    const flaeche = this.buehne();
    return { rahmen, daneben: rahmen.left > flaeche.left + flaeche.width / 2, unten: rahmen.bottom - flaeche.top + 8 };
  }

  /** Breite links und rechts, die Dock, Spalte oder Blatt von der Bühne verdecken (px). */
  get verdeckteRaender() {
    return this.#seitenRand();
  }

  /** Das Ebenen-Blatt, das Fall-Blatt oder die Physiologie-Lektion, wenn eines offen ist. */
  #blatt() {
    for (const id of ["ebenen-blatt", "faelle", "physiologie"]) {
      const blatt = document.getElementById(id);
      if (!blatt || blatt.hidden || !blatt.offsetHeight || blatt.inert) continue; // inert: gleitet gerade hinaus oder weicht dem Modell
      // iPad quer: Das Fall-Blatt liegt in der Spalte neben der Bühne und deckt nichts ab.
      if (blatt.getBoundingClientRect().left < this.buehne().right - 1) return blatt;
    }
    return null;
  }

  /** Oberkante des offenen Prüfungs- oder Vergleichsblatts in px unter der Oberkante der Bühne (ohne Einblend-Bewegung), sonst null;
   *  -1, wenn es neben dem Modell steht (Handy quer: Spalte rechts, die Bühne kennt sie über --frei-rechts; ab 900 px: Seitenfeld). */
  #pruefungOben() {
    const p = PRUEFBLAETTER.map((id) => document.getElementById(id)).find((e) => e && !e.hidden && e.offsetHeight);
    if (!p) return null;
    // Neben dem Modell steht es nur im Streifen, den die Bühne rechts selbst frei lässt oder ganz daneben (ab 900 px).
    if (p.getBoundingClientRect().left >= this.container.getBoundingClientRect().right - this.#seitenRand().rechts - 1) return -1; // nicht offsetLeft: am Handy hoch ist das Blatt mit translate mittig gesetzt
    const bezug = p.offsetParent?.getBoundingClientRect().top ?? 0;
    return bezug + p.offsetTop - this.container.getBoundingClientRect().top;
  }

  /** Das Prüfungsblatt hat Größe oder Lage geändert: Ausschnitt nachziehen und das zuletzt angeflogene Ziel neu einpassen. */
  #folgePruefung() {
    const oben = this.#pruefungOben();
    const unten = getComputedStyle(this.container).getPropertyValue("--frei-unten");
    if (oben === this.#pruefOben && (oben === null || unten === this.#pruefUnten)) return; // ohne Blatt geht der Rand hier niemanden an
    this.#pruefOben = oben;
    this.#pruefUnten = unten;
    if (oben !== null && this.#pruefRahmen === "heim") return this.setzeAnsichtZurueck();
    if (oben !== null && this.#pruefRahmen) return this.fliegeZu(...this.#pruefRahmen);
    this.#frei = this.#freiBereich();
    this.aktualisiereRand();
  }

  /** Das Blatt der Karte (Handy: fest über dem Dock) deckt unten einen Teil der Bühne ab. Gibt {oben, unten} des
   *  sichtbaren Teils zurück, oder null, wenn keine Karte darüber liegt (Panel ab 900 px, keine Auswahl). */
  #freiBereich() {
    const karte = document.getElementById("karte");
    const css = getComputedStyle(this.container);
    const oben = parseFloat(css.getPropertyValue("--frei-oben")) || 0;
    let unten = parseFloat(css.getPropertyValue("--frei-unten")) || 0;
    let verdeckt = false;
    if (karte && !karte.hidden && karte.offsetHeight) {
      const stil = getComputedStyle(karte);
      if (stil.position === "fixed") {
        unten = Math.max(unten, (parseFloat(stil.bottom) || 0) + karte.offsetHeight + 8);
        verdeckt = true;
      }
    }
    const pruefOben = this.#pruefungOben();
    if (pruefOben !== null && pruefOben >= 0) {
      unten = Math.max(unten, this.container.clientHeight - pruefOben + 8);
      verdeckt = true;
    } else if (pruefOben !== null && unten > 0) verdeckt = true; // daneben: Das Gefragte passt zwischen oberen Rand und Dock
    // Startbildschirm: frei ist der Teil über den Knöpfen (quer stehen sie daneben, das regelt --frei-rechts).
    const wahl = document.getElementById("startseite-wahl");
    if (wahl?.offsetHeight) {
      const flaeche = this.container.getBoundingClientRect();
      const rahmen = wahl.getBoundingClientRect();
      if (rahmen.left < flaeche.left + flaeche.width / 2) {
        unten = Math.max(unten, flaeche.bottom - rahmen.top + 8);
        verdeckt = true;
      }
    }
    // Handy hoch: Das Ebenen-Blatt liegt über dem Dock und deckt unten einen Teil der Bühne ab.
    const blatt = this.#blatt();
    const legende = this.#legende();
    let obenFrei = legende && !legende.daneben ? Math.max(oben, legende.unten) : oben;
    verdeckt ||= Boolean(legende);
    if (blatt) {
      const flaeche = this.container.getBoundingClientRect();
      if (getComputedStyle(blatt).position !== "absolute") unten = Math.max(unten, flaeche.bottom - blatt.getBoundingClientRect().top + 8);
      // Querformat: Die Kopfleiste (Suche, Quiz, Info) liegt rechts oben über der Bühne; der Rahmen beginnt darunter.
      const kopf = blatt.id === "ebenen-blatt" ? document.querySelector(".kopf")?.getBoundingClientRect() : null;
      if (kopf && kopf.width < flaeche.width * 0.8 && kopf.bottom > flaeche.top) obenFrei = Math.max(obenFrei, kopf.bottom - flaeche.top + 8);
      verdeckt = true;
    }
    return verdeckt ? { oben: obenFrei, unten } : null;
  }

  /** Bild so verschieben, dass die Mitte des freien Teils in der Mitte des Bildes liegt (Drehpunkt bleibt die Struktur).
   *  Seitlich (Dock links, Kartenspalte rechts) gilt das immer, senkrecht nur mit dem Blatt der Karte. */
  #wendeFreiAn(von = null, weiter = 1) {
    const hoehe = this.container.clientHeight;
    const breite = this.container.clientWidth;
    if (!hoehe || !breite) return;
    const { links, rechts } = this.#seitenRand();
    let x = this.#blattVersatz ? this.#blattVersatz.x : (rechts - links) / 2;
    let y = this.#blattVersatz ? this.#blattVersatz.y : this.#frei ? (this.#frei.unten - this.#frei.oben) / 2 : 0;
    if (von) [x, y] = [THREE.MathUtils.lerp(von.x, x, weiter), THREE.MathUtils.lerp(von.y, y, weiter)];
    if (x || y) {
      this.kamera.setViewOffset(breite, hoehe, x, y, breite, hoehe);
    } else if (this.kamera.view?.enabled) {
      this.kamera.clearViewOffset();
    }
  }

  /** Layout hat sich geändert (Karte auf oder zu): Bildausschnitt neu setzen. */
  aktualisiereRand() {
    this.#wendeFreiAn();
    this.zeichneBald();
  }

  /** Der freie Teil hat sich geändert (Startbildschirm zu), die Kamera bleibt: Ausschnitt neu bestimmen. */
  aktualisiereFrei() {
    this.#frei = this.#freiBereich();
    this.aktualisiereRand();
  }

  /** Wie aktualisiereFrei, aber das Bild gleitet, statt zu springen. Läuft schon ein Flug, führt der es ans Ziel. */
  gleiteInsFreie() {
    if (this.#blattVersatz) return; // Startbildschirm: sein Blatt bestimmt den Ausschnitt
    const unterwegs = this.#flug && !this.#flug.zoom;
    const von = this.zoomStart();
    this.aktualisiereFrei();
    if (!unterwegs && Math.abs(this.zoomStart().versatz.x - von.versatz.x) > 1) this.zoomeAuf(von, { zeit: GLEITZEIT });
  }

  /** Ein Blatt ist zu, es ist mehr Platz: das zuletzt Angeflogene neu einpassen, wenn seither niemand die Kamera bewegt hat. */
  passeNeuEin() {
    if (this.#letzterFlug) this.fliegeZu(...this.#letzterFlug);
  }

  /** Ganzes Modell, schräg von vorne. */
  startansicht() {
    const mitte = this.box.getCenter(new THREE.Vector3());
    this.steuerung.target.copy(mitte);
    const blick = new THREE.Vector3(...BLICK).normalize();
    this.kamera.position.copy(mitte).addScaledVector(blick, this.passendeEntfernung(mitte, blick));
    this.kamera.lookAt(mitte);
    this.steuerung.update();
    this.zeichneBald();
  }

  /** Kamera der Startansicht (passt zur aktuellen Bildgröße): Ziel, Blickrichtung und Abstand. */
  #startpose() {
    const ziel = this.box.getCenter(new THREE.Vector3());
    const richtung = new THREE.Vector3(...BLICK).normalize();
    return { ziel, richtung, entfernung: this.passendeEntfernung(ziel, richtung) };
  }

  /** Rückruf, wenn sich die Kamera bewegt hat (Drehen, Zoomen, Flug). */
  beiKamera(rueckruf) {
    this.#beiKamera = rueckruf;
  }

  /** Weicht die Kamera deutlich von der Startansicht ab (Ziel, Abstand oder Blickwinkel)? */
  weichtVonStartAb() {
    const flug = this.#flug; // unterwegs zählt das Ziel, sonst blitzt der Knopf auf dem Weg zur Startansicht auf
    if (flug?.zoom) return false; // entscheidet sich beim Ankommen
    const start = this.#startpose();
    const ziel = flug?.ziel ?? this.steuerung.target;
    const abstand = flug?.entfernung ?? this.kamera.position.distanceTo(ziel);
    const richtung = flug?.richtung ?? this.kamera.position.clone().sub(ziel).normalize();
    const winkel = THREE.MathUtils.radToDeg(richtung.angleTo(start.richtung));
    return (
      ziel.distanceTo(start.ziel) > 0.06 * start.entfernung ||
      Math.abs(abstand - start.entfernung) > 0.15 * start.entfernung ||
      winkel > 12
    );
  }

  /** Startblatt: Das Skelett steht ohne Flug so, dass der Scheitel bei (`mitte`, `scheitel`) liegt und der ganze Körper `hoehe` px hoch wäre. */
  rahmeBlatt({ mitte, scheitel, hoehe }) {
    this.#flug = null;
    this.#frei = null;
    this.#blattVersatz = { x: 0, y: 0 };
    this.groesse();
    const { clientWidth: breite, clientHeight: hoch } = this.container;
    if (!breite || !hoch) return;
    const ziel = this.box.getCenter(new THREE.Vector3());
    const abstand = ((this.box.max.y - this.box.min.y) * hoch) / (2 * Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2)) * hoehe);
    this.kamera.clearViewOffset();
    this.#setzeKamera(ziel, new THREE.Vector3(...BLATTBLICK).normalize(), abstand);
    this.kamera.updateMatrixWorld();
    const kopf = new THREE.Vector3(ziel.x, this.box.max.y, ziel.z).project(this.kamera);
    this.#blattVersatz = { x: ((kopf.x + 1) / 2) * breite - mitte, y: ((1 - kopf.y) / 2) * hoch - scheitel };
    this.#wendeFreiAn();
    this.zeichneBald();
  }

  /** Das Startblatt geht zu: Ab jetzt gilt wieder der freie Teil der Bühne. */
  verlasseBlatt() {
    this.#blattVersatz = null;
  }

  /** Zurück zur Startansicht, mit Kameraflug (ohne Bewegung sofort). Auswahl und Isolierung bleiben. */
  setzeAnsichtZurueck() {
    if (this.heim) return this.heim(); // „Rechts oder links?“: seine eigene Startansicht
    this.#passend = 0;
    this.#letzterFlug = null;
    this.#pruefRahmen = this.#pruefungOben() === null ? null : "heim"; // ändert das Blatt danach seine Höhe, bleibt es beim ganzen Modell
    this.groesse();
    this.#frei = this.#freiBereich();
    this.#wendeFreiAn();
    const start = this.#startpose();
    // Liegt jetzt ein Blatt über dem Modell, passt es nur aus größerem Abstand ins Freie: Grenze sofort mitnehmen.
    this.#grenze = Math.max(this.#grenze ?? 0, start.entfernung);
    this.steuerung.maxDistance = Math.max(this.steuerung.maxDistance, this.#grenze);
    // Restschwung der Steuerung verwerfen, sonst dreht sie gegen den Flug weiter.
    this.steuerung.enableDamping = false;
    this.steuerung.update();
    this.steuerung.enableDamping = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.#flug = null;
      this.#setzeKamera(start.ziel, start.richtung, start.entfernung);
    } else {
      const ziel = this.steuerung.target.clone();
      const von = { ziel, entfernung: this.kamera.position.distanceTo(ziel), richtung: this.kamera.position.clone().sub(ziel).normalize() };
      this.#flug = { start: von, ziel: start.ziel, entfernung: start.entfernung, richtung: start.richtung, beginn: performance.now() };
    }
    this.zeichneBald();
  }

  /** Abstand, bei dem alle Ecken der Modellbox ins Bild passen. */
  passendeEntfernung(mitte, richtung) {
    return THREE.MathUtils.clamp(this.#rohEntfernung(mitte, richtung), this.steuerung.minDistance, GRENZE_MAX);
  }

  /** Wie `passendeEntfernung`, ohne Begrenzung. */
  #rohEntfernung(mitte, richtung) {
    const vorne = richtung.clone().negate();
    const rechts = new THREE.Vector3().crossVectors(vorne, this.kamera.up).normalize();
    const oben = new THREE.Vector3().crossVectors(rechts, vorne);
    // Oben die Suchleiste, unten das Dock (CSS --frei-oben/--frei-unten in px): das Modell passt in den freien Teil.
    const stil = getComputedStyle(this.container);
    const verdeckt = this.#freiBereich();
    const frei = (parseFloat(stil.getPropertyValue("--frei-oben")) || 0) + (verdeckt ? verdeckt.unten : parseFloat(stil.getPropertyValue("--frei-unten")) || 0);
    const anteil = Math.max(0.5, 1 - frei / Math.max(1, this.container.clientHeight));
    const seite = this.#seitenRand();
    const anteilH = Math.max(0.3, 1 - (seite.links + seite.rechts) / Math.max(1, this.container.clientWidth));
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2)) * anteil;
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2)) * this.kamera.aspect * anteil * anteilH;
    const ecke = new THREE.Vector3();
    let entfernung = 0;
    for (let i = 0; i < 8; i++) {
      ecke
        .set(i & 1 ? this.box.max.x : this.box.min.x, i & 2 ? this.box.max.y : this.box.min.y, i & 4 ? this.box.max.z : this.box.min.z)
        .sub(mitte);
      const tiefe = ecke.dot(richtung);
      entfernung = Math.max(entfernung, tiefe + Math.abs(ecke.dot(rechts)) / tanH, tiefe + Math.abs(ecke.dot(oben)) / tanV);
    }
    return entfernung * 1.1;
  }

  /** Drehpunkt auf den Modellpunkt in der Mitte des freien Bereichs setzen (der Strahl der optischen Achse; das
   *  Bildversatz-Fenster legt die Mitte des freien Bereichs genau dorthin). Das Ziel gleitet nur entlang dieser Achse:
   *  Kamera und Blick bleiben, das Bild springt nicht. Tiefe = Mitte zwischen erstem und letztem Treffer (so liegt der
   *  Punkt im Fuß, nicht auf der Haut davor); trifft der Strahl nichts, zählt das nächste sichtbare Teil, sonst bleibt
   *  die Tiefe. Gibt die neue Tiefe zurück. */
  richteDrehpunktAus() {
    this.#drehpunktOffen = false;
    this.kamera.updateMatrixWorld();
    const ort = this.kamera.position;
    const vor = this.kamera.getWorldDirection(new THREE.Vector3());
    const netze = this.#sichtbareNetze({ geister: false });
    this.#strahl.set(ort.clone(), vor);
    const treffer = this.#strahl.intersectObjects(netze, false);
    let tiefe = this.kamera.position.distanceTo(this.steuerung.target);
    if (treffer.length) {
      tiefe = (treffer[0].distance + treffer[treffer.length - 1].distance) / 2;
    } else {
      let beste = Infinity;
      const mitte = new THREE.Vector3();
      const box = new THREE.Box3();
      for (const netz of netze) {
        box.setFromObject(netz).getCenter(mitte);
        const entlang = mitte.clone().sub(ort).dot(vor);
        if (entlang <= 0) continue;
        const abstand = mitte.distanceTo(ort.clone().addScaledVector(vor, entlang)) - box.getSize(new THREE.Vector3()).length() / 2;
        if (abstand < beste) {
          beste = abstand;
          tiefe = entlang;
        }
      }
    }
    tiefe = THREE.MathUtils.clamp(tiefe, this.steuerung.minDistance, this.steuerung.maxDistance);
    this.steuerung.target.copy(ort).addScaledVector(vor, tiefe);
    this.steuerung.update();
    return tiefe;
  }

  /** Rauszoomen begrenzen: größter Abstand = ganzes Skelett gerade im freien Bereich (wie die Startansicht), je nach
   *  Bildgröße, Ausrichtung, Karte/Blatt und Blickrichtung. Die Grenze folgt weich; vor ihr bremst das Zoomen ab. */
  #fuehreGrenzeNach() {
    const st = this.steuerung;
    const weg = this.kamera.position.clone().sub(st.target);
    const abstand = weg.length();
    if (abstand < 1e-6 || !this.container.clientHeight) return;
    const roh = Math.min(GRENZE_MAX, Math.max(this.#passend, this.#rohEntfernung(st.target, weg.divideScalar(abstand))));
    if (this.#grenze === null || Math.abs(this.#grenze - roh) < 1e-4) this.#grenze = roh;
    else this.#grenze += (roh - this.#grenze) * 0.25;
    const grenze = Math.max(this.#grenze, st.minDistance * 1.5);
    st.maxDistance = grenze;
    // Im letzten Fünftel vor der Grenze schrumpft jeder Rauszoom-Schritt auf null (weiches Abbremsen, kein Anschlag).
    const weich = grenze * 0.8;
    if (abstand > weich && typeof st._scale === "number" && st._scale > 1) {
      st._scale = 1 + (st._scale - 1) * Math.max(0, (grenze - abstand) / (grenze - weich));
    }
  }

  /** Sofort zeichnen (für Tests und Bildschirmfotos). */
  zeichne() {
    this.#fuehreGrenzeNach();
    if (!this.#flug) this.steuerung.update();
    this.#male(false);
    this.#setzeSchild();
    this.#beiBild?.();
    for (const f of this.#beiBilder) f();
  }

  /** Ein Bild. `grob` (Kamera in Bewegung): Geister, die auf dem Bildschirm winzig sind, und die durchscheinenden Kopien
   *  blasser Nerven (5 % Deckkraft) fehlen; zu sehen ist das kaum, es spart aber Hunderte Zeichenaufrufe. Alles, was
   *  gewählt, gefragt oder nicht blass ist, wird immer gezeichnet. `visible` gilt nur für diesen Aufruf: Tipps,
   *  Isolierung und Wegnehmen merken nichts davon. */
  #male(grob) {
    if (!this.#vorhang) return this.#maleModell(grob);
    this.#vorhangLaeuft = Boolean(this.#vorhang.male({ modell: () => this.#maleModell(false), kamera: this.kamera, jetzt: performance.now() }));
  }

  /** three.js selbst; es gibt es erst mit der Ansicht (ladeDrei). */
  get drei() {
    return THREE;
  }

  /** Startblatt (bauplan.js): `vorhang.male` zeichnet statt des Modells oder darüber, bis null gesetzt wird; true: Es geht weiter.
   *  `vorhang.neu` (optional): Die Form der Knochen hat sich geändert. */
  setzeVorhang(vorhang) {
    this.#vorhang = vorhang;
    this.#vorhangLaeuft = false;
    this.zeichneBald();
  }

  #maleModell(grob) {
    BEWEGT.value = grob ? 1 : 0;
    const aus = grob ? this.#entbehrlich() : [];
    for (const objekt of aus) objekt.visible = false;
    try {
      this.renderer.render(this.szene, this.kamera);
    } finally {
      for (const objekt of aus) objekt.visible = true;
    }
  }

  /** Geister, die in Bewegung nicht gezeichnet werden (siehe #male). */
  #entbehrlich() {
    const aus = [];
    if (!this.#eigen && !this.#rollen && !this.#laehmung) return aus;
    const ort = this.kamera.position;
    const masstab = (this.kamera.projectionMatrix.elements[5] * this.container.clientHeight) / 2; // CSS-Pixel je Meter in 1 m Abstand
    const kugel = new THREE.Sphere();
    for (const netz of this.objekte.values()) {
      const { id, blass, durchschein } = netz.userData;
      if (!blass || !netz.visible || this.#eis.has(id) || this.#warm.has(id) || this.#wegAnim.has(netz)) continue;
      const { boundingSphere } = netz.geometry;
      if (!boundingSphere) continue;
      kugel.copy(boundingSphere).applyMatrix4(netz.matrixWorld);
      if (kugel.radius * masstab < GEIST_WINZIG * kugel.center.distanceTo(ort)) aus.push(netz);
      else if (durchschein?.visible) aus.push(durchschein);
    }
    return aus;
  }

  /** Rückruf bei Kontextverlust: `rueckruf("verloren" | "zurueck" | "fehler")`; „fehler“, wenn er nicht wiederkommt. */
  beiKontext(rueckruf) {
    this.#beiKontext = rueckruf;
  }

  /** Gedämpftes Umgebungslicht (ein heller Raum, einmal in eine Spiegelungskarte gerechnet): feuchte Gewebe zeigen
   *  damit Glanzlichter statt nur Lichtpunkte; Hauptlicht und Kantenlicht der Vitrine bleiben führend. Nur Materialien
   *  mit `umgebung` (siehe ARTEN) bekommen die Karte: Knochen und Muskeln würden sie nur Bildzeit kosten. */
  #baueUmgebung(renderer) {
    const erzeuger = new THREE.PMREMGenerator(renderer);
    const raum = new RoomEnvironment();
    this.#umgebung?.dispose();
    this.#umgebung = erzeuger.fromScene(raum, 0.04).texture;
    for (const material of this.#umgebungsMaterialien) material.envMap = this.#umgebung;
    raum.dispose?.();
    erzeuger.dispose();
  }

  /** Pixelverhältnis im Stand: Gerät, höchstens die Obergrenze (2, nach der Notbremse 1,5). */
  #pixelRuhe() {
    return Math.min(window.devicePixelRatio || 1, this.#obergrenze);
  }

  /** In Bewegung: Obergrenze ÷ 1,5, nie unter 1 (2 → 1,33; 1,5 → 1). */
  #pixelBewegung() {
    return Math.min(this.#pixelRuhe(), Math.max(1, this.#obergrenze / 1.5));
  }

  /** Setzt das Pixelverhältnis; die Marker bleiben gleich groß (Punktgröße ist in Geräte-Pixeln). */
  #setzePixel(verhaeltnis) {
    if (this.renderer.getPixelRatio() === verhaeltnis) return;
    this.renderer.setPixelRatio(verhaeltnis);
    this.markerMaterial.uniforms.uGroesse.value = MARKER_PX * verhaeltnis;
  }

  /** Dieses Bild ist Bewegung (Drehen, Zoomen, Flug): grob zeichnen, 250 ms nach Ruhe einmal scharf nachzeichnen.
   *  Misst nebenbei die Bildzeit; ein Mittel über 40 ms (30 Bilder) löst die Notbremse aus. */
  #bewegt(jetzt, ausSchleife) {
    this.#setzePixel(this.#pixelBewegung());
    this.#grob = true; // wie das Pixelverhältnis bis zur Ruhe, nicht je Bild: sonst flackert langsames Drehen
    clearTimeout(this.#ruheTimer);
    this.#ruheTimer = setTimeout(() => {
      this.#grob = false;
      this.#setzePixel(this.#pixelRuhe());
      this.zeichneBald();
    }, RUHE_MS);
    // Nur Bilder zählen, die lückenlos aufeinander folgen (das Bild nach einer Pause misst die Pause, nicht die Bildzeit).
    if (!ausSchleife || jetzt - this.#letzteBewegung > RUHE_MS) this.#bildzeiten = [];
    else this.#bildzeiten.push(this.bildzeitHaken ?? jetzt - this.#letzteBewegung);
    this.#letzteBewegung = jetzt;
    this.#planeRoentgen();
    if (this.#bildzeiten.length > NOTBREMSE_BILDER) this.#bildzeiten.shift();
    if (this.#obergrenze > OBERGRENZE_NOT && this.#bildzeiten.length >= NOTBREMSE_BILDER) {
      const mittel = this.#bildzeiten.reduce((a, b) => a + b, 0) / this.#bildzeiten.length;
      if (mittel > NOTBREMSE_MS) {
        this.#obergrenze = OBERGRENZE_NOT; // nie automatisch wieder hoch
        speichereObergrenze(OBERGRENZE_NOT);
        this.#vereinfacheMaterialien();
        this.#bildzeiten = [];
        this.#setzePixel(this.#pixelBewegung());
      }
    }
  }

  /** Notbremse: Sheen, Clearcoat und die Mikrostruktur der Knochen aus, die Netze bleiben sonst gleich (neue Ebenen
   *  starten gleich ohne). Relief (AO, Grat, Mulde) kostet kaum etwas und bleibt. */
  #vereinfacheMaterialien() {
    for (const netz of this.objekte.values()) {
      for (const material of [netz.material, netz.userData.durchschein?.material]) {
        if (!material?.isMeshPhysicalMaterial) continue;
        material.sheen = 0;
        material.clearcoat = 0;
        material.envMap = null;
        this.#umgebungsMaterialien.delete(material);
        material.needsUpdate = true;
      }
      if (netz.material?.userData.uniforms) netz.material.userData.uniforms.uMikro.value = 0; // Knochen: ohne Mikrostruktur
    }
    this.zeichneBald();
  }

  /** Ob sich die Kamera seit dem letzten Bild sichtbar bewegt hat (die lange Dämpfungsschleppe zählt nicht als Bewegung). */
  #kameraBewegt() {
    const weg = this.kamera.position.distanceTo(this.#letztePosition);
    this.#letztePosition.copy(this.kamera.position);
    return weg > BEWEGT_SCHWELLE * Math.max(NAH, this.kamera.position.distanceTo(this.steuerung.target));
  }

  /** Im nächsten Bild zeichnen; läuft weiter, solange ein Kameraflug oder die Dämpfung die Kamera bewegt. */
  zeichneBald() {
    if (this.#geplant) return;
    this.#geplant = true;
    requestAnimationFrame(() => {
      this.#geplant = false;
      if (this.#verloren) return; // wird bei „webglcontextrestored“ neu geplant
      const jetzt = performance.now();
      const ausSchleife = this.#ausSchleife;
      this.#ausSchleife = false;
      this.#fuehreGrenzeNach();
      let weiter = this.#flug ? this.#flugSchritt(jetzt) : this.steuerung.update();
      if (!weiter && this.#drehpunktOffen && !this.#flug && this.steuerung.state === -1) this.richteDrehpunktAus();
      if (weiter && (this.#flug || this.#kameraBewegt())) this.#bewegt(jetzt, ausSchleife);
      const blendet = [this.#wegSchritt(jetzt), this.#bauSchritt(jetzt), this.#sanft(jetzt, this.#schleier, this.#schleier.ziel, SCHLEIER_MS), this.#sanft(jetzt, this.#glut, this.#eis, GLUT_MS)].some(Boolean);
      this.#male(this.#grob);
      this.#setzeSchild();
      this.#beiBild?.();
    for (const f of this.#beiBilder) f();
      if ((blendet || this.#vorhangLaeuft) && !weiter) this.zeichneBald();
      if (weiter) {
        this.zeichneBald();
        this.#ausSchleife = true;
      }
    });
  }

  /** Rückruf bei einem Doppeltipp auf eine Struktur: `rueckruf(id)` gibt true zurück, wenn er sie wegnimmt
   *  (sonst zählt der zweite Tipp als gewöhnlicher Tipp). */
  beiDoppeltipp(rueckruf) {
    this.#beiDoppeltipp = rueckruf;
  }

  /** Rückruf, wenn sich die Liste der weggenommenen Strukturen ändert: `rueckruf(ids)`. */
  beiWeggenommen(rueckruf) {
    this.#beiWeg = rueckruf;
  }

  /** IDs der weggenommenen Strukturen, die zuletzt weggenommene zuletzt. */
  weggenommen() {
    return [...this.#weg];
  }

  istWeg(id) {
    return this.#weg.has(id);
  }

  /** Nimmt eine Struktur weg: sie blendet mit Feder aus und ist nicht mehr zu sehen oder anzutippen, unabhängig von
   *  Isolierung und Ebenen-Schaltern. false, wenn es sie nicht gibt oder sie schon weg ist. */
  nimmWeg(id) {
    const netze = this.#netzeVon(id);
    if (!netze.length || this.#weg.has(id)) return false;
    this.#weg.add(id);
    for (const netz of netze) this.#blende(netz, false);
    this.#meldeWeg();
    return true;
  }

  /** Holt eine weggenommene Struktur zurück (mit Einblenden, soweit Isolierung und Ebene sie zeigen). */
  holeZurueck(id) {
    if (!this.#weg.delete(id)) return false;
    for (const netz of this.#netzeVon(id)) this.#blende(netz, true);
    this.#meldeWeg();
    return true;
  }

  /** Holt alle weggenommenen Strukturen zurück. */
  holeAlleZurueck() {
    const ids = [...this.#weg];
    this.#weg.clear();
    for (const id of ids) for (const netz of this.#netzeVon(id)) this.#blende(netz, true);
    if (ids.length) this.#meldeWeg();
    return ids.length > 0;
  }

  /** Eine Ebene wird eingeschaltet: ihre weggenommenen Strukturen kommen wieder (Ebene aus/an holt sie zurück). */
  #holeEbeneZurueck(name) {
    const ids = [...this.#weg].filter((id) => this.#netzeVon(id).some((netz) => netz.userData.ebene === name));
    for (const id of ids) {
      this.#weg.delete(id);
      for (const netz of this.#netzeVon(id)) this.#blende(netz, true, { sofort: true });
    }
    if (ids.length) this.#meldeWeg();
  }

  #meldeWeg() {
    this.#beiWeg?.(this.weggenommen());
    this.zeichneBald();
  }

  #netzeVon(id) {
    return [...this.objekte.values()].filter((netz) => netz.userData.id === id);
  }

  /** Startet das Ausblenden (rein = false) oder Einblenden eines Netzes; ohne Bewegung (reduzierte Bewegung, `sofort`) gleich fertig. */
  #blende(netz, rein, { sofort = false } = {}) {
    const sichtbar = (!this.#isoliert || this.#isoliert.includes(netz.userData.knoten)) && !this.#verborgen(netz.userData.id);
    if (rein && !sichtbar) return this.#beendeBlende(netz, false);
    if (sofort || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return this.#beendeBlende(netz, rein);
    const lauf = this.#wegAnim.get(netz);
    const von = netz.userData.fade ?? 1;
    netz.visible = true;
    // Mitten im Blenden umkehren: von der jetzigen Deckkraft aus weiter (die Zeit wird entsprechend verkürzt).
    if (!lauf && rein) netz.userData.fade = 0;
    const beginn = performance.now() - (lauf ? (rein ? von : 1 - von) * WEG_MS : 0);
    if (!netz.userData.matrixOrig) {
      netz.updateMatrix();
      netz.userData.matrixOrig = netz.matrix.clone();
      netz.matrixAutoUpdate = false;
    }
    this.#wegAnim.set(netz, { beginn, rein });
    this.zeichneBald();
  }

  /** Blenden gleich fertig: Matrix und Deckkraft zurück, Sichtbarkeit nach Stand der Wegnahme. */
  #beendeBlende(netz, sichtbar) {
    this.#wegAnim.delete(netz);
    if (netz.userData.matrixOrig) {
      netz.matrix.copy(netz.userData.matrixOrig);
      netz.matrixAutoUpdate = true;
      netz.matrixWorldNeedsUpdate = true;
      delete netz.userData.matrixOrig;
    }
    netz.userData.fade = 1;
    netz.visible = sichtbar && !this.#weg.has(netz.userData.id) && !this.#verborgen(netz.userData.id);
    this.#materialien();
  }

  /** Ein Schritt des Aus- und Einblendens aller laufenden Netze; true, solange noch etwas läuft. */
  #wegSchritt(jetzt) {
    if (!this.#wegAnim.size) return false;
    for (const [netz, lauf] of [...this.#wegAnim]) {
      const t = Math.min(1, Math.max(0, (jetzt - lauf.beginn) / WEG_MS));
      const e = 1 - (1 - t) ** 3; // sanft auslaufend
      const f = lauf.rein ? e : 1 - e;
      if (t >= 1) {
        this.#beendeBlende(netz, lauf.rein);
        continue;
      }
      netz.userData.fade = f;
      const kugel = (netz.geometry.boundingSphere ??= (netz.geometry.computeBoundingSphere(), netz.geometry.boundingSphere));
      const s = 1 - WEG_SCHRUMPF * (1 - f);
      const mitte = kugel.center;
      netz.matrix
        .copy(netz.userData.matrixOrig)
        .multiply(new THREE.Matrix4().makeTranslation(mitte.x, mitte.y, mitte.z))
        .multiply(new THREE.Matrix4().makeScale(s, s, s))
        .multiply(new THREE.Matrix4().makeTranslation(-mitte.x, -mitte.y, -mitte.z));
      netz.matrixWorldNeedsUpdate = true;
    }
    this.#materialien();
    return this.#wegAnim.size > 0;
  }

  /** Rückruf für einen Tipp: ID eines Markers oder Knochens, sonst null (Hintergrund), und der Ort {x, y}. */
  beiTipp(rueckruf) {
    this.#beiTipp = rueckruf;
  }

  /** Fokus: Knochen oder Muskel → er normal, alle anderen blass, die übrigen Muskeln fast durchsichtig. Nerv → er
   *  und die Muskeln seines Gebiets normal (über Äste halb blass), alles andere blass. Teil oder
   *  Punkt → sein Knochen normal, Markierung in Karmin um die Anker, Namensschild am ersten Anker (mit `schild: false`
   *  geleert und verborgen). null hebt alles auf. */
  waehle(struktur, { fliegen = false, schild = true, glimm = false, mit = [], umfeld = 0 } = {}) {
    this.#glimm = Boolean(glimm);
    this.#mit = struktur ? mit : []; // weitere Netze der Auswahl (Fall-Lösung aus mehreren Strukturen)
    const selbst = struktur && EIGENES_NETZ.has(struktur.typ);
    const nerv = struktur?.typ === "nerv";
    this.#eigen = !struktur
      ? null
      : nerv
        ? [struktur.id, ...(struktur.gebiet ?? []), ...(struktur.gebiet_schwach ?? [])]
        : selbst
          ? [struktur.id]
          : (struktur.knochen ?? []);
    if (this.#mit.length) this.#eigen.push(...this.#mit);
    this.#schwach = new Set(nerv ? (struktur.gebiet_schwach ?? []) : []);
    this.#laehmung = null;
    const vorher = this.#auswahl;
    this.#auswahl = struktur;
    // Eine Hülle ist bei ausgeschaltetem Schalter nur zu sehen, solange sie gewählt ist.
    if ([vorher?.id, struktur?.id, ...this.#mit].some((id) => this.#huellen.has(id))) this.#sichtbarkeitNeu();
    this.#markiere();
    this.#materialien();
    const anker = struktur && !selbst ? (struktur.anker ?? []).slice(0, MAX_ANKER) : [];
    this.#fuelleSchild(struktur, schild ? anker[0] : null);
    if (!struktur) {
      this.#frei = null;
      this.#wendeFreiAn();
    }
    const rahmen = fliegen && struktur ? this.#rahmenVon(struktur) : null;
    if (rahmen) this.fliegeZu({ mitte: rahmen.mitte, radius: Math.max(rahmen.radius, umfeld) }, rahmen.klein ? { richtung: this.#freiesteRichtung(struktur, rahmen) } : {});
    this.#fuehreRoentgenAus();
    this.zeichneBald();
  }

  /** Netze, die die Sichtpunkte der Struktur verdecken: Sichtlinien von der Kamera (`von`) auf bis zu `n` Punkte; ein
   *  Netz davor (außer den eigenen) zählt. Gibt Anteil verdeckter Punkte und die verdeckenden Netze zurück. */
  #verdeckung(struktur, von, n = 64) {
    const { punkte, toleranz, eigene } = this.#sichtZiele(struktur, n);
    if (!punkte.length) return { anteil: 0, knochen: 0, netze: new Set() };
    const kandidaten = [...this.objekte.values()].filter(
      (netz) =>
        netz.visible && !eigene.has(netz) && !this.#weg.has(netz.userData.id) && !this.#verborgen(netz.userData.id) &&
        this.ebenen.get(netz.userData.ebene)?.visible && !netz.userData.blass &&
        (netz.userData.deckkraft ?? 1) >= 1,
    );
    const netze = new Set();
    let verdeckt = 0, knochen = 0;
    const r = new THREE.Raycaster();
    for (const p of punkte) {
      const weg = new THREE.Vector3().subVectors(p, von);
      const laenge = weg.length();
      r.set(von, weg.divideScalar(laenge));
      r.far = Math.max(0, laenge - toleranz);
      const treffer = r.intersectObjects(kandidaten, false);
      if (treffer.length) verdeckt += 1;
      if (treffer.some((t) => t.object.userData.ebene === "knochen")) knochen += 1;
      for (const t of treffer) netze.add(t.object);
    }
    return { anteil: verdeckt / punkte.length, knochen: knochen / punkte.length, netze };
  }

  /** Punkte, an denen man die Struktur sieht: Netzpunkte (eigenes Netz) oder ihre Anker (auf dem Knochen, dessen eigene
   *  Fläche dann nicht verdeckt). `toleranz`: so viel davor zählt nicht als Verdeckung. */
  #sichtZiele(struktur, n) {
    const holeNetz = (netz) => {
      const lage = netz.geometry.getAttribute("position");
      const schritt = Math.max(1, Math.floor(lage.count / n));
      netz.updateWorldMatrix(true, false);
      const aus = [];
      for (let i = 0; i < lage.count && aus.length < n; i += schritt) aus.push(new THREE.Vector3().fromBufferAttribute(lage, i).applyMatrix4(netz.matrixWorld));
      return aus;
    };
    if (EIGENES_NETZ.has(struktur.typ)) {
      const netz = this.objekte.get(struktur.id);
      const verwachsen = [...this.#kapselFaerbung().mit].map((id) => this.objekte.get(id)).filter(Boolean); // gehören zur gewählten Kapsel
      return netz?.visible ? { punkte: holeNetz(netz), toleranz: 0.0015, eigene: new Set([netz, ...verwachsen]) } : { punkte: [], toleranz: 0, eigene: new Set() };
    }
    const eigene = new Set((struktur.knochen ?? []).map((id) => this.objekte.get(id)).filter(Boolean));
    return { punkte: (struktur.anker ?? []).slice(0, n).map((p) => new THREE.Vector3(...p)), toleranz: MARKER_TIEFE, eigene };
  }

  /** Röntgenblick: Ist die gewählte Struktur teilweise (mehr als ein Zwölftel der Sichtpunkte) verdeckt, werden die Netze
   *  davor für die Dauer der Auswahl durchsichtig (ROENTGEN); Abwählen oder freie Sicht stellt sie zurück. */
  #fuehreRoentgenAus() {
    clearTimeout(this.#roentgenTimer);
    this.#roentgenTimer = null;
    const struktur = this.#auswahl;
    let neu = new Set();
    if (struktur && !this.#ansatz) {
      this.kamera.updateMatrixWorld();
      let { anteil, netze } = this.#verdeckung(struktur, this.kamera.position);
      // Mehrere gesuchte Strukturen: jede darf frei zu sehen sein, keine verdeckt die andere durchsichtig.
      const mitNetze = this.#mit.map((id) => this.objekte.get(id)).filter(Boolean);
      for (const id of this.#mit) {
        const v = this.#verdeckung({ id, typ: "muskel" }, this.kamera.position);
        anteil = Math.max(anteil, v.anteil);
        for (const netz of v.netze) netze.add(netz);
      }
      if (mitNetze.length) for (const netz of [...mitNetze, this.objekte.get(struktur.id)]) netze.delete(netz);
      if (anteil > 0.08) {
        // Auch alles, was im Gelenk um die Struktur liegt (z. B. die Patella hinter dem Kreuzband), liegt sonst als
        // helle Fläche im Bild: durchsichtig wie die Verdecker.
        const rahmen = this.#rahmenVon(struktur);
        const { eigene } = this.#sichtZiele(struktur, 1);
        if (rahmen) {
          const kugel = new THREE.Sphere(rahmen.mitte, Math.max(rahmen.radius, GELENK_RADIUS));
          for (const netz of this.objekte.values()) {
            const frei = netz.visible && !eigene.has(netz) && !mitNetze.includes(netz) && !netz.userData.blass && (netz.userData.deckkraft ?? 1) >= 1 && this.ebenen.get(netz.userData.ebene)?.visible;
            if (frei && new THREE.Box3().setFromObject(netz).intersectsSphere(kugel)) netze.add(netz);
          }
        }
        neu = new Set([...netze].map((netz) => netz.userData.id));
      }
    }
    const gleich = neu.size === this.#roentgen.size && [...neu].every((id) => this.#roentgen.has(id));
    if (gleich) return;
    this.#roentgen = neu;
    this.#materialien();
  }

  /** Nach dem Drehen nachführen: erst in Ruhe. Die Prüfung schickt 64 Strahlen durch alle Netze und hielt sonst jedes
   *  Drehen mit gewählter Struktur an. */
  #planeRoentgen() {
    if (!this.#auswahl && !this.#roentgen.size) return;
    clearTimeout(this.#roentgenTimer);
    this.#roentgenTimer = setTimeout(() => this.#fuehreRoentgenAus(), RUHE_MS + 50);
  }

  /** Blickrichtung (von der Mitte zur Kamera) mit den wenigsten verdeckten Sichtpunkten unter zwölf Richtungen rund
   *  um das Gelenk, leicht von oben; bei Gleichstand die nächste zur jetzigen. Für kleine Strukturen im Gelenk. */
  #freiesteRichtung(struktur, rahmen) {
    const jetzt = new THREE.Vector3().subVectors(this.kamera.position, this.steuerung.target).normalize();
    const abstand = Math.max(0.3, rahmen.radius * 3);
    const hoehe = THREE.MathUtils.degToRad(12);
    let beste = null;
    for (let k = 0; k < 12; k++) {
      const w = (k * Math.PI) / 6;
      const richtung = new THREE.Vector3(Math.cos(hoehe) * Math.sin(w), Math.sin(hoehe), Math.cos(hoehe) * Math.cos(w));
      const { anteil } = this.#verdeckung(struktur, rahmen.mitte.clone().addScaledVector(richtung, abstand), 6);
      const wert = anteil - 0.02 * richtung.dot(jetzt);
      if (!beste || wert < beste.wert) beste = { wert, richtung };
    }
    return beste?.richtung ?? jetzt;
  }

  /** Anteil (0–1) der geprüften Sichtlinien, auf denen eines dieser Netze zuerst getroffen wird: von acht waagerechten
   *  Richtungen (man dreht um den Körper) auf zehn Punkte der Netze. Niedrig = liegt unter anderen Strukturen. Für den
   *  Hinweis „Liegt in der Tiefe“ beim Zeigen im Quiz. Ohne sichtbares Netz: 1. */
  sichtAnteil(ids) {
    const ziele = ids.map((id) => this.objekte.get(id)).filter((netz) => netz?.visible);
    if (!ziele.length) return 1;
    const deckend = this.#sichtbareNetze({ geister: false });
    const richtungen = Array.from({ length: 8 }, (_, i) => new THREE.Vector3(Math.cos((i * Math.PI) / 4), 0, Math.sin((i * Math.PI) / 4)));
    const p = new THREE.Vector3();
    let frei = 0;
    let gesamt = 0;
    for (const netz of ziele) {
      const lage = netz.geometry.getAttribute("position");
      const schritt = Math.max(1, Math.floor(lage.count / 10));
      netz.updateWorldMatrix(true, false);
      for (let i = 0; i < lage.count; i += schritt) {
        p.fromBufferAttribute(lage, i).applyMatrix4(netz.matrixWorld);
        for (const r of richtungen) {
          this.#strahl.set(p.clone().addScaledVector(r, 3), r.clone().negate());
          const erster = this.#strahl.intersectObjects(deckend, false)[0];
          gesamt += 1;
          if (erster && ziele.includes(erster.object)) frei += 1;
        }
      }
    }
    return gesamt ? frei / gesamt : 1;
  }

  /** Farbe der Markierung am Knochenpunkt: „karmin“ (Infokarte) oder „eis“ (Quiz, Vitrine-Stil). */
  setzeMarkStil(stil) {
    markFarbe().set(stil === "eis" ? MARK_EIS : KARMIN);
    this.zeichneBald();
  }

  /** Was gerade gewählt ist (das Objekt selbst): So merkt ein laufendes Aufleuchten, dass etwas anderes dran ist. */
  get gewaehlt() {
    return this.#auswahl;
  }

  /** Quiz „Zeigen“: `eis` = getroffene Netze (Eis-Blau), `warm` = Fehltipp (Warnfarbe); leer hebt beides auf. Ändert
   *  weder Auswahl noch Kamera. */
  zeigeMarkierung({ eis = [], warm = [] } = {}) {
    this.#eis = new Set(eis);
    this.#warm = new Set(warm);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) this.#glut.wert = new Map(eis.map((id) => [id, 1]));
    this.#materialien();
  }

  /** Kleine Punkte für Knochenpunkte: [{id, anker: [[x, y, z], …]}]; ein Punkt je Anker. */
  zeigeMarker(liste) {
    // `knochen` (optional): die Knochen, auf denen der Punkt liegt; sind alle ausgeblendet, ist der Marker weg.
    this.marker = liste.flatMap(({ id, anker, knochen }) => anker.map((punkt) => ({ id, knochen, punkt: new THREE.Vector3(...punkt) })));
    this.#baueMarker();
  }

  /** Marker, deren Knochen zu sehen sind (Ebene an, nicht isoliert weg, nicht weggenommen, Region). */
  #markerEignerSichtbar(marker) {
    if (this.#nur) return false; // im Puzzle zählen nur ganze Teile
    if (!marker.knochen?.length) return true;
    const da = (id) => {
      const netz = this.objekte.get(id);
      return Boolean(netz && netz.visible && this.ebenen.get(netz.userData.ebene)?.visible);
    };
    // Dornfortsätze und Ähnliches liegen auf vielen Knochen: Es zählt der, auf dem dieser eine Punkt sitzt, sonst schwebte er
    return marker.knochen.some(da) && (marker.knochen.every(da) || da(this.#markerEigner(marker)));
  }

  /** Der Knochen unter dem Punkt: der mit dem nächsten Netzpunkt. */
  #markerEigner(marker) {
    if (marker.eigner) return marker.eigner;
    let naechster = Infinity;
    const ecke = new THREE.Vector3();
    for (const id of marker.knochen) {
      const netz = this.objekte.get(id);
      if (!netz) continue;
      netz.updateWorldMatrix(true, false);
      if (new THREE.Box3().setFromObject(netz).distanceToPoint(marker.punkt) ** 2 >= naechster) continue;
      const lage = netz.geometry.getAttribute("position");
      for (let i = 0; i < lage.count; i += 1) {
        const d = ecke.fromBufferAttribute(lage, i).applyMatrix4(netz.matrixWorld).distanceToSquared(marker.punkt);
        if (d < naechster) [naechster, marker.eigner] = [d, id];
      }
    }
    return marker.eigner;
  }

  /** Punktwolke der Marker neu bauen, nur mit den sichtbaren; sie sind dann auch nicht antippbar. */
  #baueMarker() {
    this.markerSichtbar = this.marker.filter((marker) => this.#markerEignerSichtbar(marker));
    if (this.markerPunkte) {
      this.szene.remove(this.markerPunkte);
      this.markerPunkte.geometry.dispose();
      this.markerPunkte = null;
    }
    if (this.markerSichtbar.length) {
      const geometrie = new THREE.BufferGeometry().setFromPoints(this.markerSichtbar.map((marker) => marker.punkt));
      this.markerPunkte = new THREE.Points(geometrie, this.markerMaterial);
      this.markerPunkte.frustumCulled = false;
      this.markerPunkte.renderOrder = 1;
      this.markerPunkte.visible = this.modell.visible && (this.ebenen.get("knochen")?.visible ?? true);
      this.szene.add(this.markerPunkte);
    }
    this.zeichneBald();
  }

  /** Lähmungsbild: die ausfallenden Muskeln leuchten in Warnfarbe (`schwach` zweitrangig, halb), alles andere außer
   *  dem gewählten Nerv ist blass. Ohne Muskeln (leere Listen oder null) endet es. Eine neue Auswahl beendet es auch. */
  zeigeLaehmung(laehmung) {
    const ausfall = new Set(laehmung?.ausfall ?? []);
    const schwach = new Set(laehmung?.schwach ?? []);
    this.#laehmung = ausfall.size || schwach.size ? { ausfall, schwach } : null;
    this.#materialien();
  }

  /** Rückruf nach jedem gezeichneten Bild (Overlays wie die Engstellen-Marker folgen so der Kamera). */
  beiBild(rueckruf) {
    this.#beiBild = rueckruf;
  }

  /** Weiterer Rückruf nach jedem Bild; gibt eine Funktion zurück, die ihn wieder abmeldet. */
  beiBildZusatz(rueckruf) {
    this.#beiBilder.push(rueckruf);
    return () => {
      this.#beiBilder = this.#beiBilder.filter((f) => f !== rueckruf);
    };
  }

  /** Bewegungs-Modus: Muskeln leuchten nach Rolle (`rollen`: Map ID → „agonist1“ | „agonist2“ | „synergist“ | „antagonist“),
   *  übrige Muskeln sind blass; Knochen bleiben normal. null beendet es. Ändert weder Auswahl noch Kamera. */
  zeigeRollen(rollen) {
    this.#rollen = rollen && rollen.size ? new Map(rollen) : null;
    this.#materialien();
  }

  /** Ursprung und Ansatz am Knochen: diese Knochen stehen normal da, das übrige Skelett und der Muskel sind durchsichtig,
   *  alles andere ist weg. null beendet es; die Isolierung stellt danach der Aufrufer wieder her. */
  zeigeAnsaetze(knochen, muskel) {
    this.#ansatz = knochen ? new Set(knochen) : null;
    if (knochen) this.isoliere([...this.objekte].filter(([id, netz]) => netz.userData.ebene === "knochen" || id === muskel).map(([id]) => id));
    this.#fuehreRoentgenAus();
    this.#materialien();
  }

  /** Liegt einer dieser Knochen vor dem Punkt, wenn man aus `richtung` (vom Punkt zur Kamera) daraufschaut? */
  verdecktVon(punkt, richtung, ids) {
    const r = new THREE.Vector3(...richtung);
    const strahl = new THREE.Raycaster(new THREE.Vector3(...punkt).addScaledVector(r, 0.002), r, 0, 1);
    return ids.some((id) => {
      const netz = this.objekte.get(id);
      return Boolean(netz && strahl.intersectObject(netz, false).length);
    });
  }

  /** Von der Mitte zur Kamera, als [x, y, z]. */
  blickrichtung() {
    return this.kamera.position.clone().sub(this.steuerung.target).normalize().toArray();
  }

  /** Berührpunkt zweier Knochengruppen (Gelenkmitte): Mittelpunkt der Stellen, an denen sie sich am nächsten kommen.
   *  Weltpunkt [x, y, z] oder null, wenn eine Gruppe fehlt. */
  beruehrpunkt(idsA, idsB) {
    const punkte = (ids) => {
      const aus = [];
      for (const id of ids) {
        const netz = this.objekte.get(id);
        if (!netz) continue;
        netz.updateWorldMatrix(true, false);
        const lage = netz.geometry.getAttribute("position");
        const schritt = Math.max(1, Math.floor(lage.count / 1500));
        for (let i = 0; i < lage.count; i += schritt) aus.push(new THREE.Vector3().fromBufferAttribute(lage, i).applyMatrix4(netz.matrixWorld));
      }
      return aus;
    };
    const a = punkte(idsA);
    const b = punkte(idsB);
    if (!a.length || !b.length) return null;
    let kleinster = Infinity;
    for (const p of a) for (const q of b) kleinster = Math.min(kleinster, p.distanceToSquared(q));
    const grenze = kleinster * 4 + 1e-8;
    const summe = new THREE.Vector3();
    let n = 0;
    for (const p of a) {
      for (const q of b) {
        if (p.distanceToSquared(q) <= grenze) {
          summe.add(p).add(q);
          n += 2;
        }
      }
    }
    return summe.divideScalar(n).toArray();
  }

  /** Liegt der Weltpunkt vor dem ersten deckenden Treffer (nicht hinter einem Knochen)? */
  istFrei(punkt) {
    return this.#markerFrei(punkt.isVector3 ? punkt : new THREE.Vector3(...punkt));
  }

  /** Kamera zu einer Kugel {mitte, radius}: Blickrichtung bleibt, 650 ms ease-in-out; bei reduzierter Bewegung sofort. */
  fliegeZu({ mitte, radius }, { rand = 1.15, richtung: blick = null } = {}) {
    this.#passend = 0;
    this.#letzterFlug = [{ mitte, radius }, { rand, richtung: blick }];
    this.groesse(); // Layout kann sich gerade geändert haben (Karte auf dem Handy), der ResizeObserver meldet das erst später.
    this.#pruefOben = this.#pruefungOben();
    this.#pruefRahmen = this.#pruefOben === null ? null : [{ mitte, radius }, { rand, richtung: blick }];
    const ziel = mitte.isVector3 ? mitte.clone() : new THREE.Vector3(...mitte);
    // Liegt die Karte als Blatt über der Bühne, rahmt der Flug die Struktur im freien Teil darüber.
    this.#frei = this.#freiBereich();
    this.#wendeFreiAn();
    const hoeheGanz = Math.max(1, this.container.clientHeight);
    const anteil = this.#frei ? Math.max(0.2, (hoeheGanz - this.#frei.oben - this.#frei.unten) / hoeheGanz) : 1;
    const halbV = Math.atan(Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2)) * anteil);
    const seite = this.#seitenRand();
    const anteilH = Math.max(0.3, 1 - (seite.links + seite.rechts) / Math.max(1, this.container.clientWidth));
    const halb = Math.min(halbV, Math.atan(Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2)) * this.kamera.aspect * anteilH));
    const entfernung = THREE.MathUtils.clamp(
      (radius / Math.sin(halb)) * rand,
      this.steuerung.minDistance,
      GRENZE_MAX,
    );
    // Restschwung der Steuerung verwerfen, sonst dreht sie gegen den Flug weiter.
    this.steuerung.enableDamping = false;
    this.steuerung.update();
    this.steuerung.enableDamping = true;
    // `richtung` (optional): von der Mitte zur Kamera; sonst bleibt die Blickrichtung.
    const richtung = blick ? (blick.isVector3 ? blick.clone() : new THREE.Vector3(...blick)).normalize() : new THREE.Vector3().subVectors(this.kamera.position, this.steuerung.target).normalize();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.#flug = null;
      this.#setzeKamera(ziel, richtung, entfernung);
    } else {
      const start = { ziel: this.steuerung.target.clone(), entfernung: this.kamera.position.distanceTo(this.steuerung.target) };
      this.#flug = { start, ziel, entfernung, richtung, beginn: performance.now() };
    }
    this.zeichneBald();
  }

  /** Wie `fliegeZu`, mit Blickrichtung als [x, y, z] (von der Mitte zur Kamera). */
  fliegeZuAus(rahmen, richtung, optionen = {}) {
    this.fliegeZu(rahmen, { ...optionen, richtung: new THREE.Vector3(...richtung) });
  }

  /** Diese Objekte ganz und so groß wie möglich in den freien Teil der Bühne einpassen (Quiz „Tippe auf …“). `frei` = Ränder in px,
   *  die Bedienteile verdecken; `spalte` px bleiben rechts zusätzlich frei; ohne `richtung` ([x, y, z]) bleibt der Blick. */
  passeEin(ids, { frei, spalte = 0, rand = 10, richtung: blick = null, mindest = 0 }) {
    this.groesse();
    this.#frei = { oben: frei.oben, unten: frei.unten };
    this.#wendeFreiAn();
    const von = this.kamera.position.clone().sub(this.steuerung.target);
    const start = { ziel: this.steuerung.target.clone(), entfernung: von.length(), richtung: von.normalize() };
    const richtung = blick ? new THREE.Vector3(...blick).normalize() : start.richtung.clone();
    const rechts = new THREE.Vector3().crossVectors(this.kamera.up, richtung).normalize();
    const achsen = [rechts, new THREE.Vector3().crossVectors(richtung, rechts), richtung];
    const box = new THREE.Box3();
    const punkte = [];
    for (const id of ids) {
      box.setFromObject(this.objekte.get(id));
      if (mindest) {
        // Ein einzelner Muskel: nach seiner Form statt nach seinem Kasten, sonst sitzt er schief im Bild.
        const mitte = box.getCenter(new THREE.Vector3());
        for (const p of this.#proben(id)) punkte.push(achsen.map((a) => p.dot(a)));
        for (const a of achsen.slice(0, 2)) for (const w of [-mindest / 2, mindest / 2]) punkte.push(achsen.map((b) => mitte.dot(b) + (a === b ? w : 0)));
        continue;
      }
      for (let i = 0; i < 8; i++) {
        const ecke = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
        punkte.push(achsen.map((a) => ecke.dot(a)));
      }
    }
    if (!punkte.length) return;
    // Winkel (Tangens) von der Blickachse, die in der Mitte des freien Teils liegt, bis zu seinen Rändern
    const proPx = (2 * Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2))) / this.container.clientHeight;
    const halbB = Math.max(60, (this.container.clientWidth - frei.links - frei.rechts) / 2 - rand);
    const halbH = Math.max(60, (this.container.clientHeight - frei.oben - frei.unten) / 2 - rand);
    const passend = einpassung(punkte, { links: halbB * proPx, rechts: Math.max(30, halbB - spalte) * proPx, oben: halbH * proPx, unten: halbH * proPx });
    const ziel = achsen.reduce((summe, a, i) => summe.addScaledVector(a, passend.ziel[i]), new THREE.Vector3());
    const entfernung = THREE.MathUtils.clamp(passend.entfernung, this.steuerung.minDistance, GRENZE_MAX);
    this.#passend = Math.max(this.#passend, entfernung * 1.001);
    this.#grenze = Math.max(this.#grenze ?? 0, this.#passend);
    this.steuerung.maxDistance = Math.max(this.steuerung.maxDistance, this.#grenze);
    this.steuerung.enableDamping = false; // Restschwung verwerfen, sonst dreht er gegen den Flug weiter
    this.steuerung.update();
    this.steuerung.enableDamping = true;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.#flug = still ? null : { start, ziel, entfernung, richtung, beginn: performance.now() };
    this.#eingepasst = ziel.clone().addScaledVector(richtung, entfernung);
    if (still) this.#setzeKamera(ziel, richtung, entfernung);
    this.zeichneBald();
  }

  /** Knochenpunkt optimal zeigen: die Kamera blickt von außen auf die Oberfläche am Anker (entlang der nach außen
   *  gerichteten Flächennormale, um ~20° gekippt), der Punkt liegt im freien Bereich über dem Blatt. `anker` = Liste von
   *  [x, y, z]; bei mehreren (Flächen, Linien) rahmt der Flug alle. Wiederverwendbar für jeden Schritt, der einen Punkt zeigt.
   *  false, wenn es keine Anker gibt. */
  zeigePunkt(anker, { grad = 20, rand = 1.3, mindestRadius = 0.07 } = {}) {
    const punkte = (anker ?? []).map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(...p)));
    if (!punkte.length) return false;
    const mitte = punkte.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(punkte.length);
    const radius = Math.max(mindestRadius, ...punkte.map((p) => p.distanceTo(mitte) * 1.4));
    const knochen = [...this.objekte.values()].filter((netz) => netz.visible && netz.userData.ebene === "knochen");
    let normale = null;
    if (knochen.length) {
      // Außen = weg vom Schwerpunkt der sichtbaren Knochen; von dort zurück zum Anker liefert die Fläche und ihre Normale.
      const box = new THREE.Box3();
      for (const netz of knochen) box.expandByObject(netz);
      const aussen = new THREE.Vector3().subVectors(mitte, box.getCenter(new THREE.Vector3()));
      if (aussen.lengthSq() < 1e-12) aussen.set(0, 0, 1);
      aussen.normalize();
      this.#strahl.set(mitte.clone().addScaledVector(aussen, 0.15), aussen.clone().negate());
      this.#strahl.far = 0.3;
      const treffer = this.#strahl.intersectObjects(knochen, false)[0];
      this.#strahl.far = Infinity;
      if (treffer?.face) {
        normale = treffer.face.normal.clone().transformDirection(treffer.object.matrixWorld);
        if (normale.dot(aussen) < 0) normale.negate();
      } else normale = aussen;
    }
    normale ??= new THREE.Vector3().subVectors(this.kamera.position, mitte).normalize();
    // leicht schräg: um die Querachse (senkrecht zur Normale, möglichst waagerecht) kippen
    const achse = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), normale);
    if (achse.lengthSq() < 1e-6) achse.set(1, 0, 0);
    const blick = normale.clone().applyAxisAngle(achse.normalize(), THREE.MathUtils.degToRad(grad));
    this.fliegeZu({ mitte, radius }, { rand, richtung: blick });
    return true;
  }

  /** Liegt die Kugel {mitte, radius} ruhig und ganz im freien Teil der Bühne und ist sie mindestens `mindest` px groß
   *  (Radius)? Während eines Kameraflugs nie: wo sie landet, steht noch nicht fest. */
  liegtFrei({ mitte, radius }, { rand = 12, mindest = 16 } = {}) {
    if (this.#flug) return false;
    this.groesse();
    const punkt = mitte.isVector3 ? mitte.clone() : new THREE.Vector3(...mitte);
    const p = this.bildschirmPosition(punkt);
    const flaeche = this.container.getBoundingClientRect();
    const frei = this.#freiBereich() ?? { oben: 0, unten: 0 };
    const { links, rechts } = this.#seitenRand();
    const halb = Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2)) * this.kamera.position.distanceTo(punkt);
    const r = ((radius / halb) * flaeche.height) / 2;
    const x = p.x - flaeche.left;
    const y = p.y - flaeche.top;
    const weit = r + rand;
    return p.sichtbar && r >= mindest && y - weit >= frei.oben && y + weit <= flaeche.height - frei.unten && x - weit >= links && x + weit <= flaeche.width - rechts;
  }

  /** „Rücke ins Freie“: Liegt der Weltpunkt unter der Karte oder dem Blatt (oder am Rand), wird die Kamera so
   *  verschoben, dass er in der Mitte des freien Bereichs liegt – nur Pan, kein Zoom, keine Drehung, weich (bei
   *  reduzierter Bewegung sofort). Liegt er schon frei, geschieht nichts. true, wenn verschoben wurde. */
  rueckeInsFreie(mitte, rand = 24) {
    this.groesse();
    const frei = this.#freiBereich();
    const hoehe = this.container.clientHeight;
    const breite = this.container.clientWidth;
    if (!frei || !hoehe || !breite) return false;
    const punkt = mitte.isVector3 ? mitte.clone() : new THREE.Vector3(...mitte);
    const fenster = this.renderer.domElement.getBoundingClientRect();
    const p = this.bildschirmPosition(punkt);
    const x = p.x - fenster.left;
    const y = p.y - fenster.top;
    const { links, rechts } = this.#seitenRand();
    const obenFrei = frei.oben + rand;
    const untenFrei = hoehe - frei.unten - rand;
    if (p.sichtbar && y >= obenFrei && y <= untenFrei && x >= links + rand && x <= breite - rechts - rand) return false;
    // Gewünschte Bildschirmposition: Mitte des freien Bereichs; Verschiebung in Weltmaßen auf der Tiefe des Punkts.
    const ziel = { x: (links + breite - rechts) / 2, y: (frei.oben + hoehe - frei.unten) / 2 };
    const ndc = punkt.clone().project(this.kamera);
    const dx = (ziel.x / breite) * 2 - 1 - ndc.x;
    const dy = 1 - (ziel.y / hoehe) * 2 - ndc.y;
    const tiefe = this.kamera.position.distanceTo(punkt);
    const halbH = Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2)) * tiefe;
    const rechtsV = new THREE.Vector3().setFromMatrixColumn(this.kamera.matrixWorld, 0);
    const obenV = new THREE.Vector3().setFromMatrixColumn(this.kamera.matrixWorld, 1);
    const schub = new THREE.Vector3().addScaledVector(rechtsV, -dx * halbH * this.kamera.aspect).addScaledVector(obenV, -dy * halbH);
    this.steuerung.enableDamping = false;
    this.steuerung.update();
    this.steuerung.enableDamping = true;
    const neuesZiel = this.steuerung.target.clone().add(schub);
    const richtung = new THREE.Vector3().subVectors(this.kamera.position, this.steuerung.target).normalize();
    const entfernung = this.kamera.position.distanceTo(this.steuerung.target);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.#flug = null;
      this.#setzeKamera(neuesZiel, richtung, entfernung);
    } else {
      const start = { ziel: this.steuerung.target.clone(), entfernung };
      this.#flug = { start, ziel: neuesZiel, entfernung, richtung, beginn: performance.now() };
    }
    this.zeichneBald();
    return true;
  }

  /** Alle Treffer eines Strahls durch eine Fensterposition (CSS-Pixel), der nächste zuerst. Ausgeblendetes (Ebene aus
   *  oder nicht isoliert) zählt nicht; fast durchsichtige Muskeln im Fokus zählen: Ein Tipp auf sie wählt sie. */
  strahl(x, y) {
    const rahmen = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - rahmen.left) / rahmen.width) * 2 - 1, 1 - ((y - rahmen.top) / rahmen.height) * 2);
    this.kamera.updateMatrixWorld();
    this.#strahl.setFromCamera(ndc, this.kamera);
    const treffer = this.#strahl.intersectObjects(this.#sichtbareNetze(), false);
    // Sind Nerven und Muskeln an, scheinen die Nerven durch die Muskeln: Ein Nerv höchstens 2 cm hinter dem ersten
    // Treffer wählt den Nerv. Im Quiz (`nervVorrang()` false) nie, sonst öffnete ein Tipp die Nervenkarte.
    if (this.nervVorrang() && this.#nervenDurchscheinen() && treffer.length) {
      const nerv = treffer.findIndex((t) => t.object.userData.ebene === "nerven" && t.object.userData.durchschein);
      if (nerv > 0 && treffer[nerv].distance <= treffer[0].distance + NERV_TIEFE) treffer.unshift(...treffer.splice(nerv, 1));
    }
    // Durchsichtige Hüllen (Pleura) liegen um ein Organ: Ein Tipp geht durch sie hindurch auf das, was dahinter liegt.
    // Nur die Hülle selbst getroffen (Rand), wählt sie.
    const huelle = (t) => t.object.userData.gewebe === "organ-durchsichtig";
    if (treffer.length > 1 && huelle(treffer[0])) {
      const dahinter = treffer.findIndex((t) => !huelle(t));
      if (dahinter > 0) treffer.unshift(...treffer.splice(dahinter, 1));
    }
    return treffer.map((t) => ({ id: t.object.userData.id, punkt: t.point.toArray(), abstand: t.distance }));
  }

  /** Nerven und Muskeln sind beide zu sehen: dann zeichnet jeder Nerv eine Kopie über den Muskeln. */
  #nervenDurchscheinen() {
    return Boolean(this.ebenen.get("nerven")?.visible && this.ebenen.get("muskeln")?.visible);
  }

  /** Die Durchschein-Kopien der Nerven an oder aus, je nach Ebenen. */
  #setzeDurchschein() {
    const an = this.#nervenDurchscheinen();
    for (const netz of this.objekte.values()) if (netz.userData.durchschein) netz.userData.durchschein.visible = an;
  }

  /** Bildschirmposition (CSS-Pixel im Fenster) eines Weltpunkts ([x, y, z] oder Vector3) oder des Schwerpunkts eines Knochens. */
  bildschirmPosition(ziel) {
    const punkt = typeof ziel === "string" ? this.schwerpunkt(ziel) : ziel?.isVector3 ? ziel.clone() : new THREE.Vector3(...ziel);
    if (!punkt) return { x: 0, y: 0, sichtbar: false };
    this.kamera.updateMatrixWorld();
    const ndc = punkt.project(this.kamera);
    const rahmen = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rahmen.left + ((ndc.x + 1) / 2) * rahmen.width,
      y: rahmen.top + ((1 - ndc.y) / 2) * rahmen.height,
      sichtbar: Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && Math.abs(ndc.z) <= 1,
    };
  }

  /** Mitte der Box eines Knochens (Ziel des Kameraflugs). */
  mitteVon(id) {
    const netz = this.objekte.get(id);
    return netz ? new THREE.Box3().setFromObject(netz).getCenter(new THREE.Vector3()) : null;
  }

  /** Schwerpunkt der Punkte eines Knochens: liegt bei Röhrenknochen im Schaft, also im Bild auf dem Knochen. */
  schwerpunkt(id) {
    if (!this.#schwerpunkte.has(id)) {
      const netz = this.objekte.get(id);
      if (!netz) return null;
      const lage = netz.geometry.getAttribute("position");
      const summe = new THREE.Vector3();
      const punkt = new THREE.Vector3();
      for (let i = 0; i < lage.count; i++) summe.add(punkt.fromBufferAttribute(lage, i));
      this.#schwerpunkte.set(id, summe.divideScalar(lage.count).applyMatrix4(netz.matrixWorld));
    }
    return this.#schwerpunkte.get(id).clone();
  }

  /** Isolieren: nur diese Knochen zeigen, null zeigt wieder alle. Unbekannte IDs zählen nicht; bleibt keine übrig,
   *  ändert sich nichts (Rückgabe false). Isoliert darf die Kamera bis auf 3 cm heran, sonst bis auf 8 cm. */
  isoliere(ids, { ganzeEbene = false } = {}) {
    const bekannt = ids ? ids.filter((id) => this.objekte.has(id)) : null;
    if (bekannt && !bekannt.length) return false;
    // Die ganze Wunschliste merken: Ebenen, die erst später laden (Muskeln eines Nervs), gehören dann dazu.
    this.#isoliert = ids ? [...ids] : null;
    this.#ganzeEbene = Boolean(ids && ganzeEbene);
    for (const [id, netz] of this.objekte) netz.visible = (!bekannt || bekannt.includes(id)) && !this.#weg.has(netz.userData.id) && !this.#verborgen(netz.userData.id);
    this.steuerung.minDistance = bekannt ? NAH_ISOLIERT : NAH;
    this.#baueMarker();
    this.#materialien();
    if (bekannt && this.#roentgen.size) this.#fuehreRoentgenAus(); // allein im Bild verdeckt nichts mehr: kein Röntgenblick, kein Leuchten
    return true;
  }

  /** Löst einen Knochen aus dem Skelett („Rechts oder links?“): gedreht (`drehung`, Quaternion [x, y, z, w]) um seine Mitte, die
   *  nach `mitte` rückt. → { mitte, radius, heim: seine Mitte am Platz } für den Kameraflug, ohne Netz null. */
  stelleFrei(id, { drehung, mitte }) {
    this.setzeHeim();
    const netz = this.objekte.get(id);
    if (!netz) return null;
    if (this.#wegAnim.has(netz)) this.#beendeBlende(netz, true); // eben zurückgeholt: Das Einblenden setzte ihn sonst an seinen Platz
    netz.updateWorldMatrix(true, false);
    if (!netz.geometry.boundingSphere) netz.geometry.computeBoundingSphere();
    const kugel = netz.geometry.boundingSphere.clone().applyMatrix4(netz.matrixWorld);
    this.#lose = {
      netz, platz: netz.matrix.clone(), welt: netz.matrixWorld.clone(), eltern: netz.parent.matrixWorld.clone().invert(),
      drehung: new THREE.Quaternion(...drehung), von: kugel.center, nach: new THREE.Vector3(...mitte),
    };
    netz.matrixAutoUpdate = false;
    this.#lageLose(1);
    return { mitte: [...mitte], radius: kugel.radius, heim: kugel.center.toArray() };
  }

  /** `anteil` 1: lose und gedreht, 0: am Platz im Skelett. */
  #lageLose(anteil) {
    const { netz, welt, eltern, drehung, von, nach } = this.#lose;
    netz.matrix
      .makeRotationFromQuaternion(new THREE.Quaternion().slerp(drehung, anteil))
      .setPosition(von.clone().lerp(nach, anteil))
      .multiply(new THREE.Matrix4().makeTranslation(-von.x, -von.y, -von.z))
      .multiply(welt)
      .premultiply(eltern);
    netz.matrixWorldNeedsUpdate = true;
    this.zeichneBald();
  }

  /** Den gelösten Knochen an seinen Platz bringen, mit `dauer` (ms) gleitend. → Versprechen: true, sobald er dort ist; false, wenn
   *  keiner gelöst war oder inzwischen ein anderer gelöst wurde. */
  setzeHeim({ dauer = 0 } = {}) {
    const lose = this.#lose;
    if (!lose) return Promise.resolve(false);
    const fertig = () => {
      this.#lose = null;
      lose.netz.matrix.copy(lose.platz);
      lose.netz.matrixAutoUpdate = true;
      lose.netz.matrixWorldNeedsUpdate = true;
      this.zeichneBald();
      return true;
    };
    if (!dauer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve(fertig());
    const beginn = performance.now();
    return new Promise((da) => {
      const schritt = () => {
        if (this.#lose !== lose) return da(false);
        const t = Math.min(1, (performance.now() - beginn) / dauer);
        if (t >= 1) return da(fertig());
        this.#lageLose(1 - t * t * (3 - 2 * t));
        requestAnimationFrame(schritt);
      };
      schritt();
    });
  }

  /** Nicht zu sehen und nicht antippbar: andere Region, oder eine Hülle bei ausgeschaltetem Schalter, außer sie ist
   *  selbst gewählt oder isoliert. */
  #verborgen(id) {
    if (this.#bau && ((this.#bau.ids.has(id) && !this.#bau.da) || this.#bau.mit.has(id))) return true; // noch sind nur Fasern da
    if (this.#nachzug.has(id)) return true;
    if (this.#nur && !this.#nur.has(id)) return true;
    if (this.#regionAus.has(id) || this.#ohne.has(id)) return true;
    if (!this.#huellen.has(id) || (this.#huellenAn && !this.#huellenRuhen)) return false;
    return this.#auswahl?.id !== id && !this.#mit.includes(id) && (this.#ganzeEbene || !this.#isoliert?.includes(id));
  }

  /** Verwachsene Bänder (`zuordnung`: ID → Kapsel-IDs) tragen diese Farbe, solange die Kapseln zu sehen sind. */
  setzeKapselband(zuordnung, farbe) {
    this.#kapselband = { zuordnung, farbe };
    this.#materialien();
  }

  #kapselFaerbung() {
    return faerbung(this.#kapselband?.zuordnung ?? new Map(), { an: this.#huellenAn, ruhen: this.#huellenRuhen, gewaehlt: this.#auswahl?.id });
  }

  istHuelle(id) {
    return this.#huellen.has(id);
  }

  /** Schalter „Kapseln und Sehnenscheiden“. */
  setzeHuellen(an) {
    this.#huellenAn = Boolean(an);
    this.#sichtbarkeitNeu();
    this.#markiere();
    this.#materialien();
  }

  /** Hüllen für die Dauer einer Übung zurücktreten lassen; der Schalter behält seinen Stand. */
  setzeHuellenRuhen(an) {
    if (this.#huellenRuhen === Boolean(an)) return;
    this.#huellenRuhen = Boolean(an);
    this.#sichtbarkeitNeu();
    this.#markiere();
    this.#materialien();
  }

  /** „Knochen einsetzen“: Diese Knochen sind blass, aber antippbar; `[]` hebt es auf. */
  setzeLuecken(ids) {
    this.#luecken = new Set(ids);
    this.#materialien();
  }

  /** Körper-Puzzle: Nur diese IDs sind da und antippbar, auch gar keine; null hebt es auf. `sanft`: Was dazukommt oder geht, blendet. */
  zeigeNur(ids, { sanft = false } = {}) {
    this.beendeBau();
    const vorher = this.#nur;
    this.#nur = ids ? new Set(ids) : null;
    if (sanft && vorher && this.#nur) {
      for (const netz of this.objekte.values()) {
        const da = this.#nur.has(netz.userData.id);
        if (da !== vorher.has(netz.userData.id)) this.#blende(netz, da);
      }
    } else {
      for (const netz of [...this.#wegAnim.keys()]) this.#beendeBlende(netz, true);
      this.#sichtbarkeitNeu();
    }
    this.schatten.visible = !this.#nur && (this.ebenen.get("knochen")?.visible ?? true); // kein Schatten unter dem leeren Modell
    this.#baueMarker();
    this.zeichneBald();
  }

  /** Körper-Puzzle: Diese Muskeln wachsen an ihrem Platz aus ihren Fasern (faserbau.js). `mit`: Was erst mit
   *  `hebeSchleier` einblendet (die andere Seite). `blick`: von dort schaut gleich die Kamera; was dann davorliegt, tritt so lange zurück. `fertig` kommt
   *  genau einmal, auch wenn der Aufbau abgebrochen wird. false, wenn es nichts aufzubauen gibt oder Bewegung reduziert ist; dann
   *  bleibt alles, wie es ist. */
  baueAuf(ids, { mit = [], fertig = null, blick = null } = {}) {
    this.beendeBau();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    const netze = ids.flatMap((id) => this.#netzeVon(id)).filter((n) => hatFasern(n) && !this.#verborgen(n.userData.id) && this.ebenen.get(n.userData.ebene)?.visible);
    const eigene = netze.slice(-HOECHSTENS);
    if (!eigene.length) return false;
    for (const netz of [...netze, ...mit.flatMap((id) => this.#netzeVon(id))]) this.#beendeBlende(netz, true); // die Matrix muss die echte sein
    const gebaut = new Set(eigene.map((n) => n.userData.id));
    this.#schleier.ziel = new Set(blick ? [...gebaut].flatMap((id) => [...this.#davor(id, blick, 16).netze]).filter((n) => n.userData.ebene !== "knochen" && !ids.includes(n.userData.id)).map((n) => n.userData.id) : []);
    const bild = erstelleFaserbau(THREE, eigene, { muskel: MUSKEL, sehne: SEHNE });
    this.#bau = { bild, ids: gebaut, mit: new Set([...mit, ...netze.map((n) => n.userData.id)].filter((id) => !gebaut.has(id))), beginn: null, fertig, da: false };
    this.#sichtbarkeitNeu();
    this.#bauDeckkraft(0);
    this.szene.add(bild.gruppe);
    this.zeichneBald();
    return true;
  }

  /** Ein Schritt des Aufbaus; true, solange er läuft. */
  #bauSchritt(jetzt) {
    const bau = this.#bau;
    if (!bau) return false;
    bau.beginn ??= jetzt; // erst ab dem ersten Bild: Das Rechnen davor zählt nicht
    const s = bauStand(jetzt - bau.beginn);
    if (s.fertig) {
      this.beendeBau();
      return false;
    }
    if (s.koerper > 0 && !bau.da) {
      bau.da = true;
      this.#sichtbarkeitNeu();
    }
    this.#bauDeckkraft(s.koerper);
    bau.bild.zeige(s);
    return true;
  }

  /** Werte je ID weich auf 1 bringen (was in `ziel` steht) oder zurück auf 0, in `dauer` ms; true, solange sich etwas ändert. */
  #sanft(jetzt, stand, ziel, dauer) {
    const schritt = Math.min(50, jetzt - stand.zuletzt) / dauer;
    stand.zuletzt = jetzt;
    let neu = false;
    for (const id of new Set([...ziel, ...stand.wert.keys()])) {
      const alt = stand.wert.get(id) ?? 0;
      const w = THREE.MathUtils.clamp(alt + (ziel.has(id) ? schritt : -schritt), 0, 1);
      if (w === alt && w > 0) continue;
      neu = true;
      if (w || ziel.has(id)) stand.wert.set(id, w);
      else stand.wert.delete(id);
    }
    if (neu) this.#materialien();
    return neu;
  }
  /** Was zurückgetreten ist, kommt wieder vor, und die andere Seite der fertigen Muskeln dazu; `sofort` ohne Übergang. */
  hebeSchleier({ sofort = false } = {}) {
    this.#schleier.ziel = new Set();
    const nachzug = [...this.#nachzug];
    this.#nachzug.clear();
    for (const id of nachzug) for (const netz of this.#netzeVon(id)) this.#blende(netz, true, { sofort });
    if (sofort && this.#schleier.wert.size) {
      this.#schleier.wert.clear();
      this.#materialien();
    }
    this.zeichneBald();
  }

  #bauDeckkraft(wert) {
    let neu = false;
    for (const id of this.#bau.ids) for (const netz of this.#netzeVon(id)) {
      neu ||= netz.userData.fade !== wert;
      netz.userData.fade = wert;
    }
    if (neu) this.#materialien();
  }

  /** Läuft ein Aufbau, steht der Muskel sofort an seinem Platz. true, wenn einer lief. */
  beendeBau() {
    const bau = this.#bau;
    if (!bau) return false;
    this.#bauDeckkraft(1);
    this.#bau = null;
    bau.bild.weg();
    for (const id of bau.mit) this.#nachzug.add(id);
    this.#sichtbarkeitNeu();
    this.zeichneBald();
    bau.fertig?.();
    return true;
  }

  /** Was gerade aus Fasern entsteht (für Tests); null, wenn nichts. */
  bauLaeuft() {
    return this.#bau ? { ids: [...this.#bau.ids], mit: [...this.#bau.mit], fasern: this.#bau.bild.fasern } : null;
  }

  /** Steht die Kamera noch da (oder fliegt dorthin), wo passeEin sie haben wollte? Sonst hat jemand selbst gedreht oder gezoomt. */
  stehtEingepasst() {
    return Boolean(this.#flug) || Boolean(this.#eingepasst && this.#eingepasst.distanceTo(this.kamera.position) < 0.01 * this.kamera.position.distanceTo(this.steuerung.target));
  }
  /** Blickrichtung: von der Mitte des Bildes zur Kamera. */
  blickrichtung() {
    return new THREE.Vector3().subVectors(this.kamera.position, this.steuerung.target).normalize().toArray();
  }

  /** Gut verteilte Ecken eines Netzes, in Weltkoordinaten. */
  #proben(id, n = 120) {
    const netz = this.objekte.get(id);
    const lage = netz.geometry.getAttribute("position");
    const schritt = Math.max(1, Math.floor(lage.count / n));
    return Array.from({ length: Math.floor(lage.count / schritt) }, (_, i) => new THREE.Vector3().fromBufferAttribute(lage, i * schritt).applyMatrix4(netz.matrixWorld));
  }
  /** Was aus Richtung `blick` vor dem Muskel liegt. */
  #davor(id, blick, n) {
    const rahmen = this.rahmenVonObjekten([id]);
    if (!rahmen) return { anteil: 0, knochen: 0, netze: new Set() };
    const von = new THREE.Vector3(...blick).multiplyScalar(Math.max(0.3, rahmen.radius * 4)).add(rahmen.mitte); // etwa dort steht die Kamera gleich
    return this.#verdeckung({ id, typ: "muskel" }, von, n);
  }
  /** Von wo man diese Muskeln am besten wachsen sieht, rund um den Körper und möglichst nah an `basis`: von der breiten Seite.
   *  Knochen davor stören ganz, andere Muskeln nur halb: Die treten zurück. `heim`: der Blick danach aufs Ganze. Wäre der Muskel
   *  von `basis` aus kaum zu sehen, wohl aber von der Rückseite, dann von dort. */
  blickAuf(ids, basis) {
    const ecken = ids.flatMap((id) => this.#proben(id, 60));
    const quer = new THREE.Vector3();
    const breite = (richtung) => {
      quer.crossVectors(this.kamera.up, richtung).normalize();
      const orte = ecken.map((p) => p.dot(quer));
      return Math.max(...orte) - Math.min(...orte);
    };
    const wege = [0, 45, -45, 90, -90, 135, -135, 180].map((grad) => {
      const richtung = new THREE.Vector3(...basis).applyAxisAngle(this.kamera.up, THREE.MathUtils.degToRad(grad)).normalize();
      return { grad, richtung: richtung.toArray(), breite: breite(richtung), umweg: Math.abs(grad) / 900 };
    });
    const voll = Math.max(...wege.map((w) => w.breite));
    const hoch = ecken.map((p) => p.dot(this.kamera.up));
    const mass = Math.max(voll, Math.max(...hoch) - Math.min(...hoch), 1e-4);
    for (const w of wege) w.note = (0.7 * (voll - w.breite)) / mass + w.umweg;
    // Strahlen sind teuer: die aussichtsreichsten zuerst, und Schluss, sobald keine andere Seite mehr gewinnen kann.
    const miss = (w) => {
      w.zu = 0;
      for (const id of ids) {
        const { anteil, knochen } = this.#davor(id, w.richtung, Math.ceil(9 / ids.length));
        w.zu += anteil / ids.length;
        w.note += (knochen + (anteil - knochen) / 2) / ids.length;
      }
      return w;
    };
    const vorn = miss(wege[0]);
    let beste = vorn;
    for (const w of wege.slice(1).sort((a, b) => a.note - b.note)) {
      if (w.note >= beste.note) break;
      if (miss(w).note < beste.note) beste = w;
    }
    const hinten = wege.find((w) => w.grad === 180);
    if (vorn.zu >= 0.6 && hinten.zu === undefined) miss(hinten);
    return { blick: beste.richtung, heim: vorn.zu >= 0.6 && hinten.zu < vorn.zu - 0.3 ? hinten.richtung : basis };
  }

  /** Blickrichtung rund um `mitte`, aus der dieses Objekt deutlich besser zu sehen ist als jetzt; null, wenn man es schon sieht oder es überall verdeckt ist. */
  bessereSeite(id, mitte) {
    const struktur = { id, typ: "muskel" };
    const arm = new THREE.Vector3().subVectors(this.kamera.position, mitte);
    const jetzt = this.#verdeckung(struktur, this.kamera.position, 12).anteil;
    if (jetzt < 0.6) return null;
    let beste = null;
    for (const grad of [180, 135, -135, 90, -90]) {
      const richtung = arm.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(grad));
      const { anteil } = this.#verdeckung(struktur, richtung.clone().add(mitte), 12);
      if (!beste || anteil < beste.anteil - 0.1) beste = { anteil, richtung };
    }
    return beste.anteil < jetzt - 0.3 ? beste.richtung.normalize().toArray() : null;
  }

  #sichtbarkeitNeu() {
    for (const netz of this.objekte.values()) {
      const id = netz.userData.id;
      netz.visible = (!this.#isoliert || this.#isoliert.includes(netz.userData.knoten)) && !this.#weg.has(id) && !this.#verborgen(id);
    }
  }

  /** Körperform wechseln: `feld` (koerperform.js) verschiebt alles, null stellt die geladene Form her. `ohne`: Strukturen, die es
   *  in dieser Form nicht gibt. Kamera, Isolierung, Region und Weggenommenes bleiben. */
  setzeForm(feld, { ohne = [] } = {}) {
    this.setzeHeim();
    this.beendeBau();
    for (const [netz, lauf] of [...this.#wegAnim]) this.#beendeBlende(netz, lauf.rein); // sonst gälte eine Zwischenlage als Platz
    this.szene.updateMatrixWorld(true);
    this.#form = feld;
    this.#ohne = new Set(ohne);
    for (const netz of this.objekte.values()) this.#forme(netz);
    for (const melde of this.#beiForm) melde(feld);
    this.#schwerpunkte.clear();
    this.box = new THREE.Box3().setFromObject(this.modell);
    this.#sichtbarkeitNeu();
    this.#markiere();
    this.#baueMarker();
    this.#vorhang?.neu?.();
    this.zeichneBald();
  }

  #forme(netz) {
    formeNetz(THREE, netz, this.#form);
    netz.geometry.computeBoundingSphere();
  }

  /** `melde(feld)` gleich und bei jedem Wechsel der Körperform. */
  beiForm(melde) {
    this.#beiForm.push(melde);
    if (this.#form) melde(this.#form);
  }

  /** Regions-Filter: Strukturen mit diesen IDs (Struktur-IDs, nicht Knoten) sind nicht zu sehen und nicht antippbar; leer: alle. */
  setzeRegion(ausIds) {
    this.#regionAus = new Set(ausIds ?? []);
    this.#sichtbarkeitNeu();
    this.#markiere();
    this.#baueMarker();
    this.zeichneBald();
  }

  /** Kugel um die gemeinsame Box dieser Objekte (Ziel des Kameraflugs beim Isolieren); null ohne bekannte ID. */
  rahmenVonObjekten(ids) {
    return this.rahmenUm(this.kastenVon(ids));
  }

  /** Gemeinsame Box dieser Objekte und Punkte ([x, y, z], Weltkoordinaten). */
  kastenVon(ids, punkte = []) {
    const box = new THREE.Box3();
    for (const id of ids) {
      const netz = this.objekte.get(id);
      if (netz) box.expandByObject(netz);
    }
    for (const p of punkte) box.expandByPoint(new THREE.Vector3(...p));
    return box;
  }

  /** Kugel um eine Box, für den Kameraflug; null, wenn sie leer ist. */
  rahmenUm(box) {
    if (box.isEmpty()) return null;
    const kugel = box.getBoundingSphere(new THREE.Sphere());
    return { mitte: kugel.center, radius: kugel.radius };
  }

  /** Ebene ein- oder ausblenden; ausgeblendet ist nichts von ihr antippbar. Ohne Knochen sind auch Marker und
   *  Namensschild weg. false, wenn die Ebene noch nicht geladen ist. */
  zeigeEbene(name, an) {
    const gruppe = this.ebenen.get(name);
    if (!gruppe) return false;
    gruppe.visible = Boolean(an);
    if (an) this.#holeEbeneZurueck(name);
    if (name === "knochen" && this.markerPunkte) this.markerPunkte.visible = gruppe.visible;
    if (name === "knochen") this.schatten.visible = gruppe.visible && !this.#nur;
    this.#setzeDurchschein();
    this.#baueMarker();
    this.zeichneBald();
    return true;
  }

  /** Lädt eine weitere Ebene (ein glTF als ArrayBuffer oder mehrere als Liste), zunächst ausgeblendet. Auswahl,
   *  Isolierung und Durchsicht gelten gleich auch für sie. `aussehen`: ID → Gewebe (sehne, band, faserknorpel, fett,
   *  schleimbeutel, knorpel); ohne Eintrag das Gewebe der Ebene. */
  async ladeEbene(name, puffer, { aussehen = {} } = {}) {
    if (this.ebenen.has(name)) return;
    const lader = neuerLader();
    const szenen = (await Promise.all([puffer].flat().map((p) => lader.parseAsync(p, "")))).map((gltf) => gltf.scene);
    if (this.ebenen.has(name)) return;
    const gruppe = new THREE.Group();
    gruppe.add(...szenen);
    gruppe.visible = false;
    this.#nimmEbene(name, gruppe, szenen, { aussehen });
    this.szene.add(gruppe);
    gruppe.updateMatrixWorld(true);
    for (const netz of this.objekte.values()) {
      if (netz.userData.ebene === name && this.#form) this.#forme(netz);
      if (netz.userData.ebene === name) netz.visible = (!this.#isoliert || this.#isoliert.includes(netz.userData.knoten)) && !this.#verborgen(netz.userData.id);
    }
    this.#markiere();
    this.#materialien();
    this.#setzeDurchschein();
  }

  /** Kamera als reines JSON (für den Zustand beim Neustart). */
  kameraZustand() {
    return { position: this.kamera.position.toArray(), ziel: this.steuerung.target.toArray() };
  }

  /** Wie kameraZustand, unterwegs aber schon das Ziel des Flugs: für alle, die den Blick merken und später wiederherstellen. */
  kameraZiel() {
    const f = this.#flug;
    if (!f) return this.kameraZustand();
    const [ziel, arm] = f.zoom
      ? [f.zoom.nach.ziel, new THREE.Vector3().setFromSpherical(f.zoom.nach.kugel)]
      : [f.ziel, f.richtung.clone().multiplyScalar(f.entfernung)];
    return { position: ziel.clone().add(arm).toArray(), ziel: ziel.toArray() };
  }

  /** Blick samt Bildausschnitt, von dem aus `zoomeAuf` losfliegt. */
  zoomStart() {
    const ausschnitt = this.kamera.view?.enabled ? this.kamera.view : null;
    return { ...this.kameraZustand(), versatz: { x: ausschnitt?.offsetX ?? 0, y: ausschnitt?.offsetY ?? 0 } };
  }

  /** Öffnen vom Startbildschirm: Die Kamera fährt von `von` (zoomStart) ruhig zu dem Blick, der gerade gesetzt oder angeflogen wird;
   *  langsam los, langsam an. Beim ersten Öffnen heißt das: herauszoomen, bis das ganze Modell in der Mitte steht. Eine Berührung
   *  überspringt den Rest; bei reduzierter Bewegung bleibt es beim Ziel. */
  zoomeAuf(von, { zeit = ZOOMZEIT, ab = 0 } = {}) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pose = (position, ziel) => ({ ziel, kugel: new THREE.Spherical().setFromVector3(position.clone().sub(ziel)) });
    const f = this.#flug;
    const nach = f ? pose(f.ziel.clone().addScaledVector(f.richtung, f.entfernung), f.ziel.clone()) : pose(this.kamera.position, this.steuerung.target.clone());
    const start = pose(new THREE.Vector3(...von.position), new THREE.Vector3(...von.ziel));
    const drehung = THREE.MathUtils.euclideanModulo(nach.kugel.theta - start.kugel.theta + Math.PI, 2 * Math.PI) - Math.PI; // kürzester Weg herum
    this.#flug = { zoom: { start, nach, drehung, zeit, versatz: von.versatz }, beginn: performance.now() + ab };
    this.#zoomSchritt(this.#flug.beginn);
    this.zeichneBald();
  }

  #zoomSchritt(jetzt) {
    const { start, nach, drehung, zeit, versatz } = this.#flug.zoom;
    const t = THREE.MathUtils.clamp((jetzt - this.#flug.beginn) / zeit, 0, 1);
    const weich = (1 - Math.cos(Math.PI * t)) / 2; // slow in, slow out
    const lerp = THREE.MathUtils.lerp;
    const abstand = lerp(start.kugel.radius, nach.kugel.radius, weich);
    const kugel = new THREE.Spherical(1, lerp(start.kugel.phi, nach.kugel.phi, weich), start.kugel.theta + drehung * weich);
    this.#wendeFreiAn(versatz, weich);
    if (t >= 1) this.#flug = null;
    this.#setzeKamera(start.ziel.clone().lerp(nach.ziel, weich), new THREE.Vector3().setFromSpherical(kugel), abstand);
    if (t >= 1) this.#beiKamera?.();
    return t < 1;
  }

  /** Stellt eine Kamera aus kameraZustand() wieder her; Unbrauchbares wird ignoriert. */
  setzeKameraZustand(zustand) {
    const gut = (werte) => Array.isArray(werte) && werte.length === 3 && werte.every(Number.isFinite);
    if (!gut(zustand?.position) || !gut(zustand?.ziel)) return false;
    this.#flug = null;
    this.#letzterFlug = null;
    this.#drehpunktOffen = false; // der gemerkte Drehpunkt gilt, auch wenn eben noch jemand ins Modell getippt hat
    this.steuerung.target.fromArray(zustand.ziel);
    this.kamera.position.fromArray(zustand.position);
    this.steuerung.enableDamping = false;
    this.steuerung.update();
    this.steuerung.enableDamping = true;
    this.zeichneBald();
    return true;
  }

  /** Durchsicht einer Ebene, 0 (undurchsichtig) bis 0,8. */
  setzeDurchsicht(wert, ebene = "knochen") {
    this.#durchsicht.set(ebene, THREE.MathUtils.clamp(Number(wert) || 0, 0, 0.8));
    this.#materialien();
  }

  /** Netze einer Ebene übernehmen: ein benannter Knoten je Struktur (Name = ID), das Netz hängt darunter. */
  #nimmEbene(name, gruppe, szenen, { aussehen = {} } = {}) {
    for (const knoten of szenen.flatMap((szene) => szene.children)) {
      let netz = null;
      knoten.traverse((objekt) => {
        if (!netz && objekt.isMesh) netz = objekt;
      });
      if (!netz || !knoten.name) continue;
      // Konstruierter Teil eines Nervs: eigener Knoten `<id>__konstruiert`, gehört zur Struktur ohne die Endung.
      const konstruiert = name === "nerven" && knoten.name.endsWith(KONSTRUIERT);
      const id = konstruiert ? knoten.name.slice(0, -KONSTRUIERT.length) : knoten.name;
      const gewebe = konstruiert
        ? "konstruiert"
        : AUSSEHEN[aussehen[id]]
          ? aussehen[id]
          : (IM_KNOCHENMODELL.find(([anfang]) => name === "knochen" && id.startsWith(anfang))?.[1] ?? AUSSEHEN_DER_EBENE[name] ?? "knochen");
      const { farbe, rauheit, deckkraft = 1, versatz = false, huelle = false } = AUSSEHEN[gewebe];
      if (huelle) this.#huellen.add(id);
      // Muskeln: Die Punktfarbe des Modells trägt den Sehnenanteil (Rot, 0 bis 1; Z-Anatomy-Material „Tendon“).
      // Reine Sehnen haben das Aussehen „sehne“ und sind ganz silbrig-weiß.
      const sehnenanteil = gewebe === "muskel" && netz.geometry.hasAttribute("color");
      // Knochen: COLOR_0 trägt das gebackene Relief (R = Umgebungsverdeckung, G = Grat, B = Mulde; pipeline/relief.py).
      const relief = gewebe === "knochen" && netz.geometry.hasAttribute("color");
      const art = artVon(gewebe);
      // Muskeln und Sehnen: COLOR_0 trägt je Ecke Sehnenanteil (R) und Faserrichtung (G, B, A), siehe pipeline/fasern.py
      const faserfeld = (gewebe === "muskel" || gewebe === "sehne") && netz.geometry.getAttribute("color")?.itemSize === 4;
      const achse = art === "muskel" || art === "nerv" || art === "sehne" ? laengsachse(netz.geometry) : null;
      const beidseitig = netz.material?.side === THREE.DoubleSide; // offene Kapsel oder dünnes Blatt (pipeline/packe_baender.py)
      netz.material = ebenenMaterial(this.grund, farbe, rauheit, { sehnenanteil, faserfeld, relief, versatz, art, achse, einfach: this.#obergrenze <= OBERGRENZE_NOT, umgebung: this.#umgebung });
      if (beidseitig && name === "baender") netz.material.side = THREE.DoubleSide;
      if (netz.material.userData.mitUmgebung) this.#umgebungsMaterialien.add(netz.material);
      Object.assign(netz.userData, { id, knoten: knoten.name, ebene: name, gewebe, deckkraft });
      if (konstruiert) netz.userData.teil = "konstruiert";
      // Gehirn, Rückenmark und Wurzeln (Gewebe „organ-…“) liegen im Knochen: keine Kopie, die über den Muskeln scheint.
      if (name === "nerven" && !gewebe.startsWith("organ")) netz.userData.durchschein = this.#baueDurchschein(netz, farbe, rauheit, achse);
      this.objekte.set(knoten.name, netz);
    }
    this.ebenen.set(name, gruppe);
  }

  /** Kopie eines Nervs ohne Tiefentest über allem anderen (nur zu sehen, wenn auch die Muskeln an sind). Sie hängt am
   *  Netz, folgt also dessen Lage und Sichtbarkeit; angetippt wird sie nicht (der Raycaster geht nur die Netze durch). */
  #baueDurchschein(netz, farbe, rauheit, achse) {
    const material = ebenenMaterial(this.grund, farbe, rauheit, { art: "nerv", achse, einfach: this.#obergrenze <= OBERGRENZE_NOT, umgebung: this.#umgebung });
    if (material.userData.mitUmgebung) this.#umgebungsMaterialien.add(material);
    Object.assign(material, { depthTest: false, depthWrite: false, transparent: true, opacity: DURCHSCHEIN });
    const kopie = new THREE.Mesh(netz.geometry, material);
    kopie.renderOrder = 2;
    kopie.visible = false;
    netz.add(kopie);
    return kopie;
  }

  /** Markierung in Karmin um die Anker der Auswahl, nur auf ihren eigenen Knochen. */
  #markiere() {
    const struktur = this.#auswahl;
    const selbst = struktur && EIGENES_NETZ.has(struktur.typ);
    const anker = struktur && !selbst ? (struktur.anker ?? []).slice(0, MAX_ANKER) : [];
    for (const [id, netz] of this.objekte) {
      const werte = netz.material.userData.uniforms;
      werte.uMarkAnzahl.value = this.#eigen?.includes(id) ? anker.length : 0;
      werte.uMarkRadius.value = struktur?.radius ?? 0.01;
      anker.forEach((punkt, i) => werte.uMarkPunkte.value[i].set(...punkt));
    }
  }

  /** Blässe und Deckkraft aller Netze aus Fokus, Durchsicht und eigener Deckkraft (Schleimbeutel). Im Fokus sind die
   *  übrigen Muskeln, Bänder und Knorpel fast durchsichtig (antippbar, verdecken aber keine Knochenpunkte); Knochen
   *  werden nur blass. */
  #materialien() {
    const kapsel = this.#kapselFaerbung();
    for (const netz of this.objekte.values()) {
      const { id, ebene, deckkraft = 1 } = netz.userData;
      const l = this.#laehmung;
      const rolle = this.#rollen?.get(id);
      const eigen = this.#ansatz
        ? this.#ansatz.has(id)
        : this.#rollen
        ? ebene === "knochen" || Boolean(rolle)
        : l ? l.ausfall.has(id) || l.schwach.has(id) || id === this.#auswahl?.id : !this.#eigen || this.#eigen.includes(id) || kapsel.mit.has(id);
      const geist = (ebene !== "knochen" || Boolean(this.#ansatz)) && !eigen;
      const begleiter = geist && !this.#ansatz && !this.#ganzeEbene && Boolean(this.#isoliert?.includes(id)); // allein mit der Auswahl zu sehen: verdeckt nichts, darf deutlicher sein
      const roe = !geist && this.#roentgen.has(id);
      const material = netz.material;
      const blass = eigen ? (!l && this.#schwach.has(id) ? SCHWACH : 0) : begleiter ? SCHWACH : 1;
      const warn = Math.max(l ? (l.ausfall.has(id) ? 1 : l.schwach.has(id) ? 0.5 : 0) : 0, this.#warm.has(id) ? 1 : 0);
      material.userData.uniforms.uBlass.value = blass;
      material.userData.uniforms.uGlimm.value = ((this.#glimm || this.#roentgen.size > 0) && this.#auswahl?.id === id) ? 1 : (this.#glut.wert.get(id) ?? 0); // Röntgenblick: die Auswahl leuchtet eisblau
      material.userData.uniforms.uWarn.value = warn;
      const rf = ROLLEN_LOOK[rolle];
      if (ebene === "baender") {
        // Verwachsen mit der Kapsel: violett; Auswahl-, Warn- und Rollenfarben gehen vor.
        netz.userData.grundfarbe ??= material.color.getHex();
        const violett = kapsel.violett.has(id) && !rf && !warn && !material.userData.uniforms.uGlimm.value;
        material.color.setHex(violett ? this.#kapselband.farbe : netz.userData.grundfarbe);
      }
      material.userData.uniforms.uRolleSt.value = rf ? rf.st : 0;
      material.userData.uniforms.uRolleMuster.value = rf?.muster ?? 0;
      if (rf) material.userData.uniforms.uRolleFarbe.value.set(rf.farbe);
      const schleier = this.#schleier.wert.get(id) ?? 0;
      const fade = (netz.userData.fade ?? 1) * (1 - schleier * schleier * (3 - 2 * schleier)); // Ausblenden einer weggenommenen Struktur; Zurücktreten vor dem wachsenden Muskel
      const luecke = this.#luecken.has(id); // blass, aber antippbar
      material.opacity = (1 - (this.#durchsicht.get(ebene) ?? 0)) * (begleiter ? BEGLEITER : geist ? GEIST : roe ? ROENTGEN : luecke ? LUECKE : 1) * deckkraft * fade;
      // Die Abkürzung für Geister (GEIST_KURZ) steht nur in ihrem Programm: alle anderen Netze zahlen dafür nichts.
      if (material.transparent !== material.opacity < 1 || Boolean(material.userData.kurz) !== geist) {
        material.transparent = material.opacity < 1;
        material.userData.kurz = geist;
        material.needsUpdate = true;
      }
      material.depthWrite = !geist && !roe && !luecke && deckkraft >= 1 && fade >= 1;
      netz.userData.blass = geist; // weil nicht gewählt; was nur der Röntgenblick durchsichtig macht, prüft er wieder mit
      netz.userData.geist = geist || roe; // durchsichtig: Tipps gehen hindurch
      const schein = netz.userData.durchschein?.material;
      if (schein) {
        schein.userData.uniforms.uBlass.value = blass;
        schein.userData.uniforms.uWarn.value = warn;
        schein.userData.uniforms.uRolleSt.value = 0;
        schein.opacity = DURCHSCHEIN * (1 - (this.#durchsicht.get(ebene) ?? 0)) * (geist ? GEIST : 1) * deckkraft * fade;
      }
    }
    this.zeichneBald();
  }

  // Tipp-Regel: pointerdown → pointerup desselben Zeigers mit Haupttaste, kein zweiter Zeiger dazwischen,
  // weniger als 8 px Bewegung und 500 ms.
  #zeigerRunter = (ereignis) => {
    if (ereignis.isPrimary) this.#zeiger.clear();
    const mehrere = this.#zeiger.size > 0;
    for (const zeiger of this.#zeiger.values()) zeiger.mehrere = true;
    this.#zeiger.set(ereignis.pointerId, {
      x: ereignis.clientX,
      y: ereignis.clientY,
      zeit: ereignis.timeStamp,
      weg: 0,
      mehrere: mehrere || ereignis.button !== 0 || this.#sprang, // nach dem Sprung liegt unter dem Finger etwas anderes: kein Tipp
    });
    this.#sprang = false;
  };

  #zeigerBewegt = (ereignis) => {
    const zeiger = this.#zeiger.get(ereignis.pointerId);
    if (zeiger) zeiger.weg = Math.max(zeiger.weg, Math.hypot(ereignis.clientX - zeiger.x, ereignis.clientY - zeiger.y));
  };

  #zeigerHoch = (ereignis) => {
    const zeiger = this.#zeiger.get(ereignis.pointerId);
    this.#zeiger.delete(ereignis.pointerId);
    if (!zeiger || zeiger.mehrere) return;
    const weg = Math.max(zeiger.weg, Math.hypot(ereignis.clientX - zeiger.x, ereignis.clientY - zeiger.y));
    if (weg >= TIPP_WEG || ereignis.timeStamp - zeiger.zeit >= TIPP_ZEIT) return;
    this.#fokusBeimTipp = document.activeElement;
    const marker = this.#markerBei(ereignis.clientX, ereignis.clientY);
    const netz = this.strahl(ereignis.clientX, ereignis.clientY)[0]?.id ?? null; // die Struktur unter dem Finger (auch unter einem Marker)
    const id = marker ?? netz;
    // Doppeltipp (zwei Tipps dicht beieinander): auf leere Fläche setzt er die Ansicht zurück, auf dieselbe Struktur nimmt
    // er sie weg (nur, wenn der Rückruf zustimmt; im Quiz nicht). Der erste Tipp wirkt wie bisher.
    const davor = this.#letzterTipp;
    const doppelt =
      davor &&
      ereignis.timeStamp - davor.zeit < DOPPEL_ZEIT &&
      Math.hypot(ereignis.clientX - davor.x, ereignis.clientY - davor.y) < DOPPEL_WEG;
    if (doppelt && id === null && davor.id === null && !this.fremderTipp?.()) { // fremderTipp: der erste traf ein Gefäß
      this.#letzterTipp = null;
      this.setzeAnsichtZurueck();
      return;
    }
    // Rückt die Kamera seit dem ersten Tipp die Struktur ins Freie, liegt unter dem Finger schon etwas anderes: gemeint ist die erste.
    const gemeint = doppelt && !davor.blick.equals(this.kamera.matrixWorld) ? davor.netz : netz;
    if (doppelt && gemeint !== null && davor.netz === gemeint && this.#beiDoppeltipp?.(gemeint)) {
      this.#letzterTipp = null;
      return;
    }
    this.#letzterTipp = { x: ereignis.clientX, y: ereignis.clientY, zeit: ereignis.timeStamp, id, netz, blick: this.kamera.matrixWorld.clone() };
    this.#beiTipp?.(id, { x: ereignis.clientX, y: ereignis.clientY }); // Ort: für Haut und Marker (Tasten)
  };

  // Der Tipp ist mit pointerup erledigt. Beim Finger reicht der Browser danach mousedown und click nach und sucht ihr Ziel
  // neu: Es wäre das, was der Tipp gerade unter dem Finger geöffnet hat (Griff oder Knöpfe der Karte). preventDefault am
  // touchend lässt beide gar nicht erst entstehen; der nächste Tipp ist davon unberührt. Das mousedown nahm auch dem
  // Textfeld den Fokus (Bildschirmtastatur zu), das geschieht deshalb hier.
  #fingerHoch = (ereignis) => {
    if (ereignis.cancelable) ereignis.preventDefault();
    const fokus = this.#fokusBeimTipp;
    this.#fokusBeimTipp = null;
    if (fokus && fokus === document.activeElement) fokus.blur();
  };

  /** Sagt main.js: Liegt dieses Element auf dem Modell, weil der letzte Tipp es geöffnet hat (die Karte)? */
  verdeckt = null;

  // Doppeltipp am Handy: Der erste Tipp öffnet die Karte, oft genau unter dem Finger, und der zweite setzt auf ihr auf. So
  // schnell (unter 300 ms, an derselben Stelle) zielt niemand auf einen Knopf, den es eben noch nicht gab: Der Tipp gilt der
  // Struktur, die der erste getroffen hat, und die Karte bekommt ihn nicht. Der erste Tipp wartet auf nichts.
  #deckelRunter = (ereignis) => {
    this.#zweiterTipp = null;
    this.#schlucktBis = 0;
    const davor = this.#letzterTipp;
    if (!davor || !ereignis.isPrimary || ereignis.button !== 0 || ereignis.target === this.renderer.domElement) return;
    if (ereignis.timeStamp - davor.zeit >= DOPPEL_ZEIT || Math.hypot(ereignis.clientX - davor.x, ereignis.clientY - davor.y) >= DOPPEL_WEG) return;
    if (this.verdeckt?.(ereignis.target)) this.#zweiterTipp = { x: ereignis.clientX, y: ereignis.clientY, zeit: ereignis.timeStamp };
  };

  #deckelHoch = (ereignis) => {
    const tipp = this.#zweiterTipp;
    this.#zweiterTipp = null;
    if (!tipp || !ereignis.isPrimary) return;
    // Ab 6 px zieht der Finger das Blatt (oberflaeche.js): dann ist es kein Tipp.
    if (Math.hypot(ereignis.clientX - tipp.x, ereignis.clientY - tipp.y) >= 6 || ereignis.timeStamp - tipp.zeit >= TIPP_ZEIT) return;
    const { netz } = this.#letzterTipp;
    this.#letzterTipp = null;
    this.#schlucktBis = ereignis.timeStamp + TIPP_ZEIT;
    if (netz !== null) this.#beiDoppeltipp?.(netz);
  };

  /** touchend und click desselben zweiten Tipps: Sie lösen auf der Karte nichts mehr aus. */
  #deckelRest = (ereignis) => {
    if (!this.#schlucktBis || ereignis.timeStamp > this.#schlucktBis) return;
    if (ereignis.cancelable) ereignis.preventDefault();
    if (ereignis.type === "click") {
      this.#schlucktBis = 0;
      ereignis.stopPropagation();
    }
  };

  #zeigerWeg = (ereignis) => this.#zeiger.delete(ereignis.pointerId);

  /** Nächster Marker höchstens 22 px vom Tipp, der nicht hinter einem Knochen liegt. */
  #markerBei(x, y) {
    if (!this.modell.visible) return null;
    let gefunden = null;
    let naechster = MARKER_FANG;
    for (const marker of this.markerSichtbar) {
      const p = this.bildschirmPosition(marker.punkt);
      const entfernung = Math.hypot(p.x - x, p.y - y);
      if (!p.sichtbar || entfernung > naechster || !this.#markerFrei(marker.punkt)) continue;
      gefunden = marker.id;
      naechster = entfernung;
    }
    return gefunden;
  }

  /** Sichtbar, wenn der erste Treffer auf dem Weg von der Kamera höchstens 6 mm vor dem Marker liegt. */
  #markerFrei(punkt) {
    const richtung = new THREE.Vector3().subVectors(punkt, this.kamera.position);
    const entfernung = richtung.length();
    this.#strahl.set(this.kamera.position, richtung.normalize());
    const erster = this.#strahl.intersectObjects(this.#sichtbareNetze({ geister: false }), false)[0];
    return !erster || erster.distance >= entfernung - MARKER_TIEFE;
  }

  /** Netze, die gerade zu sehen sind (der Raycaster von three.js prüft `visible` nicht). Ohne `geister` nur die
   *  deckenden: Durch die fast durchsichtigen Muskeln im Fokus und durch Schleimbeutel bleiben Knochenpunkte zu sehen. */
  #sichtbareNetze({ geister = true } = {}) {
    const deckend = (netz) => !netz.userData.geist && (netz.userData.deckkraft ?? 1) >= 1;
    return [...this.objekte.values()].filter(
      (netz) => netz.visible && !this.#weg.has(netz.userData.id) && !this.#verborgen(netz.userData.id) && (geister || deckend(netz)) && this.ebenen.get(netz.userData.ebene)?.visible,
    );
  }

  /** Kugel, die der Kameraflug zeigen soll: das ganze eigene Netz (Knochen, Muskel, Band, Knorpel) oder die Anker
   *  mit etwas Umgebung. */
  #rahmenVon(struktur) {
    if (struktur.typ === "nerv") {
      // Der ganze Nerv; Nerven ohne eigenes Netz (Plexus) zeigen ihr Gebiet.
      const box = new THREE.Box3();
      const nehme = (ids) => ids.forEach((id) => this.objekte.has(id) && box.expandByObject(this.objekte.get(id)));
      nehme([struktur.id, `${struktur.id}${KONSTRUIERT}`]);
      if (box.isEmpty()) nehme([...(struktur.gebiet ?? []), ...(struktur.gebiet_schwach ?? [])]);
      if (box.isEmpty()) return null;
      const kugel = box.getBoundingSphere(new THREE.Sphere());
      return { mitte: kugel.center, radius: struktur.region === "Hirnnerven" ? Math.max(kugel.radius, KOPF_RADIUS) : kugel.radius };
    }
    if (EIGENES_NETZ.has(struktur.typ)) {
      const netz = this.objekte.get(struktur.id);
      if (!netz) return null;
      const kugel = new THREE.Box3().setFromObject(netz).getBoundingSphere(new THREE.Sphere());
      // Kleine Strukturen im Gelenk (Kreuzbänder, Menisken, Knorpel): das Gelenk als Ganzes zeigen, nicht bildschirmfüllend
      const klein = struktur.typ === "band" || struktur.typ === "knorpel";
      return { mitte: kugel.center, radius: klein ? Math.max(kugel.radius, GELENK_RADIUS) : kugel.radius, klein };
    }
    const anker = (struktur.anker ?? []).map((punkt) => new THREE.Vector3(...punkt));
    if (!anker.length) return null;
    const mitte = anker.reduce((summe, punkt) => summe.add(punkt), new THREE.Vector3()).divideScalar(anker.length);
    const streuung = Math.max(...anker.map((punkt) => punkt.distanceTo(mitte)));
    const radius = struktur.radius ?? 0.01;
    return { mitte, radius: Math.max(0.06, 3 * radius, streuung + radius) };
  }

  #flugSchritt(jetzt) {
    const flug = this.#flug;
    if (flug.zoom) return this.#zoomSchritt(jetzt);
    const t = Math.min(1, (jetzt - flug.beginn) / FLUGZEIT);
    const weich = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const ziel = flug.start.ziel.clone().lerp(flug.ziel, weich);
    let richtung = flug.richtung;
    if (flug.start.richtung) {
      // Rückflug zur Startansicht: auch die Blickrichtung dreht sich weich mit.
      const drehung = new THREE.Quaternion().setFromUnitVectors(flug.start.richtung, flug.richtung);
      richtung = flug.start.richtung.clone().applyQuaternion(new THREE.Quaternion().slerp(drehung, weich));
    }
    this.#setzeKamera(ziel, richtung, THREE.MathUtils.lerp(flug.start.entfernung, flug.entfernung, weich));
    if (t >= 1) this.#flug = null;
    return t < 1;
  }

  #setzeKamera(ziel, richtung, entfernung) {
    this.steuerung.target.copy(ziel);
    this.kamera.position.copy(ziel).addScaledVector(richtung, entfernung);
    this.kamera.lookAt(ziel);
    this.steuerung.update();
  }

  // Namensschild mit Hinweislinie: liegt als HTML über der Ansicht und folgt dem Anker in jedem Bild.
  #baueSchild() {
    this.schildEbene = document.createElement("div");
    this.schildEbene.className = "schild-ebene";
    this.schildEbene.hidden = true;
    const zeichnung = document.createElementNS(SVG, "svg");
    zeichnung.setAttribute("class", "schildlinie");
    zeichnung.setAttribute("aria-hidden", "true");
    this.hinweisLinie = document.createElementNS(SVG, "line");
    this.hinweisPunkt = document.createElementNS(SVG, "circle");
    this.hinweisPunkt.setAttribute("r", "3");
    zeichnung.append(this.hinweisLinie, this.hinweisPunkt);
    this.schild = document.createElement("div");
    this.schild.className = "schild";
    this.schildEbene.append(zeichnung, this.schild);
    this.container.append(this.schildEbene);
  }

  #fuelleSchild(struktur, anker) {
    this.#schildAnker = anker ? new THREE.Vector3(...anker) : null;
    this.schildEbene.hidden = !this.#schildAnker;
    if (!this.#schildAnker) {
      this.schild.replaceChildren(); // kein alter Name im DOM
      return;
    }
    const latein = document.createElement("strong");
    latein.lang = "la";
    latein.textContent = struktur.latein;
    const teile = [latein];
    if (struktur.deutsch) {
      const deutsch = document.createElement("span");
      deutsch.textContent = struktur.deutsch;
      teile.push(deutsch);
    }
    this.schild.replaceChildren(...teile);
  }

  #setzeSchild() {
    if (!this.#schildAnker) return;
    const p = this.bildschirmPosition(this.#schildAnker);
    const rahmen = this.buehne();
    p.sichtbar &&= this.modell.visible && p.x <= rahmen.right; // unter dem Panel zeigt das Schild nichts
    this.schildEbene.style.visibility = p.sichtbar ? "" : "hidden";
    if (!p.sichtbar) return;
    const ax = p.x - rahmen.left;
    const ay = p.y - rahmen.top;
    const breite = this.schild.offsetWidth;
    const hoehe = this.schild.offsetHeight;
    const rechts = ax < rahmen.width * 0.6;
    const x = THREE.MathUtils.clamp(rechts ? ax + 32 : ax - 32 - breite, 8, Math.max(8, rahmen.width - breite - 8));
    const y = THREE.MathUtils.clamp(ay - 40 - hoehe, 8, Math.max(8, rahmen.height - hoehe - 8));
    this.schild.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    const ende = [rechts ? x : x + breite, THREE.MathUtils.clamp(ay, y, y + hoehe)];
    for (const [name, wert] of [["x1", ax], ["y1", ay], ["x2", ende[0]], ["y2", ende[1]]]) {
      this.hinweisLinie.setAttribute(name, wert.toFixed(1));
    }
    this.hinweisPunkt.setAttribute("cx", ax.toFixed(1));
    this.hinweisPunkt.setAttribute("cy", ay.toFixed(1));
  }
}

/** Runde Marker mit weißem Rand in Preußischblau; 3 mm zur Kamera hin versetzt, damit sie nicht in der Oberfläche versinken. */
function markerMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uGroesse: { value: MARKER_PX } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
uniform float uGroesse;
void main() {
  vec4 sicht = modelViewMatrix * vec4(position, 1.0);
  sicht.xyz += normalize(-sicht.xyz) * 0.003;
  gl_Position = projectionMatrix * sicht;
  gl_PointSize = uGroesse;
}`,
    fragmentShader: /* glsl */ `
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float deckung = 1.0 - smoothstep(0.82, 1.0, r);
  if (deckung <= 0.0) discard;
  vec3 farbe = mix(vec3(0.561, 0.816, 0.961), vec3(0.075, 0.102, 0.129), smoothstep(0.52, 0.64, r));
  gl_FragColor = vec4(farbe, deckung);
}`,
  });
}

const RAUSCHEN_KANTE = 32;
/** Rauschwürfel für die Muskelfasern (32³ Zufallswerte, kachelbar), einmal für alle Materialien; fester Startwert. */
let rauschWuerfel = null;
function rauschTextur() {
  if (rauschWuerfel) return rauschWuerfel;
  const werte = new Uint8Array(RAUSCHEN_KANTE ** 3);
  let z = 20260117;
  for (let i = 0; i < werte.length; i++) {
    z = (Math.imul(z ^ (z >>> 15), 1 | z) + 0x6d2b79f5) | 0;
    werte[i] = ((z ^ (z >>> 14)) >>> 0) & 255;
  }
  rauschWuerfel = new THREE.Data3DTexture(werte, RAUSCHEN_KANTE, RAUSCHEN_KANTE, RAUSCHEN_KANTE);
  Object.assign(rauschWuerfel, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
  return rauschWuerfel;
}
const RAUSCHEN = /* glsl */ `
#ifndef FASER_SCHRITTE
#define FASER_SCHRITTE 14
#endif
#define FASER_FEIN 0.0007
#define FASER_PIXEL 5.0
#define FASER_STUFEN 3.0
varying vec3 vWelt;
uniform vec3 uMarkPunkte[${MAX_ANKER}];
uniform int uMarkAnzahl;
uniform float uMarkRadius;
uniform vec3 uMarkFarbe;
uniform float uBlass;
uniform float uGlimm;
uniform float uWarn;
uniform vec3 uWarnFarbe;
uniform float uRolleSt;
uniform float uRolleMuster;
uniform vec3 uRolleFarbe;
uniform vec3 uGrund;
uniform vec3 uSehnenFarbe;
uniform float uMikro;
uniform float uBewegt;
varying vec3 vAchseW;
varying vec3 vAchseV;
varying vec3 vFaserR;
uniform highp sampler3D uRauschen;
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
// Fasern: Rauschen, das entlang der Achse a (Welt, normiert) etwa 30-mal länger gezogen ist als quer dazu; f1 und f2
// sind die Querfrequenzen in 1/m der groben und der feinen Lage. Wie oben verblasst, was kleiner als ein Pixel wird.
float faser(vec3 p, vec3 a, float f1, float f2) {
  float t = dot(p, a);
  vec3 q = p - a * t;
  float spur = length(fwidth(q));
  float grob = rauschen3(q * f1 + a * (t * f1 * 0.035)) * (1.0 - smoothstep(0.35, 1.0, spur * f1));
  float fein = rauschen3(q * f2 + a * (t * f2 * 0.035)) * (1.0 - smoothstep(0.35, 1.0, spur * f2));
  return clamp(0.6 * grob + 0.4 * fein, -1.0, 1.0);
}
// Muskelfasern entlang der gebackenen Richtung a (pipeline/fasern.py): Rauschen, das entlang a verwischt wird (LIC). Es
// braucht keine Faser-Koordinate, darum gibt es keine Nähte und keine Verzerrung, wo Fasern zusammenlaufen. Die Körnung
// \`zelle\` (Meter) folgt der Bildschirmgröße in Verdopplungen; zwei Stufen werden überblendet, so bleiben die Fasern bei
// jeder Entfernung sichtbar und flimmern nicht. Zweiter Wert: Körnung in Metern (für die Höhe der Rillen).
float faserSpur(vec3 p, vec3 a, float zelle, int schritte) {
  float s = 0.0;
  for (int i = 0; i < schritte; i++) {
    float weg = (float(i) + 0.5 - 0.5 * float(schritte)) * zelle;
    s += textureLod(uRauschen, (p + a * weg) / (zelle * ${RAUSCHEN_KANTE}.0), 0.0).r;
  }
  return (s / float(schritte) - 0.5) * sqrt(float(schritte)) * 3.2;
}
vec2 muskelFasern(vec3 p, vec3 a) {
  float spur = max(length(dFdx(p)), length(dFdy(p)));
  // Durchsichtige Muskeln liegen in vielen Schichten übereinander: jede kostet voll, zu sehen ist die Zeichnung kaum.
  // Also gröber abtasten und unter halber Deckkraft (Fokus, Röntgenblick) ganz weglassen.
  float deckt = smoothstep(0.45, 0.7, opacity);
  if (deckt == 0.0) return vec2(0.0, FASER_FEIN);
  int schritte = opacity < 0.999 ? 5 : FASER_SCHRITTE;
  float stufe = clamp(log2(max(spur, 1e-6) * FASER_PIXEL / FASER_FEIN), 0.0, FASER_STUFEN);
  float k = floor(stufe);
  float w = smoothstep(0.25, 0.75, stufe - k);
  float zelle = FASER_FEIN * exp2(k);
  float s = faserSpur(p, a, zelle, schritte);
  if (w > 0.0) s = mix(s, faserSpur(p, a, zelle * 2.0, schritte), w) / sqrt(w * w + (1.0 - w) * (1.0 - w));
  // aus großer Entfernung (Körnung unter 2 Pixel) ausblenden
  s *= deckt * (1.0 - smoothstep(0.35, 0.7, spur / (zelle * (1.0 + w))));
  return vec2(clamp(s, -1.0, 1.0), zelle * (1.0 + w));
}
// Bump: kippt die Normale n (Ansichtsraum) nach dem Höhenverlauf h (Meter = amp * h) über die Bildschirm-Ableitungen.
vec3 hoeckerNormal(vec3 n, float h, float amp) {
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * amp * r1 + dFdy(h) * amp * r2);
  return normalize(abs(det) * n - grad);
}
`;

// Gebackenes Relief der Knochen (COLOR_0: R = Umgebungsverdeckung, G = Grat, B = Mulde): Verdeckung dunkelt sanft ab (nie
// unter die Hälfte), Grate werden etwas heller, Mulden etwas dunkler und wärmer.
const RELIEF_FARBE = /* glsl */ `
#ifdef USE_COLOR
ao = vColor.r;
grat = vColor.g;
mulde = vColor.b;
#endif
diffuseColor.rgb *= mix(0.4, 1.0, smoothstep(0.7, 1.0, ao));
diffuseColor.rgb *= 1.0 + 0.6 * (grat - 0.12) - 0.7 * mulde;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 0.93, 0.74), clamp(mulde * 1.5, 0.0, 1.0) * 0.45);`;
/** 1, solange sich die Kamera bewegt (setzt #male); ein Wert für alle Materialien. */
const BEWEGT = { value: 0 };
// Geister in Bewegung: Von ihrer Farbe kommen keine 7 % ins Bild (15 % Deckkraft, davon gut die Hälfte Hintergrund), sie
// liegen aber in bis zu 13 Schichten übereinander. Darum hier nur Grundfarbe mal Licht, ohne Zeichnung, Glanz und Schimmer.
const GEIST_KURZ = /* glsl */ `
if (uBewegt > 0.5 && uBlass > 0.99 && uGlimm + uWarn + uRolleSt == 0.0 && opacity < ${GEIST_GROB}) {
  vec3 n = normalize(vNormal);
#ifdef DOUBLE_SIDED
  n *= gl_FrontFacing ? 1.0 : -1.0;
#elif defined(FLIP_SIDED)
  n = -n;
#endif
  vec3 licht = vec3(0.0);
#if NUM_HEMI_LIGHTS > 0
  licht += getHemisphereLightIrradiance(hemisphereLights[0], n);
#endif
#if NUM_DIR_LIGHTS > 0
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) licht += directionalLights[i].color * max(dot(n, directionalLights[i].direction), 0.0);
#endif
  gl_FragColor = vec4((diffuseColor.rgb + 0.028) * licht * RECIPROCAL_PI, opacity); // 0.028: mittlerer Glanz, so bleibt das Bild im Mittel gleich hell
#ifdef TONE_MAPPING
  gl_FragColor.rgb = toneMapping(gl_FragColor.rgb);
#endif
  gl_FragColor = linearToOutputTexel(gl_FragColor);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uGrund, uBlass * ${BLAESSE.toFixed(2)});
  return;
}`;
// Muskeln: Die Punktfarbe (Rot) ist der Sehnenanteil und mischt die Sehnenfarbe ein.
const SEHNEN_FARBE = /* glsl */ `
#ifdef USE_COLOR
sehnenanteil = clamp(vColor.r, 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, uSehnenFarbe, sehnenanteil);
#endif`;
// Weiches Streiflicht: ein Licht, das mit der Kamera mitgeht und flach von der Seite auf die Fläche fällt. Es zeichnet
// Grate und Mulden bei jeder Drehung nach; die Verdeckung dämpft es in Gruben.
const RELIEF_STREIF = /* glsl */ `
{
  float streif = max(dot(normal, normalize(vec3(0.84, 0.38, 0.40))), 0.0);
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.9, 0.76) * (RECIPROCAL_PI * 0.8 * streif * mix(0.35, 1.0, ao));
}`;

/** Oberflächenart je Gewebe: welche Struktur im Shader liegt und welche Zusatzschichten das Material trägt.
 *  `sheen` (seidiger Faszienschimmer) und `clearcoat` (feuchter Film) kosten Bildzeit und gehen bei der Notbremse aus.
 *  `bump`: Höhe der Unebenheit in Metern; `wrap`/`tint`: weiches Durchscheinen (Wrap-Licht) für Knorpel und Organe. */
const ARTEN = {
  knochen: { struktur: "knochen", bump: 4e-4 },
  glatt: { struktur: "keine" },
  muskel: { struktur: "faser", bump: 2.5e-4, fasern: [380, 1100], kontrast: 0.18 },
  sehne: { struktur: "faser", umgebung: true, bump: 8e-5, fasern: [500, 1400], kontrast: 0.05, sheen: 0.6, sheenRauheit: 0.35, sheenFarbe: 0xf2eefc },
  // Bänder: straffes kollagenes Gewebe, matt-seidig statt nass (mit Umgebung + Clearcoat wirkten sie überstrahlt)
  band: { struktur: "faser", bump: 6e-5, fasern: [600, 1600], kontrast: 0.06, sheen: 0.35, sheenRauheit: 0.5, sheenFarbe: 0xe8e4da },
  knorpel: { struktur: "keine", umgebung: true, clearcoat: 0.85, clearcoatRauheit: 0.1, wrap: 0.6, tint: [0.55, 0.85, 1.25] },
  nerv: { struktur: "faser", umgebung: true, bump: 6e-5, fasern: [900, 2400], kontrast: 0.1, sheen: 0.6, sheenRauheit: 0.4, sheenFarbe: 0xfff0b4 },
  organ: { struktur: "keine", umgebung: true, clearcoat: 0.5, clearcoatRauheit: 0.2, wrap: 0.5, tint: [1.25, 0.5, 0.4] },
};
/** Oberflächenart zum Aussehen (Schlüssel von AUSSEHEN). */
function artVon(gewebe) {
  if (gewebe === "nerv" || gewebe === "konstruiert" || gewebe === "organ-rückenmark" || gewebe === "organ-spinalnerven") return "nerv";
  if (gewebe.startsWith("organ")) return "organ";
  if (gewebe === "faserknorpel") return "band";
  return ARTEN[gewebe] ? gewebe : "glatt";
}

/** Längsachse eines Netzes (Einheitsvektor, im Netz-Raum): Start ist die längste Seite der Bounding-Box, danach ein paar
 *  Schritte Hauptachsen-Verfahren über höchstens ~1500 Punkte, damit auch schräg liegende Muskeln stimmen. */
function laengsachse(geometrie) {
  const pos = geometrie.getAttribute("position");
  if (!geometrie.boundingBox) geometrie.computeBoundingBox();
  const groesse = geometrie.boundingBox.getSize(new THREE.Vector3());
  const achse = new THREE.Vector3(...(groesse.x >= groesse.y && groesse.x >= groesse.z ? [1, 0, 0] : groesse.y >= groesse.z ? [0, 1, 0] : [0, 0, 1]));
  const schritt = Math.max(1, Math.floor(pos.count / 1500));
  const mitte = geometrie.boundingBox.getCenter(new THREE.Vector3());
  const punkt = new THREE.Vector3();
  const summe = new THREE.Vector3();
  for (let wiederholung = 0; wiederholung < 6; wiederholung++) {
    summe.set(0, 0, 0);
    for (let i = 0; i < pos.count; i += schritt) {
      punkt.fromBufferAttribute(pos, i).sub(mitte);
      summe.addScaledVector(punkt, punkt.dot(achse));
    }
    if (summe.lengthSq() === 0) break;
    achse.copy(summe).normalize();
  }
  return achse;
}

/** Material der Ebenen: Grundfarbe mit Oberflächenstruktur je Gewebeart (Knochen: Unebenheit, Muskeln und Nerven:
 *  Fasern längs der Netzachse), Markierung um bis zu 8 Anker und Blässe.
 *  `sehnenanteil`: Das Netz trägt je Punkt den Sehnenanteil als Farbe (Rot, 0 bis 1); er mischt die Grundfarbe
 *  zur Sehnenfarbe und macht die Fläche glatter und perlmuttartiger. Die Punktfarbe selbst färbt nichts. `versatz`: zur
 *  Kamera hin versetzt (polygonOffset), damit ein dünner Belag nicht im Knochen darunter flackert. `achse`: Längsachse
 *  des Netzes. `einfach`: ohne Sheen und Clearcoat (Notbremse). */
function ebenenMaterial(grund, farbe, rauheit, { sehnenanteil = false, faserfeld = false, relief = false, versatz = false, art = "knochen", achse = null, einfach = false, umgebung = null } = {}) {
  const eigenschaften = ARTEN[art];
  const { struktur: strukturArt, bump = 0, fasern = [0, 0], kontrast = 0, wrap = 0, tint = [1, 1, 1] } = eigenschaften;
  const zusatz = !!(eigenschaften.sheen || eigenschaften.clearcoat);
  const grundwerte = { color: farbe, roughness: rauheit, metalness: 0, vertexColors: sehnenanteil || relief || faserfeld };
  const material = zusatz ? new THREE.MeshPhysicalMaterial(grundwerte) : new THREE.MeshStandardMaterial(grundwerte);
  if (zusatz && !einfach) {
    if (eigenschaften.sheen) {
      Object.assign(material, { sheen: eigenschaften.sheen, sheenRoughness: eigenschaften.sheenRauheit });
      material.sheenColor.set(eigenschaften.sheenFarbe);
    }
    if (eigenschaften.clearcoat) Object.assign(material, { clearcoat: eigenschaften.clearcoat, clearcoatRoughness: eigenschaften.clearcoatRauheit });
  }
  if (eigenschaften.umgebung && umgebung && !einfach) {
    Object.assign(material, { envMap: umgebung, envMapIntensity: UMGEBUNG });
    material.userData.mitUmgebung = true;
  }
  if (versatz) Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  const uniforms = {
    uMarkPunkte: { value: Array.from({ length: MAX_ANKER }, () => new THREE.Vector3()) },
    uMarkAnzahl: { value: 0 },
    uMarkRadius: { value: 0.01 },
    uMarkFarbe: { value: markFarbe() },
    uBlass: { value: 0 },
    uGlimm: { value: 0 },
    uWarn: { value: 0 },
    uRolleSt: { value: 0 },
    uRolleMuster: { value: 0 },
    uRolleFarbe: { value: new THREE.Color("#3fb4ff") },
    uWarnFarbe: { value: new THREE.Color(WARN) },
    uGrund: grund,
    uBewegt: BEWEGT,
    uSehnenFarbe: { value: new THREE.Color(SEHNE) },
    uAchse: { value: achse ? achse.clone() : new THREE.Vector3(0, 1, 0) },
    uRauschen: { value: faserfeld ? rauschTextur() : null },
    uMikro: { value: einfach ? 0 : 1 }, // Knochen: feine Mikrostruktur (0 bei schwachen Geräten)
  };
  material.userData.uniforms = uniforms;
  material.userData.art = art;
  // Höhenverlauf `struktur` (−1 bis 1) je Art; Fasern blenden dort aus, wo die Fläche quer zur Achse steht (Enden, Kuppen).
  const farbteil = {
    knochen: `float struktur = uMikro > 0.5 ? knochenStruktur(vWelt) : 0.0;
float hohl = clamp(-struktur * 1.3, 0.0, 1.0);
diffuseColor.rgb *= 1.0 + 0.05 * struktur;
diffuseColor.rgb *= mix(vec3(1.0), vec3(1.05, 0.93, 0.72), hohl * 0.75);
float ao = 1.0;
float grat = 0.0;
float mulde = 0.0;
${relief ? RELIEF_FARBE : ""}`,
    faser: faserfeld
      ? `vec2 fasern = muskelFasern(vWelt, normalize(vFaserR));
float schraeg = smoothstep(0.12, 0.45, abs(dot(normalize(vNormal), normalize(vViewPosition)))); // am Umriss: Rillen aus, sonst Glitzern
float struktur = fasern.x * (1.0 - 0.7 * sehnenanteil) * schraeg;
diffuseColor.rgb *= 1.0 + ${kontrast.toFixed(3)} * struktur;`
      : `float laengs = 1.0 - smoothstep(0.35, 0.95, abs(dot(normalize(vNormal), vAchseV)));
float struktur = faser(vWelt, normalize(vAchseW), ${fasern[0].toFixed(1)}, ${fasern[1].toFixed(1)}) * laengs * (1.0 - 0.85 * sehnenanteil);
diffuseColor.rgb *= 1.0 + ${kontrast.toFixed(3)} * struktur;`,
    keine: "float struktur = 0.0;",
  }[strukturArt];
  const normalteil = faserfeld ? "normal = hoeckerNormal(normal, struktur, 0.13 * fasern.y);" : bump ? `normal = hoeckerNormal(normal, struktur, ${bump.toExponential(2)});` : "";
  const randlicht = wrap
    ? `#if NUM_DIR_LIGHTS > 0
{
  float winkel = dot(normal, directionalLights[0].direction);
  float durch = max(0.0, (winkel + ${wrap.toFixed(2)}) / ${(1 + wrap).toFixed(2)}) - max(0.0, winkel);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(${tint.map((t) => t.toFixed(2)).join(", ")}) * directionalLights[0].color * (RECIPROCAL_PI * durch);
}
#endif`
    : "";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWelt;\nvarying vec3 vAchseW;\nvarying vec3 vAchseV;\nvarying vec3 vFaserR;\nuniform vec3 uAchse;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;
${faserfeld ? "vFaserR = mat3(modelMatrix) * (color.gba * 2.0 - 1.0);" : "vFaserR = vec3(0.0, 1.0, 0.0);"}
vAchseW = mat3(modelMatrix) * uAchse;
vAchseV = normalize(mat3(modelViewMatrix) * uAchse);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${einfach ? "#define FASER_SCHRITTE 7\n" : ""}${RAUSCHEN}`)
      .replace(
        "#include <color_fragment>",
        `float sehnenanteil = 0.0;
${sehnenanteil ? SEHNEN_FARBE : ""}
${material.userData.kurz ? GEIST_KURZ : ""}
${farbteil}
float abstand = 1e6;
for (int i = 0; i < ${MAX_ANKER}; i++) {
  if (i >= uMarkAnzahl) break;
  abstand = min(abstand, distance(vWelt, uMarkPunkte[i]));
}
float markierung = uMarkAnzahl > 0 ? 1.0 - smoothstep(uMarkRadius * 0.7, uMarkRadius, abstand) : 0.0;
diffuseColor.rgb = mix(diffuseColor.rgb, uMarkFarbe, markierung);
diffuseColor.rgb = mix(diffuseColor.rgb, uWarnFarbe, uWarn * 0.75);
float streifen = step(0.5, fract((vWelt.x + vWelt.y + vWelt.z) * 110.0));
diffuseColor.rgb = mix(diffuseColor.rgb, uRolleFarbe, uRolleSt * mix(1.0, 0.35 + 0.65 * streifen, uRolleMuster));`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, ${SEHNE_RAUHEIT.toFixed(2)}, sehnenanteil);
roughnessFactor = clamp(roughnessFactor + 0.08 * struktur, 0.0, 1.0);`,
      )
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${normalteil}`)
      .replace(
        "#include <lights_physical_fragment>",
        `#include <lights_physical_fragment>
#ifdef USE_SHEEN
material.sheenColor *= 1.0 + 0.8 * sehnenanteil;
#endif`,
      )
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${randlicht}${relief ? RELIEF_STREIF : ""}`)
      .replace(
        "#include <colorspace_fragment>",
        `#include <colorspace_fragment>
float saum = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
gl_FragColor.rgb += vec3(0.55, 0.72, 0.90) * 0.16 * saum * (1.0 - uBlass);
gl_FragColor.rgb += vec3(0.40, 0.74, 1.0) * uGlimm * (0.22 + 0.55 * saum);
gl_FragColor.rgb = mix(gl_FragColor.rgb, uGrund, uBlass * ${BLAESSE.toFixed(2)});
gl_FragColor.rgb += uWarnFarbe * 0.22 * uWarn;
gl_FragColor.rgb += uRolleFarbe * 0.16 * uRolleSt;`,
      );
  };
  material.customProgramCacheKey = () => `gewebe-10-${art}-${einfach ? "e" : "v"}-${sehnenanteil ? "s" : "n"}${relief ? "r" : ""}${faserfeld ? "f" : ""}${material.userData.kurz ? "g" : ""}`;
  return material;
}

/** Weicher Kontaktschatten unter den Füßen: eine Scheibe mit Verlauf (kein Echtzeitschatten), nicht antippbar. */
function kontaktSchatten(box) {
  const leinwand = document.createElement("canvas");
  leinwand.width = leinwand.height = 128;
  const stift = leinwand.getContext("2d");
  const verlauf = stift.createRadialGradient(64, 64, 0, 64, 64, 64);
  verlauf.addColorStop(0, "rgba(0,0,0,0.62)");
  verlauf.addColorStop(0.45, "rgba(0,0,0,0.32)");
  verlauf.addColorStop(1, "rgba(0,0,0,0)");
  stift.fillStyle = verlauf;
  stift.fillRect(0, 0, 128, 128);
  const textur = new THREE.CanvasTexture(leinwand);
  textur.colorSpace = THREE.SRGBColorSpace;
  const groesse = box.getSize(new THREE.Vector3());
  const mitte = box.getCenter(new THREE.Vector3());
  const scheibe = new THREE.Mesh(
    new THREE.PlaneGeometry(groesse.x * 1.15, Math.max(groesse.z, groesse.x * 0.45) * 1.6),
    new THREE.MeshBasicMaterial({ map: textur, transparent: true, depthWrite: false, toneMapped: false }),
  );
  scheibe.rotation.x = -Math.PI / 2;
  scheibe.position.set(mitte.x, box.min.y - 0.003, mitte.z);
  scheibe.renderOrder = -1;
  scheibe.raycast = () => {};
  scheibe.name = "kontaktschatten";
  return scheibe;
}
