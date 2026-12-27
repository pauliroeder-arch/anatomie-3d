// „Zeigen im 3D“: wiederverwendbarer Baustein. Die Person tippt Strukturen im Modell an; hier werden Treffer gewertet.
// Genutzt vom Quiz (Antwortart „Zeigen“), später vom Bewegungs-Modus (mehrere Muskeln) und vom Fall-Modus (Nerv zeigen).
//
//   const zeigen = erstelleZeigen({ atlas, nachId, idsVon });
//   zeigen.zeigeAuf({ ziele: Set<schluessel>, modus: "eine" | "alle", ebenen, mindestens,
//                     beiTreffer, beiFehl, beiAuswahl, beiFertig });
//   zeigen.tippe(id) / zeigen.tippeSchluessel(key)   // vom Antippen und vom Ersatzweg „Aus Liste wählen“
//   zeigen.fertig()      // nur Modus „alle“: Wertung
//   zeigen.zielZeigen()  // „Weiß ich nicht“: Kamera fährt hin, Frage gilt als falsch
//   zeigen.abbrechen()
//
// Schlüssel (`typ:latein`) fassen links und rechts zusammen: die Seite ist egal. Die Kamera verrät nichts.
import { schluessel } from "./pruefen.js";

export const MAX_FEHL = 3; // nach so vielen Fehltipps gibt es einen Hinweis
export const UMFELD = 0.09; // m: so viel Umkreis bleibt um das gezeigte Ziel im Bild, damit man auch beim Tränenbein sieht, wo man ist
export const SCHILD_MS = 1500; // so lange steht der Name der falsch getroffenen Struktur
export const DOPPEL_MS = 300; // so lange wartet ein Fehltipp: kommt ein Doppeltipp, nimmt er die Struktur weg, statt zu werten (wie im Viewer)

/** Name einer Struktur für das Schild („Das war: …“). */
export const anzeigeName = (struktur) => (struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein);

/** Ein Tipp auf `id`: `leer` (nichts getroffen), `treffer` (Schlüssel gehört zu `ziele`) oder `fehl` (mit Namen). Die
 *  Seite zählt nicht: linker und rechter Muskel haben denselben Schlüssel. */
export function bewerteTipp(id, { nachId, ziele }) {
  const struktur = id ? nachId.get(id) : null;
  if (!struktur) return { art: "leer" };
  const key = schluessel(struktur);
  return ziele.has(key) ? { art: "treffer", key, id } : { art: "fehl", key, id, name: anzeigeName(struktur) };
}

/** Wertung für „alle zeigen“: getroffen, fehlend und überzählig getrennt. Richtig, wenn nichts überzählig ist und
 *  mindestens `mindestens` Ziele getroffen sind (Vorgabe: alle). `auch`: stimmt ebenso, ist aber nicht verlangt (zählt mit,
 *  steht in `dazu`). */
export function bewerteAlle(gewaehlt, ziele, mindestens = ziele.size, auch = new Set()) {
  const g = new Set(gewaehlt);
  const treffer = [...ziele].filter((k) => g.has(k));
  const fehlend = [...ziele].filter((k) => !g.has(k));
  const dazu = [...g].filter((k) => !ziele.has(k) && auch.has(k));
  const ueberzaehlig = [...g].filter((k) => !ziele.has(k) && !auch.has(k));
  const stimmt = treffer.length + dazu.length;
  return { richtig: ueberzaehlig.length === 0 && stimmt >= Math.min(mindestens, ziele.size) && stimmt > 0, treffer, dazu, fehlend, ueberzaehlig };
}

/** `atlas` wie in main.js (viewer, setzeTippZiel, tippZiel, ebenenAn, zeigeEbene, regionErlaubt, waehle), `nachId` ID →
 *  Struktur, `idsVon` Schlüssel → IDs (links und rechts). `zeit` ersetzt die Uhr in Tests. */
