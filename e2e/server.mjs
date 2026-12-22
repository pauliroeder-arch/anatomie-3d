// Kleiner statischer Server für die E2E-Tests: liefert app/ aus, .glb als model/gltf-binary.
// `nurSeite`: wie claude.ai im Abfrage-Modus (Safari auf dem iPhone): Nur die Seite selbst kommt, jede weitere
// eigene Datei antwortet mit 403.
// `praefix`: z. B. "/lernatlas/": die Dateien liegen unter diesem Unterordner (GitHub-Pages-Projektseite), außerhalb 404.
// `eingriff(pfad, antwort)`: darf eine Anfrage selbst beantworten (dann true), z. B. Ausfall oder hängendes Netz nachstellen.
// `blobs`: Pfad (z. B. "/_blob/<id>") → Datei; diese Pfade antworten auch bei `nurSeite`, wie die Artifact-Assets.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";

const ARTEN = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".glb": "model/gltf-binary",
};

export async function starteServer(wurzel, { nurSeite = false, blobs = {}, praefix = "/", eingriff } = {}) {
  const basis = resolve(wurzel);
  const server = createServer(async (anfrage, antwort) => {
    try {
      let pfad = decodeURIComponent(new URL(anfrage.url, "http://lokal").pathname);
      if (await eingriff?.(pfad, antwort)) return;
      if (Object.hasOwn(blobs, pfad)) {
        const inhalt = await readFile(blobs[pfad]);
        antwort.writeHead(200, { "content-type": "application/octet-stream", "content-length": inhalt.length, "cache-control": "no-store" });
        antwort.end(anfrage.method === "HEAD" ? undefined : inhalt);
        return;
      }
      if (praefix !== "/") {
        if (!pfad.startsWith(praefix)) throw new Error("außerhalb des Unterordners");
        pfad = "/" + pfad.slice(praefix.length);
      }
      if (nurSeite && pfad !== "/" && pfad !== "/index.html") {
        antwort.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
        antwort.end("verboten");
        return;
      }
      let datei = resolve(basis, "." + pfad);
      if (datei !== basis && !datei.startsWith(basis + sep)) throw new Error("außerhalb der Wurzel");
      if ((await stat(datei)).isDirectory()) datei = join(datei, "index.html");
      const inhalt = await readFile(datei);
      antwort.writeHead(200, {
        "content-type": ARTEN[extname(datei)] ?? "application/octet-stream",
        "content-length": inhalt.length,
        "cache-control": "no-store",
      });
      antwort.end(anfrage.method === "HEAD" ? undefined : inhalt);
    } catch {
      antwort.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      antwort.end("nicht gefunden");
    }
  });
  await new Promise((fertig) => server.listen(0, "127.0.0.1", fertig));
  return {
    url: `http://127.0.0.1:${server.address().port}${praefix}`,
    stop: () =>
      new Promise((fertig) => {
        server.closeAllConnections();
        server.close(fertig);
      }),
  };
}
