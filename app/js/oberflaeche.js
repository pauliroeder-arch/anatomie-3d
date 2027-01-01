// Oberfläche ohne 3D: Ladeanzeige, Fehlermeldung, Hinweise, Karte, Ebenen-Leiste und Quellen. Texte nur per textContent.
import { zeigeKarte } from "./karte.js";
import { erstelleDock } from "./dock.js";
import { erstelleEbenenBlatt } from "./ebenenblatt.js";
import { meldeZubehoer } from "./zubehoer.js";
import { wegpunktSymbol } from "./touren.js";
import { baueSuchKnopf } from "./suchknopf.js";
import { baueAnzeigePruefung } from "./anzeige.js";
import { zeigeFrage, zeigeWertung, zeigeStapelEnde, verbergeQuiz } from "./quizkarte.js";

const ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const EBENEN = ["knochen", "baender", "nerven", "muskeln", "organe"];
export const EBENEN_NAMEN = { knochen: "Knochen", baender: "Bänder", nerven: "Nerven", muskeln: "Muskeln", organe: "Organe" };

/** „Modell wird geladen … 1,2 von 2,7 MB“; ohne bekannte Gesamtgröße nur „… 1,2 MB“. Ganz ohne Fortschritt
 *  (noch nichts geladen, oder das Modell ist eingebettet) nur „Modell wird geladen …“. */
export function ladeText(geladen, gesamt) {
  const mb = (bytes) => ZAHL.format(bytes / 1e6);
  if (gesamt > 0) return `Modell wird geladen … ${mb(geladen)} von ${mb(gesamt)} MB`;
  return geladen > 0 ? `Modell wird geladen … ${mb(geladen)} MB` : "Modell wird geladen …";
}

/** Kurzes Wort über dem Kartentitel: welche Art von Struktur (Farbe dazu im CSS). */
const ART_DES_TYPS = {
  knochen: "Knochen", teil: "Knochenteil", punkt: "Knochenpunkt", muskel: "Muskel", band: "Band",
  knorpel: "Gelenkknorpel", nerv: "Nerv", organ: "Organ",
};

/** Blatt von unten (nur unter 900 px) wie ein iOS-Sheet: zwei Rastpunkte (halb, voll), der Griff oben ist ein echter
 *  Knopf (Tipp, Enter oder Leertaste = nächste Stufe). Ziehen folgt dem Finger 1:1 (nur `transform`), auch im Inhalt, wenn
 *  der ganz oben steht und man nach unten zieht. Beim Loslassen entscheidet Position + Geschwindigkeit × 0,2 s über das
 *  Ziel (halb, voll, zu); eingerastet wird per Web Animations API mit der Federkurve. Über „voll“ und unter „halb“ gibt
 *  es ein Gummiband. Rückgabe: `neuerGriff()` setzt den Griffknopf neu (die Karte wird bei jeder Auswahl neu gezeichnet). */
