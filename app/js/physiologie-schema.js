// 2D-Schema der Physiologie-Lektion: Knie, Muskelspindel, Reflexbogen und Rückenmark-Querschnitt als SVG. Alles ist eine
// Funktion der Zeit (`zustand`), darum brauchen Zurück, Wiederholen und das Standbild keine Sonderfälle.
const NS = "http://www.w3.org/2000/svg";
const EIS = "#8fd0f5";
const GELB = "#ffd65e";
const KNIE = [440, 394]; // Drehpunkt des Unterschenkels
export const VORLAUF_MS = 450; // erst fliegt die Kamera, dann läuft das Signal

const klemm = (x) => Math.max(0, Math.min(1, x));
const teil = (t, a, b) => klemm((t - a) / (b - a)); // Abschnitt a…b als 0…1
const weich = (p) => p * p * (3 - 2 * p);
const rund = (x) => Math.round(x * 10) / 10;

/** Ruhe: kein Signal, Knie gebeugt. auf/ab: Nerv zum bzw. vom Rückenmark; markAuf/markAb: Weg im Querschnitt; alle 0…1. */
const RUHE = {
  winkel: 0, kraft: 0, dehnung: 0, hammer: 0, ring: 0, ia: 0, auf: 0, markAuf: 0, synapse: 0, markAb: 0, ab: 0, zweig: 0, hemmung: 0, schlaff: false,
};
const BEWEGUNGEN = {
  reiz: (t) => ({ hammer: t < 0.45 ? weich(teil(t, 0.05, 0.45)) ** 2 : 1, ring: teil(t, 0.45, 0.8), dehnung: teil(t, 0.45, 0.5) }),
  dehnung: (t) => ({ dehnung: weich(teil(t, 0.15, 0.5)), ia: teil(t, 0.5, 1) }),
  hinauf: (t) => ({ auf: teil(t, 0.08, 0.6), markAuf: teil(t, 0.6, 1) * 0.86 }),
  synapse: (t) => ({ auf: 1, markAuf: 0.5 + 0.5 * weich(teil(t, 0.05, 0.5)), synapse: teil(t, 0.5, 0.85), markAb: teil(t, 0.8, 1) * 0.12 }),
  hinab: (t) => ({ markAb: teil(t, 0.05, 0.42), ab: teil(t, 0.42, 0.95), kraft: teil(t, 0.95, 1) * 0.5 }),
  streckung: (t) => ({ kraft: weich(teil(t, 0.15, 0.45)), winkel: 30 * weich(teil(t, 0.15, 0.45)) }),
  hemmung: (t) => ({ auf: 1, markAuf: 1, zweig: teil(t, 0.12, 0.35), hemmung: teil(t, 0.4, 0.7), schlaff: t > 0.7, kraft: 1 }),
  ganz: (t) => ({
    dehnung: teil(t, 0.02, 0.08) * (1 - teil(t, 0.12, 0.25)), auf: teil(t, 0.06, 0.28), markAuf: teil(t, 0.28, 0.45), synapse: teil(t, 0.45, 0.6),
    markAb: teil(t, 0.52, 0.66), ab: teil(t, 0.66, 0.86), kraft: weich(teil(t, 0.86, 1)),
  }),
};
export const BEWEGUNGSNAMEN = Object.keys(BEWEGUNGEN);

/** Bildzustand einer Bewegung zur Zeit t (0…1). */
export const zustand = (bewegung, t) => ({ ...RUHE, ...BEWEGUNGEN[bewegung](klemm(t)) });

