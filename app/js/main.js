// Einstieg: Oberfläche sofort, Inhalte und 3D-Ansicht parallel. Fällt die 3D-Ansicht aus, bleibt der Rest bedienbar.
import { DATEIEN_DER_EBENE, MODELLE } from "./modell.js";
import { eingebetteteDaten, eingebettetesModell, modellUrls } from "./eingebettet.js";
import { EBENEN_NAMEN, baueOberflaeche } from "./oberflaeche.js";
import { normalisiereOrgane, organGewebe } from "./organe.js";
import { baueIndex, passtGenau, sucheZeilen, verbinde } from "./suche.js";
import { baueKartentext, kartenTreffer, ordneTreffer, wegTreffer } from "./suchwege.js";
import { karteModell } from "./karte.js";
import { AUS, EIGENES_NETZ, sichtbarVon, nachAuswahl, organZum } from "./isolieren.js";
import { inRegion, gruppeVon, GRUPPEN } from "./region.js";
import { BEREICHE, baueBereiche, bereichVon, gruppeZu } from "./bereich.js";
import { erstelleQuiz } from "./quizsteuerung.js";
import { erstelleFortschritt } from "./fortschritt.js";
import { erstelleSicherung } from "./sicherungsblatt.js";
import { erstelleHeute } from "./heuteblatt.js";
import { erstelleLernfilter } from "./lernauswahl.js";
import { freierTeil, erstelleUeberblick } from "./ueberblick.js";
import { erstellePruefungsblatt } from "./pruefungsblatt.js";
import { erstelleFaelleblatt } from "./faelleblatt.js";
import { erstelleMeldungen } from "./meldungen.js";
import { erstelleOrientierung } from "./orientierung.js";
import { erstelleStartseite } from "./startseite.js";
import { verbindeInfo } from "./info.js";
import { erstelleStart } from "./start.js";
import { erstelleVerlauf } from "./verlauf.js";
import { erstelleMerken } from "./merken.js";
import { erstelleVerwechslungen } from "./verwechslungen.js";
import { erstelleVergleich } from "./vergleichblatt.js";
import { erstelleTouren, ladeTouren, tourIdAus, tourTreffer } from "./touren.js";
import { erstelleTastatur } from "./tastatur.js";
import { erstelleAnsaetze } from "./ansaetze.js";
import { erstelleAnsatzUebung } from "./ansatzuebung.js";
import { erstelleWerBinIch } from "./werbinichblatt.js";
import { erstellePuzzleblatt } from "./puzzleblatt.js";
import { erstelleZubehoer, meldeZubehoer } from "./zubehoer.js";
import { erstelleSeitenUebung } from "./seitenblatt.js";
import { erstelleKennmuskelUebung } from "./kennmuskelblatt.js";
import { erstelleKettenUebung } from "./ketteblatt.js";
import { erstelleWurzelUebung } from "./wurzelblatt.js";
import { erstelleHoerRunde } from "./hoerblatt.js";
import { ladeVerzeichnis } from "./stimme.js";
import { erstelleEngstellen, ladeEngstellen } from "./engstellen.js";
import { erstelleRueckwegStapel } from "./rueckweg-stapel.js";
import { ausspracheKnopf, erstelleAussprache } from "./aussprache.js";
import { direktlink, eigeneSeite, erstelleLinkEingang, teiler } from "./direktlink.js";
import { erstelleBewegung, ladeBewegungen } from "./bewegungsblatt.js";
import { PRAEFIX as BEWEGUNG_PRAEFIX, bewegungName, gelenkName } from "./bewegung.js";
import { erstelleTastModus } from "./tastmodus.js";
import { ladeTasten } from "./tasten.js";
import { erstelleFaszien, ladeFaszien } from "./faszien.js";
import { erstelleLymphknoten, ladeLymphknoten } from "./lymphknoten.js";
import { erstelleWeiblich, ladeWeiblich } from "./weiblich.js";
import { erstelleGefaesse, inGruppe, ladeGefaesse } from "./gefaesse.js";
import { KAPSELBAND, verwachsene, zeigeLegende } from "./kapselband.js";

// Zurück-Geste: schließt zuerst die oberste offene Ebene (Karte, Blatt, Dialog), erst ganz unten verlässt sie die App.
const rueckweg = erstelleRueckwegStapel({ fenster: window });
const ui = baueOberflaeche(document, { rueckweg });
const start = erstelleStart(document);
const fortschritt = erstelleFortschritt({ claude: window.claude, zeitlimit: window.__speicherZeitlimit }); // __speicherZeitlimit: nur für die E2E-Tests, sonst gilt die Vorgabe
const VERSION = document.querySelector('meta[name="version"]')?.content ?? "";
// Antwortet der Speicher nicht gleich, sagt ein Hinweis es; die App läuft solange mit dem lokalen Stand.
const LERNSTAND_LAEDT = "Lernstand wird geladen …";
fortschritt.beiLangsamerLadung((langsam) => (langsam ? ui.zeigeHinweis(LERNSTAND_LAEDT) : ui.verbirgHinweis(LERNSTAND_LAEDT)));
const meldungen = erstelleMeldungen({ claude: window.claude, version: VERSION });
const atlas = { viewer: null, daten: null, rueckweg };
const orientierung = erstelleOrientierung({ atlas });
atlas.orientierung = orientierung;
const linkEingang = erstelleLinkEingang({ fenster: window }); // …/#s=femur-r
atlas.kamPerLink = linkEingang.wartet(); // dann drängt sich beim ersten Besuch kein Willkommen vor die Karte
const linkSeite = eigeneSeite(window, { einzeldatei: Object.keys(modellUrls(document) ?? {}).length > 0 });
const aussprache = erstelleAussprache({ fenster: window });
verbindeInfo({ meldungen, version: VERSION });
erstelleSicherung({ fortschritt, claude: window.claude }); // Lernstand als Datei sichern und laden
// Abfragen an oder aus (atlas.setzeQuiz): Übungen und Blätter melden sich hier an, darum steht das vor ihnen.
const quizHoerer = [];
atlas.beiQuiz = (fn) => quizHoerer.push(fn);
erstelleTastatur({ atlas });
let gewaehlt = null;
let isolierung = AUS;
let suchindex = null;
let gemeinsam = null; // suchindex und Zusatzebenen zusammen, siehe findeAlles
let tippZiel = null;
let nachId = new Map();
// Rückweg nach Sprüngen aus einer Karte: nur ein Sprung aus der Karte hängt die Auswahl an, jede andere Wahl leert ihn.
const merken = erstelleMerken();
const verlauf = erstelleVerlauf();
const touren = erstelleTouren({ atlas, dokument: document, waehle: (id, wahl) => waehleUeberall(id, wahl) });
atlas.touren = touren;
const engstellen = erstelleEngstellen({ atlas, ui, dokument: document });
atlas.engstellen = engstellen;
const bewegung = erstelleBewegung({ atlas, ui, fortschritt });
atlas.bewegung = bewegung;
let ausKarte = false;
// Ebenen: Stand der Schalter, Durchsicht je Ebene, und das Laden der Ebenen außer den Knochen (einmal).
const anzeige = { knochen: true, baender: false, nerven: false, muskeln: false, organe: false };
const durchsicht = { knochen: 0, baender: 0, nerven: 0, muskeln: 0, organe: 0 };
const ebeneGeladen = {};

/** Struktur zu einer ID; ein Knochen im Modell, zu dem die Inhalte fehlen, ist trotzdem wählbar. */
atlas.struktur = (id) =>
  atlas.daten?.strukturen.find((struktur) => struktur.id === id) ??
  (atlas.viewer?.objekte.has(id) ? { id, typ: "knochen", latein: id, deutsch: "" } : null);

/** ID der gewählten Struktur (auch Gefäß, Lymphknoten, Faszie), sonst null. */
atlas.auswahl = () => atlas.gefaesse?.auswahl() ?? atlas.lymphknoten?.auswahl() ?? atlas.faszien?.auswahl() ?? atlas.weiblich?.auswahl() ?? gewaehlt;

/** Stand der Ebenen-Schalter (Kopie). */
atlas.ebenenAn = () => ({ ...anzeige });

/** Tipps im Modell gehen an `ziel(id)`; null stellt das Wählen mit Infokarte wieder her. */
atlas.setzeTippZiel = (ziel) => {
  tippZiel = ziel;
};
/** Der gerade gesetzte Tipp-Rückruf (damit „Zeigen“ ihn danach wiederherstellen kann). */
atlas.tippZiel = () => tippZiel;

/** Wählt eine Struktur (null hebt die Auswahl auf). Die Kamera fliegt hin, außer bei `fliegen: false` (Antippen).
 *  `karte: false` lässt die Spalte unberührt, `schild: false` zeigt kein Namensschild (für das Quiz);
 *  `zusatz` steht als Hinweis in der Karte. `quiz: true` erlaubt dem Quiz die Karte. `ohneGebiet: true` hebt bei einem
 *  Nerv sein Versorgungsgebiet nicht mit hervor (Quiz-Frage: es wäre die Antwort). `umfeld` (m): so viel Umkreis bleibt beim
 *  Flug mindestens im Bild. Gefäße, Lymphknoten und Faszien (siehe gefaesse.js) nur mit `fliegen` und `punkt`. */
