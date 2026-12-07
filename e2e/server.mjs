// Kleiner statischer Server für die E2E-Tests: liefert app/ aus, .glb als model/gltf-binary.
// `blobs` bildet Asset-Adressen des Artefakts (/_blob/…) auf Dateien unter der Wurzel ab.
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

export async function starteServer(wurzel, { blobs = {} } = {}) {
  const basis = resolve(wurzel);
  const server = createServer(async (anfrage, antwort) => {
    try {
      const pfad = decodeURIComponent(new URL(anfrage.url, "http://lokal").pathname);
      let datei = resolve(basis, "." + (pfad in blobs ? "/" + blobs[pfad] : pfad));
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
    url: `http://127.0.0.1:${server.address().port}/`,
    stop: () =>
      new Promise((fertig) => {
        server.closeAllConnections();
        server.close(fertig);
      }),
  };
}