// Ausschnitt je Schema (x, y, Breite, Höhe) und Orte der Beschriftungen: [x, y, Anker, klein?, Hinweislinie?]
const AUSSCHNITT = {
  "knie/reiz": [384, 318, 262, 176],
  "knie/streckung": [250, 268, 352, 262],
  spindel: [282, 104, 196, 124],
  bogen: [124, 54, 440, 194],
  querschnitt: [196, 58, 372, 190],
};
const ORTE = {
  knie: { patella: [452, 338, "end", false, [456, 342, 470, 358]], sehne: [500, 474, "start", false, [498, 466, 482, 436]], quadriceps: [330, 290, "middle"] },
  spindel: { spindel: [296, 124, "start", false, [340, 128, 352, 142]], ia: [398, 214, "start", false, [394, 209, 372, 209]] },
  bogen: {
    quadriceps: [186, 82, "middle"], nerv: [222, 172, "middle", false, [248, 158, 268, 142]], hinterwurzel: [332, 80, "middle"], vorderwurzel: [330, 228, "middle"],
    mark: [500, 72, "middle"], biceps: [186, 240, "middle"], interneuron: [470, 242, "middle", false, [462, 228, 438, 160]],
  },
  querschnitt: {
    hinterwurzel: [340, 78, "end", false, [344, 76, 374, 92]], ganglion: [314, 108, "end", true, [317, 105, 328, 105]],
    vorderwurzel: [312, 212, "end", false, [315, 207, 338, 189]], motoneuron: [410, 242, "middle", false, [410, 228, 409, 202]],
    hinten: [500, 74, "middle", true], vorn: [508, 240, "middle", true],
  },
};
/** Schlüssel, die eine Zeichnung beschriften kann (für die Datenprüfung). */
export const BESCHRIFTBAR = Object.fromEntries(Object.entries(ORTE).map(([name, orte]) => [name, Object.keys(orte)]));