atlas.waehle = (id, { fliegen = true, karte = true, schild = true, zusatz = "", quiz = false, ohneGebiet = false, glimm = false, mit = [], umfeld = 0, punkt = null } = {}) => {
  id = atlas.weiblich.fuerKoerper(id);
  const struktur = id ? atlas.struktur(id) : null;
  if (id && !struktur) {
    if (atlas.weiblich.struktur(id)) return atlas.weiblich.waehle(id, { fliegen, punkt });
    return ([atlas.faszien, atlas.lymphknoten].find((e) => e.struktur(id)) ?? atlas.gefaesse).waehle(id, { fliegen, punkt }); // false, wenn es auch das nicht gibt
  }
  atlas.weiblich.loese();
  atlas.gefaesse.loese();
  atlas.faszien.loese();
  atlas.lymphknoten.loese();
  ansaetze.beende({ karteZeigen: false });
  if (!ausKarte) verlauf.leere();
  // Eine weggenommene Struktur, die man gezielt wählt (Suche, Liste), kommt dabei zurück.
  if (struktur && atlas.viewer?.istWeg(struktur.id)) atlas.viewer.holeZurueck(struktur.id);
  gewaehlt = struktur?.id ?? null;
  zeigeZurueck();
  // Isoliert: Die Ansicht wechselt zu den Knochen der neuen Auswahl. Kennt das Modell keinen davon, bleibt sie stehen.
  const neu = nachAuswahl(isolierung, struktur);
  if (neu !== isolierung && atlas.viewer?.isoliere(neu.ids)) {
    isolierung = neu;
    // Ein Nerv isoliert mit seinen Muskeln: gehen sie erst jetzt an, nimmt die Ansicht sie beim Laden dazu.
    zeigeGebiet(struktur);
  }
  // Erst die Karte: auf dem Handy verkleinert sie das Modellfeld, und der Kameraflug soll das schon wissen.
  // Solange das Quiz an ist, öffnet nur das Quiz selbst (`quiz: true`) eine Infokarte: sie würde den Namen verraten.
  const kartePasst = karte && (!struktur || quiz || !atlas.quiz?.an());
  if (kartePasst) zeigeKarte(struktur, zusatz);
  const ansicht = ohneGebiet && struktur?.typ === "nerv" ? { ...struktur, gebiet: [], gebiet_schwach: [] } : struktur;
  atlas.viewer?.waehle(ansicht, { fliegen, schild, glimm, mit, umfeld });
  atlas.viewer?.zeigeMarker(marker(struktur));
  // Antippen: kein Zoom. Verschwände die Struktur unter der aufgehenden Karte, rückt die Kamera sie ins Freie.
  if (!fliegen && struktur && kartePasst) {
    const ziel = zielpunkt(struktur);
    if (ziel) atlas.viewer?.rueckeInsFreie(ziel);
  }
  if (!struktur) atlas.fokusRing(null);
  engstellen.zeige(atlas.quiz?.an() ? null : struktur); // Engstellen eines gewählten Nervs (Marker im 3D)
  // Ein Muskel, Band, Knorpel oder Nerv bei ausgeschalteter Ebene: Ebene an, dann Auswahl und Flug noch einmal, jetzt
  // mit seinem Netz.
  const ebene = struktur?.ebene;
  // (Ein Nerv ohne eigenes Netz, etwa ein Plexus, gilt als geladen, sobald die Ebene da ist.)
  const geladen = struktur?.typ === "nerv" ? atlas.viewer?.ebenen.has(ebene) : atlas.viewer?.objekte.has(struktur?.id);
  if (atlas.viewer && ebene && ebene !== "knochen" && (!anzeige[ebene] || !geladen)) {
    atlas.zeigeEbene(ebene, true).then((an) => {
      if (an && gewaehlt === struktur.id) atlas.viewer.waehle(ansicht, { fliegen, schild, glimm, mit, umfeld });
      if (gewaehlt === struktur.id && !ausblendbar(struktur)) document.querySelector("#karte .ausblenden-knopf")?.remove(); // hat doch kein Netz
    });
  }
  // Ein Nerv zeigt sein Versorgungsgebiet: Die Muskelebene geht an. Im Quiz nicht, sonst änderte sich der Vorrat.
  if (struktur?.typ === "nerv" && !atlas.quiz?.an() && !ohneGebiet) zeigeGebiet(struktur);
  return true;
};

// Nach atlas.waehle: der Tast-Modus beendet sich, wenn etwas anderes gewählt wird.
const tasten = erstelleTastModus({ atlas, ui, fortschritt, ladeModell: () => ladeBytes("haut") }); // Haut und Tast-Übung (P11)
atlas.tasten = tasten;

// Gefäße, Lymphknoten und Faszien: weg, solange eine Übung läuft oder etwas isoliert ist. Sie gehören zu nichts davon und werden nie abgefragt.
const ohneZusatz = () => Boolean(atlas.quiz?.an() || atlas.pruefung?.laeuft()); // dort gibt es sie auch in der Suche nicht
const huellenGruende = new Set(); // siehe atlas.huellenRuhen
const zusatzUmgebung = {
  atlas, ui, meldungen, springe: (id) => waehleAusKarte(id), knoepfe: (id, titel) => namensKnoepfe(id, titel),
  gesperrt: () => ohneZusatz(),
  ruht: () =>
    isolierung.an || ansaetze.offen() || ansatzuebung.aktiv() || werbinich.aktiv() || seitenuebung.aktiv() || kennmuskeln.aktiv() || kette.aktiv() || wurzel.aktiv() || hoeren.aktiv() || huellenGruende.size > 0 || atlas.quiz?.an() || tasten.aktiv() || bewegung.offen() || Boolean(atlas.faelle?.offen()) || Boolean(atlas.pruefung?.offen()) || Boolean(atlas.vergleich?.offen()) || Boolean(atlas.physiologie?.offen()),
};
const gefaesse = erstelleGefaesse({ ...zusatzUmgebung, ladeModell: () => ladeBytes("gefaesse") });
atlas.gefaesse = gefaesse;
const faszien = erstelleFaszien({ ...zusatzUmgebung, ladeModell: () => ladeBytes("faszien") });
atlas.faszien = faszien;
const lymphknoten = erstelleLymphknoten({ ...zusatzUmgebung, ladeModell: () => ladeBytes("lymphknoten") });
atlas.lymphknoten = lymphknoten;
const weiblich = erstelleWeiblich({
  ...zusatzUmgebung,
  ladeModell: () => ladeBytes("weiblich"),
  ladeFeld: () => ladeBytes("koerperform"),
  punkte: () => [atlas.daten?.strukturen ?? [], engstellen.liste(), tasten.liste()],
  nachWechsel: () => zeigeAuswahlNeu(),
}); // Schalter „Männlich | Weiblich“
atlas.weiblich = weiblich;
/** Gefäß, Lymphknoten oder Faszie zu einer ID. */
const ausZusatz = (id) => gefaesse.struktur(id) ?? lymphknoten.struktur(id) ?? faszien.struktur(id) ?? weiblich.struktur(id);

// Ursprung und Ansatz am Knochen (Knopf der Muskelkarte)
const ansaetze = erstelleAnsaetze({ atlas, dokument: document, ladeModell: () => ladeBytes("ansaetze"), isoliereZurueck: () => isoliereWieVorher() });
atlas.ansaetze = ansaetze;
const ansatzuebung = erstelleAnsatzUebung({ atlas, ui, fortschritt, ladeModell: () => ansaetze.lade(), isoliereZurueck: () => isoliereWieVorher() });
atlas.ansatzuebung = ansatzuebung;
/** Isolierung, „Alles zeigen“ und Region ändern, welche Knochen da sind: „Am Knochen“ und die Übung enden vorher. */
function beendeKnochenAnsicht() {
  ansaetze.beende();
  if (ansatzuebung.aktiv()) ansatzuebung.beende();
  if (seitenuebung.aktiv()) seitenuebung.beende();
  if (kette.aktiv()) kette.beende();
  if (wurzel.aktiv()) wurzel.beende();
  if (hoeren.aktiv()) hoeren.beende();
  if (puzzle.aktiv()) puzzle.beende();
}
const werbinich = erstelleWerBinIch({ atlas, ui, fortschritt }); // Spiel „Wer bin ich?“
atlas.werbinich = werbinich;
const seitenuebung = erstelleSeitenUebung({ atlas, ui, fortschritt, isoliereZurueck: () => isoliereWieVorher(), zufall: window.__quizZufall ?? Math.random }); // „Rechts oder links?“
atlas.seitenuebung = seitenuebung;
const kennmuskeln = erstelleKennmuskelUebung({ atlas, ui, fortschritt, zufall: window.__quizZufall ?? Math.random }); // „Kennmuskeln“
atlas.kennmuskeln = kennmuskeln;
const kette = erstelleKettenUebung({ atlas, ui, fortschritt, zufall: window.__quizZufall ?? Math.random }); // „Bewegungskette“
atlas.kette = kette;
const wurzel = erstelleWurzelUebung({ atlas, ui, fortschritt, isoliereZurueck: () => isoliereWieVorher(), zufall: window.__quizZufall ?? Math.random }); // „Knochen einsetzen“
atlas.wurzel = wurzel;
const hoeren = erstelleHoerRunde({ atlas, ui, fortschritt, zufall: window.__quizZufall ?? Math.random }); // „Hör-Runde“
atlas.hoeren = hoeren;
void ladeVerzeichnis().then((verzeichnis) => verzeichnis && hoeren.nimmAufnahmen(verzeichnis));
const puzzle = erstellePuzzleblatt({ atlas, ui, fortschritt }); // „Körper-Puzzle“
atlas.puzzle = puzzle;

/** Weltpunkt einer Struktur für „Rücke ins Freie“: Mitte der Anker (Teil, Punkt) oder ihres Netzes. */
function zielpunkt(struktur) {
  const anker = struktur.anker ?? [];
  if (anker.length) {
    const summe = anker.reduce((s, a) => [s[0] + a[0], s[1] + a[1], s[2] + a[2]], [0, 0, 0]);
    return summe.map((w) => w / anker.length);
  }
  return atlas.viewer?.rahmenVonObjekten(sichtbarVon(struktur))?.mitte ?? null;
}

/** Struktur, auch aus einer Zusatzebene, zu einer ID. */
const irgendeine = (id) => atlas.struktur(id) ?? ausZusatz(id);

/** Eine isolierte Ebene bleibt beim Wählen stehen, außer das Ziel liegt nicht in ihr. */
function loeseFremdeEbene(id) {
  const ids = isolierung.ebene ? sichtbarVon(atlas.struktur(id)) : [];
  if (ids.length && !ids.some((i) => isolierung.ids.includes(i))) atlas.allesZeigen();
}

