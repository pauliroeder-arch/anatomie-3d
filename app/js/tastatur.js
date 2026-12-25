// Tastenkürzel am Desktop: „/“ oder ⌘K/Strg+K fokussiert die Suche, „R“ setzt die Ansicht zurück, „1“–„5“ schalten Ebenen.
import { EBENEN } from "./oberflaeche.js";

/** Tippt die Person gerade in ein Feld? Dann gehören Zeichen dem Feld. */
function schreibt(ziel) {
  return Boolean(ziel?.closest?.("input:not([type=checkbox]):not([type=range]), textarea, select, [contenteditable]"));
}

export function erstelleTastatur({ atlas, dokument = document }) {
  const feld = dokument.getElementById("suche");
  const knopf = dokument.getElementById("suche-knopf");
  const oeffneSuche = () => {
    if (knopf && knopf.offsetParent !== null) return knopf.click(); // Handy: Lupe klappt das Feld auf
    feld.focus();
    feld.select();
  };
  const quellen = dokument.getElementById("quellen");
  dokument.addEventListener("keydown", (ereignis) => {
    if (ereignis.defaultPrevented || ereignis.isComposing || quellen.open || dokument.getElementById("willkommen").open || dokument.body.classList.contains("startseite-offen")) return;
    const befehl = ereignis.metaKey || ereignis.ctrlKey;
    const taste = ereignis.key;
    if (befehl && !ereignis.altKey && taste.toLowerCase() === "k") {
      ereignis.preventDefault();
      oeffneSuche();
      return;
    }
    if (befehl || ereignis.altKey || schreibt(ereignis.target)) return;
    if (taste === "/") {
      ereignis.preventDefault(); // sonst landet der Schrägstrich im Suchfeld
      oeffneSuche();
    } else if (taste === "r" || taste === "R") {
      atlas.viewer?.setzeAnsichtZurueck();
    } else if (/^[1-5]$/.test(taste)) {
      const name = EBENEN[Number(taste) - 1];
      const schalter = dokument.getElementById(`ebene-${name}`);
      if (!atlas.viewer || schalter?.disabled) return;
      atlas.zeigeEbene(name, !atlas.ebenenAn()[name]);
    }
  });
}
