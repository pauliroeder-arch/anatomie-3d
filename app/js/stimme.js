// Vorgesprochene Sätze der Hör-Runde: MP3-Pakete (app/stimme/), jedes erst geladen, wenn ein Satz daraus dran ist. Gebaut mit
// scripts/stimme/ (Entwurf: docs/superpowers/specs/2026-12-26-hoerrunde-design.md). Gibt es zu einem Text keine Aufnahme, sagt
// `hat` nein, und die Stimme des Geräts liest vor.
import { liesJson } from "./eingebettet.js";

const LADEFRIST = 6000; // ms: so lange darf ein Paket brauchen, bevor die Stimme des Geräts einspringt
const ERHOLUNG = 60_000; // ms: nach einem Ausfall so lange nicht wieder versuchen
const LAENGSTENS = 45_000; // ms je Satz
// Kurze Stille: Damit beginnt das Abspielen noch im Tipp, sonst lassen iPhones den ersten Satz nicht zu.
const STILLE = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";

/** Kurze Kennung eines Textes (sechs Zeichen). Ändert sich der Text, passt keine alte Aufnahme mehr. */
export function kennung(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const zeichen of text) {
    const c = zeichen.codePointAt(0);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  return (a >>> 0).toString(36).padStart(7, "0").slice(-6);
}

/** Verzeichnis { pakete: [{ url, klips: "kennung+länge …" }] } → Map Kennung → { url, von, bis } (Bytes im Paket). */
export function liesVerzeichnis(verzeichnis) {
  const klips = new Map();
  for (const { url, klips: liste } of verzeichnis?.pakete ?? []) {
    let von = 0;
    for (const eintrag of liste.split(" ").filter(Boolean)) {
      const bis = von + parseInt(eintrag.slice(6), 36);
      klips.set(eintrag.slice(0, 6), { url, von, bis });
      von = bis;
    }
  }
  return klips;
}

/** Das Verzeichnis aus der gebauten Seite (<script id="daten-stimme">) oder aus data/stimme.json; ohne beides ein leeres. */
export async function ladeVerzeichnis({ dokument = document, holen = (url) => fetch(url) } = {}) {
  try {
    const element = dokument.getElementById("daten-stimme");
    if (element) return liesJson(element.textContent);
    const antwort = await holen("data/stimme.json");
    return antwort.ok ? await antwort.json() : null;
  } catch {
    return null;
  }
}

export function erstelleStimme({ fenster = window, holen = (url) => fenster.fetch(url) } = {}) {
  let klips = new Map();
  const pakete = new Map(); // Adresse → { bytes, laedt }
  let ton = null;
  let adresse = null; // Blob-Adresse des laufenden Satzes
  let nr = 0; // verwirft überholte Sätze
  let laeuft = false;
  let uhr = 0;
  let ausfall = -Infinity;

  /** Bytes des Pakets; scheitert, wenn das Netz fehlt. Ein Fehlschlag bleibt nicht hängen. */
  function lade(url) {
    let paket = pakete.get(url);
    if (!paket) {
      paket = { bytes: null, laedt: null };
      pakete.set(url, paket);
      paket.laedt = Promise.resolve(holen(url)).then(async (antwort) => {
        if (antwort.status >= 400 && antwort.status < 500) ausfall = Infinity; // hier gibt es die Aufnahmen nicht (Artifact in Safari): nicht wieder versuchen
        if (!antwort.ok) throw new Error(`${url}: HTTP ${antwort.status}`);
        return (paket.bytes = await antwort.arrayBuffer());
      });
      paket.laedt.catch(() => pakete.delete(url));
    }
    return paket.laedt;
  }
  const eintrag = (text) => klips.get(kennung(text));
  function raeume() {
    fenster.clearTimeout(uhr);
    if (adresse) fenster.URL.revokeObjectURL(adresse);
    adresse = null;
    if (ton) ton.onended = ton.onerror = ton.onpause = null;
  }
  function halte() {
    nr += 1;
    raeume();
    if (laeuft) ton?.pause();
    laeuft = false;
  }

  return {
    nimm: (verzeichnis) => void (klips = liesVerzeichnis(verzeichnis)),
    da: () => klips.size > 0 && typeof fenster.Audio === "function",
    /** Gibt es zu diesem Text eine Aufnahme, die gerade auch zu bekommen ist? */
    hat(text) {
      const e = eintrag(text);
      return Boolean(e) && typeof fenster.Audio === "function" && (Boolean(pakete.get(e.url)?.bytes) || Date.now() - ausfall > ERHOLUNG);
    },
    /** Lädt das Paket schon einmal, damit der Satz nachher sofort kommt. */
    bereite(text) {
      const e = text && eintrag(text);
      if (e) lade(e.url).catch(() => {});
    },
    /** Spielt den Satz; `laedt()` und `beginnt()` sagen, worauf man wartet. Danach kommt genau eines davon: `fertig()`, `gesperrt()` (das Gerät verlangt einen Tipp), `angehalten()` (von außen,
     *  etwa Kopfhörer abgezogen), `fehlt()` (nicht zu laden oder nicht abzuspielen). Nach `halte()` kommt nichts mehr. */
    spiele(text, { laedt, beginnt, fertig, gesperrt, angehalten, fehlt }) {
      halte();
      const mein = nr;
      const e = eintrag(text);
      ton ??= new fenster.Audio();
      laeuft = true;
      const ende = (melde) => () => {
        if (mein !== nr) return;
        halte();
        melde();
      };
      const los = (bytes) => {
        if (mein !== nr) return;
        adresse = fenster.URL.createObjectURL(new fenster.Blob([bytes.slice(e.von, e.bis)], { type: "audio/mpeg" }));
        ton.src = adresse;
        ton.onended = ende(fertig);
        ton.onerror = ende(fehlt);
        ton.onpause = () => !ton.ended && ende(angehalten)();
        uhr = fenster.setTimeout(ende(fertig), LAENGSTENS); // meldet das Gerät kein Ende, geht es trotzdem weiter
        ton.play()?.catch((fehler) => ende(fehler?.name === "NotAllowedError" ? gesperrt : fehlt)());
        beginnt?.();
      };
      const bytes = pakete.get(e.url)?.bytes;
      if (bytes) return los(bytes); // ohne Umweg, noch im Tipp
      laedt?.();
      ton.src = STILLE;
      ton.play()?.catch(() => {});
      const aus = ende(() => {
        ausfall = Math.max(ausfall, Date.now());
        fehlt();
      });
      uhr = fenster.setTimeout(aus, LADEFRIST);
      lade(e.url).then((geladen) => {
        if (mein !== nr) return;
        fenster.clearTimeout(uhr);
        los(geladen);
      }, aus);
    },
    halte,
    laeuft: () => laeuft,
  };
}