/** Sprung aus einer Karte (Listeneintrag, Nerv-Link, Gebiet): die bisherige Auswahl kommt in den Verlauf. */
function waehleAusKarte(id) {
  const bisher = atlas.auswahl();
  if (bisher && bisher !== id && irgendeine(id) && !atlas.quiz?.an()) verlauf.schiebe(bisher);
  loeseFremdeEbene(id);
  ausKarte = true;
  try {
    return atlas.waehle(id);
  } finally {
    ausKarte = false;
  }
}

/** Sprung aus einer Karte (etwa auf einen Muskel der Engstellen-Karte); der Rückweg bleibt erhalten. */
atlas.springe = (id) => waehleAusKarte(id);

/** Infokarte der Auswahl aus- oder wieder einblenden (Lähmungsbild: das Modell soll frei sein); die Auswahl bleibt. */
atlas.karteAn = (an) => {
  if (an) {
    if (gewaehlt) zeigeKarte(atlas.struktur(gewaehlt));
  } else {
    aussprache.nurNoch(null);
    ui.zeigeKarte(null, {});
  }
};

/** Ein Blatt (Prüfung, Fälle, Tasten, Bewegung) löst die offene Infokarte ab: Sie weicht samt Auswahl und Aussprache.
 *  `karteKehrtZurueck()` holt beim Schließen des Blatts Karte und Blick wieder; mit `false` (es kommt schon etwas anderes) nicht. */
let gewichen = null;
atlas.karteWeicht = () => {
  ansaetze.beende(); // „Am Knochen“ hat die Karte nur ausgeblendet: Erst mit ihr zusammen weicht sie richtig
  const id = atlas.auswahl(); // Struktur oder Gefäß
  if (id && !document.getElementById("karte").hidden && !atlas.quiz?.an()) {
    const ausschnitt = atlas.viewer?.kamera.view;
    gewichen = { id, breite: innerWidth, kamera: atlas.viewer?.kameraZustand(), ueberKarte: Boolean(ausschnitt?.enabled && ausschnitt.offsetY) };
  }
  atlas.waehle(null);
};
atlas.karteKehrtZurueck = (wieder = true) => {
  const alt = gewichen;
  gewichen = null;
  if (!wieder || !alt || atlas.auswahl() || atlas.quiz?.an()) return false;
  const gedreht = alt.breite !== innerWidth; // inzwischen passt der alte Blick nicht mehr: neu hinfliegen
  atlas.waehle(alt.id, { fliegen: gedreht || alt.ueberKarte }); // der Flug rückt das Bild über die Karte …
  if (!gedreht) atlas.viewer?.setzeKameraZustand(alt.kamera); // … und endet sofort am alten Platz
  return true;
};

/** Chip „‹ Name“ für die vorige Struktur; im Quiz und bei leerem Verlauf weg. */
function zeigeZurueck() {
  const vorige = !atlas.quiz?.an() && verlauf.letzte() ? irgendeine(verlauf.letzte()) : null;
  ui.zeigeZurueck(vorige?.latein ?? null);
}

/** Tipp auf den Chip: die vorige Struktur wählen (mit Kameraflug) und aus dem Verlauf nehmen. */
function geheZurueck() {
  const id = verlauf.nimm();
  if (!id) return;
  ausKarte = true;
  try {
    if (!atlas.waehle(id)) verlauf.leere();
  } finally {
    ausKarte = false;
  }
  zeigeZurueck();
}

/** Ebene ein- oder ausschalten. Bänder und Muskeln werden beim ersten Einschalten entpackt; solange ist ihr Schalter
 *  gesperrt. Gelingt das nicht, bleibt der Schalter aus und ein Hinweis sagt es. true, wenn die Ebene jetzt so steht. */
atlas.zeigeEbene = async (name, an) => {
  if (!atlas.viewer || !(name in anzeige)) return false;
  anzeige[name] = Boolean(an);
  if (name === "baender" && !an && huellenAn) atlas.zeigeHuellen(false); // ohne Bandebene zeigt auch dieser Schalter „aus“
  ui.aktualisiereEbenenBlatt();
  atlas.quiz?.aktualisiere(); // der Gesamtstand des Quiz hängt von den eingeschalteten Ebenen ab
  if (anzeige[name] && !atlas.viewer.ebenen.has(name)) {
    ui.setzeEbene(name, true, { laedt: true });
    try {
      await ladeEbene(name);
    } catch (fehler) {
      console.error(`Ebene ${name} nicht geladen:`, fehler);
      anzeige[name] = false;
      ui.setzeEbene(name, false);
      ui.aktualisiereEbenenBlatt();
      ui.zeigeHinweis(`Die ${EBENEN_NAMEN[name]} konnten nicht geladen werden.`);
      atlas.quiz?.aktualisiere();
      return false;
    }
  }
  ui.setzeEbene(name, anzeige[name]);
  atlas.viewer.zeigeEbene(name, anzeige[name]);
  // Geht mit der Ebene alles Isolierte weg, obwohl andere Ebenen an sind, endet die Isolierung: Sonst bliebe das Bild leer
  if (!anzeige[name] && isolierung.an && Object.values(anzeige).some(Boolean) && !isolierung.ids.some((id) => anzeige[atlas.viewer.objekte.get(id)?.userData.ebene])) atlas.allesZeigen();
  weiblich.filtere(); // seine Organe gehen mit den Organen, die Brust mit den Muskeln
  return true;
};

/** Chip „Isoliert“ an oder aus; solange tritt die Haut samt Tast-Ringen zurück. */
function zeigeIsoliert(an) {
  ui.setzeIsoliert(an);
  atlas.tasten?.hautRuhen("isoliert", an);
}

/** Nur die Auswahl zeigen (Knochen, Muskel, Band oder Knorpel selbst, bei Teil und Punkt ihre Knochen); die Kamera
 *  fliegt hin. Gibt ein Versprechen: false, wenn das nicht geht. */
atlas.isoliere = async () => {
  beendeKnochenAnsicht();
  const struktur = gewaehlt ? atlas.struktur(gewaehlt) : null;
  const ids = sichtbarVon(struktur);
  // Ein Nerv wird mit seinen Muskeln gezeigt: Die Muskelebene geht an und wird abgewartet, bevor gerahmt wird.
  await zeigeGebiet(struktur);
  if (struktur && gewaehlt !== struktur.id) return false; // die Auswahl hat inzwischen gewechselt
  // Erst isolieren, dann fliegen: Der Flug soll schon den kleineren Mindestabstand kennen.
  if (!atlas.viewer || !ids.length || !atlas.viewer.isoliere(ids)) return false;
  isolierung = { an: true, ids };
  zeigeIsoliert(true);
  const rahmen = atlas.viewer.rahmenVonObjekten(ids);
  if (rahmen) atlas.viewer.fliegeZu(rahmen);
  return true;
};

/** Schaltet ein, was die Isolierung mitzeigt: bei einem Nerv mit Versorgungsgebiet die Muskeln, bei Augen- und Kehlkopfmuskeln die
 *  Organe. Im Quiz ohne Organe, sonst änderte sich der Vorrat. */
async function zeigeGebiet(struktur) {
  if (organZum(struktur) && !anzeige.organe && !atlas.quiz?.an()) await atlas.zeigeEbene("organe", true);
  const hatGebiet = struktur?.typ === "nerv" && (struktur.gebiet?.length || struktur.gebiet_schwach?.length);
  if (hatGebiet && !anzeige.muskeln) await atlas.zeigeEbene("muskeln", true);
}

/** Isolierung beenden; die Kamera bleibt, eine Auswahl ist wieder normal hervorgehoben und der Rest blass. */
atlas.allesZeigen = () => {
  if (!isolierung.an) return;
  isolierung = AUS;
  beendeKnochenAnsicht();
  atlas.viewer?.isoliere(null);
  zeigeIsoliert(false);
  ui.aktualisiereEbenenBlatt();
  atlas.viewer?.zeigeMarker(marker(gewaehlt ? atlas.struktur(gewaehlt) : null));
};

/** Eine ganze Ebene isolieren (Ebenen-Blatt): nur ihre Objekte sind zu sehen und anzutippen. Die Ebene geht an, falls nötig. */
atlas.isoliereEbene = async (name) => {
  if (!atlas.viewer || !(name in anzeige)) return false;
  beendeKnochenAnsicht();
  if (!(await atlas.zeigeEbene(name, true))) return false;
  const ids = [...atlas.viewer.objekte].filter(([id, netz]) => netz.userData.ebene === name).map(([id]) => id);
  if (!ids.length || !atlas.viewer.isoliere(ids, { ganzeEbene: true })) return false;
  isolierung = { an: true, ids, ebene: name };
  zeigeIsoliert(true);
  const rahmen = atlas.viewer.rahmenVonObjekten(ids);
  if (rahmen) atlas.viewer.fliegeZu(rahmen);
  return true;
};

/** Gelenkkapseln und Sehnenscheiden zeigen (beim Start aus, sie umhüllen alles darin); „an“ schaltet die Bänder mit ein. */
let huellenAn = false;
atlas.huellenAn = () => huellenAn;
atlas.zeigeHuellen = async (an) => {
  const setze = (wert) => {
    huellenAn = wert;
    atlas.viewer?.setzeHuellen(wert);
    const schalter = document.getElementById("huellen-an");
    if (schalter) schalter.checked = wert;
    meldeZubehoer();
  };
  setze(Boolean(an));
  if (!huellenAn || anzeige.baender) return true;
  const ok = await atlas.zeigeEbene("baender", true);
  if (!ok) setze(false); // Bänder nicht geladen: der Schalter soll nichts versprechen
  return ok;
};
/** Während Quiz, „Zeigen“, Prüfung und Fall treten eingeschaltete Hüllen zurück (`grund` je Übung); danach sind sie wieder da. */
atlas.huellenRuhen = (grund, an) => {
  if (an) huellenGruende.add(grund);
  else huellenGruende.delete(grund);
  atlas.viewer?.setzeHuellenRuhen(huellenGruende.size > 0);
};
erstelleZubehoer(); // „Kapseln“, „Gefäße“, „Lymphknoten“, „Faszien“ und „Haut“ über ihrer Ebene im Dock
zeigeLegende(document);
document.getElementById("huellen-an")?.addEventListener("change", (e) => atlas.zeigeHuellen(e.target.checked));

