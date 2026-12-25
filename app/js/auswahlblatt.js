// „Ich lerne: Hüfte & Becken“ in „Quiz und Üben“: einklappbare Zeile mit Themen und „Was davon?“. Gerechnet wird in lernauswahl.js.
// Gespeichert wird erst mit dem Knopf. Der Knoten bleibt beim Neuzeichnen derselbe: Halbe Eingaben gehen nicht verloren.
import { ARTEN, THEMEN, auswahlText, istAuswahl, normalisiereAuswahl } from "./lernauswahl.js";

/** `umfang(auswahl)` liefert { gesamt, sicher } für eine gedachte Auswahl, `ruht()` einen Satz zu dem, was außerhalb liegt, oder "". */
export function erstelleAuswahlblatt({ dokument, fortschritt, umfang, ruht }) {
  const bau = (tag, klasse, text) => {
    const k = dokument.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  };
  const taste = (klasse, text, fokus, aktion) => {
    const b = bau("button", klasse, text);
    b.type = "button";
    b.dataset.fokus = fokus;
    b.addEventListener("click", aktion);
    return b;
  };
  const knoten = bau("details", "heute-auswahl");
  knoten.id = "heute-auswahl";
  const kopf = bau("summary", "");
  kopf.dataset.fokus = "auswahl";
  const kopfText = bau("span", "auswahl-text");
  const was = bau("strong");
  const neben = bau("span", "heute-sub");
  kopfText.append(bau("span", "auswahl-vor", "Ich lerne: "), was, neben);
  const aendern = bau("span", "auswahl-aendern", "Ändern");
  kopf.append(kopfText, aendern);

  let entwurf = { themen: [], arten: [] };
  let geaendertSeitdem = false;
  const tasten = []; // [Feld, ID, Knopf]
  const feld = bau("div", "termin-feld");
  function reihe(titel, name, feldName, eintraege) {
    const g = bau("div", "auswahl-gruppe");
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", name);
    const r = bau("div", "termin-stoff");
    for (const [id, text] of eintraege) {
      const b = taste("", text, `auswahl-${id}`, () => {
        const liste = entwurf[feldName];
        entwurf = { ...entwurf, [feldName]: liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id] };
        geaendertSeitdem = true;
        zeigeEntwurf();
      });
      tasten.push([feldName, id, b]);
      r.append(b);
    }
    g.append(bau("h4", "", titel), r);
    feld.append(g);
  }
  for (const gruppe of new Set(THEMEN.map((t) => t.gruppe))) reihe(gruppe, `Themen: ${gruppe}`, "themen", THEMEN.filter((t) => t.gruppe === gruppe).map((t) => [t.id, t.titel]));
  reihe("Was davon abgefragt wird", "Was davon?", "arten", ARTEN);
  const vorschau = bau("p", "termin-vorschau");
  vorschau.setAttribute("aria-live", "polite");
  const sichern = taste("termin-sichern", "Auswahl speichern", "auswahl-sichern", () => speichere(entwurf));
  const alles = taste("heute-leise", "Wieder alles lernen", "auswahl-alles", () => speichere(null));
  const fuss = bau("div", "auswahl-fuss"); // bleibt beim Rollen durch die Themen unten stehen
  fuss.append(vorschau, sichern);
  feld.append(fuss, alles);
  knoten.append(kopf, feld);

  function speichere(auswahl) {
    geaendertSeitdem = false;
    knoten.open = false;
    fortschritt.setzeAuswahl(auswahl && istAuswahl(normalisiereAuswahl({ ...auswahl, z: 1 })) ? auswahl : null);
    zeichne();
    kopf.focus({ preventScroll: true });
    if (knoten.parentElement) knoten.parentElement.scrollTop = 0; // die Zeile steht ganz oben
  }
  const gespeichert = () => fortschritt.heute().auswahl ?? null;
  const gleich = (a, b) => ["themen", "arten"].every((f) => JSON.stringify([...(a?.[f] ?? [])].sort()) === JSON.stringify([...(b?.[f] ?? [])].sort()));

  function zeigeEntwurf() {
    for (const [f, id, b] of tasten) b.setAttribute("aria-pressed", String(entwurf[f].includes(id)));
    const { gesamt, sicher } = umfang(entwurf);
    const alt = gespeichert();
    sichern.disabled = !gesamt || gleich(entwurf, alt);
    vorschau.textContent = !gesamt ? "Dazu gibt es nichts abzufragen. Nimm noch etwas dazu."
      : `${istAuswahl(normalisiereAuswahl({ ...entwurf, z: 1 })) ? "" : "Alles: "}${gesamt} Strukturen, ${sicher} davon sicher. Das bleibt so, bis du es änderst.`;
  }

  /** Zeile und Felder auf den gespeicherten Stand bringen; eine angefangene Eingabe bleibt stehen. */
  function zeichne() {
    const a = gespeichert();
    was.textContent = auswahlText(a);
    const satz = istAuswahl(a) ? ruht() : "";
    neben.textContent = satz;
    neben.hidden = !satz;
    knoten.dataset.aktiv = istAuswahl(a) ? "ja" : "nein";
    aendern.textContent = istAuswahl(a) ? "Ändern" : "Auswählen";
    alles.hidden = !istAuswahl(a);
    if (!geaendertSeitdem) entwurf = { themen: [...(a?.themen ?? [])], arten: [...(a?.arten ?? [])] };
    if (knoten.open) zeigeEntwurf();
    else sichern.disabled = true; // „toggle“ kommt erst kurz nach dem Aufklappen
  }
  knoten.addEventListener("toggle", () => knoten.open && zeigeEntwurf());

  return { knoten, zeichne };
}