export function erstelleZeigen({ atlas, nachId, idsVon = () => [], doppelMs = DOPPEL_MS, zeit = { setze: (f, ms) => setTimeout(f, ms), loesche: (t) => clearTimeout(t) }, vibriere = (ms) => globalThis.navigator?.vibrate?.(ms) }) {
  let lauf = null; // Zustand der laufenden Aufgabe
  let nr = 0;

  const viewer = () => atlas.viewer;
  const setzeMarkierung = (eis = [], warm = []) => viewer()?.zeigeMarkierung?.({ eis, warm });

  function abbrechen() {
    if (!lauf) return;
    const l = lauf;
    lauf = null;
    nr += 1;
    atlas.huellenRuhen?.("zeigen", false);
    zeit.loesche(l.schildTimer);
    zeit.loesche(l.wartet?.timer);
    setzeMarkierung();
    atlas.setzeTippZiel(l.vorher ?? null);
    atlas.setzeDoppeltippZiel?.(null);
    for (const id of l.weg) viewer()?.holeZurueck?.(id); // was per Doppeltipp weggenommen war, kommt zurück
  }

  /** Aufgabe starten (eine läuft höchstens): siehe Kopf der Datei. Gibt das Steuerobjekt zurück. */
  function zeigeAuf({ ziele, modus = "eine", ebenen = [], mindestens, auch, beiTreffer, beiFehl, beiAuswahl, beiFertig }) {
    const vorher = lauf ? lauf.vorher : atlas.tippZiel?.() ?? null;
    if (lauf) abbrechen();
    atlas.huellenRuhen?.("zeigen", true);
    const mein = ++nr;
    // Ziele außerhalb der Region sind nicht antippbar: sie zählen nicht mit.
    const erlaubt = (key) => (idsVon(key) ?? []).some((id) => !nachId.get(id) || (atlas.regionErlaubt?.(nachId.get(id)) ?? true));
    const echte = new Set([...ziele].filter(erlaubt));
    lauf = {
      ziele: echte.size ? echte : new Set(ziele),
      modus,
      mindestens,
      auch: new Set(auch),
      fehl: 0,
      versuche: 0,
      gewaehlt: new Map(), // Schlüssel → getippte ID (Modus „alle“)
      vorher,
      schildTimer: null,
      fertig: false,
      wartet: null, // ein Fehltipp, der auf einen möglichen Doppeltipp wartet
      weg: [], // per Doppeltipp weggenommene IDs
    };
    const l = lauf;
    atlas.setzeTippZiel((id) => tippe(id));
    // Doppeltipp (nur „eine“): die getippte Struktur wird weggenommen, der wartende Fehltipp zählt nicht. So kommt man
    // an tiefer liegende Muskeln.
    if (modus === "eine") {
      atlas.setzeDoppeltippZiel?.((id) => {
        if (nr !== mein || l.fertig || !viewer()?.nimmWeg?.(id)) return false;
        zeit.loesche(l.wartet?.timer);
        l.wartet = null;
        l.versuche -= 1; // der Doppeltipp war kein Versuch
        l.weg.push(id);
        return true;
      });
    }
    for (const ebene of ebenen) if (!atlas.ebenenAn?.()[ebene]) atlas.zeigeEbene?.(ebene, true);

    function beende(ergebnis) {
      if (nr !== mein || l.fertig) return;
      l.fertig = true;
      zeit.loesche(l.wartet?.timer);
      l.wartet = null;
      beiFertig?.({ versuche: l.versuche, fehl: l.fehl, ...ergebnis });
    }

    function tippeSchluesselUndId(key, id, nachListe = false) {
      if (nr !== mein || l.fertig) return { art: "leer" };
      const struktur = nachId.get(id);
      const art = l.ziele.has(key) ? "treffer" : "fehl";
      if (l.modus === "alle") {
        if (l.gewaehlt.has(key)) l.gewaehlt.delete(key);
        else l.gewaehlt.set(key, id);
        setzeMarkierung([...l.gewaehlt.values()]);
        beiAuswahl?.({ anzahl: l.gewaehlt.size, schluessel: [...l.gewaehlt.keys()], gewaehlt: l.gewaehlt.has(key), key, name: struktur ? anzeigeName(struktur) : key });
        return { art: "markiert", key };
      }
      // Ein Fehltipp wartet kurz auf einen möglichen Doppeltipp; ein weiterer Tipp wertet den wartenden sofort.
      if (l.wartet) {
        zeit.loesche(l.wartet.timer);
        const alt = l.wartet;
        l.wartet = null;
        fehltipp(alt.key, alt.id, nachId.get(alt.id));
      }
      l.versuche += 1;
      if (art === "treffer") {
        setzeMarkierung([id]);
        vibriere(12);
        beiTreffer?.({ key, id, versuche: l.versuche });
        beende({ richtig: true, hilfe: false });
        return { art, key, id };
      }
      if (doppelMs > 0 && !nachListe) {
        l.wartet = { key, id, timer: zeit.setze(() => { l.wartet = null; fehltipp(key, id, nachId.get(id)); }, doppelMs) };
        return { art: "wartet", key, id };
      }
      return fehltipp(key, id, struktur);
    }

    function fehltipp(key, id, struktur) {
      if (nr !== mein || l.fertig) return { art: "leer" };
      l.fehl += 1;
      zeit.loesche(l.schildTimer);
      setzeMarkierung([], [id]);
      const name = struktur ? anzeigeName(struktur) : key;
      beiFehl?.({ key, id, name, fehl: l.fehl, hilfe: l.fehl >= MAX_FEHL });
      l.schildTimer = zeit.setze(() => {
        if (nr === mein && !l.fertig) setzeMarkierung();
      }, SCHILD_MS);
      return { art: "fehl", key, id, name };
    }

    /** Tipp auf eine ID (Modell oder Marker). Hintergrund und Unbekanntes zählen nicht. */
    function tippe(id) {
      const struktur = id ? nachId.get(id) : null;
      if (!struktur) return { art: "leer" };
      return tippeSchluesselUndId(schluessel(struktur), id);
    }

    /** Wahl über „Aus Liste wählen“: wie ein Tipp auf die Struktur mit diesem Schlüssel. */
    function tippeSchluessel(key) {
      const id = (idsVon(key) ?? [])[0];
      return tippeSchluesselUndId(key, id, true);
    }

    /** Modus „alle“: gewählte Strukturen werten. */
    function fertig() {
      if (l.modus !== "alle" || nr !== mein || l.fertig) return null;
      const w = bewerteAlle([...l.gewaehlt.keys()], l.ziele, l.mindestens, l.auch);
      beende({ ...w, hilfe: false });
      return w;
    }

    /** Hilfe: Kamera fährt zum Ziel (bei „alle“ leuchten alle Ziele), die Frage gilt als falsch. */
    function zielZeigen() {
      if (nr !== mein || l.fertig) return;
      const ids = [...l.ziele].flatMap((k) => idsVon(k) ?? []);
      const erste = ids[0];
      setzeMarkierung(ids);
      if (erste && l.modus === "eine") atlas.waehle?.(erste, { fliegen: true, karte: false, schild: true, glimm: true, umfeld: UMFELD });
      else if (ids.length) {
        const rahmen = viewer()?.rahmenVonObjekten?.(ids);
        if (rahmen) viewer().fliegeZu(rahmen);
      }
      beende({ richtig: false, hilfe: true, ...(l.modus === "alle" ? bewerteAlle([...l.gewaehlt.keys()], l.ziele, l.mindestens, l.auch) : {}) });
    }

    lauf.steuer = { tippe, tippeSchluessel, fertig, zielZeigen, abbrechen: () => nr === mein && abbrechen() };
    return lauf.steuer;
  }

  return {
    zeigeAuf,
    abbrechen,
    aktiv: () => lauf !== null && !lauf.fertig,
    tippe: (id) => lauf?.steuer.tippe(id),
    tippeSchluessel: (key) => lauf?.steuer.tippeSchluessel(key),
    fertig: () => lauf?.steuer.fertig(),
    zielZeigen: () => lauf?.steuer.zielZeigen(),
  };
}