// Regions-Filter: „alle“, „obere“, „untere“, „rumpf“, „kopf“ oder einer ihrer Bereiche („bereich:knie“, bereich.js). Strukturen anderer
// Regionen sind nicht zu sehen, nicht antippbar, und fehlen in Suche und Quiz-Vorrat; unklare Strukturen (ohne Gruppe) bleiben immer.
let region = "alle";
let bereiche = null; // Bereich → Strukturen; gebaut beim ersten Gebrauch
let bereichKasten = null; // Lage des gewählten Bereichs im Modell, für Gefäße, Faszien und Lymphknoten
const RUECKEN = "bereich:ruecken"; // zeigt sich von hinten, die nächste Region wieder von vorn
let vonHinten = false;
const bereichInhalt = (id) => (bereiche ??= baueBereiche({ strukturen: atlas.daten?.strukturen ?? [], bewegungen: bewegung.liste() })).get(id);
const passt = (struktur, wahl) => (bereichVon(wahl) ? bereichInhalt(wahl).ids.has(struktur?.id) : inRegion(struktur, wahl));
const ausserhalb = (wahl) => (wahl === "alle" ? [] : (atlas.daten?.strukturen ?? []).filter((s) => !passt(s, wahl)).map((s) => s.id));
atlas.region = () => region;
/** Fragt die Abfrage danach? Knochen, die einem Bereich nur Halt geben, sind zu sehen, aber nicht gefragt. */
atlas.regionErlaubt = (struktur) => passt(struktur, region) && !(bereichVon(region) && bereichInhalt(region).halt.has(struktur?.id));
/** Gehört dieses Gefäß (Faszie, Lymphknoten) zur Region? Beim Bereich zählt, was durch ihn zieht (`kasten`: seine Lage, sobald das Netz
 *  geladen ist); bei Arm und Bein nur rechts, wie alles dort. */
atlas.zusatzErlaubt = (g, kasten = null) => {
  if (!inGruppe(g, gruppeZu(region))) return false;
  if (!bereichVon(region)) return true;
  return !(g.seite === "links" && ["obere", "untere"].includes(gruppeZu(region))) && (!kasten || !bereichKasten || kasten.intersectsBox(bereichKasten));
};
/** Diese Strukturen trotz Regions-Filter zeigen („Am Knochen“: der Latissimus entspringt auch am Becken); [] hebt es auf. */
atlas.regionAusser = (ids) => {
  if (region !== "alle") atlas.viewer?.setzeRegion(ausserhalb(region).filter((id) => !ids.includes(id)));
};
atlas.setzeRegion = (gruppe) => {
  beendeKnochenAnsicht(); // zuerst: „Rechts oder links?“ stellt dabei die vorige Region wieder her
  region = ["obere", "untere", "rumpf", "kopf"].includes(gruppe) || (bereichVon(gruppe) && atlas.daten) ? gruppe : "alle";
  if (isolierung.an && !isolierung.ids.some((id) => passt(atlas.struktur(id) ?? {}, region))) atlas.allesZeigen(); // sonst bliebe das Bild leer
  atlas.viewer?.setzeRegion(ausserhalb(region));
  if (gewaehlt && !passt(atlas.struktur(gewaehlt) ?? {}, region)) atlas.waehle(null);
  bereichKasten = null;
  // Die Kamera rahmt die Region: alles, was jetzt zu sehen ist; „alle“ fliegt zur Startansicht.
  if (atlas.viewer) {
    const blick = region === RUECKEN ? { richtung: [0, 0.12, -1] } : vonHinten ? { richtung: [0, 0.12, 1] } : {};
    vonHinten = region === RUECKEN;
    if (region === "alle") atlas.viewer.setzeAnsichtZurueck();
    else if (bereichVon(region)) {
      const { ids, rahmen } = bereichInhalt(region);
      const ziel = rahmen.length ? rahmen : [...ids].filter((id) => atlas.struktur(id).typ === "knochen");
      bereichKasten = atlas.viewer.kastenVon(ziel, ziel.flatMap((id) => (atlas.struktur(id).typ === "punkt" ? atlas.struktur(id).anker : [])));
      atlas.viewer.fliegeZu(atlas.viewer.rahmenUm(bereichKasten), { rand: 1.08, ...blick });
    } else {
      const ids = [...atlas.viewer.objekte]
        .filter(([, netz]) => anzeige[netz.userData.ebene] && netz.visible)
        .map(([id]) => id);
      const rahmen = atlas.viewer.rahmenVonObjekten(ids);
      if (rahmen) atlas.viewer.fliegeZu(rahmen, { rand: 1.08, ...blick });
    }
  }
  for (const zusatz of [gefaesse, faszien, lymphknoten]) zusatz.region();
  ui.zeigeRegion(region === "alle" ? null : (bereichVon(region)?.titel ?? GRUPPEN[region]));
  atlas.quiz?.aktualisiere();
  ui.aktualisiereEbenenBlatt();
  return region;
};

/** Durchsicht einer bestimmten Ebene (Anteil 0–0,8). */
atlas.setzeDurchsicht = (ebene, anteil) => {
  if (!(ebene in durchsicht)) return;
  durchsicht[ebene] = anteil;
  atlas.viewer?.setzeDurchsicht(anteil, ebene);
};

/** IDs der sichtbaren Objekte, wenn isoliert ist, sonst null. */
atlas.isoliert = () =>
  isolierung.an && atlas.viewer ? [...atlas.viewer.objekte].filter(([, netz]) => netz.visible).map(([id]) => id) : null;

/** Bildschirmposition: erster Anker eines Teils oder Punkts, sonst der Schwerpunkt des Knochens. */
atlas.bildschirmPosition = (id) => atlas.viewer?.bildschirmPosition(atlas.struktur(id)?.anker?.[0] ?? id) ?? null;

/** Leere Suche: erst „Gemerkt“ (die gemerkten Strukturen, mit Ebene für das Symbol), dann „Touren“. Im Quiz gibt es keine Touren. */
function gemerkteTreffer() {
  return merken
    .liste()
    .map((id) => atlas.struktur(id))
    .filter(Boolean)
    .map(({ id, latein, deutsch = "", typ, ebene, seite }) => ({ id, latein, deutsch, typ, ...(ebene && { ebene }), ...(seite && { seite }), gruppe: "Gemerkt" }));
}

/** Gemerkte Strukturen (für die Runde „Gemerktes abfragen“ in „Heute“), neu Gemerktes zuerst. */
atlas.verwechslungen = erstelleVerwechslungen(); // im Quiz vertauschte Paare
atlas.gemerkte = () => merken.liste().map((id) => atlas.struktur(id)).filter(Boolean);

/** Bewegungen als Treffer der Suche („Knieflexion“); im Quiz nicht (sie verrieten Muskeln und Namen). */
function bewegungTreffer(text) {
  if (atlas.quiz?.an()) return [];
  return bewegung
    .suche(text)
    .slice(0, 4)
    .map((b) => ({ id: `${BEWEGUNG_PRAEFIX}${b.id}`, latein: `${bewegungName(b)}, ${gelenkName(b)}`, deutsch: "Bewegung", typ: "bewegung", gruppe: "Bewegungen" }));
}

const passtZurRegion = (id) => (ausZusatz(id) ? atlas.zusatzErlaubt(ausZusatz(id)) : passt(atlas.struktur(id) ?? {}, region));

/** Strukturen und Zusatzebenen zusammen durchsuchen; im Quiz und mitten in der mündlichen Prüfung nur Strukturen. */
function findeAlles(text) {
  if (ohneZusatz()) return sucheZeilen(suchindex, text);
  const teile = [suchindex, gefaesse.index(), faszien.index(), weiblich.index(), lymphknoten.index()];
  if (!teile.every((teil, i) => teil === gemeinsam?.teile[i])) gemeinsam = { teile, index: teile.reduce(verbinde) };
  return sucheZeilen(gemeinsam.index, text);
}

/** Filme, Touren und Übungen als Treffer; im Quiz und in der Prüfung nicht, dort lenkten sie nur ab oder verrieten etwas. */
const FILM = "film:", UEBUNG = "uebung:";
function suchWege() {
  return [
    ...(atlas.physiologie?.liste() ?? []).map((f) => ({ id: FILM + f.id, art: "film", titel: f.titel, satz: "Film", gruppe: "Erklärungen", worte: `${f.gruppe} ${f.ablauf}` })),
    ...touren.liste().map((t) => ({ id: tourTreffer([t])[0].id, art: "tour", titel: t.titel, satz: t.kurz, gruppe: "Touren" })),
    ...(atlas.heute?.uebungen() ?? []).map((u) => ({ id: UEBUNG + u.name, art: "uebung", titel: u.titel, satz: u.satz, gruppe: "Üben" })),
  ];
}
let kartentext = null; // { index, text }: einmal vorbereitet, sobald jemand nach etwas sucht, das kein Name ist
function findeMitWegen(text) {
  const strukturen = regionTreffer(findeAlles(text));
  if (ohneZusatz()) return strukturen;
  const genau = [suchindex, gemeinsam.index].some((index) => passtGenau(index, text));
  if (!genau && kartentext?.index !== suchindex) kartentext = { index: suchindex, text: baueKartentext(suchindex.eintraege, atlas.struktur) };
  return ordneTreffer({ strukturen, genau, wege: wegTreffer(suchWege(), text), karten: genau ? [] : kartenTreffer(kartentext.text, text) });
}

/** Treffer der Suche: Treffer innerhalb der Region zuerst, die außerhalb markiert (ausgegraut mit Hinweis). */
function regionTreffer(treffer) {
  if (region === "alle") return treffer;
  const markiert = treffer.map((t) => ({ ...t, ausserhalb: !passtZurRegion(t.id) }));
  return [...markiert.filter((t) => !t.ausserhalb), ...markiert.filter((t) => t.ausserhalb)];
}