const HALB = "M467 140L444 138C432 124 420 106 404 98C396 96 391 103 396 110C410 126 414 146 400 164C380 184 386 216 414 218C440 218 450 190 454 164L467 162Z";
const STAMM = "M246 116C264 118 266 150 286 152"; // gemischter Nerv zwischen Muskel und Wurzeln
const GERUEST = `
<g data-teil="knie">
  <rect x="120" y="452" width="288" height="24" rx="9" fill="#33404b"/><rect x="60" y="476" width="14" height="260" fill="#263039"/>
  <path class="ps-haut" d="M70 300C70 350 66 400 82 432C100 450 200 450 402 450C416 450 420 430 440 424L494 430C512 392 500 350 470 338C400 318 320 312 250 312Z"/>
  <g data-n="beuger"></g>
  <path class="ps-knochen" d="M176 376A17 17 0 1 0 196 402L214 396C290 398 350 398 414 404C420 420 452 424 466 404C474 384 462 366 440 368C420 370 412 378 400 379C340 380 280 378 216 376C206 366 192 366 188 376Z"/>
  <path data-n="geist" class="ps-haut" style="fill:none" stroke-dasharray="5 6" d="M412 432C404 500 404 580 414 640C412 664 420 676 440 676L508 676C514 662 490 652 462 640C468 570 494 500 488 430Z"/>
  <g data-n="unter">
    <path class="ps-haut" d="M412 432C404 500 404 580 414 640C412 664 420 676 440 676L508 676C514 662 490 652 462 640C468 570 494 500 488 430Z"/>
    <path class="ps-knochen" d="M424 436C420 440 422 452 426 458C430 520 426 580 422 636L432 638C436 580 436 510 434 452Z"/>
    <path class="ps-knochen" d="M418 424C416 438 430 446 438 456C442 520 440 580 436 640C444 648 456 646 460 640C458 580 460 520 466 470C478 462 476 450 470 442C476 436 474 424 466 422C450 426 434 426 418 424Z"/>
    <path class="ps-knochen" d="M428 644C420 660 424 672 436 672L504 672C506 662 486 658 468 646Z"/>
  </g>
  <g data-n="strecker"></g>
  <g data-n="hammer"><path d="M512 418L640 380" stroke="#aeb9c2" stroke-width="7" stroke-linecap="round"/><path d="M491 402L520 400L526 432L497 440C489 430 487 412 491 402Z" fill="#3d4a55" stroke="#8b99a5" stroke-width="1.5"/></g>
  <circle data-n="treffer" cx="484" cy="420" r="10" fill="none" stroke="${EIS}" stroke-width="3"/>
</g>
<g data-teil="spindel">
  <g data-n="fasern"></g>
  <path d="M380 176C378 200 366 206 356 232L350 260" fill="none" stroke="#9a8443" stroke-width="3.4"/>
  <path data-n="weg-ia" class="ps-spur ps-auf" pathLength="1" d="M380 176C378 200 366 206 356 232L350 260"/>
</g>
<g data-teil="bogen">
  <g data-n="quadriceps"></g>
  <g data-n="biceps"></g>
  <path class="ps-nerv" d="${STAMM}"/>
  <path data-n="weg-auf" class="ps-spur ps-auf" pathLength="1" d="M186 116H246C264 118 266 150 286 152"/>
  <path data-n="weg-ab" class="ps-spur ps-ab" pathLength="1" d="M286 152C266 150 264 118 246 116H186"/>
</g>
<g data-teil="mark">
  <ellipse cx="466" cy="152" rx="90" ry="72" fill="#e9dfc6"/>
  <g fill="#b98f86"><path d="${HALB}"/><path d="${HALB}" transform="translate(932 0) scale(-1 1)"/></g>
  <circle cx="466" cy="151" r="3" fill="#6d4a45"/>
  <path class="ps-nerv" d="M284 152C308 150 322 112 346 102C366 95 382 96 396 102M284 152C310 156 322 176 344 188C364 198 380 200 396 198"/>
  <ellipse cx="346" cy="103" rx="19" ry="13" transform="rotate(-18 346 103)" fill="#c9ab54" stroke="#8f7634"/>
  <path data-n="mark-auf" class="ps-spur ps-auf" pathLength="1" d="M284 152C308 150 322 112 346 102C366 95 386 96 400 106C416 118 420 150 410 176"/>
  <path data-n="zweig" class="ps-spur ps-auf" pathLength="1" d="M415 142C422 140 426 143 431 147"/>
  <path data-n="hemmung" class="ps-spur ps-hemm" pathLength="1" d="M437 154C441 164 440 170 437 179"/>
  <path data-n="hemm-ende" d="M430 180H444" stroke="#f0ece4" stroke-width="3.5" stroke-linecap="round"/>
  <path data-n="mark-ab" class="ps-spur ps-ab" pathLength="1" d="M406 190C390 200 366 198 344 188C322 176 310 156 284 152"/>
  <circle data-n="inter" cx="435" cy="150" r="6.5" stroke="#f0ece4" stroke-width="1.5"/>
  <circle data-n="gegen" cx="436" cy="191" r="8.5" fill="#6b5f43" stroke="#d9c98f" stroke-width="1.5"/>
  <circle data-n="moto" cx="409" cy="188" r="9.5" stroke="${GELB}" stroke-width="1.5"/>
  <circle data-n="synapse" cx="410" cy="177" fill="none" stroke="#fff" stroke-width="2.5"/>
</g>
<g data-n="punkte"></g><g data-n="namen"></g>`;

const TEILE = { knie: ["knie"], spindel: ["spindel"], bogen: ["bogen", "mark"], querschnitt: ["mark"] };

const dreh = ([x, y], grad, [cx, cy] = KNIE) => {
  const w = (grad * Math.PI) / 180;
  const c = Math.cos(w);
  const s = Math.sin(w);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
};

