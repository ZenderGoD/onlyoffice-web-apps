#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Inside the build container, from the core source root. Our own script.
# ONLYOFFICE links boost regex and date_time (core_boost_regex, core_boost_date_time in X2tConverter.pri).
# We take the official Boost release archive, install its headers where core/Common/3dParty/boost/boost.pri looks,
# and compile the two small libraries straight with emscripten.
set -euo pipefail
BOOST_VER=1.84.0
BOOST_FILE=boost_1_84_0.tar.gz
BOOST_URL=https://archives.boost.io/release/$BOOST_VER/source/$BOOST_FILE
BOOST_SHA256="${BOOST_SHA256:-a5800f405508f5df8114558ca9855d2640a2de8f0445f051fa1c7c3383045724}"   # official boost_1_84_0.tar.gz
DEST="$(pwd)/Common/3dParty/boost/build/linux_64"
W=/tmp/boost-work
mkdir -p "$W" "$DEST/include" "$DEST/lib"
[ -s "$W/$BOOST_FILE" ] || curl -fsSL --retry 3 -o "$W/$BOOST_FILE" "$BOOST_URL"
GOT=$(sha256sum "$W/$BOOST_FILE" | cut -d' ' -f1)
echo "boost archive sha256 $GOT"
if [ -n "$BOOST_SHA256" ] && [ "$GOT" != "$BOOST_SHA256" ]; then echo "BOOST SHA MISMATCH"; exit 3; fi
[ -d "$W/boost_1_84_0" ] || tar -C "$W" -xf "$W/$BOOST_FILE" --exclude='boost_1_84_0/libs/*/test' --exclude='boost_1_84_0/libs/*/doc'
rm -rf "$DEST/include/boost"; cp -a "$W/boost_1_84_0/boost" "$DEST/include/boost"

. /emsdk/emsdk_env.sh >/dev/null 2>&1
FLAGS="-Os -fPIC -fexceptions -DBOOST_ALL_NO_LIB -I$DEST/include -ffile-prefix-map=$W=/boost"
objs=$(mktemp -d)
build_lib() { # build_lib <libname> <srcdir>
  local name=$1 dir=$2 n=0
  rm -f "$DEST/lib/lib$name.a"
  for f in "$dir"/*.cpp; do em++ $FLAGS -c "$f" -o "$objs/$name-$n.o"; n=$((n+1)); done
  emar cqs "$DEST/lib/lib$name.a" "$objs"/$name-*.o
  echo "built lib$name.a from $n files"
}
build_lib boost_regex "$W/boost_1_84_0/libs/regex/src"
# boost_system (since 1.69) and date_time (since 1.73) are header-only; empty archives satisfy the -l flags in boost.pri.
echo > "$objs/empty.c"; emcc -c "$objs/empty.c" -o "$objs/empty.o"
for n in boost_system boost_date_time; do rm -f "$DEST/lib/lib$n.a"; emar cqs "$DEST/lib/lib$n.a" "$objs/empty.o"; done
ls -la "$DEST/lib"