ui.verbindeSuche({
  finde: (text) =>
    text.trim() === ""
      ? [...gemerkteTreffer(), ...(atlas.quiz?.an() ? [] : tourTreffer(touren.liste()))]
      : suchindex
        ? [...findeMitWegen(text), ...bewegungTreffer(text)]
        : [],
  waehle: (id) => {
    if (id.startsWith(BEWEGUNG_PRAEFIX)) return bewegung.oeffne(id.slice(BEWEGUNG_PRAEFIX.length));
    if (tourIdAus(id)) return touren.starte(tourIdAus(id));
    if (id.startsWith(FILM)) return atlas.physiologie.oeffne(id.slice(FILM.length));
    if (id.startsWith(UEBUNG)) return atlas.heute.starteUebung(id.slice(UEBUNG.length));
    return waehleUeberall(id);
  },
});
atlas.oeffneSuche = () => ui.oeffneSuche();
/** Wählen von außen (Suche, Direktlink, Tour): liegt die Struktur außerhalb der gewählten Region oder der isolierten Ebene, kommt „Alle“ zurück, sonst bliebe sie unsichtbar. */
function waehleUeberall(id, wahl) {
  if (!passtZurRegion(id)) atlas.setzeRegion("alle");
  loeseFremdeEbene(id);
  return atlas.waehle(id, wahl);
}
/** Direktlink: nur IDs aus den Inhalten, alles andere still übergehen. Nicht im Quiz und in der Prüfung (es wäre womöglich die Lösung). */
function oeffneLink(id) {
  if (!nachId.has(id) && !ausZusatz(id)) {
    const ohneZiel = atlas.kamPerLink;
    atlas.kamPerLink = false;
    if (ohneZiel) atlas.startseite.zeigeErste(); // der Link führt zu nichts: dann der Startbildschirm
  } else if (!atlas.quiz?.an() && !atlas.pruefung?.laeuft()) waehleUeberall(id);
}
ui.verbindeZurueck({ zurueck: () => geheZurueck() });
ui.verbindeIsolieren({ allesZeigen: () => atlas.allesZeigen() });
ui.verbindeRegionChip({ aus: () => atlas.setzeRegion("alle") });
ui.verbindeWeg({
  zurueck: () => {
    const id = atlas.weggenommen().at(-1);
    if (!id) return;
    if (nurGewaehltZuSehen(id)) atlas.waehle(id, { fliegen: false }); // holt sie dabei zurück
    else atlas.viewer.holeZurueck(id);
  },
  alle: () => {
    const huelle = gewaehlt ? null : atlas.weggenommen().findLast(nurGewaehltZuSehen);
    atlas.viewer?.holeAlleZurueck();
    if (huelle) atlas.waehle(huelle, { fliegen: false });
  },
});
/** Eine Hülle bei ausgeschaltetem Schalter: zurückgeholt wäre sie ohne Auswahl weiter unsichtbar. */
const nurGewaehltZuSehen = (id) => !huellenAn && Boolean(atlas.viewer?.istHuelle(id));

/** IDs der weggenommenen Strukturen (Doppeltipp), zuletzt weggenommene zuletzt. */
atlas.weggenommen = () => atlas.viewer?.weggenommen() ?? [];

/** Doppeltipp auf eine Struktur: wegnehmen und die Karte schließen, falls sie zu ihr gehört. Nicht im Quiz. */
let quizDoppeltipp = null;
/** Quiz „Zeigen“: ein Doppeltipp auf eine Struktur ruft `rueckruf(id)` (nimmt sie weg, ohne zu werten); null: nichts. */
atlas.setzeDoppeltippZiel = (rueckruf) => {
  quizDoppeltipp = rueckruf;
};
let zusatzGetippt = false; // der letzte Tipp ins Modell traf eine Zusatzebene (Gefäß, Lymphknoten, Faszie)
function nimmWeg(id) {
  if (atlas.physiologie?.offen()) return false; // die Lektion bestimmt, was zu sehen ist
  if (tasten.aktiv() || ansatzuebung.aktiv() || seitenuebung.aktiv() || wurzel.aktiv() || hoeren.aktiv() || puzzle.aktiv()) return false; // in diesen Übungen wird nichts weggenommen
  if (zusatzGetippt) return false; // der Doppeltipp galt nicht dem, was dahinter liegt; Zusatzebenen gehen nur ganz aus
  if (atlas.quiz?.an() || werbinich.aktiv() || kennmuskeln.aktiv() || kette.aktiv()) return quizDoppeltipp?.(id) ?? false;
  return blendeAus(id);
}
/** Nimmt eine Struktur weg (Doppeltipp, „Ausblenden“ in der Karte); der Chip „N ausgeblendet“ führt zurück. */
function blendeAus(id) {
  if (!atlas.viewer?.nimmWeg(id)) return false;
  // Die Karte schließt, wenn sie zur Struktur gehört: sie selbst oder ein Knochenpunkt auf ihr.
  if (gewaehlt && (gewaehlt === id || atlas.struktur(gewaehlt)?.knochen?.includes(id))) atlas.waehle(null);
  // Isoliert und nichts mehr übrig: Die Isolierung endet, sonst bliebe das Bild leer.
  const bleibt = (knoten) => {
    const netz = atlas.viewer.objekte.get(knoten);
    return netz && anzeige[netz.userData.ebene] && !atlas.viewer.istWeg(netz.userData.id);
  };
  if (isolierung.an && !isolierung.ids.some(bleibt)) atlas.allesZeigen();
  return true;
}
/** Ob die Karte „Ausblenden“ anbietet: nur, was ein eigenes Netz hat (oder noch lädt); nicht im Quiz, in der mündlichen
 *  Prüfung und in der Physiologie-Lektion. */
function ausblendbar(struktur) {
  if (!atlas.viewer || !EIGENES_NETZ.has(struktur?.typ) || atlas.quiz?.an() || atlas.pruefung?.laeuft() || atlas.physiologie?.offen()) return false;
  if (struktur.ebene && struktur.ebene !== "knochen" && !atlas.viewer.ebenen.has(struktur.ebene)) return true; // lädt noch
  return [...atlas.viewer.objekte.values()].some((netz) => netz.userData.id === struktur.id);
}
ui.verbindeEbenen({
  ebene: (name, an) => atlas.zeigeEbene(name, an),
});

ui.verbindeEbenenBlatt({
  durchsicht: (name, anteil) => atlas.setzeDurchsicht(name, anteil),
  isoliere: async (name) => {
    await atlas.isoliereEbene(name);
    ui.aktualisiereEbenenBlatt();
  },
  allesZeigen: () => atlas.allesZeigen(),
  region: (gruppe) => atlas.setzeRegion(gruppe),
  heuteZu: () => atlas.heute?.offen() && atlas.heute.schliesse(),
  zu: () => region !== "alle" && atlas.viewer?.passeNeuEin(),
  regionStand: () => ({ gruppe: gruppeZu(region), bereich: bereichVon(region)?.id ?? null }),
  bereiche: (gruppe) => BEREICHE.filter((b) => b.gruppe === gruppe),
  regionen: () => new Set((atlas.daten?.strukturen ?? []).map((s) => gruppeVon(s)).filter(Boolean)),
  // „Durchsicht“ öffnet das Blatt für die äußerste eingeschaltete Ebene: mit Muskeln den Muskeln, sonst den Nerven, den
  // Bändern, den Knochen, zuletzt den Organen (sie liegen innen: erst mit den Knochen aus gilt es ihnen).
  oberste: () => aeussereEbene(),
  stand: (name) => ({ prozent: Math.round(durchsicht[name] * 100), isoliert: isolierung.an && isolierung.ebene === name }),
});

// Neue Version im offenen Fenster: Auswahl und Kamera gehen als Zustand mit und kommen beim Neustart zurück.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ auswahl: atlas.quiz?.an() ? null : atlas.auswahl(), kamera: atlas.viewer?.kameraZustand() ?? null }));
const tourenGeladen = ladeTouren(document).then(
  (liste) => touren.setzeTouren(liste),
  (fehler) => console.error("Touren nicht geladen:", fehler), // ohne Touren bleibt der Rest bedienbar
);
const engstellenGeladen = ladeEngstellen(document).then(
  (liste) => {
    engstellen.setzeListe(liste);
    const nerv = gewaehlt ? atlas.struktur(gewaehlt) : null;
    if (nerv?.typ === "nerv" && !atlas.quiz?.an()) {
      engstellen.zeige(nerv);
      if (atlas.daten) zeigeKarte(nerv); // die Karte kam vielleicht vor den Engstellen: Abschnitt nachtragen
    }
  },
  (fehler) => console.error("Engstellen nicht geladen:", fehler), // ohne Engstellen bleibt der Rest bedienbar
);
const tastenGeladen = ladeTasten(document).then(
  (liste) => tasten.setzeListe(liste),
  (fehler) => console.error("Tastpunkte nicht geladen:", fehler), // ohne sie bleibt der Rest bedienbar
);
const gefaesseGeladen = ladeGefaesse(document).then(
  (liste) => gefaesse.setzeListe(liste), // nur Texte und Suche; das Modell lädt erst bei Bedarf
  (fehler) => console.error("Gefäße nicht geladen:", fehler), // ohne sie bleibt der Rest bedienbar
);
const faszienGeladen = ladeFaszien(document).then(
  (liste) => faszien.setzeListe(liste),
  (fehler) => console.error("Faszien nicht geladen:", fehler),
);
const lymphknotenGeladen = ladeLymphknoten(document).then(
  (liste) => lymphknoten.setzeListe(liste),
  (fehler) => console.error("Lymphknoten nicht geladen:", fehler),
);
const weiblichGeladen = ladeWeiblich(document).then(
  (liste) => weiblich.setzeListe(liste),
  (fehler) => console.error("Inhalte des weiblichen Körpers nicht geladen:", fehler),
);
const bewegungenGeladen = ladeBewegungen(document).then(
  (liste) => bewegung.setzeListe(liste),
  (fehler) => console.error("Bewegungen nicht geladen:", fehler), // ohne Bewegungen bleibt der Rest bedienbar
);
const zustand = new Promise((weiter) => {
  if (typeof hot?.ready === "function") hot.ready((daten) => weiter(daten ?? {}));
  else weiter(hot?.data ?? {});
});

