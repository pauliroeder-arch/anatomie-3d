#!/usr/bin/env bash
# Browsertests auf einer eigenen Kopie des letzten Commits; im Repo kann man weiterarbeiten.
# Aufruf: scripts/e2e-alle.sh [-a arbeiter] [name …]   z. B. scripts/e2e-alle.sh quiz pruefung; ohne Namen alle Dateien aus e2e/.
# Alle mit 2 Arbeitern dauern etwa anderthalb Stunden: im Hintergrund starten. Eine Zeile je Datei, rote Tests einzeln; Logs in build/e2e/.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"; AUS="$REPO/build/e2e"; KOPIE="$AUS/kopie"; ARBEITER=2
if [ "${1:-}" = "-a" ]; then ARBEITER="$2"; shift 2; fi
mkdir -p "$AUS"
exec 9>"$AUS/laeuft"; flock -n 9 || { echo "Es läuft schon ein Durchgang." >&2; exit 2; }
git -C "$REPO" worktree prune
[ -d "$KOPIE" ] || git -C "$REPO" worktree add -q --detach "$KOPIE"
git -C "$KOPIE" checkout -q -f --detach "$(git -C "$REPO" rev-parse HEAD)"
for n in node_modules .venv; do [ -e "$KOPIE/$n" ] || ln -sfn "$REPO/$n" "$KOPIE/$n"; done
if [ $# -eq 0 ]; then set -- $(cd "$KOPIE/e2e" && ls ./*.test.mjs | sed 's#^\./##; s/\.test\.mjs$//'); fi
rm -f "${AUS:?}"/*.log; cd "$KOPIE"; echo "Stand $(git log -1 --format='%h %s'), $# Dateien"
eine() {
  local a=$SECONDS r=0; timeout 1800 node --test --test-concurrency=1 --test-reporter=tap "e2e/$1.test.mjs" > "$2/$1.log" 2>&1 9>&- || r=$?
  echo "$1 exit=$r $(grep -E '^# (pass|fail) ' "$2/$1.log" | tr '\n' ' ') $((SECONDS - a))s"; grep -E '^ *not ok' "$2/$1.log" || true
}
export -f eine
printf '%s\n' "$@" | nice xargs -P "$ARBEITER" -I{} bash -c 'eine "$1" "$2"' _ {} "$AUS"
cat "$AUS"/*.log | awk '/^# pass/{p+=$3} /^# fail/{f+=$3} END{print "FERTIG: " p " grün, " f " rot"; exit f>0}'
