#!/usr/bin/env bash
# Holt das weibliche Becken, die Beckenorgane und das Gesamtmodell mit der Brustdrüse (375 MB) aus dem Human Reference Atlas (HuBMAP, CC BY 4.0) in festem Stand nach
# daten/hra/ und prüft jede Datei gegen content/weiblich.toml. Die Dateien werden später nur als Daten gelesen.
set -euo pipefail

COMMIT=b036a91aaf7234f462b1249d4a5f4fb0e982f412
URL="https://raw.githubusercontent.com/hubmapconsortium/ccf-releases/${COMMIT}/v1.3/models"
WURZEL="$(cd "$(dirname "$0")/.." && pwd)"
GESAMT="https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/v1.10/assets/3d-vh-f-united.glb"
ZIEL="$WURZEL/daten/hra"
mkdir -p "$ZIEL"

sed -n 's/^"\{0,1\}\(VH_F_[A-Za-z_0-9.]*\)"\{0,1\} = "\([0-9a-f]\{64\}\)"$/\1 \2/p' "$WURZEL/content/weiblich.toml" | while read -r name summe; do
  datei="$ZIEL/$name.glb"
  if ! echo "$summe  $datei" | sha256sum -c - >/dev/null 2>&1; then
    quelle="$URL/$name.glb"; [ "$name" = "VH_F_United_v1.10" ] && quelle="$GESAMT"
    curl -fsSL --retry 4 -o "$datei.tmp" "$quelle"
    echo "$summe  $datei.tmp" | sha256sum -c - >/dev/null || { rm -f "$datei.tmp"; echo "Prüfsumme stimmt nicht: $name" >&2; exit 1; }
    mv "$datei.tmp" "$datei"
  fi
  echo "OK: $name"
done