/** Vor dem Startbildschirm: Übungen und Blätter enden wie über ihren eigenen Knopf (beantwortet ist gespeichert). */
function beendeAlles() {
  ansaetze.beende();
  for (const uebung of [tasten, ansatzuebung, werbinich, seitenuebung, kennmuskeln, kette, wurzel, hoeren, puzzle]) if (uebung.aktiv()) uebung.beende();
  if (bewegung.offen()) bewegung.schliesse();
  touren.beende();
  if (atlas.vergleich?.offen()) atlas.vergleich.schliesse({ fokus: false });
  for (let i = 0; i < 8 && rueckweg.offene().some((ebene) => ebene !== "karte"); i += 1) rueckweg.schliesseOberste();
}
const startseite = erstelleStartseite({ atlas, beendeAlles });
atlas.startseite = startseite;
startseite.zeigeErste(); // das leere Blatt steht schon da, das Skelett kommt mit dem Modell
fortschritt.beiAenderung(() => startseite.aktualisiere());

atlas.bereit = Promise.all([ladeInhalte(), ladeAnsicht(), zustand, start.beendet, tourenGeladen, engstellenGeladen, bewegungenGeladen, tastenGeladen, gefaesseGeladen, faszienGeladen, lymphknotenGeladen, weiblichGeladen]).then(([, , daten]) => {
  if (daten?.auswahl || daten?.kamera) startseite.schliesse({ karte: false }); // neue Version im offenen Fenster: dort weiter
  weiblich.stelleWiederHer();
  stelleWiederHer(daten);
  startseite.aktualisiere();
  // Wer während des Ladens schon selbst etwas gewählt hat, behält es.
  if (atlas.auswahl()) linkEingang.verwirf();
  linkEingang.oeffne(oeffneLink);
  return atlas;
});
window.__atlas = atlas;

/** Lautsprecher und Direktlink einer Karte; eine Ansage zu einem anderen Namen endet. */
function namensKnoepfe(id, titel) {
  aussprache.nurNoch(titel);
  return { aussprache: ausspracheKnopf(document, aussprache, titel), link: { titel, adresse: direktlink(id, linkSeite), teile: teiler(window) } };
}

/** Karte zur Struktur; ohne geladene Inhalte keine Karte (der Hinweis in der Spalte sagt warum). Den Knopf
 *  „Isolieren“ gibt es nur mit 3D-Ansicht. */
function zeigeKarte(struktur, zusatz = "") {
  const modell = struktur && atlas.daten ? karteModell(struktur, nachId) : null;
  if (modell && zusatz) modell.hinweis = [modell.hinweis, zusatz].filter(Boolean).join(" ");
  if (modell) modell.frau = weiblich.unterschied(struktur.id);
  const frei = modell && !atlas.quiz?.an(); // im Quiz weder Vorlesen noch Link: beides trüge den Namen
  if (!frei) aussprache.nurNoch(null);
  ui.zeigeKarte(modell, {
    beiAuswahl: (id) => waehleAusKarte(id),
    beiSchliessen: () => atlas.quiz?.karteZu() || atlas.waehle(null), // am Stapelende geöffnet: zurück zum Ende
    beiIsolieren: atlas.viewer ? () => (isolierung.an ? atlas.allesZeigen() : atlas.isoliere()) : undefined,
    beiAusblenden: ausblendbar(struktur)
      ? (perTastatur) => {
          if (blendeAus(struktur.id) && perTastatur) document.getElementById("weg-zurueck").focus();
        }
      : undefined,
    isoliert: isolierung.an,
    meldungen,
    // Im Quiz gibt es keinen Stern (die Karte käme sonst mit Namen und Merkliste ins Spiel).
    merken: struktur && !atlas.quiz?.an() ? { an: merken.gemerkt(struktur.id), beiUmschalten: () => merken.umschalten(struktur.id) } : undefined,
    fokus: [...fokusKnoepfe(struktur), ...bewegungsKnoepfe(struktur)],
    ...(frei ? namensKnoepfe(struktur.id, modell.titel) : {}),
  });
  if (modell) engstellen.ergaenzeKarte(struktur); // Nerv: Abschnitt „Engstellen“ mit „Lähmungsbild zeigen“
  if (modell) tasten.ergaenzeKarte(struktur); // tastbar: Abschnitt „Tasten“
}

/** Knopf „Bewegungen“ in Knochen-, Knorpel- und Muskelkarten: die Bewegungen dieses Gelenks bzw. Muskels. Im Quiz keiner. */
function bewegungsKnoepfe(struktur) {
  if (!struktur || atlas.quiz?.an() || !bewegung.liste().length) return [];
  const fokus = atlas.quiz?.fokusDaten;
  let treffer = [];
  let unter = "";
  if (struktur.typ === "knochen" || struktur.typ === "knorpel") {
    const gelenke = (struktur.typ === "knochen" ? fokus?.gelenkeDes(struktur.id) : fokus?.gelenkeDesKnorpels(struktur)) ?? [];
    treffer = bewegung.fuerGelenke(gelenke.map((g) => g.id));
    unter = struktur.deutsch || struktur.latein;
  } else if (struktur.typ === "muskel") {
    treffer = bewegung.bewegungenDesMuskels(struktur.id);
    unter = struktur.latein;
  }
  return treffer.length ? [{ art: "bewegung", text: "Bewegung", beiKlick: () => (touren.beende(), bewegung.zeigeListe(treffer, "Bewegungen", unter)) }] : [];
}

/** Knöpfe „Abfragen“ und „Prüfung“: ein Knochen fragt über sich oder eines seiner Gelenke (Lernmodus Fokus), ein Gelenkknorpel über sein
 *  Gelenk; alles andere (Muskel, Nerv, Band, Knochenpunkt) fragt nach sich selbst.
 *  Im Quiz gibt es keine Infokarte, also auch keine Knöpfe. */
function fokusKnoepfe(struktur) {
  const fokus = atlas.quiz?.fokusDaten;
  if (!struktur || !fokus || atlas.quiz.an()) return [];
  const ziele = (liste) => liste.map((g) => ({ text: g.deutsch || g.latein, beiKlick: () => atlas.starteFokus(g.id) }));
  const abfragen = (wahl) => ({ art: "abfragen", text: "Abfragen", ...(wahl.length > 1 ? { auswahl: wahl } : { beiKlick: wahl[0].beiKlick }) });
  if (struktur.typ === "knochen" && fokus.pool(struktur.id)?.schluessel.length) {
    const wahl = [{ text: struktur.latein, beiKlick: () => atlas.starteFokus(struktur.id) }, ...ziele(fokus.gelenkeDes(struktur.id))];
    return [abfragen(wahl), { art: "pruefung", text: "Prüfung", beiKlick: () => atlas.pruefung?.oeffne({ fokus: struktur.id }) }];
  }
  const nurDiese = atlas.quiz.schluesselVon(struktur);
  if (nurDiese && atlas.viewer && !atlas.pruefung?.laeuft() && !atlas.physiologie?.offen()) {
    const einzeln = () => atlas.heute.startRunde({ schluessel: [nurDiese], nur: [nurDiese] }, null, zurKarte(struktur.id));
    const amKnochen = struktur.typ === "muskel" && ansaetze.hat(struktur.id);
    return [abfragen([{ beiKlick: einzeln }]), ...(amKnochen ? [{ art: "ansaetze", text: "Am Knochen", beiKlick: (tastatur) => ansaetze.starte(struktur, { tastatur }) }] : [])];
  }
  if (struktur.typ === "knorpel") {
    const wahl = ziele(fokus.gelenkeDesKnorpels(struktur));
    return wahl.length ? [abfragen(wahl)] : [];
  }
  return [];
}

// Abfragen an und aus: der eine Weg hinein und heraus. Wer dabei weichen muss (Übungen, Blätter), meldet sich mit `beiQuiz`.
let quizFrei = false; // Inhalte und 3D-Ansicht sind da; vorher öffnete der fertige Viewer mitten in einer Frage die Karte mit dem Namen
atlas.quizBereit = () => quizFrei;
/** true, wenn es danach so steht. */
atlas.setzeQuiz = (an) => {
  if (!quizFrei) return !an;
  if (atlas.quiz.an() === an) return true;
  for (const fn of quizHoerer) fn(an);
  if (an) {
    verlauf.leere();
    ansaetze.beende({ karteZeigen: false });
    engstellen.zeige(null); // keine Engstellen-Marker (sie verrieten den Nerv)
    touren.beende(); // eine Tour nennt die Namen
    atlas.viewer.holeAlleZurueck(); // beim Abfragen bleibt nichts weggenommen
  }
  atlas.viewer.setzeMarkStil(an ? "eis" : "karmin"); // beim Abfragen keine rote Markierung
  atlas.quiz.setzeAn(an);
  zeigeZurueck();
  return true;
};

/** Wohin eine Runde führt, die auf einer Karte begann. */
const zurKarte = (id) => ({ text: "Zurück zur Karte", beiEnde: () => atlas.waehle(id) });
/** Runde zu einem Knochen oder Gelenk (Lernmodus Fokus); `karte`: dorthin geht es danach zurück. */
atlas.starteFokus = async (id, karte = atlas.auswahl()) => {
  if (!atlas.quiz?.fokusDaten.pool(id)?.schluessel.length || !atlas.setzeQuiz(true)) return false;
  return atlas.quiz.starteFokus(id, karte ? zurKarte(karte) : null);
};

// Fokus: Ebenen, die der Pool braucht, gehen an (und danach wieder auf den alten Stand); alles außer dem Pool wird blass.
let fokusEbenenVorher = null;

/** Zeigt den Pool eines Fokus: nötige Ebenen an, Rest ausgeblendet, Kamera auf Knochen und Gelenkpartner. */
atlas.fokusAn = async (pool) => {
  if (!atlas.viewer) return;
  fokusEbenenVorher ??= atlas.ebenenAn();
  const noetig = new Set(pool.sichtbar.map((id) => atlas.daten.strukturen.find((s) => s.id === id)?.ebene).filter((e) => e && e !== "organe"));
  for (const ebene of noetig) if (!atlas.ebenenAn()[ebene]) await atlas.zeigeEbene(ebene, true);
  const ids = pool.sichtbar.filter((id) => atlas.viewer.objekte.has(id));
  if (!ids.length || !atlas.viewer.isoliere(pool.sichtbar)) return;
  fokusKugel = [...pool.gruppen.knochen, ...pool.gruppen.partner];
  fokusSichtbar = pool.sichtbar;
  atlas.fokusRahmen();
};

