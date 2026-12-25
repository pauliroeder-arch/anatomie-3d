// Was eine Übung am Modell verstellt und am Ende wiederherstellt: Region, Blick und die Infokarte, die ihr weicht.

/** Karte weichen lassen, Region und Blick merken und das ganze Modell zeigen. → für `stelleLageHer`. */
export function raeumeLage(atlas, fenster) {
  atlas.karteWeicht?.(); // zuerst: Sie merkt sich den Blick, den der Wechsel der Region verstellt
  const lage = { region: atlas.region(), kamera: atlas.viewer.kameraZustand(), breite: fenster.innerWidth };
  if (lage.region !== "alle") atlas.setzeRegion("alle");
  atlas.allesZeigen();
  return lage;
}

/** Alles wieder wie vorher. Wurde inzwischen eine andere Region gewählt, gilt die, samt ihrem Blick.
 *  `zurueck` false: Es kommt schon etwas anderes, Karte und Blick gehören dann ihm. */
export function stelleLageHer(atlas, fenster, lage, zurueck = true) {
  if (!zurueck) return void atlas.karteKehrtZurueck?.(false);
  if (atlas.region() === "alle") {
    if (lage.region !== "alle") atlas.setzeRegion(lage.region);
    if (lage.breite === fenster.innerWidth) atlas.viewer.setzeKameraZustand(lage.kamera);
    else if (lage.region === "alle") atlas.viewer.setzeAnsichtZurueck(); // gedreht: Der alte Blick passt nicht mehr, der der Region schon
  }
  atlas.karteKehrtZurueck?.();
  atlas.viewer.aktualisiereFrei(); // die Karte der Übung ist weg: Das Bild rückt wieder in die Mitte
}
