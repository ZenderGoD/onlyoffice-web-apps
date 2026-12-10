#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Builds x2t.js + x2t.wasm from ONLYOFFICE core v9.4.0.129 with the Dockerfile next to this file.
# usage: ./build.sh [output-dir]      (default: ./out)
# Needs Docker with BuildKit (Docker 23+). Takes about 20 minutes on 8 cores, needs about 15 GB of disk.
# The result directory holds x2t.js, x2t.wasm, RECORD.txt (every version/commit/hash), apt-versions.txt,
# x2t.wasm.interface.txt, libraries.txt, BUILD-LOG-summary.txt and BUILD-LOG.txt.gz.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-$HERE/out}"
JOBS="${JOBS:-$(nproc 2>/dev/null || echo 8)}"
rm -rf "$OUT"
START=$(date +%s)
# --no-cache: every build starts from the pinned base image and re-fetches every source; nothing is reused from
# an earlier build, which is what makes two runs comparable.
docker build --no-cache --progress=plain --build-arg "JOBS=$JOBS" --target output --output "type=local,dest=$OUT" "$HERE"
echo "build seconds: $(( $(date +%s) - START ))" | tee "$OUT/BUILD-SECONDS.txt"
sha256sum "$OUT/x2t.js" "$OUT/x2t.wasm"