let fokusKugel = null;
let fokusSichtbar = null; // IDs des Fokus-Pools: darauf kehrt die Ansicht nach einer Knochenfrage zurück
const FOKUS_MIN_RADIUS = 0.18; // m: so viel Umgebung bleibt mindestens im Bild (Nachbarknochen)

/** Kamera auf den ganzen Fokus-Bereich im freien Teil über dem Quizblatt; gleitet weich (Federkurve des Flugs).
 *  `struktur` (die gefragte): liegt ihre Mitte außerhalb, wächst der Ausschnitt, bis auch sie darin liegt. */
atlas.fokusRahmen = (struktur = null) => {
  const rahmen = fokusKugel && atlas.viewer?.rahmenVonObjekten(fokusKugel);
  if (!rahmen) return;
  const mitte = struktur && zielpunkt(struktur);
  const abstand = mitte ? rahmen.mitte.distanceTo(mitte.isVector3 ? mitte : { x: mitte[0], y: mitte[1], z: mitte[2] }) : 0;
  atlas.viewer.fliegeZu({ mitte: rahmen.mitte, radius: Math.max(rahmen.radius, FOKUS_MIN_RADIUS, abstand * 1.1) });
};

// Quiz „Tippe auf …“: ganze Figur im Bild und Knöpfe zum Heranfahren; im Fokus (Pool eines Knochens oder Gelenks) ist der
// Ausschnitt schon nah: dort bleibt der ganze Bereich im Bild, ohne Knöpfe. null: Aufgabe vorbei.
const ueberblick = erstelleUeberblick({ atlas });
atlas.quizUeberblick = (an, optionen) => {
  ueberblick.aus();
  if (an) fokusKugel ? atlas.fokusRahmen() : ueberblick.zeige(optionen);
};

/** Quizblatt ist gewachsen (Rückmeldung, Auflösung): Knochen neu im freien Teil über dem Blatt einpassen; alles andere nur,
 *  wenn es nicht schon ganz und groß genug darin liegt. So bleibt auch ein kleines Band an Fuß oder Hand zu sehen. */
const QUIZ_UMFELD = [0.04, 0.09]; // m: so viel Umkreis (6 × ihr Radius, in diesen Grenzen) bleibt um kleine Strukturen, damit man sieht, wo man ist
atlas.quizRahme = (struktur) => {
  const v = atlas.viewer;
  if (!v) return;
  const punkt = struktur.typ === "punkt" && struktur.anker?.length;
  const rahmen = punkt ? { mitte: zielpunkt(struktur), radius: 0 } : v.rahmenVonObjekten(sichtbarVon(struktur).filter((id) => v.objekte.has(id)));
  if (!rahmen) return;
  const knochen = ["knochen", "teil"].includes(struktur.typ);
  if (knochen) v.fliegeZu(rahmen);
  else if (!v.liegtFrei(rahmen, punkt ? { mindest: 0 } : {})) v.fliegeZu({ ...rahmen, radius: Math.max(rahmen.radius, punkt ? QUIZ_UMFELD[1] : Math.min(Math.max(rahmen.radius * 6, QUIZ_UMFELD[0]), QUIZ_UMFELD[1])) });
};

// Quiz: Knochenfragen zeigen den Knochen isoliert (bei einem Punkt der zugehörige Knochen, der Punkt optimal im Blick).
// Das ist nur eine Sicht des Viewers: die Isolierung des Nutzers (`isolierung`), Ebenen und Region bleiben unberührt und
// kommen wieder, sobald `atlas.quizZeige(null)` oder eine Frage zu etwas anderem sie aufhebt (im Fokus: zurück auf den Pool).
const GEUEBT_START = 520; // erst fliegt die Kamera, dann leuchtet das Geübte auf
const GEUEBT_MIND = 0.3; // so viel Körper (m) ist um ein einzelnes kleines Stück herum zu sehen
const GEUEBT_BLICK = [0.18, 0.06, 1];
let quizIsoliert = false;
const isoliereWieVorher = () => atlas.viewer?.isoliere(isolierung.an ? isolierung.ids : null, { ganzeEbene: Boolean(isolierung.ebene) });
atlas.isoliereWieVorher = isoliereWieVorher; // für die Gelenkfragen der mündlichen Prüfung
/** Ende einer Runde: Das Geübte steht farbig im blassen Körper und leuchtet einmal nacheinander auf, von oben nach unten.
 *  Die nächste Auswahl (auch keine) hebt es wieder auf. `leuchten`: false zeigt es nur. */
