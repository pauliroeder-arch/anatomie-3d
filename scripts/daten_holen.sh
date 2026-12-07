#!/usr/bin/env bash
# Holt die Z-Anatomy-Daten in festem Stand und prüft sie.
# Aufruf: scripts/daten_holen.sh [pfad/zu/Z-Anatomy.zip]   (ohne Pfad wird geladen)
# Aus dem Archiv wird nur Startup.blend entpackt. Die Datei wird später nur als Daten gelesen.
set -euo pipefail

COMMIT=767f14e0a4dfc55aa7c3455685b62339a4faec99
URL="https://raw.githubusercontent.com/Z-Anatomy/Models-of-human-anatomy/${COMMIT}/Z-Anatomy.zip"
ZIP_SHA=e029688545627bd0214b269e1063143abb580aad72b2c2445d6d8a9a0d9da736
BLEND_SHA=9f08a17ea0115fed80b2a73ecdf0a1bc2ab2f6956f37c593ce23d513ea35afcd

ZIEL="$(cd "$(dirname "$0")/.." && pwd)/daten"
mkdir -p "$ZIEL"
ZIP="${1:-$ZIEL/Z-Anatomy.zip}"

if [ ! -f "$ZIP" ]; then
  echo "Lade $URL"
  curl -fL --retry 4 -o "$ZIP" "$URL"
fi

echo "$ZIP_SHA  $ZIP" | sha256sum -c - >/dev/null || { echo "Prüfsumme des Archivs stimmt nicht: $ZIP" >&2; exit 1; }

TMP="$ZIEL/Startup.blend.tmp"
rm -f "$TMP"
unzip -p "$ZIP" "Z-Anatomy/Startup.blend" > "$TMP"
echo "$BLEND_SHA  $TMP" | sha256sum -c - >/dev/null || { rm -f "$TMP"; echo "Prüfsumme von Startup.blend stimmt nicht" >&2; exit 1; }
rm -f "$ZIEL/Startup.blend"
mv "$TMP" "$ZIEL/Startup.blend"
echo "OK: $ZIEL/Startup.blend"
