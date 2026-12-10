#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Runs the x2t smoke test (tests/smoke-x2t.mjs: 5 synthetic files x 2 directions x 2 passes = 20 conversions) against
# one built x2t.js + x2t.wasm and, if a reference run exists, compares every output file byte by byte.
# usage: run-smoke.sh <dist-dir with x2t.js and x2t.wasm> <label> [reference-label] [smoke-root]
# Needs: node 20+, python3. Output: <smoke-root>/<label>/ (all converted files, results.json).
# The converter worker is the one this repository ships (runtime/x2t-worker.js); set X2T_WORKER to use another copy.
set -uo pipefail
DIST="${1:?dist dir}"; LABEL="${2:?label}"; REF="${3:-}"
HERE="$(dirname "$(readlink -f "$0")")"
REPO="$(dirname "$(dirname "$HERE")")"      # the x2t/ directory (the folder that holds tests/ and tuned/)
ROOT="${4:-${TMPDIR:-/tmp}/x2t-smoke}"
T="$REPO/tests"
WORKER="${X2T_WORKER:-}"
if [ -z "$WORKER" ]; then
  if [ -f "$T/x2t-worker.js" ]; then WORKER="$T/x2t-worker.js"; else WORKER="$REPO/../runtime/x2t-worker.js"; fi
fi
mkdir -p "$ROOT"
[ -d "$ROOT/fixtures" ] || python3 -I "$T/make-fixtures.py" "$ROOT/fixtures" >/dev/null
rm -rf "$ROOT/$LABEL"
node "$T/smoke-x2t.mjs" "$DIST" "$WORKER" "$ROOT/fixtures" "$ROOT" "$LABEL" > "$ROOT/$LABEL.log" 2>&1
rc=$?
ok=$(grep -c 'toBin' "$ROOT/$LABEL.log" || true)
echo "smoke $LABEL: exit=$rc, conversions ok (file#pass lines): $ok of 10 (each line = to-bin + from-bin = 2 conversions)"
grep -E ' init ' "$ROOT/$LABEL.log" | cut -c1-200
if [ -n "$REF" ] && [ -d "$ROOT/$REF" ]; then
  python3 -I "$HERE/compare-strict.py" "$ROOT" "$REF" "$LABEL"
fi
exit $rc
