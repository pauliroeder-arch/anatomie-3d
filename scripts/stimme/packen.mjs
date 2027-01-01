// Packt die eingesprochenen Sätze (daten/stimme/klips/<kennung>.wav, aus sprechen.py) in MP3-Pakete app/stimme/NN.mp3 und schreibt
// das Verzeichnis app/data/stimme.json. Benachbarte Muskeln liegen im selben Paket: Wer nur die Hüfte lernt, lädt wenig.
// Liegt zu einem Satz mit `gepackt` keine WAV-Datei da, kommt sein Stück unverändert aus dem bisherigen Paket.
// Fehlt auch das, bricht das Packen ab (mit --unvollstaendig nicht: dann liest dort die Stimme des Geräts).
// Aufruf: node scripts/stimme/packen.mjs [--unvollstaendig]
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { liesVerzeichnis } from "../../app/js/stimme.js";

const PAKET = 500_000; // Bytes, ab da beginnt ein neues Paket
const starte = promisify(execFile);
// Stille am Rand weg, ein hartes Ende weich ausgeblendet, gleiche Lautheit, 32 kbit/s mono; ohne Kopfdaten, damit jedes Stück aus dem Paket für sich abspielbar ist
const RAND = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.08";
const filter = (nachlauf) => `${RAND},areverse,${RAND},afade=t=in:d=0.04,areverse,apad=pad_dur=${nachlauf},loudnorm=I=-18:TP=-2:LRA=7,aresample=24000`;

export async function alsMp3(wav) {
  // loudnorm (ffmpeg 6.1) hängt bei einzelnen Satzlängen für immer: Dann hilft ein anderer Nachlauf
  for (const nachlauf of [0.05, 0.08, 0.11]) {
    const args = ["-nostdin", "-v", "error", "-i", wav, "-af", filter(nachlauf), "-ac", "1", "-c:a", "libmp3lame", "-b:a", "32k", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "-"];
    const { stdout } = await starte("ffmpeg", args, { encoding: "buffer", maxBuffer: 1e8, timeout: 15_000 }).catch((fehler) => {
      if (!fehler.killed) throw fehler;
      return { stdout: null };
    });
    if (stdout?.length) return stdout;
  }
  throw new Error(`${wav} lässt sich nicht umwandeln`);
}

/** Die Stücke der bisherigen Pakete: Kennung → MP3. lies(url) gibt die Bytes eines Pakets. */
export async function bisherige(verzeichnis, lies) {
  const pakete = new Map(await Promise.all(verzeichnis.pakete.map(async ({ url }) => [url, await lies(url)])));
  return new Map([...liesVerzeichnis(verzeichnis)].map(([k, { url, von, bis }]) => [k, pakete.get(url).subarray(von, bis)]));
}

/** [{ kennung, mp3 }] in Reihenfolge → { dateien: [{ name, bytes }], verzeichnis }. */
export function packe(klips, grenze = PAKET) {
  const dateien = [];
  const verzeichnis = { pakete: [] };
  let offen = null;
  for (const { kennung: k, mp3 } of klips) {
    if (!offen || offen.laenge >= grenze) dateien.push((offen = { name: `${String(dateien.length + 1).padStart(2, "0")}.mp3`, teile: [], liste: [], laenge: 0 }));
    offen.teile.push(mp3);
    offen.liste.push(k + mp3.length.toString(36));
    offen.laenge += mp3.length;
  }
  for (const d of dateien) verzeichnis.pakete.push({ url: `stimme/${d.name}`, klips: d.liste.join(" ") });
  return { dateien: dateien.map(({ name, teile }) => ({ name, bytes: Buffer.concat(teile) })), verzeichnis };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const quelle = new URL("../../daten/stimme/", import.meta.url);
  const ziel = new URL("../../app/stimme/", import.meta.url);
  const texte = JSON.parse(await readFile(new URL("texte.json", quelle), "utf8"));
  const kennungen = texte.map((t) => t.kennung);
  if (new Set(kennungen).size !== kennungen.length) throw new Error("Zwei Sätze haben dieselbe Kennung");
  const pfad = (k) => fileURLToPath(new URL(`klips/${k}.wav`, quelle));
  const alt = JSON.parse(await readFile(new URL("../../app/data/stimme.json", import.meta.url), "utf8"));
  const vorrat = await bisherige(alt, (url) => readFile(new URL(`../../app/${url}`, import.meta.url)));
  const gepackt = new Set(texte.filter((t) => t.gepackt && vorrat.has(t.kennung)).map((t) => t.kennung));
  const fehlend = texte.filter(({ kennung: k }) => !existsSync(pfad(k)) && !gepackt.has(k));
  if (fehlend.length && !process.argv.includes("--unvollstaendig")) throw new Error(`${fehlend.length} Sätze sind nicht eingesprochen, z. B. „${fehlend[0].text}“`);
  const da = kennungen.filter((k) => existsSync(pfad(k)) || gepackt.has(k));
  const klips = [];
  for (let i = 0; i < da.length; i += 4) klips.push(...(await Promise.all(da.slice(i, i + 4).map(async (k) => ({ kennung: k, mp3: existsSync(pfad(k)) ? await alsMp3(pfad(k)) : vorrat.get(k) })))));
  const { dateien, verzeichnis } = packe(klips);
  await mkdir(ziel, { recursive: true });
  for (const alt of await readdir(ziel)) if (/^\d\d\.mp3$/.test(alt)) await rm(new URL(alt, ziel));
  for (const { name, bytes } of dateien) await writeFile(new URL(name, ziel), bytes);
  await writeFile(new URL("../../app/data/stimme.json", import.meta.url), `${JSON.stringify(verzeichnis, null, 1)}\n`);
  console.log(`${klips.length} Sätze in ${dateien.length} Paketen, ${(dateien.reduce((n, d) => n + d.bytes.length, 0) / 1e6).toFixed(1)} MB`);
}
