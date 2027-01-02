// Zubehör der Ebenen als Glasknöpfe über (quer: neben) dem Dock: Bänder → Kapseln, Nerven → Gefäße und Lymphknoten, Muskeln → Faszien und Haut.
// Zu sehen sind die Knöpfe der zuletzt eingeschalteten Ebene und alles, was gerade an ist, damit es sich auch wieder ausschalten
// lässt. Die Schalter dahinter (`#gefaesse-an` …) stehen im Blatt der Ebene (lange drücken); wer sie umstellt, meldet es mit `meldeZubehoer`.
const ZUBEHOER = [
  ["baender", "huellen", "Kapseln", "#a98bdc", "Kapseln und Sehnenscheiden"],
  ["nerven", "gefaesse", "Gefäße", "#ff8a86"],
  ["nerven", "lymphknoten", "Lymphe", "#a6dd84", "Lymphe: Lymphknoten"],
  ["muskeln", "faszien", "Faszien", "#e6d3a8"],
  ["muskeln", "haut", "Haut", "#e9b795"],
];
const EREIGNIS = "zubehoer";
const LUFT = 8;
const LEGENDE_HOCH = 36; // Farblegende der Kapselbänder (kapselband.js)

export const meldeZubehoer = (dokument = document) => void dokument.dispatchEvent(new Event(EREIGNIS));

const STIL = `
.zubehoer { position: absolute; z-index: 2; left: 0; bottom: calc(100% + var(--woelb) + 6px); display: flex; flex-wrap: wrap-reverse; gap: ${LUFT}px; pointer-events: none; }
.zubehoer button {
  --ton: #fff; display: flex; align-items: center; gap: var(--a2); min-height: 44px; padding: 0 var(--a4) 0 var(--a4); border-radius: 22px;
  color: var(--text); font: 600 var(--s-text)/1 var(--ui); white-space: nowrap; cursor: pointer; pointer-events: auto; animation: ort-auftauchen var(--d-feder) var(--feder-ruhig), licht 180ms var(--aus);
}
.zubehoer button[hidden] { display: none; }
.zubehoer i { width: 13px; height: 13px; border: 2px solid var(--ton); border-radius: 50%; transition: background-color var(--d-farbe) var(--aus), box-shadow var(--d-farbe) var(--aus); }
.zubehoer button[aria-pressed="true"] { border-color: var(--ton); }
.zubehoer button[aria-pressed="true"] i { background: var(--ton); box-shadow: 0 0 8px 1px color-mix(in srgb, var(--ton) 70%, transparent); }
.zubehoer button[aria-busy="true"] { opacity: .6; }
body:has(:is(#karte, #heute, #pruefung, #vergleich, #faelle, #tour, #ebenen-blatt, #quizleiste):not([hidden])) .zubehoer { display: none; }
#ebenen-blatt :is(.blatt-huellen, .blatt-gefaesse, .blatt-lymphknoten, .blatt-faszien, .blatt-haut) { display: none; }
#ebenen-blatt[data-ebene="baender"]:not([data-folgt]) .blatt-huellen { display: block; }
#ebenen-blatt[data-ebene="nerven"]:not([data-folgt]) :is(.blatt-gefaesse, .blatt-lymphknoten), #ebenen-blatt[data-ebene="muskeln"]:not([data-folgt]) .blatt-faszien { display: flex; }
#ebenen-blatt[data-ebene="muskeln"]:not([data-folgt]) .blatt-haut { display: grid; }
@media (max-width: 429.98px) { .zubehoer button { gap: var(--a2); padding: 0 var(--a3) 0 var(--a3); } } /* Handy: drei passen neben „Ansicht zurücksetzen“ */
@media (max-width: 374.98px) { .zubehoer { gap: var(--a1); } .zubehoer button { gap: var(--a1); padding: 0 var(--a2); font-size: var(--s-klein); } .zubehoer i { width: 11px; height: 11px; } }
@media (orientation: landscape) and (max-height: 500px) { .zubehoer { left: calc(100% + var(--woelb) + 8px); bottom: auto; flex-flow: column nowrap; align-items: flex-start; } }
@media (prefers-reduced-motion: reduce) { .zubehoer button { animation: none; } }`;

