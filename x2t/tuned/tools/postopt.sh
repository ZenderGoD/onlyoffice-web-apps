#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Variant A (post-link): runs binaryen's wasm-opt over the baseline x2t.wasm. Imports, exports and the glue x2t.js are not
# touched (same names, same interface), only the code inside changes. Runs inside the build container.
# usage: postopt.sh <baseline-dir> <out-dir> <wasm-opt flag>...
set -euo pipefail
IN="${1:?baseline dir}"; OUT="${2:?out dir}"; shift 2
mkdir -p "$OUT"
cp "$IN/x2t.js" "$OUT/x2t.js"
START=$(date +%s)
# features the baseline uses (emscripten 4.0.11 defaults); no features section is written by emscripten here
/emsdk/upstream/bin/wasm-opt "$IN/x2t.wasm" -o "$OUT/x2t.wasm" \
  --enable-sign-ext --enable-mutable-globals --enable-nontrapping-float-to-int --enable-bulk-memory --enable-multivalue \
  "$@"
echo "wasm-opt $* seconds: $(( $(date +%s) - START ))"
ls -l "$OUT/x2t.wasm"