function bindeBlatt(blatt, schliessen) {
  const dokument = blatt.ownerDocument;
  const fenster = dokument.defaultView;
  const SCHWELLE = 6; // px, bevor ein Zug als Zug gilt (darunter ist es ein Tipp)
  const GRIFF_ZONE = 44; // px: oberer Rand des Blatts, an dem man es fasst
  const SCHLIESS_ZUG = 60; // px unter „halb“ (nach Projektion), ab denen das Blatt schließt
  const VORAUS = 0.2; // s: so weit wird die Bewegung vorausgerechnet
  const DAUER = 500; // ms, wie --d-feder
  // Blatt zum Ziehen nur im Hochformat unter 900 px; im Querformat (Handy quer) ist die Karte ein festes Seitenblatt.
  const schmal = () => !fenster.matchMedia("(min-width: 900px), (orientation: landscape) and (max-height: 500px)").matches;
  const ohneBewegung = () => fenster.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let griff = null;
  let anlauf = null; // Finger/Maus ist unten, aber noch kein Zug
  let zug = null; // { m, y0, startY, y, roh, proben }
  let lauf = null; // laufende Einrast-Animation

  const beschrifte = () => {
    if (!griff) return;
    const voll = blatt.classList.contains("voll");
    griff.setAttribute("aria-label", voll ? "Karte verkleinern" : "Karte vergrößern");
    griff.setAttribute("aria-expanded", String(voll));
  };

  /** Höhen beider Stufen. Danach liegt das Blatt in der Voll-Lage (class zieht + voll): „halb“ ist dann ein Versatz D nach
   *  unten, „zu“ ein Versatz C. So bleibt beim Ziehen alles `transform`. */
  const messe = () => {
    const warVoll = blatt.classList.contains("voll");
    blatt.classList.add("zieht");
    blatt.classList.remove("voll");
    const halb = blatt.offsetHeight;
    blatt.classList.add("voll");
    const voll = blatt.offsetHeight;
    const oben = blatt.getBoundingClientRect().top;
    return { D: Math.max(0, voll - halb), C: fenster.innerHeight - oben + 8, y0: warVoll ? 0 : Math.max(0, voll - halb) };
  };
  const setze = (y, D) => {
    blatt.style.transform = `translateY(${y}px)`;
    const klemm = Math.min(Math.max(y, 0), D);
    blatt.style.clipPath = klemm > 0 ? `inset(0 0 ${klemm}px 0 round 26px)` : "";
    blatt.style.setProperty("--zug-unten", `${klemm}px`); // so viel ist unten abgeschnitten: die klebende Knopfreihe bleibt am sichtbaren Rand
  };
  const aufraeumen = () => {
    blatt.style.transform = "";
    blatt.style.clipPath = "";
    blatt.style.removeProperty("--zug-unten");
    blatt.classList.remove("zieht");
    beschrifte();
  };
  /** Gummiband: über „voll“ bremst `zug^0,6`; kurz unter „halb“ (bis zur Schließ-Schwelle) `zug^0,8`, danach folgt es 1:1. */
  const band = (roh, D) => {
    if (roh < 0) return -Math.pow(-roh, 0.6);
    if (roh <= D) return roh;
    const zug = roh - D;
    return D + (zug <= SCHLIESS_ZUG ? Math.pow(zug, 0.8) : Math.pow(SCHLIESS_ZUG, 0.8) + zug - SCHLIESS_ZUG);
  };

  const rastEin = (m, von, ziel) => {
    // ziel: "voll" | "halb" | "zu"
    const nach = ziel === "voll" ? 0 : ziel === "halb" ? m.D : m.C;
    const fertig = () => {
      lauf = null;
      if (ziel === "halb") {
        blatt.classList.remove("voll");
        void blatt.offsetHeight; // Höhe ohne Übergang setzen, erst danach `zieht` lösen
      }
      if (ziel === "zu") schliessen();
      aufraeumen();
    };
    if (ohneBewegung() || von === nach) return fertig();
    const bild = (y) => ({ transform: `translateY(${y}px)`, clipPath: Math.min(Math.max(y, 0), m.D) > 0 ? `inset(0 0 ${Math.min(Math.max(y, 0), m.D)}px 0 round 26px)` : "inset(0 0 0px 0 round 26px)" });
    const weg = [bild(von), bild(nach)];
    const kurve = fenster.getComputedStyle(dokument.documentElement).getPropertyValue("--feder-ruhig").trim();
    const optionen = ziel === "zu" ? { duration: 260, easing: "ease-in" } : { duration: DAUER, easing: kurve || "ease-out" };
    try {
      lauf = blatt.animate(weg, optionen);
    } catch {
      lauf = blatt.animate(weg, { ...optionen, easing: "cubic-bezier(.3, 1.25, .5, 1)" }); // ohne linear()
    }
    setze(nach, m.D); // Endstand, falls die Animation vor dem Ende abgebrochen wird
    lauf.onfinish = fertig;
    lauf.oncancel = () => (lauf = null);
    lauf.geht = ziel === "zu";
  };

  const beginne = (clientY) => {
    const m = messe();
    zug = { m, y0: m.y0, startY: clientY, y: m.y0, roh: m.y0, proben: [{ roh: m.y0, t: performance.now() }] };
    setze(m.y0, m.D);
    blatt.classList.add("zieht");
  };
  const bewege = (clientY) => {
    zug.roh = zug.y0 + (clientY - zug.startY);
    zug.y = band(zug.roh, zug.m.D);
    setze(zug.y, zug.m.D);
    const jetzt = performance.now();
    zug.proben.push({ roh: zug.roh, t: jetzt });
    while (zug.proben.length > 2 && jetzt - zug.proben[0].t > 100) zug.proben.shift();
  };
  const beende = () => {
    const { m, proben, roh, y } = zug;
    zug = null;
    const erste = proben[0];
    const letzte = proben[proben.length - 1];
    const dt = Math.max(letzte.t - erste.t, 1) / 1000;
    const v = performance.now() - letzte.t > 80 ? 0 : (letzte.roh - erste.roh) / dt; // px/s; wer stehen bleibt, hat keinen Schwung
    const projektion = roh + v * VORAUS;
    let ziel;
    if (projektion > m.D + SCHLIESS_ZUG) ziel = "zu";
    else ziel = projektion < m.D / 2 ? "voll" : "halb";
    rastEin(m, y, ziel);
  };

  /** Tipp auf den Griff: die nächste Stufe. */
  const wechsle = () => {
    const m = messe();
    const warVoll = m.y0 === 0;
    setze(m.y0, m.D);
    rastEin(m, m.y0, warVoll ? "halb" : "voll");
  };

  const imGriff = (ziel, y) => ziel?.closest?.(".griff") || y - blatt.getBoundingClientRect().top <= GRIFF_ZONE;
  const darfZiehen = (dy) => anlauf.griff || (dy > 0 && blatt.scrollTop <= 0 && !(blatt.querySelector(".quiz-rolle, .karteikarte-hinten")?.scrollTop > 0));
  const pruefeZug = (y) => {
    // Nach dem Antippen: wird daraus ein Zug? Einmal abgelehnt, bleibt es ein Scrollen bis zum Loslassen.
    const dy = y - anlauf.y;
    if (Math.abs(dy) < SCHWELLE) return false;
    if (!darfZiehen(dy)) {
      anlauf.abgelehnt = true;
      return false;
    }
    beginne(y);
    return true;
  };

  // Maus und Stift (Pointer Events); Finger über Touch Events, weil nur dort das Scrollen im Inhalt zu übernehmen geht.
  blatt.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.button !== 0 || !schmal() || lauf) return;
    anlauf = { y: e.clientY, griff: !!imGriff(e.target, e.clientY), abgelehnt: false };
  });
  blatt.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || !anlauf) return;
    if (!zug) {
      if (anlauf.abgelehnt || !pruefeZug(e.clientY)) return;
      try {
        blatt.setPointerCapture(e.pointerId);
      } catch {}
    }
    bewege(e.clientY);
  });
  const pointerEnde = (e) => {
    if (e.pointerType === "touch") return;
    const hatteZug = !!zug;
    anlauf = null;
    if (hatteZug) beende();
  };
  blatt.addEventListener("pointerup", pointerEnde);
  blatt.addEventListener("pointercancel", pointerEnde);

  blatt.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1 || !schmal() || lauf) return void (anlauf = null);
    const t = e.touches[0];
    anlauf = { y: t.clientY, griff: !!imGriff(e.target, t.clientY), abgelehnt: false };
  }, { passive: true });
  blatt.addEventListener("touchmove", (e) => {
    if (!anlauf || e.touches.length !== 1) return;
    const y = e.touches[0].clientY;
    if (!zug && (anlauf.abgelehnt || !pruefeZug(y))) return;
    if (e.cancelable) e.preventDefault();
    bewege(y);
  }, { passive: false });
  const touchEnde = () => {
    const hatteZug = !!zug;
    anlauf = null;
    if (hatteZug) beende();
  };
  blatt.addEventListener("touchend", touchEnde);
  blatt.addEventListener("touchcancel", touchEnde);

  return {
    /** Griffknopf (neu) einsetzen; nach jedem Neuzeichnen der Karte aufrufen. */
    neuerGriff() {
      // Die alte Karte gleitet gerade hinaus, da kommt schon die nächste: Sie bleibt, statt am Ende mit zu verschwinden.
      if (lauf?.geht) {
        lauf.onfinish = null;
        lauf.cancel();
        lauf = null;
        blatt.classList.remove("voll");
        aufraeumen();
      }
      griff = dokument.createElement("button");
      griff.type = "button";
      griff.className = "griff";
      griff.addEventListener("click", () => {
        if (schmal() && !lauf && !zug) wechsle();
      });
      blatt.prepend(griff);
      beschrifte();
    },
  };
}

/** Bildschirmtastatur (nur Touchgeräte, solange ein Textfeld den Fokus hat und die sichtbare Höhe um mehr als 120 px
 *  unter die größte bekannte schrumpft): setzt die Klasse `tastatur` am body und die Variablen `--kb` (Abstand der
 *  Tastatur zum unteren Rand des Layout-Fensters), `--vv-h` (sichtbare Höhe), `--vv-oben` (Verschiebung der Sicht, iOS)
 *  und `--voll-h` (volle Höhe). Das Blatt sitzt dann über der Tastatur, statt dahinter. */
