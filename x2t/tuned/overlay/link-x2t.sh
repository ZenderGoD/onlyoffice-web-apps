#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Inside the build container, from the core source root. Compiles X2tConverter's own sources and links x2t.js + x2t.wasm.
# TUNED copy: with X2T_DROP set (see embuild.sh) the dropped libraries' functions become "missing function" stubs in the
# glue (calling one aborts) instead of a link error; X2T_LTO=1 links with LTO.
# usage: link-x2t.sh [extra linker flag]...
set -euo pipefail
REPO="${REPO:-/repo}"
OPENSSL_LIB="$(pwd)/Common/3dParty/openssl/build/linux_64/lib"
EXTRA="${*:-}"
ENTRY=_main1   # the one function the browser worker calls
# Link options, one line each so the record is readable:
#   ALLOW_MEMORY_GROWTH  the heap grows on demand (a big document needs more than any fixed size)
#   STACK_SIZE=1 MiB     deep recursion in XML/format code (emscripten's default is 64 KiB)
#   FORCE_FILESYSTEM     keep the in-memory file system: the worker writes input files and reads results through FS
#   EXPORTED_FUNCTIONS   main1 is the one entry point the worker calls
#   EXPORTED_RUNTIME_METHODS  ccall and FS are what runtime/x2t-worker.js uses
"$REPO/tools/embuild.sh" \
  -q CONFIG+=x2t_wasm -q DEFINES+=DISABLE_ICU \
  -l "-sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=1048576 -sFORCE_FILESYSTEM=1" \
  -l "-sEXPORTED_FUNCTIONS=$ENTRY -sEXPORTED_RUNTIME_METHODS=ccall,FS" \
  -l "--pre-js $REPO/wasm-src/pre-js.js" \
  -l "-L$OPENSSL_LIB -lssl -lcrypto" \
  ${EXTRA:+-l "$EXTRA"} \
  ${X2T_DROP:+-l "-sERROR_ON_UNDEFINED_SYMBOLS=0"} \
  X2tConverter/build/Qt/X2tConverter.pro
BIN=build/bin/linux_64
[ -f "$BIN/x2t.js" ] || cp "$BIN/x2t" "$BIN/x2t.js"
ls -la "$BIN"
