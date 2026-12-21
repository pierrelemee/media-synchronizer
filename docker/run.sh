#!/bin/sh
# Runs `node dist/main.mjs "$@"` once, or every $DELAY when it is set.
# DELAY is a number followed by a unit: s (seconds), m (minutes), h (hours) or d (days), e.g. 60s, 5m, 3h.
# DELAY is the time between two starts: a run that takes longer than DELAY is followed at once by the next one.
set -eu

run() {
    node --enable-source-maps /app/dist/main.mjs "$@" || echo "run failed with exit code $?" >&2
}

if [ -z "${DELAY:-}" ]; then
    exec node --enable-source-maps /app/dist/main.mjs "$@"
fi

value=${DELAY%?}
case "$DELAY" in
    *s) factor=1 ;;
    *m) factor=60 ;;
    *h) factor=3600 ;;
    *d) factor=86400 ;;
    *) value='' ;;
esac
case "$value" in
    '' | *[!0-9]*)
        echo "Invalid DELAY \"$DELAY\": expected a number followed by s, m, h or d (e.g. 60s, 5m, 3h)" >&2
        exit 2
        ;;
esac
interval=$((value * factor))
if [ "$interval" -le 0 ]; then
    echo "Invalid DELAY \"$DELAY\": must be greater than 0" >&2
    exit 2
fi

# Stop between runs on docker stop; a run in progress is interrupted too.
trap 'echo "Stopping"; kill "$child" 2>/dev/null; exit 0' TERM INT

while :; do
    start=$(date +%s)
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] media-synchronizer $*"
    run "$@" &
    child=$!
    wait "$child" || true
    remaining=$((interval - ($(date +%s) - start)))
    if [ "$remaining" -gt 0 ]; then
        echo "Next run in ${remaining}s"
        sleep "$remaining" &
        child=$!
        wait "$child" || true
    fi
done