function beobachteTastatur(dokument) {
  const fenster = dokument.defaultView;
  const vv = fenster?.visualViewport;
  if (!vv) return;
  const wurzel = dokument.documentElement;
  const beruehrung = fenster.matchMedia?.("(pointer: coarse)");
  const istFeld = () => Boolean(dokument.activeElement?.matches?.("input:not([type=checkbox]):not([type=range]), textarea"));
  // `voll`: Höhe des Fensters ohne Tastatur. Sie wird gemerkt, solange kein Textfeld den Fokus hat und im Augenblick, in
  // dem ein Feld ihn bekommt (die Tastatur fährt erst danach hoch); danach gilt sie, bis das Feld den Fokus verliert.
  let voll = Math.max(fenster.innerHeight, vv.height);
  let warFeld = false;
  let breite = fenster.innerWidth;
  const pruefe = () => {
    const feld = istFeld();
    if (fenster.innerWidth !== breite) {
      // Gedreht: die Höhe von vorher gilt nicht mehr.
      breite = fenster.innerWidth;
      voll = Math.max(fenster.innerHeight, vv.height);
    } else if (!feld) {
      voll = Math.max(fenster.innerHeight, vv.height);
    }
    warFeld = feld;
    const offen = Boolean(beruehrung?.matches && feld && voll - vv.height > 120);
    const stil = wurzel.style;
    stil.setProperty("--kb", `${offen ? Math.max(0, Math.round(fenster.innerHeight - vv.height - vv.offsetTop)) : 0}px`);
    stil.setProperty("--vv-h", `${Math.round(vv.height)}px`);
    stil.setProperty("--vv-oben", `${offen ? Math.round(vv.offsetTop) : 0}px`);
    stil.setProperty("--voll-h", `${Math.round(voll)}px`);
    dokument.body.classList.toggle("tastatur", offen);
  };
  vv.addEventListener("resize", pruefe);
  vv.addEventListener("scroll", pruefe);
  fenster.addEventListener("resize", pruefe);
  dokument.addEventListener("focusin", () => {
    if (!warFeld) voll = Math.max(fenster.innerHeight, vv.height);
    pruefe();
  });
  dokument.addEventListener("focusout", () => setTimeout(pruefe, 0));
  pruefe();
}

const RUECKGAENGIG_MS = 10_000;

