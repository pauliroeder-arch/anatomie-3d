// Offline-Vorrat der Web-Ausgabe, Seite der App: scripts/web.mjs setzt BAU davor und hängt das Skript an die Seite.
// Läuft erst nach dem Start im Hintergrund. Scheitert irgendetwas, bleibt die App online wie bisher.
const pause = (ms) => new Promise((fertig) => setTimeout(fertig, ms));
const ruhe = () => new Promise((fertig) => (window.requestIdleCallback ? requestIdleCallback(fertig, { timeout: 5000 }) : setTimeout(fertig, 500)));

/** Nachricht an den Service Worker mit Antwort; null, wenn keine kommt. */
function frage(dienst, daten, frist = 120_000) {
  const kanal = new MessageChannel();
  const antwort = new Promise((fertig) => (kanal.port1.onmessage = (e) => fertig(e.data)));
  dienst.postMessage(daten, [kanal.port2]);
  return Promise.race([antwort, pause(frist).then(() => null)]).finally(() => kanal.port1.close());
}

/** Wartet, bis der Service Worker dieses Baus zuständig ist; null, wenn es ein anderer bleibt (z. B. zweiter Tab offen). */
async function passender(anmeldung) {
  for (let i = 0; i < 300; i += 1) {
    const stand = anmeldung.active && (await frage(anmeldung.active, { typ: "stand", bau: BAU }, 5000));
    if (stand?.passt) return stand;
    anmeldung.waiting?.postMessage({ typ: "uebernimm", bau: BAU });
    if (i > 5 && !anmeldung.installing && !anmeldung.waiting) return null;
    await pause(1000);
  }
  return null;
}

async function offlineVorrat() {
  if (!navigator.serviceWorker) return;
  await window.__atlas?.bereit;
  await pause(1500);
  await ruhe();
  const sparen = navigator.connection?.saveData === true;
  const basis = new URL("./", location.href).href;
  let anmeldung;
  if (sparen) {
    anmeldung = await navigator.serviceWorker.getRegistration(basis);
    if (anmeldung?.scope !== basis) return; // nichts da, oder der Service Worker einer anderen Seite
  } else {
    anmeldung = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
    await anmeldung.update().catch(() => {}); // ohne Netz: der vorhandene bleibt
  }
  const stand = await passender(anmeldung);
  if (!stand) return;
  if (stand.fehlend.length && sparen) return;
  for (const url of stand.fehlend) {
    await ruhe();
    if (!(await frage(anmeldung.active, { typ: "lade", url }))?.ok) return; // Netz weg oder Speicher voll: nächster Start versucht es wieder
  }
  document.getElementById("offline-zeile").hidden = false;
  if (!sparen) anmeldung.active.postMessage({ typ: "schrift" });
}
offlineVorrat().catch((fehler) => console.info("Offline-Vorrat nicht verfügbar:", fehler));
