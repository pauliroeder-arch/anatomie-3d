// Mikrofon-Taste zum Diktieren in ein Textfeld, wo die Umgebung Diktat anbietet (`window.claude`). Sonst gibt es sie nicht:
// Auf dem iPhone übernimmt die Diktiertaste der Tastatur.
const SVG = "http://www.w3.org/2000/svg";

/** `dictation` oder null. */
export async function holeDiktat(fenster) {
  try {
    return (await fenster.claude?.use?.("dictation")) ?? null;
  } catch {
    return null;
  }
}

/** → { knopf, beenden }. `beiText()` nach jeder Änderung des Feldes, `beiSatz()` nach jedem fertigen Satz (true: Das Feld wurde geleert),
 *  `vorStart()` vor dem Zuhören. */
export function baueMikrofon({ dokument, dictation, feld, id, beiText = () => {}, beiSatz = () => {}, vorStart = () => {} }) {
  const knopf = dokument.createElement("button");
  knopf.type = "button";
  knopf.className = "pruef-mic";
  knopf.id = id;
  knopf.setAttribute("aria-label", "Antwort diktieren");
  knopf.setAttribute("aria-pressed", "false");
  const s = dokument.createElementNS(SVG, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  const p = dokument.createElementNS(SVG, "path");
  p.setAttribute("d", "M12 4a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3ZM6 11.500a6 6 0 0 0 12 0M12 17.500V21");
  s.append(p);
  knopf.append(s);
  let basis = "";
  const da = () => feld.isConnected; // das Diktat meldet sich auch noch, wenn das Feld längst weg ist
  const setze = (wert) => {
    feld.value = wert;
    beiText();
  };
  dictation.onState?.(({ state }) => knopf.setAttribute("aria-pressed", String(state === "listening" || state === "starting")));
  dictation.onPartial?.(({ text }) => da() && setze(`${basis}${text}`));
  dictation.onFinal?.(({ text }) => {
    if (!da()) return;
    basis = `${basis}${text} `;
    setze(basis);
    if (beiSatz()) basis = "";
  });
  knopf.addEventListener("click", () => {
    if (knopf.getAttribute("aria-pressed") === "true") return void dictation.stop().catch(() => {});
    basis = feld.value ? `${feld.value.trimEnd()} ` : "";
    vorStart();
    dictation.start().catch((e) => {
      if (e?.code === "not_granted") knopf.hidden = true; // nein heißt nein: weiter mit Tippen
    });
  });
  return { knopf, beenden: () => dictation.stop?.().catch?.(() => {}) };
}