export function baueOberflaeche(dokument, { rueckweg } = {}) {
  const element = (id) => dokument.getElementById(id);
  const lage = element("lage");
  const fehler = element("fehler");
  const hinweis = element("hinweis");
  const karte = element("karte");
  const ebenen = element("ebenen");
  const quellen = element("quellen");
  const isoliertLeiste = element("isoliert");
  const zurueckChip = element("zurueck-chip");
  let zurueck = () => {};
  let gescheitert = false;
  let schliesseKarte = () => {};
  let kartenName = null; // welche Struktur die Karte gerade zeigt
  let allesZeigen = () => {};
  let rueckTimer = null;
  let rueckaktion = null;

  lage.textContent = ladeText(0, 0);
  element("neu-laden").addEventListener("click", () => dokument.defaultView.location.reload());
  element("suchform").addEventListener("submit", (ereignis) => ereignis.preventDefault());
  const suchfeld = baueSuchfeld(dokument, element("suche"), element("vorschlaege"));
  baueSuchKnopf(dokument, { feld: element("suche"), form: element("suchform"), knopf: element("suche-knopf"), zu: element("suche-zu"), suchfeld, rueckweg });

  // Escape wirkt wie die Zurück-Geste: es schließt die oberste offene Ebene (Karte, Blatt, Lähmungsbild); ohne Ebene
  // beendet es die Isolierung. Außer ein anderes Element hat die Taste schon verbraucht (Vorschlagsliste, Dialog).
  dokument.addEventListener("keydown", (ereignis) => {
    if (ereignis.key !== "Escape" || ereignis.defaultPrevented || dokument.querySelector("dialog[open]")) return;
    if (rueckweg?.schliesseOberste()) return void ereignis.preventDefault();
    if (!karte.hidden) schliesseKarte();
    else if (!isoliertLeiste.hidden) allesZeigen();
  });
  // Die Zurück-Geste schließt Dialoge und das Heute-Blatt (sie melden sich selbst beim Stapel, solange sie offen sind).
  for (const name of ["quellen", "einstellungen", "willkommen", "fokus-dialog"]) rueckweg?.beobachteDialog(element(name));
  rueckweg?.beobachteAufklapper(element("heute-chip"), "heute", () => element("heute-zu").click());
  // Die Vorschlagsliste bedient man per Pfeiltasten im Suchfeld (Combobox), sie ist kein eigener Tab-Stopp.
  element("vorschlaege").tabIndex = -1;
  // Willkommen per Escape geschlossen und der Fokus hat kein Ziel: er geht ins Suchfeld (nicht am Handy: dort käme die Tastatur).
  {
    const willkommen = element("willkommen");
    let perEscape = false;
    willkommen.addEventListener("keydown", (ereignis) => ereignis.key === "Escape" && (perEscape = true));
    willkommen.addEventListener("close", () => {
      const tastatur = perEscape;
      perEscape = false;
      const ohneZiel = !dokument.activeElement || dokument.activeElement === dokument.body;
      if (tastatur && ohneZiel) element("suche").focus({ preventScroll: true });
    });
  }
  element("alles-zeigen").addEventListener("click", () => allesZeigen());
  zurueckChip.addEventListener("click", () => zurueck());

  const dock = erstelleDock(dokument);

  let ebenenBlatt = null;
  const blatt = bindeBlatt(karte, () => schliesseKarte());
  beobachteTastatur(dokument);
  baueAnzeigePruefung(dokument);

  element("rueckgaengig-knopf").addEventListener("click", () => {
    const aktion = rueckaktion;
    clearTimeout(rueckTimer);
    rueckaktion = null;
    element("rueckgaengig").hidden = true;
    aktion?.();
  });
  element("quellen-knopf").addEventListener("click", () => quellen.showModal());
  element("quellen-zu").addEventListener("click", () => quellen.close());
  // Ein Klick neben den Dialog (auf den abgedunkelten Grund) schließt ihn.
  quellen.addEventListener("click", (ereignis) => ereignis.target === quellen && quellen.close());

  return {
    ansicht: element("ansicht"),
    /** finde(text) → Treffer[], waehle(id) nach der Auswahl eines Vorschlags. */
    verbindeSuche: suchfeld.verbinde,
    zeigeFortschritt(geladen, gesamt) {
      if (!gescheitert) lage.textContent = ladeText(geladen, gesamt);
    },
    zeigeFehler(grund) {
      if (gescheitert) return;
      gescheitert = true;
      lage.hidden = true;
      ebenen.hidden = true;
      if (grund?.name === "KeinWebGL") {
        // Kein Fehler der App: Neu laden hilft nicht.
        console.warn("3D-Ansicht nicht verfügbar:", grund.message);
        element("fehler-text").textContent = "Dieses Gerät kann die 3D-Ansicht nicht anzeigen.";
        element("neu-laden").hidden = true;
      } else {
        console.error("3D-Ansicht nicht verfügbar:", grund);
        // Ohne Netz ist der Grund ein anderer als bei einer kaputten Datei: das sagt der Text, „Neu laden“ bleibt.
        if (dokument.defaultView?.navigator?.onLine === false) {
          element("fehler-text").textContent = "Keine Verbindung: Das Modell konnte nicht geladen werden.";
        }
      }
      // Suche, Karten und Quiz laufen auch ohne Modell: das sagt jede Fehlermeldung der 3D-Ansicht dazu.
      element("fehler-zusatz").hidden = false;
      fehler.hidden = false;
    },
    modellFertig() {
      lage.hidden = true;
      ebenen.hidden = false;
    },
    /** Karte zeigen (modell null → verbergen); beiSchliessen gilt auch für Escape. Rückrufe wie zeigeKarte in karte.js. */
    zeigeKarte(modell, rueckrufe) {
      schliesseKarte = rueckrufe.beiSchliessen;
      delete karte.dataset.tast;
      // Eine andere Struktur beginnt oben mit ihrem Namen; dieselbe, nur neu gezeichnet, bleibt an ihrer Stelle.
      const name = modell ? `${modell.titel}|${modell.untertitel ?? ""}` : null;
      const stelle = name && name === kartenName ? karte.scrollTop : 0;
      kartenName = name;
      zeigeKarte(karte, modell, rueckrufe);
      if (modell) rueckweg?.halte("karte", () => schliesseKarte());
      else rueckweg?.loese("karte");
      // Nervenebene: die Karte nennt ZNS oder PNS (Gehirn, Rückenmark → ZNS; Wurzeln, Ganglien, Cauda equina → PNS)
      karte.dataset.typ = modell?.teil ? "nerv" : modell?.typ ?? "";
      karte.dataset.art = modell?.teil || modell?.artwort || (ART_DES_TYPS[modell?.typ] ?? "");
      if (!modell) karte.classList.remove("voll");
      else blatt.neuerGriff();
      karte.scrollTop = stelle;
    },
    /** schalter(an) für den Schalter „Quiz“; er bleibt gesperrt bis `gibQuizFrei()`. starte() und beende() gehören
     *  den Knöpfen der Quiz-Leiste. */
    verbindeQuiz({ schalter, starte, beende }) {
      const knopf = element("quiz-an");
      knopf.addEventListener("change", () => schalter(knopf.checked));
      element("quiz-start").addEventListener("click", () => starte?.());
      element("quiz-ende").addEventListener("click", () => beende?.());
    },
    /** „Fokus wählen“ in der Quiz-Leiste: Dialog mit Suche über Knochen und Gelenke. treffer(text) → [{ id, art, latein,
     *  deutsch, geschafft, gesamt }], waehle(id) startet den Fokus. Alles nur per textContent. */
    verbindeFokus({ treffer, waehle }) {
      const dialog = element("fokus-dialog");
      const feld = element("fokus-suche");
      const liste = element("fokus-liste");
      const zeichne = () => {
        liste.replaceChildren();
        const gefunden = treffer?.(feld.value) ?? [];
        if (!gefunden.length) {
          const leer = dokument.createElement("li");
          leer.className = "leise";
          leer.textContent = "Nichts gefunden.";
          liste.append(leer);
          return;
        }
        for (const e of gefunden) {
          const li = dokument.createElement("li");
          const knopf = dokument.createElement("button");
          knopf.type = "button";
          knopf.className = "fokus-eintrag";
          knopf.dataset.id = e.id;
          knopf.dataset.art = e.art;
          const name = dokument.createElement("strong");
          name.lang = "la";
          name.textContent = e.latein;
          const art = dokument.createElement("span");
          art.className = "art";
          art.textContent = [e.art === "gelenk" ? "Gelenk" : "Knochen", e.deutsch].filter(Boolean).join(", ");
          const stand = dokument.createElement("span");
          stand.className = "stand";
          stand.textContent = `${e.geschafft} von ${e.gesamt}`;
          knopf.append(name, art, stand);
          knopf.addEventListener("click", () => {
            dialog.close();
            waehle?.(e.id);
          });
          li.append(knopf);
          liste.append(li);
        }
      };
      element("quiz-fokus").addEventListener("click", () => {
        feld.value = "";
        zeichne();
        dialog.showModal();
      });
      feld.addEventListener("input", zeichne);
      element("fokus-zu").addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (ereignis) => ereignis.target === dialog && dialog.close());
    },
    /** Einstellungen-Blatt (Zahnrad im Info-Dialog): „Fortschritt zurücksetzen“ in zwei Schritten (erst die Folge
     *  lesen, dann „Ja, alles löschen“), danach 10 s „Rückgängig“. anzahl() = Zahl der Strukturen im Vorrat,
     *  zuruecksetzen() löscht und gibt die Momentaufnahme zurück, stelleWiederHer(momentaufnahme) macht es rückgängig. */
    verbindeEinstellungen({ anzahl, zuruecksetzen, stelleWiederHer, dauer = RUECKGAENGIG_MS }) {
      const dialog = element("einstellungen");
      const frage = element("zuruecksetzen-frage");
      const start = element("zuruecksetzen-start");
      const zeigeFrage = (an) => {
        frage.hidden = !an;
        start.hidden = an;
        if (an) {
          element("zuruecksetzen-folge").textContent = `Alle ${anzahl?.() ?? 0} Strukturen und Wiederholungen werden gelöscht.`;
          element("zuruecksetzen-nein").focus();
        }
      };
      element("einstellungen-knopf").addEventListener("click", () => {
        quellen.close();
        zeigeFrage(false);
        dialog.showModal();
      });
      element("einstellungen-zu").addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (ereignis) => ereignis.target === dialog && dialog.close());
      dialog.addEventListener("close", () => zeigeFrage(false));
      start.addEventListener("click", () => zeigeFrage(true));
      element("zuruecksetzen-nein").addEventListener("click", () => {
        zeigeFrage(false);
        start.focus();
      });
      element("zuruecksetzen-ja").addEventListener("click", async () => {
        const knopf = element("zuruecksetzen-ja");
        knopf.disabled = true;
        try {
          const vorher = await zuruecksetzen?.();
          dialog.close();
          this.zeigeRueckgaengig("Fortschritt gelöscht.", async () => {
            await stelleWiederHer?.(vorher);
            this.zeigeHinweis("Fortschritt wiederhergestellt.");
            setTimeout(() => this.verbirgHinweis("Fortschritt wiederhergestellt."), 4000);
          }, dauer);
        } finally {
          knopf.disabled = false;
        }
      });
    },
    /** Hinweis mit „Rückgängig“ für `dauer` ms (eine Leiste zeigt, wie viel Zeit bleibt); ein neuer ersetzt den alten. */
    zeigeRueckgaengig(text, beiRueckgaengig, dauer = RUECKGAENGIG_MS) {
      const box = element("rueckgaengig");
      clearTimeout(rueckTimer);
      element("rueckgaengig-text").textContent = text;
      box.style.setProperty("--dauer", `${dauer}ms`);
      box.hidden = false;
      box.classList.remove("laeuft");
      void box.offsetWidth; // Leiste von vorn starten
      box.classList.add("laeuft");
      rueckaktion = beiRueckgaengig;
      rueckTimer = setTimeout(() => {
        box.hidden = true;
        rueckaktion = null;
      }, dauer);
    },
    /** Schalter „Quiz“ bedienbar machen (Inhalte und 3D-Ansicht sind da). */
    gibQuizFrei() {
      element("quiz-an").disabled = false;
    },
    /** Quiz an: Suche (geleert, ohne Vorschläge) weicht der Quiz-Leiste; aus: umgekehrt. */
    setzeQuiz(an) {
      element("quiz-an").checked = an;
      element("suchform").hidden = an;
      element("suche-knopf").hidden = an;
      element("quizleiste").hidden = !an;
      suchfeld.leere();
    },
    /** Quiz über den Schalter ausschalten: derselbe Weg wie von Hand. */
    quizAus() {
      const schalter = element("quiz-an");
      if (!schalter.checked) return;
      schalter.checked = false;
      schalter.dispatchEvent(new dokument.defaultView.Event("change", { bubbles: true }));
    },
    /** Quiz-Leiste: Stand-Zeile, „Abfrage starten“ (nur ohne laufende Runde), „Abfrage beenden“ (nur in der Runde)
     *  und der Hinweis (leer = verborgen); `faellig` > 0 zeigt die Pille „Heute fällig: N“; `laedt` zeigt am Startknopf den Ladering. Alles nur per textContent. */
    zeigeQuizStand({ text, zahl = "", bereich = "", anteil, runde = false, hinweis = "", faellig = 0, laedt = false, fokus = false }) {
      // Eine Aussage je Zeile: Fokus (`bereich`), Anweisung oder Stand der Runde (`text`), darunter `zahl`; der Text bleibt
      // als Ganzes lesbar („Fokus: Femur · Frage 1 von 10 · 0 von 68 geschafft“).
      const stand = element("quiz-stand");
      const teile = [["quiz-bereich", bereich], ["quiz-anweisung", text], ["quiz-zahl", zahl]].filter(([, t]) => t);
      stand.replaceChildren(
        ...teile.flatMap(([klasse, inhalt], i) => {
          const teil = dokument.createElement("span");
          teil.className = klasse;
          teil.textContent = inhalt;
          if (!i) return [teil];
          const trenner = dokument.createElement("span");
          trenner.className = "nur-vorlesen";
          trenner.textContent = " · ";
          return [trenner, teil];
        }),
      );
      // Balken: in der Runde `anteil` (0…1, läuft nie zurück), sonst „x von y geschafft“ aus `zahl`
      const [, geschafft, gesamt] = zahl.match(/(\d+) von (\d+)/) ?? [];
      const voll = anteil ?? (gesamt ? Number(geschafft) / Number(gesamt) : null);
      const balken = element("quiz-balken");
      balken.hidden = voll === null;
      if (voll !== null) balken.style.setProperty("--anteil", String(Math.min(1, voll)));
      const pille = element("quiz-faellig");
      pille.hidden = !(faellig > 0);
      pille.textContent = `Heute fällig: ${faellig}`;
      const startKnopf = element("quiz-start");
      startKnopf.hidden = runde;
      // Wartet der Start auf den Speicher: Knopf mit Ring statt Text, nicht doppelt auslösbar
      startKnopf.disabled = laedt;
      startKnopf.classList.toggle("laedt", laedt);
      startKnopf.setAttribute("aria-busy", String(laedt));
      startKnopf.textContent = laedt ? "Lädt …" : "Abfrage starten";
      element("quiz-ende").hidden = !runde;
      element("quiz-ende").textContent = fokus ? "Fokus beenden" : "Abfrage beenden";
      element("quiz-fokus").hidden = runde;
      element("quiz-hinweis").textContent = hinweis;
      element("quiz-hinweis").hidden = !hinweis;
    },
    /** Frage und Wertung in der Karte. Escape ruft `beiSchliessen` der gezeigten Frage oder Wertung (ohne: nichts). */
    quizKarte: {
      zeigeFrage(frage, rueckrufe) {
        schliesseKarte = rueckrufe.beiSchliessen ?? (() => {});
        rueckweg?.loese("karte"); // eine Quiz-Karte ist keine Ebene der Zurück-Geste
        zeigeFrage(karte, frage, rueckrufe);
      },
      zeigeWertung(frage, wertungen, rueckrufe) {
        schliesseKarte = rueckrufe.beiSchliessen ?? (() => {});
        rueckweg?.loese("karte"); // eine Quiz-Karte ist keine Ebene der Zurück-Geste
        zeigeWertung(karte, frage, wertungen, rueckrufe);
      },
      /** Eigenes Quiz-Blatt (Antwortarten): `baue(karte)` füllt die Karte; Escape ruft `beiSchliessen`. */
      zeigeEigene(baue, beiSchliessen) {
        schliesseKarte = beiSchliessen ?? (() => {});
        baue(karte);
      },
      zeigeStapelEnde(ergebnis, rueckrufe) {
        schliesseKarte = () => {};
        rueckweg?.loese("karte"); // eine Quiz-Karte ist keine Ebene der Zurück-Geste
        zeigeStapelEnde(karte, ergebnis, rueckrufe);
      },
      verberge() {
        schliesseKarte = () => {};
        rueckweg?.loese("karte"); // eine Quiz-Karte ist keine Ebene der Zurück-Geste
        verbergeQuiz(karte);
      },
    },
    /** Bewegungs-Modus: eigenes Blatt in der Karte. `baue(karte)` füllt sie; die Zurück-Geste und Escape rufen `beiSchliessen`. */
    bewegungKarte: {
      zeige(baue, beiSchliessen) {
        schliesseKarte = beiSchliessen ?? (() => {});
        karte.hidden = false;
        karte.dataset.typ = "";
        karte.dataset.art = "";
        karte.dataset.bewegung = "ja";
        karte.classList.remove("voll");
        baue(karte);
        rueckweg?.halte("karte", () => schliesseKarte());
      },
      verberge() {
        schliesseKarte = () => {};
        delete karte.dataset.bewegung;
        karte.hidden = true;
        karte.replaceChildren();
        rueckweg?.loese("karte");
      },
    },
    /** Engstelle eines Nervs, solange sie gelesen wird, an der Stelle seiner Karte; `beiSchliessen` zeigt wieder die Karte des Nervs. */
    engstelleKarte: {
      zeige(baue, beiSchliessen) {
        schliesseKarte = beiSchliessen;
        karte.hidden = false;
        baue(karte);
        karte.scrollTop = 0;
        blatt.neuerGriff();
        rueckweg?.halte("karte", () => schliesseKarte());
      },
    },
    /** Tast-Übung: eigenes Blatt in der Karte, wie `bewegungKarte`. */
    tastKarte: {
      zeige(baue, beiSchliessen) {
        schliesseKarte = beiSchliessen ?? (() => {});
        karte.hidden = false;
        karte.dataset.typ = "";
        karte.dataset.art = "";
        karte.classList.remove("voll");
        baue(karte);
        rueckweg?.halte("karte", () => schliesseKarte());
      },
      verberge() {
        schliesseKarte = () => {};
        delete karte.dataset.tast;
        karte.hidden = true;
        karte.replaceChildren();
        rueckweg?.loese("karte");
      },
    },
    /** allesZeigen() für die Leiste „Isoliert“ und für Escape ohne offene Karte. */
    verbindeIsolieren({ allesZeigen: neu }) {
      allesZeigen = neu;
    },
    /** zurueck() für den Chip „‹ Name“. */
    verbindeZurueck({ zurueck: neu }) {
      zurueck = neu;
    },
    /** Chip mit dem lateinischen Namen der vorigen Struktur zeigen; null verbirgt ihn (mit Feder-Ausblenden). */
    zeigeZurueck(name) {
      const an = Boolean(name);
      if (an) element("zurueck-name").textContent = name;
      clearTimeout(zurueckChip.__aus);
      if (an) {
        if (zurueckChip.hidden) {
          zurueckChip.hidden = false;
          void zurueckChip.offsetWidth; // Ausgangszustand festhalten, damit der Übergang läuft
        }
        zurueckChip.classList.add("da");
      } else if (!zurueckChip.hidden) {
        zurueckChip.classList.remove("da");
        zurueckChip.__aus = setTimeout(() => (zurueckChip.hidden = true), 340);
      }
    },
    /** zurueck() holt die zuletzt weggenommene Struktur, alle() alle zurück (Knöpfe im Chip „N ausgeblendet“). */
    verbindeWeg({ zurueck: letzte, alle }) {
      element("weg-zurueck").addEventListener("click", () => letzte());
      element("weg-alle").addEventListener("click", () => alle());
    },
    /** Chip „N ausgeblendet“ mit der Anzahl der weggenommenen Strukturen; 0 verbirgt ihn (mit Feder-Ausblenden). */
    zeigeWeg(anzahl) {
      const chip = element("weg-chip");
      clearTimeout(chip.__aus);
      if (anzahl > 0) {
        element("weg-zahl").textContent = `${anzahl} ausgeblendet`;
        if (chip.hidden) {
          chip.hidden = false;
          void chip.offsetWidth; // Ausgangszustand festhalten, damit der Übergang läuft
        }
        chip.classList.add("da");
      } else if (!chip.hidden) {
        chip.classList.remove("da");
        chip.__aus = setTimeout(() => (chip.hidden = true), 340);
      }
    },
    /** Leiste „Isoliert“ zeigen oder verbergen; der Kartenknopf heißt dann „Alles zeigen“ bzw. „Isolieren“. */
    setzeIsoliert(an) {
      isoliertLeiste.hidden = !an;
      const knopf = karte.querySelector(".isolieren-knopf");
      if (knopf) (knopf.querySelector(".knopf-text") ?? knopf).textContent = an ? "Alles zeigen" : "Isolieren";
    },
    /** ebene(name, an: boolean) für die Schalter Knochen, Bänder, Nerven, Muskeln und Organe, durchsicht(anteil 0–0,8) für den Regler. */
    verbindeEbenen({ ebene }) {
      for (const name of EBENEN) {
        const schalter = element(`ebene-${name}`);
        schalter.addEventListener("change", () => ebene(name, schalter.checked));
      }
    },
    /** Ebenen-Blatt (langer Druck auf eine Ebene): durchsicht(name, anteil), nurDiese(name), isoliere(name) → Promise,
     *  allesZeigen(), stand(name) → { prozent, isoliert }. */
    verbindeEbenenBlatt(an) {
      ebenenBlatt = erstelleEbenenBlatt(dokument, { namen: EBENEN_NAMEN, rueckweg, an: { ...an, karteZu: () => !karte.hidden && schliesseKarte() } });
    },
    /** Blatt neu zeigen (Stand der Durchsicht oder Isolierung hat sich geändert). */
    aktualisiereEbenenBlatt() {
      ebenenBlatt?.aktualisiere();
    },
    /** Schalter einer Ebene setzen, ohne Rückruf; solange sie lädt, ist er gesperrt. */
    setzeEbene(name, an, { laedt = false } = {}) {
      const schalter = element(`ebene-${name}`);
      schalter.checked = an;
      schalter.disabled = laedt;
      dock.gleiche();
      meldeZubehoer(dokument);
    },
    /** Chip „<Region> ✕“ zeigen (Name) oder verbergen (null); ✕ ruft aus(). */
    verbindeRegionChip({ aus }) {
      element("region-aus").addEventListener("click", () => aus());
    },
    zeigeRegion(name) {
      element("region-chip").hidden = !name;
      element("region-name").textContent = name ?? "";
    },
    /** Quellen der Inhalte: [{titel, url}]; nur https-Adressen werden zu Links. */
    zeigeQuellen(eintraege) {
      element("quellen-liste").replaceChildren(
        ...eintraege.map(({ titel, url }) => {
          const li = dokument.createElement("li");
          const ziel = /^https:\/\//.test(url ?? "") ? dokument.createElement("a") : dokument.createElement("span");
          if (ziel.tagName === "A") ziel.href = url;
          ziel.textContent = titel;
          li.append(ziel);
          return li;
        }),
      );
    },
    zeigeHinweis(text) {
      hinweis.textContent = text;
      hinweis.hidden = false;
    },
    /** Blendet die Hinweiszeile aus, aber nur, wenn sie noch genau diesen Text zeigt (einen anderen Hinweis nicht wegnehmen). */
    verbirgHinweis(text) {
      if (hinweis.textContent === text) hinweis.hidden = true;
    },
  };
}

