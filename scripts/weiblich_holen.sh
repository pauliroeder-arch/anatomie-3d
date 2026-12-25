#!/usr/bin/env bash
# Holt das weibliche Becken und die Beckenorgane aus dem Human Reference Atlas (HuBMAP, CC BY 4.0) in festem Stand nach
# daten/hra/ und prüft jede Datei gegen content/weiblich.toml. Die Dateien werden später nur als Daten gelesen.
set -euo pipefail

COMMIT=b036a91aaf7234f462b1249d4a5f4fb0e982f412
URL="https://raw.githubusercontent.com/hubmapconsortium/ccf-releases/${COMMIT}/v1.3/models"
WURZEL="$(cd "$(dirname "$0")/.." && pwd)"
ZIEL="$WURZEL/daten/hra"
mkdir -p "$ZIEL"

sed -n 's/^\(VH_F_[A-Za-z_]*\) = "\([0-9a-f]\{64\}\)"$/\1 \2/p' "$WURZEL/content/weiblich.toml" | while read -r name summe; do
  datei="$ZIEL/$name.glb"
  if ! echo "$summe  $datei" | sha256sum -c - >/dev/null 2>&1; then
    curl -fsSL --retry 4 -o "$datei.tmp" "$URL/$name.glb"
    echo "$summe  $datei.tmp" | sha256sum -c - >/dev/null || { rm -f "$datei.tmp"; echo "Prüfsumme stimmt nicht: $name" >&2; exit 1; }
    mv "$datei.tmp" "$datei"
  fi
  echo "OK: $name"
done
