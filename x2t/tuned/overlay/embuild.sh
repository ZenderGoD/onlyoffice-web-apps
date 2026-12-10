#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Our own qmake-to-emscripten driver (written for this repo; not copied from any other recipe).
# ONLYOFFICE core describes every library in a qmake .pro file. qmake only writes the Makefile here;
# the compiler, archiver and linker are replaced with emscripten's, and make does the work.
#
# usage: embuild.sh [-q <qmake arg>]... [-c <extra cflag>]... [-l <extra ldflag>]... <path/to/project.pro>
# run from the core source root (so build output lands in build/lib/linux_64 as the .pro files expect).
set -eo pipefail

QARGS=()
CFLAGS_EXTRA=""
LFLAGS_EXTRA=""
POS=()
while [ $# -gt 0 ]; do
  case "$1" in
    -q) QARGS+=("$2"); shift 2;;
    -c) CFLAGS_EXTRA+=" $2"; shift 2;;
    -l) LFLAGS_EXTRA+=" $2"; shift 2;;
    *)  POS+=("$1"); shift;;
  esac
done
PRO="${POS[0]:?project file}"
JOBS="${JOBS:-8}"

# Fixed values so the same source gives the same bytes: no build date, no time, no source paths.
STAMP_FLAGS="-Wdate-time -ffile-prefix-map=$(pwd)=/core"   # -Wdate-time warns if __DATE__/__TIME__ is ever used
# ONLYOFFICE's base.pri stamps the current year into the build; pin it.
SHIM=/opt/shim; mkdir -p "$SHIM"
printf '#!/bin/sh\nif [ "$1" = "+%%Y" ]; then echo 2026; else exec /bin/date "$@"; fi\n' > "$SHIM/date"; chmod +x "$SHIM/date"

# TUNED: X2T_LTO=1 adds -flto to every compile and to the link (the baseline has neither)
LTO_FLAG=""; [ "${X2T_LTO:-0}" = "1" ] && LTO_FLAG="-flto"
CF="-Os $LTO_FLAG -fexceptions -sUSE_ICU=1 $STAMP_FLAGS $CFLAGS_EXTRA"   # -sUSE_ICU=1: emscripten's ICU port (headers + libs)   # C++ exceptions stay on: the code base throws and catches

# shellcheck disable=SC1091
. /emsdk/emsdk_env.sh >/dev/null 2>&1

DIR="$(dirname "$PRO")"
BASE="$(basename "$PRO")"
(
  cd "$DIR"
  PATH="$SHIM:$PATH" qmake \
    "QMAKE_CC=emcc" "QMAKE_CXX=em++" "QMAKE_LINK=$(dirname "$0")/em-link.sh" "QMAKE_LINK_SHLIB=$(dirname "$0")/em-link.sh" \
    "QMAKE_AR=emar cqs" "QMAKE_RANLIB=emranlib" "QMAKE_STRIP=true" \
    "QMAKE_CFLAGS_RELEASE-=-O2" "QMAKE_CXXFLAGS_RELEASE-=-O2" \
    "QMAKE_CFLAGS+=$CF" "QMAKE_CXXFLAGS+=$CF" "QMAKE_LFLAGS+=$LFLAGS_EXTRA $CF" \
    "DEFINES+=__linux__ HAVE_UNISTD_H _RWSTD_NO_SETRLIMIT" \
    "CONFIG+=not_use_dynamic_libs" "CONFIG+=staticlib" "CONFIG+=release" \
    "${QARGS[@]}" "$BASE"
  # TUNED: X2T_DROP='<regex of lib names>' leaves those static libraries out of the final link (same effect as
  # removing them from LIBS in the generated Makefile; no source file is changed). Only the x2t link is affected.
  MAKE_ARGS=()
  if [ -n "${X2T_DROP:-}" ] && [ "$BASE" = "X2tConverter.pro" ]; then
    LIBS_ALL=$(echo 'print-%: ; @echo $($*)' | make -s --no-print-directory -f Makefile -f - print-LIBS)
    LIBS_KEPT=$(printf '%s\n' "$LIBS_ALL" | tr ' ' '\n' | grep -v -E "^-l($X2T_DROP)$" | tr '\n' ' ')
    echo "tuned link: dropped from LIBS: $(printf '%s\n' "$LIBS_ALL" | tr ' ' '\n' | grep -E "^-l($X2T_DROP)$" | tr '\n' ' ')"
    MAKE_ARGS=("LIBS=$LIBS_KEPT")
  fi
  emmake make -k -j"$JOBS" "${MAKE_ARGS[@]}"
)