const LEER_TEXT = "Keine Struktur gefunden. Latein oder Deutsch, z. B. ‚Femur‘ oder ‚Oberschenkel‘.";

/** Suchfeld als Combobox: Vorschläge beim Tippen, Pfeiltasten auf und ab von Zeile zu Zeile, Enter wählt, Escape schließt.
 *  Paarige Strukturen stehen in einer Zeile: Enter oder ein Tipp nimmt die Vorgabe (rechts, bei „Femur links“ links), die
 *  Knöpfe R und L bzw. die Pfeile nach links und rechts die gewünschte Seite. */
function baueSuchfeld(dokument, feld, liste) {
  let finde = () => [];
  let beiWahl = () => {};
  let treffer = [];
  let aktiv = -1;
  let aktivSeite = null; // „rechts“/„links“, wenn in der aktiven Zeile ein Seitenknopf markiert ist
  let nachWahl = () => {};

  const schliesse = () => {
    treffer = [];
    aktiv = -1;
    aktivSeite = null;
    liste.hidden = true;
    liste.replaceChildren();
    feld.setAttribute("aria-expanded", "false");
    feld.removeAttribute("aria-activedescendant");
  };
  const markiere = () => {
    const kennung = aktiv < 0 ? "" : `vorschlag-${aktiv}${aktivSeite ? `-${aktivSeite}` : ""}`;
    let markiert = null;
    for (const option of liste.querySelectorAll("[role=option]")) {
      option.setAttribute("aria-selected", String(option.id === kennung));
      if (option.id === kennung) markiert = option;
    }
    if (!markiert) return feld.removeAttribute("aria-activedescendant");
    feld.setAttribute("aria-activedescendant", kennung);
    markiert.closest("li").scrollIntoView({ block: "nearest" });
  };
  const aktualisiere = () => {
    treffer = finde(feld.value);
    aktiv = -1;
    aktivSeite = null;
    if (!treffer.length) {
      schliesse();
      // Ab zwei Zeichen ohne Treffer sagt die Liste, was zu tun ist, statt leer zu bleiben.
      if (feld.value.trim().length >= 2) {
        const leer = dokument.createElement("li");
        leer.className = "leer";
        leer.setAttribute("role", "presentation");
        leer.textContent = LEER_TEXT;
        liste.replaceChildren(leer);
        liste.hidden = false;
      }
      return;
    }
    // Treffer mit `gruppe` (etwa „Gemerkt“ in der leeren Suche) stehen unter einer Überschrift.
    const knoten = [];
    treffer.forEach((eintrag, i) => {
      if (eintrag.gruppe && eintrag.gruppe !== treffer[i - 1]?.gruppe) {
        const kopf = dokument.createElement("li");
        kopf.className = "gruppe";
        kopf.setAttribute("role", "presentation");
        kopf.textContent = eintrag.gruppe;
        knoten.push(kopf);
      }
      knoten.push(vorschlag(dokument, eintrag, i));
    });
    liste.replaceChildren(...knoten);
    liste.hidden = false;
    liste.scrollTop = 0; // eine neue Eingabe beginnt oben, auch wenn die lange Liste davor gerollt war
    feld.setAttribute("aria-expanded", "true");
    markiere();
  };
  const waehle = (i, seite) => {
    const eintrag = treffer[i];
    if (!eintrag) return;
    feld.value = eintrag.tour ? "" : eintrag.latein; // eine Tour ist keine Struktur: das Feld bleibt leer
    schliesse();
    // Auf Touch-Geräten die Tastatur schließen, damit Modell und Karte zu sehen sind.
    if (dokument.defaultView.matchMedia("(pointer: coarse)").matches) feld.blur();
    nachWahl(); // vor der Wahl: die Suche gibt ihren Verlaufseintrag ab, bevor die Karte einen neuen braucht
    beiWahl(eintrag.seiten?.[seite] ?? eintrag.id);
  };

  // Escape leert ein Suchfeld von selbst (type=search) und löst dabei „input“ aus: das soll die Liste der leeren Suche
  // (Gemerkt, Touren) nicht gleich wieder öffnen, sonst brauchte das nächste Escape nur, sie zu schließen.
  let escapeLeert = false;
  feld.addEventListener("input", () => (escapeLeert && feld.value === "" ? schliesse() : aktualisiere()));
  // Fokus ohne Text: die gemerkten Strukturen anbieten.
  feld.addEventListener("focus", () => feld.value === "" && aktualisiere());
  feld.addEventListener("keydown", (ereignis) => {
    if (ereignis.key === "Escape") {
      escapeLeert = true;
      setTimeout(() => (escapeLeert = false), 0);
    }
    if (ereignis.key === "ArrowDown" || ereignis.key === "ArrowUp") {
      if (liste.hidden) aktualisiere();
      if (!treffer.length) return;
      ereignis.preventDefault();
      const schritt = ereignis.key === "ArrowDown" ? 1 : -1;
      aktiv = aktiv < 0 && schritt < 0 ? treffer.length - 1 : (aktiv + schritt + treffer.length) % treffer.length;
      aktivSeite = null;
      markiere();
    } else if ((ereignis.key === "ArrowLeft" || ereignis.key === "ArrowRight") && treffer[aktiv]?.seiten && !ereignis.shiftKey && !ereignis.altKey && !ereignis.ctrlKey && !ereignis.metaKey) {
      ereignis.preventDefault(); // nur in einer markierten Zeile; sonst bewegen die Pfeile die Schreibmarke
      aktivSeite = ereignis.key === "ArrowRight" ? "links" : "rechts"; // so stehen die Knöpfe: R, dann L
      markiere();
    } else if (ereignis.key === "Enter") {
      if (liste.hidden || !treffer.length) return;
      ereignis.preventDefault();
      waehle(Math.max(aktiv, 0), aktivSeite);
    } else if (ereignis.key === "Escape" && !liste.hidden) {
      ereignis.preventDefault();
      schliesse();
    }
  });
  feld.addEventListener("blur", () => setTimeout(() => dokument.activeElement !== feld && schliesse(), 0));
  // Ein Klick in die Liste nimmt dem Feld nicht den Fokus; der Klick wählt.
  liste.addEventListener("mousedown", (ereignis) => ereignis.preventDefault());
  liste.addEventListener("click", (ereignis) => {
    const zeile = ereignis.target.closest("[data-index]");
    if (zeile) waehle(Number(zeile.dataset.index), ereignis.target.closest("[data-seite]")?.dataset.seite);
  });

  return {
    /** Rückruf, nachdem ein Vorschlag gewählt wurde (Handy: Suchfeld klappt zu). */
    nachWahl(fn) {
      nachWahl = fn;
    },
    /** Feld leeren und Vorschläge schließen. */
    leere() {
      feld.value = "";
      schliesse();
    },
    verbinde({ finde: neueSuche, waehle: neueWahl }) {
      finde = neueSuche;
      beiWahl = neueWahl;
      if (dokument.activeElement === feld && feld.value) aktualisiere();
    },
  };
}

