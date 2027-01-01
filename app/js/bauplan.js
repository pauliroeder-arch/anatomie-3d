// Startblatt: zeichnet das Skelett als blaue Strichzeichnung auf Papier, live aus den Knochen des Modells. Es setzt sich aus einzelnen
// Knochen zusammen (Plan in einflug.js); beim Öffnen des Modells geht das Licht aus, die Linien glühen nach, das Licht geht an.
// Eigene Szene mit denselben Geometrien: Modell, Ebenen und Auswahl bleiben unberührt. Der Viewer ruft `male` statt des Modells
// (viewer.setzeVorhang); steht alles still, wird nicht weitergezeichnet.
import { auslauf, EINFLUG, flugplan, glatt, KIEFER_AUF, leuchten, LICHT, NICK, RUHE, WENDE, wisch } from "./einflug.js";

const FARBE = { tinte: 0x213791, papier: 0xfbfaf6, nacht: 0x11182d, tief: 0x060a18, glut: 0xa7c3ff, hof: 0x8daffe, schein: 0x3d63e8 };
const KOERPER = 1.77; // m, ungefähr: Scheitel bis Sohle
const KIEFER_ZU = 9; // Grad: Dem Modell fehlen die Zähne, auf dem Blatt ist der Mund darum fast zu
const BEWEGT_PIXEL = 1.5e6, RUHE_PIXEL = 4e6; // so viele Bildpunkte hat die Zeichnung höchstens
const LAHM_MS = 30; // dauern die Bilder im Mittel länger, wird gröber gezeichnet

const ECKEN = "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }";
// Linien aus Tiefen- und Richtungssprüngen, Schraffur im Schatten. Maße in Dritteln eines CSS-Pixels, `m` rechnet um.
const ZEICHNUNG = `varying vec2 u; uniform sampler2D n, d; uniform vec2 px; uniform float nah, fern, m, gross, neon; uniform vec4 kopf; uniform vec3 tinte, papier;
float z(vec2 p){ float t = texture2D(d, p).x; return t >= 1. ? fern : nah * fern / (fern - t * (fern - nah)); }
vec3 N(vec2 p){ return texture2D(n, p).xyz * 2. - 1.; }
float kante(float w, float gz, float gn){
  vec2 o = px * w * m; float c = z(u), l = z(u - vec2(o.x, 0.)), r = z(u + vec2(o.x, 0.)), a = z(u + vec2(0., o.y)), b = z(u - vec2(0., o.y));
  float nahe = min(c, min(min(l, r), min(a, b))), dz = abs(l + r - 2. * c) + abs(a + b - 2. * c);
  float stufe = smoothstep(gz, gz * 2.2, dz / nahe); if (c >= fern * .99) return stufe;
  vec3 q = N(u + vec2(o.x, 0.)) - N(u - vec2(o.x, 0.)), s = N(u + vec2(0., o.y)) - N(u - vec2(0., o.y));
  return max(stufe, smoothstep(gn, gn * 1.7, length(q) + length(s)));
}
void main(){
  float c = z(u), t = 0.; bool voll = c < fern * .99; vec2 w0 = px * 2.5 * m;
  if (voll || min(min(z(u - vec2(w0.x, 0.)), z(u + vec2(w0.x, 0.))), min(z(u - vec2(0., w0.y)), z(u + vec2(0., w0.y)))) < fern * .99)
    t = max(kante(2.5, .05, 9.), max(kante(1.7, .012, 9.) * .9, kante(1., .0035, 1.25) * .62));
  if (voll) {
    vec2 p = u / px / m; vec3 r = normalize(N(u)); float l = clamp(dot(r, normalize(vec3(.55, .62, .62))), 0., 1.), rand = 1. - clamp(r.z, 0., 1.), hohl = 0.;
    for (int i = 0; i < 12; i++) { float a = float(i) * .5236, q = (mod(float(i), 2.) < .5 ? 17. : 39.) * gross; hohl += clamp((c - z(u + vec2(cos(a), sin(a)) * px * m * q) - .006) / .05, 0., 1.); }
    hohl /= 12.;
    float k = clamp((.6 - l) * 1.25 + rand * .24 + hohl * 1.2, 0., 1.), s = abs(fract((p.x * .42 + p.y * .9) * .098 + (r.x * 5. + r.y * 3.) * .15) - .5) * 2.;
    t = max(t, smoothstep(.95 - k * .5, 1.12 - k * .5, s) * smoothstep(.14, .24, k) * .66);
    float tief = clamp((k - .8) * 3.4, 0., 1.), s2 = abs(fract((p.x * .9 - p.y * .42) * .098 + (r.x * 3. - r.y * 5.) * .15) - .5) * 2.;
    t = max(t, smoothstep(.95 - tief * .42, 1.12 - tief * .42, s2) * step(.05, tief) * .6);
    t = max(t, smoothstep(.2, .46, hohl) * .82 * step(kopf.x, u.x) * step(u.x, kopf.z) * step(kopf.y, u.y) * step(u.y, kopf.w)); // Augen und Nase
  }
  gl_FragColor = neon > .5 ? vec4(t, t, t, 1.) : vec4(mix(papier, tinte, t), 1.);
}`;
// Auf den Bildschirm: Blatt (unten abgeschnitten, wo das Knopffeld beginnt) oder leuchtende Linien, die das Licht wegwischt.
const AUFTRAG = `varying vec2 u; uniform sampler2D bild; uniform vec2 mass; uniform float art, da, tiefer, schnitt, rechts, gluehen, licht, dicht; uniform vec3 papier, nacht, tief, glut, hof, schein;
float hell(vec2 v, float stufe){ return textureLod(bild, v, stufe).r; }
float weich(float r, float stufe){ float s = hell(u, stufe); for (int i = 0; i < 8; i++) { float a = float(i) * .7854; s += hell(u + vec2(cos(a), sin(a)) * r / mass, stufe); } return s / 9.; }
void main(){
  if (art < 1.5) {
    vec3 f = u.y * mass.y < schnitt || u.x * mass.x > rechts ? papier : texture2D(bild, u + vec2(0., tiefer / mass.y)).rgb;
    gl_FragColor = art < .5 ? vec4(f, da) : vec4(mix(nacht, f, da), 1.); return;
  }
  vec2 richtung = vec2(-.4226, -.9063); float lang = abs(mass.x * richtung.x) + abs(mass.y * richtung.y);
  float ort = dot((u - .5) * mass, richtung) / lang + .5, maske = clamp((ort - licht + .17) / .17, 0., 1.);
  float stufe = log2(dicht); vec3 f = tief;
  f = mix(f, schein, clamp(weich(9., 3.2 + stufe) * 1.5, 0., 1.) * gluehen);
  f = mix(f, hof, clamp(weich(1.4, .8 + stufe) * 1.1, 0., 1.) * gluehen);
  f = mix(f, glut, hell(u, 0.) * gluehen);
  gl_FragColor = vec4(f, maske);
}`;