/** Zeichnung im Element `ort`. zeige(schritt) wechselt Ausschnitt und Beschriftung, male(t) zeichnet das Bild zur Zeit t. */
export function erstelleSchema(ort, { dokument = document } = {}) {
  const svg = dokument.createElementNS(NS, "svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("class", "ps");
  svg.innerHTML = GERUEST; // feste Zeichnung aus dieser Datei; Texte kommen unten per textContent
  ort.append(svg);
  const n = Object.fromEntries([...svg.querySelectorAll("[data-n]")].map((e) => [e.dataset.n, e]));
  const teile = [...svg.querySelectorAll("[data-teil]")];
  let schritt = null;
  let sicht = null; // Ausschnitt [Mitte x, Mitte y, Maßstab], auf den der Wechsel zuläuft
  let von = null;

  function bein({ winkel, kraft, dehnung }) {
    n.unter.setAttribute("transform", `rotate(${rund(-winkel)} ${KNIE})`);
    n.geist.setAttribute("opacity", winkel > 2 ? 0.8 : 0);
    const [px, py] = dreh([477 + dehnung * 3, 372 + dehnung * 4], -winkel * 0.45); // Patella
    const [tx, ty] = dreh([474, 454], -winkel); // Tuberositas tibiae
    const h = 342 - kraft * 26 + dehnung * 7;
    const ende = px - 26 - kraft * 10;
    n.strecker.innerHTML =
      `<path class="ps-sehne" d="M${rund(ende - 6)} ${rund(py - 14)}Q${rund(px - 10)} ${rund(py - 16)} ${rund(px)} ${rund(py)}"/>` +
      `<path class="ps-muskel${kraft > 0.3 ? " ps-hell" : ""}" d="M198 330C230 ${rund(h - 12)} ${rund(300 - kraft * 8)} ${rund(h - 20)} ${rund(ende)} ${rund(py - 18)}Q${rund(ende + 6)} ${rund(py - 12)} ${rund(ende - 2)} ${rund(py - 8)}C360 374 280 376 214 368Q196 352 198 330Z"/>` +
      [0.3, 0.55, 0.8].map((f) => `<path class="ps-faser" d="M206 ${rund(334 + f * 28)}C250 ${rund(h - 6 + f * 26)} 330 ${rund(h - 4 + f * 26)} ${rund(ende - 8)} ${rund(py - 17 + f * 8)}"/>`).join("") +
      `<path class="ps-sehne" d="M${rund(px + 2)} ${rund(py + 10)}Q${rund((px + tx) / 2 + 6 - dehnung * 14)} ${rund((py + ty) / 2)} ${rund(tx)} ${rund(ty)}"/>` +
      `<ellipse class="ps-knochen" cx="${rund(px)}" cy="${rund(py)}" rx="10" ry="18" transform="rotate(${rund(-22 - winkel * 0.45)} ${rund(px)} ${rund(py)})"/>`;
    const [bx, by] = dreh([424, 446], -winkel);
    n.beuger.innerHTML = `<path class="ps-muskel" opacity=".28" d="M178 424C230 404 330 402 ${rund(bx - 14)} ${rund(by - 14)}L${rund(bx)} ${rund(by)}C380 446 250 446 180 436Z"/>`;
  }

  /** Dehnung 0…1: Fasern werden länger und dünner, die Windungen der Ia-Faser gehen auf. */
  function spindel(d) {
    const y = (k) => 160 + k * (1 - d * 0.12);
    const w = 74 * (1 + d * 0.2);
    const dick = 19 - d * 3;
    let s = [-88, -64, 66, 90].map((k) => `<rect x="60" y="${rund(y(k) - dick / 2)}" width="640" height="${rund(dick)}" rx="9" fill="#a94c43"/>`).join("");
    s += `<path d="M${rund(380 - w)} 160C${rund(380 - w / 2)} ${rund(130 + d * 8)} ${rund(380 + w / 2)} ${rund(130 + d * 8)} ${rund(380 + w)} 160C${rund(380 + w / 2)} ${rund(190 - d * 8)} ${rund(380 - w / 2)} ${rund(190 - d * 8)} ${rund(380 - w)} 160Z" fill="#d9a79f" fill-opacity=".3" stroke="#e9c9c3"/>`;
    s += [-6, 0, 6].map((k) => `<path d="M${rund(380 - w)} 160Q380 ${160 + k * 2} ${rund(380 + w)} 160" fill="none" stroke="#e79087" stroke-width="3.4"/>`).join("");
    for (let i = -3; i <= 3; i++) {
      const x = 380 + i * 8.5 * (1 + d * 0.55);
      s += `<path d="M${rund(x - 3)} 149Q${rund(x + 5)} 160 ${rund(x - 1)} 172" fill="none" stroke="${d > 0.25 ? EIS : "#c9ab54"}" stroke-width="3" stroke-linecap="round"/>`;
    }
    n.fasern.innerHTML = s;
  }

  /** Muskel im Reflexbogen: Spindelform, bei Kraft kürzer und dicker, bei Dehnung länger; links und rechts die Sehnen. */
  function muskel(y, { kraft = 0, dehnung = 0, schlaff = false, mitSpindel = false }) {
    const halb = 52 - kraft * 9 + dehnung * 5;
    const hoch = 21 + kraft * 7 - dehnung * 3;
    const x = 186;
    const form = `M${rund(x - halb)} ${y}C${rund(x - halb * 0.45)} ${rund(y - hoch * 1.3)} ${rund(x + halb * 0.45)} ${rund(y - hoch * 1.3)} ${rund(x + halb)} ${y}C${rund(x + halb * 0.45)} ${rund(y + hoch * 1.3)} ${rund(x - halb * 0.45)} ${rund(y + hoch * 1.3)} ${rund(x - halb)} ${y}Z`;
    return (
      `<path class="ps-sehne" d="M130 ${y}H242"/><path class="ps-muskel${kraft > 0.3 ? " ps-hell" : ""}${schlaff ? " ps-schlaff" : ""}" d="${form}"/>` +
      [-0.45, 0.45].map((f) => `<path class="ps-faser" d="M${rund(x - halb * 0.8)} ${rund(y + f * 5)}Q${x} ${rund(y + f * hoch * 1.7)} ${rund(x + halb * 0.8)} ${rund(y + f * 5)}"/>`).join("") +
      (mitSpindel ? `<ellipse cx="${x}" cy="${y}" rx="15" ry="5" fill="#e9c9c3" stroke="${EIS}" stroke-width="1.5"/>` : "")
    );
  }

  const spur = (name, p) => {
    n[name].setAttribute("stroke-dasharray", `${p} 2`);
    n[name].style.visibility = p > 0.002 ? "" : "hidden";
  };
  function kopf(name, p, farbe) {
    if (p <= 0 || p >= 1) return "";
    const q = n[name].getPointAtLength(p * n[name].getTotalLength());
    return `<circle cx="${rund(q.x)}" cy="${rund(q.y)}" r="11" fill="${farbe}" opacity=".3"/><circle cx="${rund(q.x)}" cy="${rund(q.y)}" r="5.5" fill="${farbe}" stroke="#fff" stroke-width="1.5"/>`;
  }

  function male(t) {
    if (!schritt) return;
    const z = zustand(schritt.bewegung, t);
    if (schritt.schema === "knie") {
      bein(z);
      const mitHammer = schritt.bewegung === "reiz";
      n.hammer.style.visibility = mitHammer ? "" : "hidden";
      n.hammer.setAttribute("transform", `rotate(${rund((1 - z.hammer) * -34)} 640 380)`);
      n.treffer.setAttribute("opacity", z.ring > 0 ? Math.max(0.25, 1 - z.ring) : 0);
      n.treffer.setAttribute("r", rund(8 + z.ring * 26));
      n.punkte.innerHTML = "";
      return;
    }
    if (schritt.schema === "spindel") {
      spindel(z.dehnung);
      spur("weg-ia", z.ia);
      n.punkte.innerHTML = kopf("weg-ia", z.ia, EIS);
      return;
    }
    const mitGegner = schritt.bewegung === "hemmung";
    n.quadriceps.innerHTML = muskel(116, { ...z, schlaff: false, mitSpindel: true });
    n.biceps.innerHTML = mitGegner ? muskel(200, { schlaff: z.schlaff }) : "";
    for (const [name, p] of [["weg-auf", z.auf], ["weg-ab", z.ab], ["mark-auf", z.markAuf], ["mark-ab", z.markAb], ["zweig", z.zweig], ["hemmung", z.hemmung]]) spur(name, p);
    for (const name of ["inter", "gegen"]) n[name].style.visibility = mitGegner ? "" : "hidden";
    n.inter.setAttribute("fill", z.zweig >= 1 ? "#f0ece4" : "#4c5964");
    n["hemm-ende"].setAttribute("opacity", z.hemmung >= 1 ? 1 : 0);
    n.moto.setAttribute("fill", z.markAb > 0 || mitGegner ? GELB : "#6b5f43");
    n.synapse.setAttribute("opacity", z.synapse > 0 ? 1 - z.synapse * 0.5 : 0);
    n.synapse.setAttribute("r", rund(5 + z.synapse * 12));
    n.punkte.innerHTML = [["weg-auf", z.auf, EIS], ["mark-auf", z.markAuf < 0.86 || schritt.bewegung !== "hinauf" ? z.markAuf : 0, EIS], ["mark-ab", z.markAb, GELB], ["weg-ab", z.ab, GELB]]
      .map((x) => kopf(...x)).join("");
  }

  /** Beschriftungen: Schrift bleibt bildschirmgroß, egal wie groß die Zeichnung ist (--ps-s = Maßstab). */
  function beschrifte() {
    n.namen.replaceChildren(
      ...Object.entries(schritt.namen).flatMap(([schluessel, text]) => {
        const [x, y, anker, klein, linie] = ORTE[schritt.schema][schluessel];
        const t = dokument.createElementNS(NS, "text");
        t.textContent = text;
        for (const [k, w] of [["x", x], ["y", y], ["text-anchor", anker], ["class", klein ? "ps-klein" : ""]]) t.setAttribute(k, w);
        if (!linie) return [t];
        const l = dokument.createElementNS(NS, "path");
        l.setAttribute("class", "ps-linie");
        l.setAttribute("d", `M${linie[0]} ${linie[1]}L${linie[2]} ${linie[3]}`);
        return [l, t];
      }),
    );
  }

  const setzeSicht = ([cx, cy, s]) => {
    const { clientWidth: b, clientHeight: h } = ort;
    if (!b || !h) return;
    svg.setAttribute("viewBox", `${rund(cx - b / s / 2)} ${rund(cy - h / s / 2)} ${rund(b / s)} ${rund(h / s)}`);
    svg.style.setProperty("--ps-s", s.toFixed(4));
  };
  /** Ausschnitt an die Größe des Felds anpassen (nach Drehen, Wechsel). */
  function passeAn() {
    if (!schritt || !ort.clientWidth || !ort.clientHeight) return;
    const [x, y, b, h] = AUSSCHNITT[`${schritt.schema}/${schritt.bewegung}`] ?? AUSSCHNITT[schritt.schema];
    sicht = [x + b / 2, y + h / 2, Math.min(ort.clientWidth / b, ort.clientHeight / h, 1.9)];
    setzeSicht(sicht);
  }

  return {
    svg,
    zeige(neu) {
      const verwandt = schritt && TEILE[schritt.schema].includes("mark") && TEILE[neu.schema].includes("mark");
      von = verwandt ? sicht : null;
      schritt = neu;
      svg.setAttribute("aria-label", neu.bild);
      for (const teilG of teile) teilG.style.display = TEILE[neu.schema].includes(teilG.dataset.teil) ? "" : "none";
      beschrifte();
      passeAn();
    },
    male,
    passeAn,
    /** Wechsel vom Reflexbogen in den Querschnitt und zurück: p = 0 alter, 1 neuer Ausschnitt. */
    fahre(p) {
      if (!von || !sicht) return;
      const q = weich(klemm(p));
      setzeSicht(von.map((w, i) => w + (sicht[i] - w) * q));
      if (p >= 1) von = null;
    },
  };
}
