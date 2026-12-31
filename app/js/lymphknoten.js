// Lymphknoten: Gruppen kleiner Knoten, grün, über den Muskeln durchscheinend wie die Gefäße. Knopf „Lymphknoten“ über der
// Ebene Nerven, beim Start aus; Steuerung, Karte und Laden wie bei den Gefäßen (gefaesse.js). Paarige Gruppen stehen nur rechts
// im Modell, die linke Seite wird gespiegelt. Quiz und Fortschritt kennen Lymphknoten nicht.
import { baueRoehren, erstelleZusatzebene, ladeZusatz } from "./gefaesse.js";
import { karteModell } from "./karte.js";

export const FARBE = 0x7fc65a;
const FANG = 14; // px: So weit daneben darf ein Tipp liegen, die Knoten sind nur 6 mm groß

export const ladeLymphknoten = (dokument, holen) => ladeZusatz("lymphknoten", dokument, holen);

/** Kartenmodell: wie jede andere Karte, dazu die Art. */
export const lymphknotenKarte = (gruppe, nachId) => ({ ...karteModell(gruppe, nachId), artwort: "Lymphknoten" });

const STIL = `
.karte[data-typ="lymphknoten"] { --ton: #a6dd84; }
.eintrag[data-typ="lymphknoten"]::before { background: #a6dd84; }
.vorschlaege .ebene[data-ebene="lymphknoten"] { color: #a6dd84; }`;

export function erstelleLymphknoten(umgebung) {
  const dokument = umgebung.dokument ?? document;
  dokument.head.append(Object.assign(dokument.createElement("style"), { textContent: STIL }));
  return erstelleZusatzebene(
    {
      name: "lymphknoten",
      titel: "Lymphknoten",
      nach: ".blatt-gefaesse",
      karte: lymphknotenKarte,
      verzeichnis: (strukturen) => strukturen, // die anderen Namen stehen schon in den Daten
      form: { farbe: () => FARBE, spiegeln: (gruppe) => gruppe.seite === "rechts", baue: baueRoehren, fang: FANG },
    },
    umgebung,
  );
}
