#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Inside the build container, from the core source root. Our own script.
# Same source and options as ONLYOFFICE's build_tools/scripts/core_common/modules/openssl.py for Linux
# (OpenSSL tag OpenSSL_1_1_1f, "no-shared no-asm enable-md2", installed under Common/3dParty/openssl/build/linux_64),
# but compiled with emscripten. Only the signing code (ooxmlsignature) uses it.
set -euo pipefail
ROOT="$(pwd)"
OS="$ROOT/Common/3dParty/openssl"
TAG=OpenSSL_1_1_1f
OPENSSL_COMMIT="${OPENSSL_COMMIT:-}"
. /emsdk/emsdk_env.sh >/dev/null 2>&1
if [ ! -d "$OS/openssl" ]; then
  git clone -q --depth=1 --branch "$TAG" https://github.com/openssl/openssl.git "$OS/openssl"
fi
got=$(git -C "$OS/openssl" rev-parse HEAD)
echo "openssl $TAG commit=$got"
[ -z "$OPENSSL_COMMIT" ] || [ "$got" = "$OPENSSL_COMMIT" ] || { echo "OPENSSL COMMIT MISMATCH"; exit 3; }
PREFIX="$OS/build/linux_64"
if [ ! -f "$PREFIX/lib/libcrypto.a" ]; then
  mkdir -p "$PREFIX"
  # build outside the source tree so the source stays pristine
  B=/tmp/openssl-build; rm -rf "$B"; cp -a "$OS/openssl" "$B"
  CFLAGS_EMS="-Os -fPIC -ffile-prefix-map=$B=/openssl"
  (cd "$B" && CC=emcc AR=emar RANLIB=emranlib ./config no-shared no-asm no-threads no-engine no-dso no-async no-afalgeng enable-md2 \
      "--prefix=$PREFIX" "--openssldir=$PREFIX" $CFLAGS_EMS \
   && emmake make -j"${JOBS:-8}" build_libs && emmake make install_dev)
fi
ls -la "$PREFIX/lib"/*.a