const GEFAESSART = { arterie: "Arterie", vene: "Vene" };
const ZUSATZART = { ...GEFAESSART, faszie: "Faszie", weiblich: "weiblich", lymphknoten: "Lymphknoten" };

/** Ein Vorschlag: Ebenen-Symbol, Latein fett, darunter Deutsch klein. Paarige Strukturen sind eine Gruppe aus drei Optionen:
 *  dem Namen (wählt die Vorgabe) und den Knöpfen R und L. In einer Listbox sind nur Optionen erlaubt, keine <button>. */
function vorschlag(dokument, eintrag, i) {
  const { seiten } = eintrag;
  const macheOption = (tag, kennung, klasse) => {
    const knoten = dokument.createElement(tag);
    knoten.id = kennung;
    knoten.className = klasse;
    knoten.setAttribute("role", "option");
    knoten.setAttribute("aria-selected", "false");
    if (eintrag.ausserhalb) knoten.classList.add("ausserhalb");
    return knoten;
  };
  const option = macheOption(seiten ? "div" : "li", `vorschlag-${i}`, "haupt");
  const latein = dokument.createElement("strong");
  latein.lang = eintrag.tour ? "de" : "la";
  latein.textContent = eintrag.latein;
  const art = /^(Aa?|Vv?)\. |^(Fascia|Septum|Nodi) /.test(eintrag.latein) ? "" : ZUSATZART[eintrag.typ]; // Gefäße und Faszien: die Art steht als Wort dabei, wenn der Name sie nicht nennt
  option.append(eintrag.tour ? wegpunktSymbol(dokument) : ebenenSymbol(dokument, GEFAESSART[eintrag.typ] ? eintrag.typ : eintrag.ebene), latein);
  const zeile = (text, klasse = "") => {
    const knoten = dokument.createElement("span");
    knoten.className = klasse;
    knoten.textContent = text;
    option.append(knoten);
  };
  // Mit Knöpfen steht die Seite nicht im Text; der Bildschirmleser hört, welche ein Tipp auf den Namen nimmt.
  const unten = [art, [eintrag.deutsch, !seiten && eintrag.seite].filter(Boolean).join(", ")].filter(Boolean).join(", ");
  if (unten) zeile(unten);
  if (seiten) zeile(eintrag.seite, "nur-vorlesen");
  // Führt ein Alltagsbegriff her („Tennisarm“), steht er dabei: Die Struktur heißt nicht so.
  if (eintrag.wegen) zeile(`Passt zu „${eintrag.wegen}“`, "grund");
  // Treffer außerhalb der gewählten Region: ausgegraut, ein Tipp wechselt zu „Alle“.
  if (eintrag.ausserhalb) zeile("andere Region, tippen wechselt zu Alle", "region-hinweis");
  if (!seiten) {
    option.dataset.index = String(i);
    return option;
  }
  const gruppe = dokument.createElement("li");
  gruppe.className = eintrag.ausserhalb ? "paar ausserhalb" : "paar";
  gruppe.dataset.index = String(i);
  gruppe.setAttribute("role", "group");
  gruppe.setAttribute("aria-label", eintrag.latein);
  gruppe.append(option);
  for (const [seite, zeichen] of [["rechts", "R"], ["links", "L"]]) {
    const knopf = macheOption("div", `vorschlag-${i}-${seite}`, seite === eintrag.seite ? "seite vorgabe" : "seite");
    knopf.dataset.seite = seite;
    knopf.setAttribute("aria-label", seite);
    knopf.title = seite;
    knopf.textContent = zeichen;
    gruppe.append(knopf);
  }
  return gruppe;
}

