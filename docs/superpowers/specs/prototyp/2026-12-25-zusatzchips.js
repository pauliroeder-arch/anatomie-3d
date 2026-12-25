// PROTOTYP: Zubehör einer Ebene als Glasknöpfe über ihrem Symbol im Dock (statt unter „Durchsicht“).
const ZUBEHOER = {
  baender: [["huellen", "Kapseln", "#a98bdc"]],
  nerven: [["gefaesse", "Gefäße", "#e8706a"]],
  muskeln: [["faszien", "Faszien", "#d9d5cb"], ["haut", "Haut", "#e9b795"]],
  organe: [["weiblich", "Weibliches Becken", "#f0a3ad"]],
};
export function erstelleZusatzChips(dokument) {
  const leiste = dokument.getElementById("ebenen-feld");
  const reihe = Object.assign(dokument.createElement("div"), { id: "zusatz-chips", className: "zusatz-chips" });
  leiste.append(reihe);
  const an = (e) => dokument.getElementById(`ebene-${e}`)?.checked;
  let folge = [];
  let zuletzt = "";
  const stil = dokument.createElement("style");
  stil.textContent = `
#huellen-chip, .dock-leiste > .kapsel-legende { display: none !important; }
.zusatz-chips { position: absolute; z-index: 2; left: 0; right: 0; bottom: calc(100% + var(--woelb) + 6px); height: 44px; pointer-events: none; }
.zusatz-chips .reihe { position: absolute; bottom: 0; display: flex; gap: 8px; }
.zusatz-chips button { --ton: #fff; display: flex; align-items: center; gap: 9px; min-height: 44px; padding: 0 16px 0 14px; border-radius: 22px; color: var(--text); font: 600 14px/1 var(--ui); white-space: nowrap; pointer-events: auto; animation: ort-auftauchen var(--d-feder) var(--feder-ruhig); }
.zusatz-chips i { width: 13px; height: 13px; border: 2px solid var(--ton); border-radius: 50%; }
.zusatz-chips button[aria-pressed="true"] { border-color: var(--ton); }
.zusatz-chips button[aria-pressed="true"] i { background: var(--ton); box-shadow: 0 0 8px 1px color-mix(in srgb, var(--ton) 70%, transparent); }
body:has(:is(#karte, #heute, #pruefung, #vergleich, #faelle, #tour, #ebenen-blatt, #quizleiste):not([hidden])) .zusatz-chips { display: none; }
:is(.blatt-gefaesse, .blatt-faszien) { display: grid !important; width: auto !important; }
#ebenen-blatt :is(.blatt-haut, .blatt-huellen, .blatt-gefaesse, .blatt-faszien, .blatt-weiblich) { display: none !important; }
#ebenen-blatt[data-ebene="baender"]:not([data-durchsicht]) .blatt-huellen { display: block !important; }
#ebenen-blatt[data-ebene="nerven"]:not([data-durchsicht]) .blatt-gefaesse, #ebenen-blatt[data-ebene="muskeln"]:not([data-durchsicht]) :is(.blatt-faszien, .blatt-haut), #ebenen-blatt[data-ebene="organe"]:not([data-durchsicht]) .blatt-weiblich { display: grid !important; }
@media (orientation: landscape) and (max-height: 500px) { .zusatz-chips { left: calc(100% + var(--woelb) + 8px); right: auto; top: 0; bottom: 0; height: auto; width: max-content; } .zusatz-chips .reihe { bottom: auto; flex-direction: column; } }`;
  dokument.head.append(stil);
  /** Rechts steht am Handy manchmal „Ansicht zurücksetzen“: Die Knöpfe rücken davor. */
  const rechts = () => {
    const z = dokument.querySelector(".zurueck")?.getBoundingClientRect();
    const l = leiste.getBoundingClientRect();
    return z?.width && z.bottom > l.top - 60 ? z.left - l.left - 8 : leiste.clientWidth;
  };
  function zeichne() {
    const ebenen = Object.keys(ZUBEHOER);
    folge = [...folge.filter(an), ...ebenen.filter((e) => an(e) && !folge.includes(e))];
    const aktiv = folge.at(-1);
    const schalter = (n) => dokument.getElementById(`${n}-an`);
    const bild = aktiv ? aktiv + ZUBEHOER[aktiv].map(([n]) => Number(schalter(n)?.checked)).join("") + innerWidth + rechts() : "";
    if (bild === zuletzt) return;
    const neu = !zuletzt.startsWith(aktiv ?? "-");
    zuletzt = bild;
    reihe.replaceChildren();
    if (!aktiv) return;
    const innen = Object.assign(dokument.createElement("div"), { className: "reihe" });
    for (const [n, text, ton] of ZUBEHOER[aktiv]) {
      const k = Object.assign(dokument.createElement("button"), { type: "button", className: "glas", id: `chip-${n}` });
      k.style.setProperty("--ton", ton);
      if (!neu) k.style.animation = "none";
      k.setAttribute("aria-pressed", String(Boolean(schalter(n)?.checked)));
      k.append(dokument.createElement("i"), text);
      k.addEventListener("click", (e) => (e.stopPropagation(), schalter(n).click()));
      innen.append(k);
    }
    reihe.append(innen);
    const item = leiste.querySelector(`[data-ebene="${aktiv}"]`);
    if (innerWidth > innerHeight && innerHeight <= 500) return void (innen.style.top = `${item.offsetTop}px`);
    const mitte = item.offsetLeft + item.offsetWidth / 2;
    innen.style.left = `${Math.max(0, Math.min(rechts() - innen.offsetWidth, mitte - innen.offsetWidth / 2))}px`;
  }
  for (const e of Object.keys(ZUBEHOER)) dokument.getElementById(`ebene-${e}`)?.addEventListener("change", (x) => x.target.checked && (folge = [...folge.filter((y) => y !== e), e]));
  setInterval(zeichne, 120);
  const blatt = dokument.getElementById("ebenen-blatt");
  new MutationObserver(() => blatt.toggleAttribute("data-durchsicht", dokument.getElementById("ebenen-knopf").getAttribute("aria-expanded") === "true")).observe(blatt, { attributes: true, attributeFilter: ["hidden", "data-ebene"] });
}
