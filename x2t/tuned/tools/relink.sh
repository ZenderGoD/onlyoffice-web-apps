#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Link-only experiments, inside the build container, on the libraries the baseline build already made: runs the same
# link command the baseline Makefile uses (same objects, same flags, same libraries), with changes given here.
# usage: relink.sh <out-dir> <omit-regex|-> [extra em++ flag]...
#   omit-regex  library names (without lib/.a) left out of the link, e.g. 'DjVuFile|XpsFile'; '-' = leave none out
# The baseline link is not touched: output goes to <out-dir> only.
set -euo pipefail
OUT="${1:?out dir}"; OMIT="${2:?omit regex or -}"; shift 2
EXTRA=("$@")
Q=/work/core/X2tConverter/build/Qt
# shellcheck disable=SC1091
. /emsdk/emsdk_env.sh >/dev/null 2>&1
mk() { echo 'print-%: ; @echo $($*)' | make -s --no-print-directory -C "$Q" -f Makefile -f - "print-$1"; }
OBJECTS=$(mk OBJECTS); LFLAGS=$(mk LFLAGS); LIBS=$(mk LIBS)
# em-link.sh drops the rpath options anyway; take them out here so the shell does not expand their $ORIGIN
LFLAGS=$(printf '%s' "$LFLAGS" | sed -E 's/-Wl,-rpath,[^ ]*ORIGIN[^ ]*//g')
# the Makefile's relative paths are relative to $Q
if [ "$OMIT" != "-" ]; then
  LIBS=$(printf '%s\n' "$LIBS" | tr ' ' '\n' | grep -v -E "^-l($OMIT)$" | tr '\n' ' ')
fi
mkdir -p "$OUT"
START=$(date +%s)
( cd "$Q" && eval "/repo/tools/em-link.sh $LFLAGS ${EXTRA[*]:-} -o '$OUT/x2t.js' $OBJECTS $LIBS" )
echo "link seconds: $(( $(date +%s) - START ))"
ls -l "$OUT"