/** Symbol der Ebene: Knochen als Schaft mit Gelenkköpfen, Bänder als zwei parallele schräge Striche, Nerven als sich verzweigende Linie, Muskel als
 *  Bauch mit zwei Sehnen, Organe als gefüllte Bohne, Gefäße („arterie“, „vene“) als Tropfen, Faszien als Hülle um einen Muskel. Ohne bekannte Ebene bleibt das Symbol leer, die Spalte bleibt trotzdem stehen. */
export function ebenenSymbol(dokument, ebene) {
  const SVG = "http://www.w3.org/2000/svg";
  const symbol = dokument.createElementNS(SVG, "svg");
  symbol.setAttribute("class", "ebene");
  if (ebene) symbol.setAttribute("data-ebene", ebene);
  symbol.setAttribute("viewBox", "0 0 16 16");
  symbol.setAttribute("aria-hidden", "true");
  const form = (tag, attribute) => {
    const knoten = dokument.createElementNS(SVG, tag);
    for (const [name, wert] of Object.entries(attribute)) knoten.setAttribute(name, wert);
    symbol.append(knoten);
  };
  if (ebene === "knochen") {
    form("path", { d: "M4.5 4.5 11.5 11.5", stroke: "currentColor", "stroke-width": "2.6", "stroke-linecap": "round" });
    for (const [x, y] of [[3.4, 5.6], [5.6, 3.4], [10.4, 12.6], [12.6, 10.4]]) {
      form("circle", { cx: String(x), cy: String(y), r: "2.1", fill: "currentColor" });
    }
  } else if (ebene === "baender") {
    for (const d of ["M2.5 8.5 7.5 3.5", "M8.5 12.5 13.5 7.5"]) {
      form("path", { d, stroke: "currentColor", "stroke-width": "2.4", "stroke-linecap": "round" });
    }
  } else if (ebene === "nerven") {
    // eine Linie, die sich verzweigt
    for (const d of ["M3 13.5 8 8.5 8 2.5", "M8 8.5 13.5 11"]) {
      form("path", { d, stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" });
    }
  } else if (ebene === "muskeln") {
    form("path", { d: "M2.5 2.5 13.5 13.5", stroke: "currentColor", "stroke-width": "1.4", "stroke-linecap": "round" });
    form("path", { d: "M4.4 4.4Q12.6 3.4 11.6 11.6Q3.4 12.6 4.4 4.4Z", fill: "currentColor" });
  } else if (ebene === "organe") {
    // ein Organ als gefüllte Bohne mit Einkerbung
    form("path", { d: "M8 2.8C11.6 2.4 13.8 5 13.2 8.4C12.6 11.8 9.6 13.6 6.8 12.8C4 12 2.4 9 3.6 6.2C4.4 4.4 5.8 3.2 8 2.8Z", fill: "currentColor" });
  } else if (ebene === "faszien") {
    // Querschnitt: Hülle mit einem Septum
    form("circle", { cx: "8", cy: "8", r: "5.6", stroke: "currentColor", "stroke-width": "1.8", fill: "none" });
    form("path", { d: "M3 9.6 13.2 6.2", stroke: "currentColor", "stroke-width": "1.6" });
  } else if (ebene === "lymphknoten") {
    // drei Knoten an einer Bahn
    form("path", { d: "M3.6 12.4 8 7.6 12.6 3.6", stroke: "currentColor", "stroke-width": "1.4", fill: "none" });
    for (const [cx, cy] of [[3.8, 12.2], [8, 7.6], [12.4, 3.8]]) form("circle", { cx, cy, r: "2.3", fill: "currentColor" });
  } else if (GEFAESSART[ebene]) {
    form("path", { d: "M8 1.8C8 1.8 3.6 6.9 3.6 9.8a4.4 4.4 0 0 0 8.8 0C12.4 6.9 8 1.8 8 1.8Z", fill: "currentColor" });
  }
  return symbol;
}