export function erstelleZubehoer({ dokument = document, fenster = window } = {}) {
  const leiste = dokument.getElementById("ebenen-feld");
  dokument.head.append(Object.assign(dokument.createElement("style"), { textContent: STIL }));
  const reihe = Object.assign(dokument.createElement("div"), { id: "zubehoer", className: "zubehoer" });
  const schalter = (name) => dokument.getElementById(`${name}-an`);
  const ebene = (name) => dokument.getElementById(`ebene-${name}`);
  const knoepfe = ZUBEHOER.map(([zu, name, text, ton, vorlesen]) => {
    const k = Object.assign(dokument.createElement("button"), { type: "button", id: `${name}-chip`, className: "glas", hidden: true });
    k.style.setProperty("--ton", ton);
    if (vorlesen) k.setAttribute("aria-label", vorlesen);
    const ring = dokument.createElement("i");
    ring.setAttribute("aria-hidden", "true");
    k.append(ring, text);
    k.addEventListener("click", () => schalter(name)?.click());
    reihe.append(k);
    return { zu, name, k };
  });
  leiste.append(reihe);

  const ebenen = [...new Set(ZUBEHOER.map(([zu]) => zu))];
  let folge = []; // eingeschaltete Ebenen mit Zubehör, die jüngste zuletzt

  function gleiche() {
    const an = (name) => Boolean(ebene(name)?.checked && !ebene(name).disabled);
    folge = [...folge.filter(an), ...ebenen.filter((e) => an(e) && !folge.includes(e))];
    const aktiv = folge.at(-1);
    const isoliert = !dokument.getElementById("isoliert")?.hidden; // dann ruhen Gefäße, Lymphknoten, Faszien und Haut
    for (const { zu, name, k } of knoepfe) {
      const s = schalter(name);
      k.hidden = !s || (isoliert && name !== "huellen") || !(zu === aktiv || s.checked);
      k.setAttribute("aria-pressed", String(Boolean(s?.checked)));
      k.setAttribute("aria-busy", String(Boolean(s?.disabled)));
    }
    ordne(aktiv);
  }

  /** Hoch mittig über der Ebene, links von „Ansicht zurücksetzen“; quer daneben, über dem Schalter ♂/♀. */
  function ordne(aktiv = folge.at(-1)) {
    const da = knoepfe.filter(({ k }) => !k.hidden);
    const zu = aktiv ?? da[0]?.zu;
    const item = zu && leiste.querySelector(`.dock-item[data-ebene="${zu}"]`);
    if (!da.length || !item || !reihe.offsetParent) return;
    const l = leiste.getBoundingClientRect();
    reihe.style.cssText = "";
    let grenze = leiste.offsetHeight;
    const quer = fenster.getComputedStyle(reihe).flexDirection === "column";
    if (quer) {
      const wahl = dokument.querySelector(".koerper-wahl")?.getBoundingClientRect();
      if (wahl?.height) grenze = wahl.top - l.top - LUFT;
      reihe.style.top = `${Math.max(0, Math.min(grenze - reihe.offsetHeight, item.offsetTop + (item.offsetHeight - 44) / 2))}px`;
    } else {
      // Der Platz für „Ansicht zurücksetzen“ bleibt immer frei: Sonst rutschten die Knöpfe beim ersten Drehen zur Seite.
      const zurueck = dokument.getElementById("ansicht-zurueck");
      const stil = zurueck && fenster.getComputedStyle(zurueck);
      const rand = zurueck ? zurueck.parentElement.getBoundingClientRect().right - parseFloat(stil.right) - parseFloat(stil.width) - LUFT : Infinity;
      const platz = Math.min(leiste.clientWidth, (rand || Infinity) - l.left);
      reihe.style.width = "max-content";
      const breite = Math.min(reihe.offsetWidth, platz);
      reihe.style.width = `${Math.ceil(breite) + (breite < platz ? 1 : 0)}px`;
      reihe.style.left = `${Math.max(0, Math.min(platz - breite, item.offsetLeft + item.offsetWidth / 2 - breite / 2))}px`;
    }
    // Hier legt sich die Farblegende der Kapselbänder an: hoch über die Knöpfe, quer darunter, ohne Platz daneben.
    const darunter = reihe.offsetTop + reihe.offsetHeight + LUFT;
    const passt = darunter + LEGENDE_HOCH <= grenze;
    leiste.style.setProperty("--legende-links", `${reihe.offsetLeft + (quer && !passt ? reihe.offsetWidth + LUFT : 0)}px`);
    leiste.style.setProperty("--legende-oben", `${passt ? darunter : reihe.offsetTop + 4}px`);
    leiste.style.setProperty("--zubehoer-hoch", `${reihe.offsetHeight}px`);
  }

  dokument.addEventListener(EREIGNIS, gleiche);
  for (const name of ebenen) ebene(name)?.addEventListener("change", gleiche);
  // „Isoliert“ und die Blätter kommen und gehen: neu anordnen, sobald es so weit ist.
  const beobachter = new fenster.MutationObserver(gleiche);
  for (const id of ["isoliert", "karte", "ebenen-blatt", "ebenen", "quizleiste", "heute", "pruefung", "vergleich", "faelle", "tour"]) {
    const el = dokument.getElementById(id);
    if (el) beobachter.observe(el, { attributes: true, attributeFilter: ["hidden"] });
  }
  if (typeof fenster.ResizeObserver === "function") new fenster.ResizeObserver(() => ordne()).observe(leiste);
  fenster.addEventListener("resize", () => ordne());
  gleiche();
  return { gleiche };
}