atlas.zeigeGeuebtes = (ids, { leuchten = true, fliegen = true } = {}) => {
  const v = atlas.viewer;
  if (!v) return;
  const netze = [...new Set(ids.flatMap((id) => sichtbarVon(atlas.struktur(id))))].filter((id) => v.objekte.get(id)?.visible);
  if (!netze.length) return;
  const hoehe = new Map(netze.map((id) => [id, v.rahmenVonObjekten([id])?.mitte?.y ?? 0]));
  netze.sort((a, b) => hoehe.get(b) - hoehe.get(a));
  v.waehle({ ...atlas.struktur(netze[0]), gebiet: [], gebiet_schwach: [] }, { schild: false, mit: netze.slice(1) });
  const gewaehlt = v.gewaehlt;
  if (fliegen) {
    // Erst wenn die Karte steht: Über ihr ist dann genau so viel Platz, wie das Bild bekommt.
    let [unten, versuche] = [-1, 0];
    const fliege = () => {
      if (v.gewaehlt !== gewaehlt) return;
      const frei = freierTeil();
      if (frei.unten !== unten && ++versuche < 30) return (unten = frei.unten), requestAnimationFrame(fliege);
      v.passeEin(netze, { frei, rand: 18, richtung: GEUEBT_BLICK, mindest: GEUEBT_MIND });
    };
    requestAnimationFrame(fliege);
  }
  if (!leuchten || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const takt = Math.min(130, 900 / netze.length);
  const da = (eis) => v.gewaehlt === gewaehlt && v.zeigeMarkierung({ eis });
  netze.forEach((_, i) => setTimeout(() => da(netze.slice(0, i + 1)), GEUEBT_START + i * takt));
  setTimeout(() => da([]), GEUEBT_START + netze.length * takt + 700);
};
atlas.quizZeige = (struktur) => {
  const knochenArt = struktur && ["knochen", "teil", "punkt"].includes(struktur.typ);
  const ids = knochenArt ? sichtbarVon(struktur).filter((id) => atlas.viewer?.objekte.has(id)) : [];
  if (!ids.length || !atlas.viewer?.isoliere(ids)) {
    if (!fokusKugel) atlas.fokusRing(null);
    if (quizIsoliert) {
      quizIsoliert = false;
      if (fokusSichtbar) atlas.viewer?.isoliere(fokusSichtbar);
      else isoliereWieVorher();
    }
    return false;
  }
  quizIsoliert = true;
  if (struktur.typ === "punkt" && struktur.anker?.length) {
    atlas.viewer.zeigePunkt(struktur.anker);
    atlas.fokusRing(struktur); // Eis-Blau-Ring um den Punkt, bildschirmkonstant
  }
  else {
    const rahmen = atlas.viewer.rahmenVonObjekten(ids);
    if (rahmen) atlas.viewer.fliegeZu(rahmen);
  }
  return true;
};

// Ring um kleine Strukturen (Punkte, kurze Bänder): folgt der Struktur, auch während die Kamera gleitet.
let ringLauf = 0;
atlas.fokusRing = (struktur) => {
  const ring = document.getElementById("fokus-ring");
  const nr = ++ringLauf;
  let ziel = null;
  if (struktur && atlas.viewer) {
    if (struktur.typ === "punkt" || struktur.typ === "teil") ziel = struktur.anker?.[0] ?? null;
    else if (struktur.typ !== "nerv" && atlas.viewer.objekte.has(struktur.id) && (atlas.viewer.rahmenVonObjekten([struktur.id])?.radius ?? 1) < 0.05) ziel = struktur.id;
  }
  if (ring) ring.hidden = !ziel;
  if (!ziel || !ring) return;
  const schritt = () => {
    if (nr !== ringLauf) return;
    const p = atlas.viewer.bildschirmPosition(ziel);
    ring.style.transform = `translate(${p.x}px, ${p.y}px)`;
    ring.style.visibility = p.sichtbar ? "visible" : "hidden";
    requestAnimationFrame(schritt);
  };
  schritt();
};

/** Fokus beenden: Ansicht und Ebenen wie vorher. */
atlas.fokusAus = () => {
  fokusKugel = null;
  fokusSichtbar = null;
  quizIsoliert = false;
  atlas.fokusRing(null);
  isoliereWieVorher();
  const vorher = fokusEbenenVorher;
  fokusEbenenVorher = null;
  if (!vorher) return;
  for (const [ebene, an] of Object.entries(vorher)) if (!an && atlas.ebenenAn()[ebene]) atlas.zeigeEbene(ebene, false);
};

function stelleWiederHer(daten) {
  const kamera = atlas.viewer?.setzeKameraZustand(daten?.kamera) ?? false;
  if (typeof daten?.auswahl === "string") atlas.waehle(daten.auswahl, { fliegen: !kamera });
}

/** Nach dem Wechsel „Männlich | Weiblich“: Marker, Namensschild und Karte der Auswahl an der neuen Stelle, die Kamera bleibt. */
function zeigeAuswahlNeu() {
  const struktur = gewaehlt ? atlas.struktur(gewaehlt) : null;
  // Das gewählte Organ gibt es an diesem Körper nicht: Die Karte geht zu, die Harnblase wechselt zu ihrem Gegenstück.
  const hier = struktur && !atlas.quiz?.an() ? weiblich.gegenstueck(struktur.id) : struktur?.id;
  if (struktur && hier !== struktur.id) {
    if (isolierung.an && isolierung.ids.includes(struktur.id)) atlas.allesZeigen();
    return void atlas.waehle(hier, { fliegen: false });
  }
  atlas.viewer.zeigeMarker(marker(struktur));
  if (!struktur || atlas.quiz?.an()) return;
  atlas.viewer.waehle(struktur, { fliegen: false });
  engstellen.zeige(struktur);
  if (!document.getElementById("karte").hidden) zeigeKarte(struktur);
}

/** Marker: bei einer Auswahl die Knochenpunkte ihrer Knochen (ohne die Auswahl selbst), ohne Auswahl die der
 *  isolierten Knochen, sonst keine. */
function marker(struktur) {
  if (struktur) return markerFuer(sichtbarVon(struktur), struktur.id);
  return isolierung.an ? markerFuer(isolierung.ids, null) : [];
}

function markerFuer(knochen, ohne) {
  return (atlas.daten?.strukturen ?? [])
    .filter(
      (punkt) =>
        punkt.typ === "punkt" && punkt.id !== ohne && punkt.anker?.length && punkt.knochen?.some((id) => knochen.includes(id)),
    )
    .map((punkt) => ({ id: punkt.id, anker: punkt.anker, knochen: punkt.knochen }));
}

/** Inhalte der Entwicklungsfassung; die Einzeldatei bringt sie eingebettet mit. */
async function holeInhalte() {
  const antwort = await fetch("data/strukturen.json");
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return antwort.json();
}

async function ladeInhalte() {
  try {
    const daten = eingebetteteDaten(document) ?? (await holeInhalte());
    atlas.daten = { ...daten, strukturen: normalisiereOrgane(daten.strukturen) };
    suchindex = baueIndex(atlas.daten.strukturen);
    nachId = new Map(atlas.daten.strukturen.map((struktur) => [struktur.id, struktur]));
    ui.zeigeQuellen(Object.values(atlas.daten.quellen ?? {}));
    atlas.lernfilter = erstelleLernfilter({ fortschritt, nachId }); // „Ich lerne: Hüfte & Becken“, gilt für Quiz und Übungen
    atlas.quiz = erstelleQuiz({ atlas, ui, strukturen: atlas.daten.strukturen, gelenke: atlas.daten.gelenke ?? [], fortschritt, zufall: window.__quizZufall ?? Math.random }); // __quizZufall: eingespeister Zufall für die E2E-Tests
    atlas.pruefung = erstellePruefungsblatt({ atlas, fortschritt, strukturen: atlas.daten.strukturen, gelenke: atlas.daten.gelenke ?? [], zufall: window.__quizZufall ?? Math.random }); // Mündliche Prüfung üben (P9)
    const oeffnePruefung = atlas.pruefung.oeffne;
    atlas.pruefung.oeffne = (optionen) => (werbinich.beende(), seitenuebung.beende(), kennmuskeln.beende(), kette.beende(), wurzel.beende(), hoeren.beende(), puzzle.beende(), oeffnePruefung(optionen)); // Spiel und Prüfung schließen sich aus
    atlas.vergleich = erstelleVergleich({ atlas, strukturen: atlas.daten.strukturen }); // Verwechslungs-Trainer
    atlas.faelle = erstelleFaelleblatt({ atlas, fortschritt, strukturen: atlas.daten.strukturen }); // Fall-Modus (P4)
    await atlas.faelle.lade().catch((fehler) => console.error("Fälle nicht geladen:", fehler)); // ohne Fälle bleibt der Rest bedienbar
    // „Erklärungen“: im Hintergrund; wer schneller tippt, wartet am Knopf des Startbildschirms
    atlas.filme = import("./physiologie.js")
      .then(async ({ erstellePhysiologie }) => {
        const physiologie = erstellePhysiologie({ atlas });
        await physiologie.lade();
        atlas.physiologie = physiologie;
      })
      .catch((fehler) => {
        console.error("Erklärungen nicht geladen:", fehler);
        atlas.filmeFehlen = true;
        startseite.aktualisiere();
      });
    atlas.heute = erstelleHeute({ atlas, fortschritt, strukturen: atlas.daten.strukturen }); // Lernzentrale „Heute“ (P2)
    ui.verbindeQuiz({ beende: () => atlas.quiz.beende() });
    ui.verbindeEinstellungen({
      anzahl: () => atlas.quiz.anzahl(),
      zuruecksetzen: () => atlas.quiz.setzeZurueck(),
      stelleWiederHer: (stand) => atlas.quiz.stelleWiederHer(stand),
    });
    if (gewaehlt) zeigeKarte(atlas.struktur(gewaehlt));
    quizFreigeben();
  } catch (fehler) {
    console.error("Inhalte nicht geladen:", fehler);
    ui.zeigeHinweis("Die Inhalte konnten nicht geladen werden.");
  }
}

function quizFreigeben() {
  if (!atlas.quiz || !atlas.viewer) return;
  atlas.viewer.setzeKapselband(verwachsene(atlas.daten.strukturen), KAPSELBAND);
  quizFrei = true;
}

function aeussereEbene() {
  return anzeige.muskeln ? "muskeln" : anzeige.nerven ? "nerven" : anzeige.baender ? "baender" : anzeige.knochen ? "knochen" : anzeige.organe ? "organe" : "knochen";
}

/** Quelle eines Modells: seine Asset-Adresse (Einzeldatei), sonst eingebettete Bytes, sonst die Datei der
 *  Entwicklungsfassung. Eine Adresse lädt der Viewer per fetch mit echtem Ladestand. */
async function modellQuelle(name) {
  return modellUrls(document)?.[name] ?? (await eingebettetesModell(document, name)) ?? MODELLE[name];
}

/** Lädt eine Ebene einmal, mit allen ihren Dateien: eingebettet (Einzeldatei) oder als Datei
 *  (Entwicklungsfassung). Scheitert es, darf der nächste Versuch neu laden. */
function ladeEbene(name) {
  ebeneGeladen[name] ??= (async () => {
    const { ladeMitFortschritt } = await import("./viewer.js");
    const puffer = await Promise.all(
      (DATEIEN_DER_EBENE[name] ?? [name]).map(
        async (datei) => {
          const quelle = await modellQuelle(datei);
          return typeof quelle === "string" ? ladeMitFortschritt(quelle, () => {}) : quelle;
        },
      ),
    );
    const aussehen = Object.fromEntries(
      (atlas.daten?.strukturen ?? [])
        .filter((s) => s.aussehen || s.typ === "organ")
        .map((s) => [s.id, s.typ === "organ" ? organGewebe(s.system, s.durchsichtig) : s.aussehen]),
    );
    await atlas.viewer.ladeEbene(name, puffer, { aussehen });
  })().catch((fehler) => {
    delete ebeneGeladen[name];
    throw fehler;
  });
  return ebeneGeladen[name];
}

/** Bytes eines Modells außerhalb der Ebenen (Haut). */
async function ladeBytes(name) {
  const quelle = await modellQuelle(name);
  if (typeof quelle !== "string") return quelle;
  const { ladeMitFortschritt } = await import("./viewer.js");
  return ladeMitFortschritt(quelle, () => {});
}

const KONTEXT_HINWEIS = "3D-Ansicht wird neu aufgebaut …";

async function ladeAnsicht() {
  try {
    const { erstelleViewer } = await import("./viewer.js");
    atlas.viewer = await erstelleViewer(ui.ansicht, {
      modell: await modellQuelle("knochen"),
      beiFortschritt: (geladen, gesamt) => {
        ui.zeigeFortschritt(geladen, gesamt);
        start.fortschritt(geladen, gesamt);
      },
      beiFehler: (fehler) => {
        ui.zeigeFehler(fehler);
        start.fehler();
      },
    });
    // Im Quiz gewinnt kein durchscheinender Nerv den Tipp (sonst öffnete ein Tipp auf einen Muskel die Nervenkarte).
    atlas.viewer.nervVorrang = () => !atlas.quiz?.an() && !atlas.nervVorrangAus; // Fälle ohne gesuchten Nerv: er gewinnt nicht
    // Der Tipp auf den konstruierten Teil eines Nervs (`<id>__konstruiert`) liefert dieselbe ID wie der Nerv (userData.id).
    atlas.viewer.beiDoppeltipp(nimmWeg);
    atlas.viewer.verdeckt = (element) => !atlas.quiz?.an() && Boolean(element.closest?.("#karte"));
    atlas.viewer.beiWeggenommen((ids) => ui.zeigeWeg(ids.length));
    atlas.viewer.beiTipp((id, ort) => {
      zusatzGetippt = false;
      if (tippZiel) return tippZiel(id, ort);
      if (tasten.tippeMarker(ort)) return;
      zusatzGetippt = weiblich.tippe(ort) || gefaesse.tippe(ort) || lymphknoten.tippe(ort) || faszien.tippe(ort);
      if (!zusatzGetippt) atlas.waehle(id, { fliegen: false });
    });
    atlas.viewer.fremderTipp = () => zusatzGetippt;
    atlas.viewer.beiKontext((zustand) => {
      if (zustand === "verloren") ui.zeigeHinweis(KONTEXT_HINWEIS);
      else if (zustand === "zurueck") ui.verbirgHinweis(KONTEXT_HINWEIS);
      else ui.zeigeFehler(new Error("WebGL-Kontext verloren"));
    });
    ui.modellFertig();
    engstellen.aktualisiere(); // ein vor der Ansicht gewählter Nerv bekommt jetzt seine Marker
    start.fertig();
    start.beendet.then(() => startseite.modellDa());
    orientierung.starte();
    // Jetzt mit dem Knopf „Isolieren“; im Quiz öffnet sich keine Karte (sie würde den Namen verraten).
    if (gewaehlt && !atlas.quiz?.an()) zeigeKarte(atlas.struktur(gewaehlt));
    quizFreigeben();
  } catch (fehler) {
    ui.zeigeFehler(fehler);
    start.fehler();
    startseite.modellFehlt();
  }
}
