import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const lies = (pfad) => readFile(new URL(`../${pfad}`, import.meta.url), "utf8");

test("claude:search nennt beide Beine und das Isolieren", async () => {
  const html = await lies("app/index.html");
  const suche = html.match(/<meta name="claude:search" content="([^"]*)">/)?.[1];
  assert.ok(suche, "claude:search fehlt");
  assert.match(suche, /beiden Beinen/);
  assert.match(suche, /isoliert/);
  assert.match(suche, /Muskelebene/);
  assert.match(suche, /Sehnen/);
  assert.match(suche, /Bandebene/);
  assert.match(suche, /Gelenkknorpel/);
});

test("Beschreibung der 3D-Ansicht nennt beide Beine", async () => {
  const html = await lies("app/index.html");
  const label = html.match(/<div id="ansicht"[^>]*aria-label="([^"]*)"/)?.[1];
  assert.ok(label, "aria-label der 3D-Ansicht fehlt");
  assert.match(label, /und beide Beine$/);
  assert.match(label, /Knochen, Bänder, Nerven, Muskeln und Organe/);
});

test("Kein Text nennt nur das rechte Bein", async () => {
  for (const pfad of ["app/index.html", "README.md", "LICENSE-DATEN.md"]) {
    assert.doesNotMatch(await lies(pfad), /rechte[ms]? Bein/, pfad);
  }
});

test("Quellen nennen die Modelle aus Z-Anatomy", async () => {
  const html = await lies("app/index.html");
  assert.match(html, /<p>Die Knochen, Bänder, Muskeln, Nerven, Gefäße, Lymphknoten, Organe, Faszien sowie Arm und Rumpf stammen aus <a href="https:\/\/github\.com\/Z-Anatomy\//);
  // „geglättet“ gilt nur für die Knochen: Bänder entstehen aus den Z-Anatomy-Modifiern, Muskeln sind ungeglättet.
  assert.doesNotMatch(html, /Die Modelldatei dieser App ist daraus abgeleitet \([^)]*geglättet/);
  assert.match(html, /Knochen geglättet/);
  assert.match(html, /Bänder mit den Modifiern von Z-Anatomy/);
  assert.match(html, /Muskeln ungeglättet/);
  assert.match(html, /Der Gelenkknorpel ist erzeugt und vereinfacht dargestellt/);
  assert.match(html, /Sehnen[^<]*nach den Materialien von Z-Anatomy/);
  // Verändertes Modell: Die Rectus-femoris-Sehne ist über die Patella gelegt; Seite und Lizenzdatei sagen es
  assert.match(html, /M\. rectus femoris[^<]*über die Patella gelegt[^<]*„eingelagert in Quadricepssehne“/);
  const lizenz = await lies("LICENSE-DATEN.md");
  assert.match(lizenz, /das Muskelmodell `app\/models\/muskeln\.glb`/);
  assert.match(lizenz, /\*\*Muskeln:\*\*/);
  assert.match(lizenz, /M\. rectus femoris[^\n]*über die Patella gelegt/);
  assert.match(lizenz, /das Bandmodell `app\/models\/baender\.glb`/);
  assert.match(lizenz, /\*\*Bänder:\*\*[^\n]*Modifier[^\n]*Lig\. patellae[^\n]*M\. rectus femoris[^\n]*Verhältnis 0,5/);
  assert.match(lizenz, /Ansatzflächen `app\/models\/ansaetze\.glb`/);
  assert.match(lizenz, /das Gefäßmodell `app\/models\/gefaesse\.glb`/);
  assert.match(lizenz, /das Faszienmodell `app\/models\/faszien\.glb`/);
  assert.match(lizenz, /das Lymphknotenmodell `app\/models\/lymphknoten\.glb`/);
  assert.match(lizenz, /\*\*Lymphknoten:\*\*[^\n]*Z-Anatomy[^\n]*vergrößert[^\n]*CC BY-SA 4\.0/);
  assert.match(lizenz, /\*\*Gefäße:\*\*[^\n]*Z-Anatomy[^\n]*Röhren[^\n]*CC BY-SA 4\.0/);
  assert.match(lizenz, /das Knorpelmodell `app\/models\/knorpel\.glb`/);
  assert.match(lizenz, /\*\*Gelenkknorpel:\*\*[^\n]*nicht aus Z-Anatomy[^\n]*Gelenkspalt[^\n]*Bewegung[^\n]*vereinfacht/);
});