export function erstelleBauplan(viewer, { fenster = window } = {}) {
  const { renderer, drei: THREE } = viewer;
  const roh = (hex) => new THREE.Color().setRGB(...[16, 8, 0].map((s) => ((hex >> s) & 255) / 255)); // wie auf dem Bildschirm, ohne Umrechnung
  const richtung = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  const szene = new THREE.Scene(), figur = new THREE.Group();
  szene.add(figur);
  const flach = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), flaeche = new THREE.PlaneGeometry(2, 2);
  const mal = (fragmentShader, uniforms, extra = {}) => {
    const material = new THREE.ShaderMaterial({ vertexShader: ECKEN, fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    const blatt = new THREE.Scene();
    blatt.add(new THREE.Mesh(flaeche, material));
    return { blatt, u: material.uniforms };
  };
  const { tinte, papier, nacht, tief, glut, hof, schein } = Object.fromEntries(Object.entries(FARBE).map(([name, hex]) => [name, roh(hex)]));
  const zeichnung = mal(ZEICHNUNG, { n: null, d: null, px: new THREE.Vector2(), nah: 0.01, fern: 20, m: 1, gross: 1, neon: 0, kopf: new THREE.Vector4(), tinte, papier }, { blending: THREE.NoBlending });
  const auftrag = mal(AUFTRAG, { bild: null, mass: new THREE.Vector2(), art: 0, da: 1, tiefer: 0, schnitt: 0, rechts: 1e5, gluehen: 1, licht: 0, dicht: 1, papier, nacht, tief, glut, hof, schein }, { transparent: true });

  let teile = [];
  let gelenk = new THREE.Vector3();
  let raum = null; // { roh, fertig, breite, hoehe }: Zeichenflächen, nur solange das Blatt zu sehen ist
  let zustand = "aus"; // aus | blatt | blende | licht
  let beginn = null; // ms; null: beim nächsten Bild
  let fliegt = false;
  let vonNacht = false; // Haus-Knopf: Das Blatt kommt aus dem Dunkel
  let zeit = 0.2; // s: Dauer der Blende
  let fertigRuf = null;
  let standRuf = null; // sobald der letzte Knochen sitzt
  let merk = "";
  let warm = false; // das Modell wurde einmal gezeichnet: Beim Licht ruckelt dann nichts mehr
  let grob = false, bilder = [], letztes = 0;
  let schnitt = 0, rechts = 1e5, staerke = 1, gross = 1, weite = 1;
  renderer.domElement.addEventListener("webglcontextrestored", () => ((merk = ""), (warm = false)));

  const M = new THREE.Matrix4(), R = new THREE.Matrix4(), V = new THREE.Vector3(), HOCH = new THREE.Vector3(0, 1, 0);
  const um = (ziel, punkt, drehung) => ziel.multiply(M.makeTranslation(punkt)).multiply(drehung).multiply(M.makeTranslation(-punkt.x, -punkt.y, -punkt.z));

  /** Knochen neu aufnehmen: Körperform und Platz können sich seit dem letzten Mal geändert haben. */
  function sammle() {
    viewer.szene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    teile = [...viewer.objekte].filter(([, netz]) => netz.userData.ebene === "knochen").map(([id, netz]) => {
      const mitte = box.setFromObject(netz).getCenter(new THREE.Vector3());
      if (id === "mandibula") gelenk.set(0, box.max.y - 0.008, box.min.z + 0.012);
      const flug = flugplan(id, mitte.toArray());
      const teil = new THREE.Mesh(netz.geometry, richtung);
      teil.matrixAutoUpdate = false;
      teil.frustumCulled = false;
      return { id, teil, mitte, platz: netz.matrixWorld.clone(), flug, um: new THREE.Vector3(...flug.um) };
    });
    figur.clear();
    figur.add(...teile.map((t) => t.teil));
  }

  /** Jeden Knochen an seine Stelle zur Zeit `t` (s); `mund`: Grad, um die der Kiefer zu ist. */
  function setze(t, kamera, mund) {
    const quer = new THREE.Vector3().setFromMatrixColumn(kamera.matrixWorld, 0), vorn = new THREE.Vector3().setFromMatrixColumn(kamera.matrixWorld, 2);
    for (const { id, teil, mitte, platz, flug: f, um: punkt } of teile) {
      const anteil = (t - f.ab) / f.dauer, rest = 1 - auslauf(anteil);
      teil.visible = anteil > 0;
      const ziel = teil.matrix.identity();
      if (rest > 0) {
        V.set(0, 0, 0).addScaledVector(quer, f.x * weite * rest).addScaledVector(HOCH, f.y * rest).addScaledVector(vorn, f.z * rest);
        if (f.hand) V.addScaledVector(mitte, rest * 0.88).addScaledVector(punkt, -rest * 0.88); // geschlossen heran, dann öffnet sie sich
        ziel.multiply(M.makeTranslation(V));
        um(ziel, punkt, R.makeRotationAxis(f.achse === "z" ? vorn : HOCH, THREE.MathUtils.degToRad(f.grad * rest)));
      }
      if (id === "mandibula") um(ziel, gelenk, R.makeRotationX(THREE.MathUtils.degToRad(KIEFER_AUF * (1 - glatt((t - 2) / 0.2)) - mund)));
      ziel.multiply(platz);
      teil.matrixWorldNeedsUpdate = true;
    }
  }

  function flaechen(breite, hoehe) {
    if (raum?.breite === breite && raum.hoehe === hoehe) return raum;
    raeume();
    const grund = new THREE.WebGLRenderTarget(breite, hoehe, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(breite, hoehe, THREE.FloatType) });
    const fertig = new THREE.WebGLRenderTarget(breite, hoehe, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false });
    return (raum = { roh: grund, fertig, breite, hoehe });
  }
  function raeume() {
    raum?.roh.depthTexture.dispose();
    raum?.roh.dispose();
    raum?.fertig.dispose();
    raum = null;
    merk = "";
  }

  /** Strichzeichnung der Figur, wie sie gerade steht, in `raum.fertig`. */
  function zeichne(kamera, { neon, ruht }) {
    const b = viewer.container.clientWidth, h = viewer.container.clientHeight;
    // Nur ganze Zahlen: Dazwischen rundet der Strich auf eine andere Breite, und am Ende des Flugs spränge seine Stärke.
    const dichte = ruht ? Math.max(1, Math.min(3, Math.round(Math.sqrt(RUHE_PIXEL / (b * h))))) : grob ? 1 : Math.max(1, Math.floor(Math.min(2, fenster.devicePixelRatio || 1, Math.sqrt(BEWEGT_PIXEL / (b * h)))));
    const { roh: tiefen, fertig } = flaechen(Math.round(b * dichte), Math.round(h * dichte));
    figur.updateMatrixWorld(true);
    const u = zeichnung.u;
    const kopf = new THREE.Box3();
    for (const t of teile) if (t.mitte.y > 1.5 && !/vertebra|hyoideum/.test(t.id)) kopf.expandByPoint(t.mitte);
    kopf.expandByScalar(0.075);
    const rahmen = new THREE.Box2();
    for (let i = 0; i < 8; i += 1) {
      V.set(i & 1 ? kopf.min.x : kopf.max.x, i & 2 ? 1.525 : kopf.max.y, i & 4 ? kopf.min.z : kopf.max.z).applyMatrix4(figur.matrixWorld).project(kamera);
      rahmen.expandByPoint(new THREE.Vector2(V.x / 2 + 0.5, V.y / 2 + 0.5));
    }
    u.kopf.value.set(rahmen.min.x, rahmen.min.y, rahmen.max.x, rahmen.max.y);
    u.n.value = tiefen.texture;
    u.d.value = tiefen.depthTexture;
    u.px.value.set(1 / tiefen.width, 1 / tiefen.height);
    u.nah.value = kamera.near;
    u.fern.value = kamera.far;
    u.m.value = (dichte / 3) * staerke;
    u.gross.value = gross / staerke;
    u.neon.value = neon ? 1 : 0;
    const grund = renderer.getClearColor(new THREE.Color()), deckt = renderer.getClearAlpha();
    renderer.setClearColor(0x8080ff, 1);
    renderer.setRenderTarget(tiefen);
    renderer.clear();
    renderer.render(szene, kamera);
    renderer.setRenderTarget(fertig);
    renderer.render(zeichnung.blatt, flach);
    renderer.setRenderTarget(null);
    renderer.setClearColor(grund, deckt);
  }
  function trageAuf(werte) {
    const u = auftrag.u;
    u.bild.value = raum.fertig.texture;
    u.mass.value.set(viewer.container.clientWidth, viewer.container.clientHeight);
    u.dicht.value = raum.breite / viewer.container.clientWidth;
    u.schnitt.value = schnitt;
    u.rechts.value = rechts;
    for (const [k, w] of Object.entries(werte)) u[k].value = w;
    const loescht = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(auftrag.blatt, flach);
    renderer.autoClear = loescht;
  }
  const melde = () => { const ruf = standRuf; standRuf = null; ruf?.(); };
  const wechsle = (neu) => ((zustand = neu), (beginn = null), (bilder = []), (letztes = 0));
  function ende() {
    wechsle("aus");
    standRuf = null;
    raeume();
    viewer.setzeVorhang(null);
    const ruf = fertigRuf;
    fertigRuf = null;
    ruf?.();
  }
  /** Schafft das Gerät die Bilder nicht, wird die Zeichnung gröber statt ruckelig. */
  function messe(jetzt) {
    if (letztes) bilder.push(jetzt - letztes);
    letztes = jetzt;
    if (bilder.length < 8) return;
    if (bilder.reduce((a, b) => a + b, 0) / bilder.length > LAHM_MS) grob = true;
    bilder = [];
  }

  /** Ein Bild; true, solange sich etwas bewegt. `modell()` zeichnet die gewöhnliche Ansicht. */
  function male({ modell, kamera, jetzt }) {
    beginn ??= jetzt;
    const t = (jetzt - beginn) / 1000;
    kamera.updateMatrixWorld(true);
    if (!warm) modell(), (warm = true);
    if (zustand === "blatt") {
      if (fliegt && t >= EINFLUG) melde();
      if (fliegt && t >= RUHE) fliegt = false;
      const nach = t - EINFLUG, dreht = (nach - WENDE.ab) / WENDE.dauer;
      figur.rotation.y = fliegt && dreht > 0 && dreht < 1 ? -THREE.MathUtils.degToRad(WENDE.grad * Math.sin(Math.PI * dreht) ** 2) : 0;
      const bau = fliegt ? Math.min(t, EINFLUG) : 99;
      const stand = JSON.stringify([bau, figur.rotation.y, fliegt && dreht < 1, kamera.matrixWorld.elements, kamera.projectionMatrix.elements, viewer.container.clientWidth, viewer.container.clientHeight]);
      if (stand !== merk) {
        if (fliegt) messe(jetzt);
        setze(bau, kamera, KIEFER_ZU);
        zeichne(kamera, { neon: false, ruht: !fliegt });
        merk = stand;
      } else letztes = 0; // Pause im Ablauf, kein langsames Bild
      const da = vonNacht ? auslauf(t / 0.3) : 1;
      if (da >= 1) vonNacht = false;
      trageAuf({ art: vonNacht ? 1 : 0, da, tiefer: fliegt && nach > 0 && nach < NICK ? 3 * Math.sin((Math.PI * nach) / NICK) : 0 });
      return fliegt || vonNacht;
    }
    if (zustand === "blende") {
      modell();
      if (t >= zeit || !raum) return ende(), false;
      trageAuf({ art: 0, da: 1 - glatt(t / zeit), tiefer: 0 });
      return true;
    }
    if (zustand === "licht") {
      const weg = wisch(t);
      if (weg >= 1.24) return modell(), ende(), false;
      if (t >= LICHT.wischAb) modell();
      const stand = `licht${JSON.stringify([kamera.matrixWorld.elements, kamera.projectionMatrix.elements])}`;
      if (stand !== merk) {
        figur.rotation.y = 0;
        setze(99, kamera, 0);
        zeichne(kamera, { neon: true, ruht: false });
        merk = stand;
      }
      trageAuf({ art: 2, da: 1, gluehen: leuchten(t), licht: weg });
      return true;
    }
    modell();
    return false;
  }

  return {
    male,
    zustand: () => zustand,
    /** Der Aufbau läuft noch (ein Tipp stellt ihn erst fertig). */
    baut: () => zustand === "blatt" && fliegt && (beginn === null || fenster.performance.now() - beginn < EINFLUG * 1000),
    /** Blatt zeigen. `flug`: Die Knochen fliegen ein; `beiStand`: Rückruf, sobald dabei der letzte Knochen sitzt; `ausDunkel`: Es blendet aus der Nacht ein. */
    zeige({ flug = false, ausDunkel = false, beiStand = null } = {}) {
      const ruf = fertigRuf;
      fertigRuf = null;
      ruf?.();
      sammle();
      merk = "";
      fliegt = flug;
      standRuf = flug ? beiStand : null;
      vonNacht = ausDunkel;
      wechsle("blatt");
      viewer.setzeVorhang({ male, neu: () => (sammle(), (merk = "")) });
    },
    /** Maße in px: Unter `unten` und rechts von `rand` bleibt Papier, `hoch` wäre der ganze Körper; `dick`: Strichstärke;
     *  `seite`: so weit ist es von der Mitte der Figur bis zum Rand, von dort kommen die Knochen. */
    masse({ unten, rand = 1e5, hoch, dick = 1, seite }) {
      [schnitt, rechts, gross, staerke] = [unten, rand, hoch / 750, dick];
      weite = Math.max(0.8, seite / (0.5 * (hoch / KOERPER)));
      merk = "";
    },
    /** Einflug überspringen: Das Skelett steht fertig da. */
    fertigstellen() {
      if (!fliegt) return;
      fliegt = false;
      melde();
      vonNacht = false;
      viewer.zeichneBald();
    },
    /** Das Blatt blendet über der Ansicht aus, die jetzt gilt; es bewegt sich dabei nicht mehr. */
    blendeAus(sekunden, danach) {
      if (zustand !== "blatt") return danach?.();
      if (!raum) return ende(), danach?.();
      fertigRuf = danach ?? null;
      zeit = sekunden;
      wechsle("blende");
      viewer.zeichneBald();
    },
    /** Licht aus, Licht an. */
    lichtwechsel(danach) {
      if (zustand !== "blatt") return danach?.();
      fertigRuf = danach ?? null;
      merk = "";
      grob = false;
      wechsle("licht");
      viewer.zeichneBald();
    },
    /** Alles sofort weg, das Modell steht da. */
    beende: () => zustand !== "aus" && ende(),
  };
}
