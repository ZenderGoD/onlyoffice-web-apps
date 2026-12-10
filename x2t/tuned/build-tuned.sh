#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Builds the TUNED x2t.js + x2t.wasm. Same as ../build.sh (from scratch, nothing cached), but with tuned/Dockerfile.
# usage: [X2T_DROP='<regex of library names>'] [X2T_LTO=1] tuned/build-tuned.sh [output-dir]   (default output: ./out-tuned)
# The default (nothing set) is the ACCEPTED tuned recipe: DjVu, XPS, OFD, iWork, HWP, EPUB, FB2, PDF and the DocxRenderer
# libraries are left out of the link, no LTO. X2T_DROP='' (set, empty) drops nothing. X2T_LTO=1 was tried and rejected
# (see README.md, "What was tried").
# Needs Docker with BuildKit (Docker 23+), about 15 GB of disk, 8 cores.
set -euo pipefail
HERE="$(dirname "$(readlink -f "$0")")"
CTX="$(dirname "$HERE")"
OUT="${1:-$CTX/out-tuned}"
JOBS="${JOBS:-$(nproc 2>/dev/null || echo 8)}"
DEFAULT_DROP='DjVuFile|XpsFile|OFDFile|IWorkFile|HWPFile|EpubFile|Fb2File|PdfFile|DocxRenderer'
rm -rf "$OUT"
START=$(date +%s)
docker build --no-cache --progress=plain -f "$HERE/Dockerfile" --build-arg "JOBS=$JOBS" \
  --build-arg "X2T_LTO=${X2T_LTO:-0}" --build-arg "X2T_DROP=${X2T_DROP-$DEFAULT_DROP}" \
  --target output --output "type=local,dest=$OUT" "$CTX"
echo "build seconds: $(( $(date +%s) - START ))" | tee "$OUT/BUILD-SECONDS.txt"
sha256sum "$OUT/x2t.js" "$OUT/x2t.wasm"
