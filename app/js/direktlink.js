// Direktlinks: …/lernatlas/#s=femur-r öffnet diese Struktur. Aus der Adresse wird nur eine ID in engem Format gelesen; ob es
// sie gibt, prüft main.js an den Inhalten. Nichts aus der Adresse kommt in die Seite.

export const WEBSEITE = "https://pauliroeder-arch.github.io/lernatlas/";
const ID = /^[a-z0-9-]{1,80}$/;
const MERKER = "lernatlasLink";

/** ID aus „#s=<id>“, sonst null. */
export function idAusHash(hash) {
  const id = new URLSearchParams(String(hash ?? "").replace(/^#/, "")).get("s");
  return id && ID.test(id) ? id : null;
}

/** Adresse, auf die Links zeigen: die eigene, wenn die App eine eigene Webseite ist. Im Claude-Artifact (Einzeldatei, fremdes
 *  Fenster drumherum) gehört die Adresse nicht der App und trägt keinen Hash hinein: dann die öffentliche Webseite. */
export function eigeneSeite(fenster, { einzeldatei = false } = {}) {
  const { protocol, origin, pathname } = fenster.location;
  if (einzeldatei || fenster.claude || fenster.self !== fenster.top || !/^https?:$/.test(protocol)) return WEBSEITE;
  return origin + pathname.replace(/index\.html$/, "");
}

export const direktlink = (id, seite) => `${seite}#s=${id}`;

/** Nimmt Links aus der Adresse an: beim Start und wenn im offenen Fenster ein neuer Link aufgerufen wird.
 *  Die Adresse wird gleich aufgeräumt, sonst holten Neuladen und Lesezeichen später eine längst verlassene Struktur zurück.
 *  Bis zum Öffnen steht die ID im Zustand des Verlaufseintrags: Neuladen bei langsamem Netz verliert sie nicht. */
export function erstelleLinkEingang({ fenster = window } = {}) {
  let id = null;
  let oeffner = null;

  function ordne(merke) {
    const { [MERKER]: _, ...rest } = fenster.history.state ?? {};
    const zustand = merke ? { ...rest, [MERKER]: merke } : Object.keys(rest).length ? rest : null;
    fenster.history.replaceState(zustand, "", fenster.location.pathname + fenster.location.search);
  }
  function lies() {
    const neu = idAusHash(fenster.location.hash);
    if (!neu) return;
    id = neu;
    try {
      ordne(id);
    } catch {
      /* ohne nutzbaren Verlauf bleibt der Hash stehen */
    }
  }
  function nimm() {
    if (!id || !oeffner) return;
    const ziel = id;
    id = null;
    raeumeAuf();
    oeffner(ziel);
  }

  /** Merker aus dem gerade aktuellen Eintrag nehmen, wenn sein Link erledigt ist. */
  function raeumeAuf() {
    try {
      if (!id && fenster.history.state?.[MERKER]) ordne(null);
    } catch {
      /* egal */
    }
  }

  lies();
  if (!id) {
    const gemerkt = fenster.history?.state?.[MERKER];
    if (typeof gemerkt === "string" && ID.test(gemerkt)) id = gemerkt;
  }
  // Lag inzwischen eine Karte oder ein Blatt darüber (eigener Eintrag), steckt der Merker eins tiefer: beim Zurückkommen weg damit.
  fenster.addEventListener("popstate", raeumeAuf);
  fenster.addEventListener("hashchange", () => {
    lies();
    nimm();
  });

  return {
    /** Ein Link ist da, aber noch nicht geöffnet. */
    wartet: () => id !== null,
    /** Der wartende Link gilt nicht mehr. */
    verwirf() {
      id = null;
      raeumeAuf();
    },
    /** Ab jetzt können Links geöffnet werden: `rueckruf(id)` für den wartenden und jeden weiteren. */
    oeffne(rueckruf) {
      oeffner = rueckruf;
      nimm();
    },
  };
}

/** Teilen über das System (Handy, Tablet); null, wenn es das nicht gibt oder eine Maus bedient (dort hilft Kopieren mehr).
 *  teile({ titel, adresse }) → true: geteilt oder von der Person abgebrochen; false: gesperrt, dann kopieren. */
export function teiler(fenster) {
  if (typeof fenster.navigator?.share !== "function" || !fenster.matchMedia?.("(pointer: coarse)").matches) return null;
  return async ({ titel, adresse }) => {
    try {
      await fenster.navigator.share({ title: titel, url: adresse });
      return true;
    } catch (fehler) {
      return fehler?.name === "AbortError";
    }
  };
}
