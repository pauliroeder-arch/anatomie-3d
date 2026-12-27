import { test } from "node:test";
import assert from "node:assert/strict";
import { bewegungenAusSaetzen } from "../app/js/bewegungssaetze.js";

const FAELLE = {
  "abduziert den Oberschenkel": ["Abduktion"], "Er adduziert und extendiert im Hüftgelenk": ["Adduktion", "Extension"],
  "supiniert den Unterarm": ["Supination"], "proniert": ["Pronation"], "eleviert die Scapula": ["Elevation"],
  "rotiert den Arm nach außen": ["Außenrotation"], "dreht das Bein nach innen": ["Innenrotation"], "Außendreher": ["Außenrotation"],
  "streckt die Hüfte und rotiert sie nach außen": ["Außenrotation"], "dreht die Handfläche nach oben": ["Supination"],
  "dreht den Unterarm nach innen": ["Pronation"], "dreht den Kopf zur Gegenseite": ["Rotation"], "dreht den Rumpf nach außen": ["Rotation"],
  "hebt den Fuß": ["Dorsalextension"], "zieht die Fußspitze hoch": ["Dorsalextension"], "senkt den Fuß": ["Plantarflexion"],
  "zieht den Fuß nach unten": [], "beugt den Fuß plantarwärts": ["Plantarflexion"], "hebt die Ferse an": ["Plantarflexion"], "Plantarbeuger": ["Plantarflexion"],
  "hebt den inneren Fußrand": ["Supination"], "hebt den äußeren Fußrand": ["Pronation"],
  "zieht das Bein heran": ["Adduktion"], "hebt den Arm zur Seite": ["Abduktion"], "führt den Arm nach vorne": ["Anteversion"], "zieht den Arm nach hinten": ["Retroversion"],
  "hebt das Schulterblatt": ["Elevation"], "zieht die Schulterblätter zusammen": ["Retraktion"], "zieht die Scapula zur Wirbelsäule": ["Retraktion"], "senkt die Schulter": ["Depression"],
  "Adduktion der Scapula": ["Retraktion"], "neigt den Kopf zur selben Seite": ["Seitneigung"], "Neigung des Rumpfes zur gleichen Seite": ["Seitneigung"], "schwacher Streckmuskel": ["Extension"], "hilft beim Einatmen": ["Inspiration"],
  "hebt die Rippen": ["Elevation"], "abduziert nicht": [], "": [], "der wichtigste Muskel am Arm": [],
};

test("Funktion in Sätzen: jede Beschreibung führt zur Bewegung der Karten", () => {
  for (const [satz, soll] of Object.entries(FAELLE)) assert.deepEqual(bewegungenAusSaetzen(satz), soll, satz);
  assert.deepEqual(bewegungenAusSaetzen(null), []);
});
