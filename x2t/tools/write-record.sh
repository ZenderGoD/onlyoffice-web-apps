#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Inside the build container, from the core source root. Writes the build record: every version, commit and hash that
# went into the binary, so the output can be checked against the source tree. usage: write-record.sh <out-dir>
set -uo pipefail
OUT="${1:?out dir}"
ROOT="$(pwd)"
mkdir -p "$OUT"
. /emsdk/emsdk_env.sh >/dev/null 2>&1
R="$OUT/RECORD.txt"
{
  echo "# build record"
  echo "built (UTC, wall clock; not part of the binary): $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo
  echo "## source"
  # several upstream tags can sit on one commit (v9.4.0.126 ... v9.4.0.130 are all this commit); list them all
  echo "core        tags: $(git -C "$ROOT" tag --points-at HEAD | tr '\n' ' ')  commit $(git -C "$ROOT" rev-parse HEAD)  https://github.com/ONLYOFFICE/core"
  echo "build_tools tags: $(git -C "$ROOT/../build_tools" tag --points-at HEAD | tr '\n' ' ')  commit $(git -C "$ROOT/../build_tools" rev-parse HEAD)  https://github.com/ONLYOFFICE/build_tools"
  echo "(we asked for tag v9.4.0.129 in both; the pinned editor package is 9.4.0-129)"
  echo "core tree changes applied on top (git status):"
  git -C "$ROOT" status --short | grep -v '^??' | sed 's/^/  /'
  echo "files added:"
  git -C "$ROOT" status --short -uall | grep '^??' | grep 'X2tConverter/src/wasm' | sed 's/^/  /'
  echo
  echo "## fetched third-party sources (commit, origin)"
  for d in harfbuzz/harfbuzz brotli/brotli html/gumbo-parser html/katana-parser hyphen/hyphen md/md4c \
           apple/glm apple/libetonyek apple/libodfgen apple/librevenge apple/mdds openssl/openssl; do
    p="$ROOT/Common/3dParty/$d"
    [ -e "$p/.git" ] && printf '%-26s %s  %s\n' "$d" "$(git -C "$p" rev-parse HEAD)" "$(git -C "$p" remote get-url origin)"
  done
  echo "boost 1.84.0 release archive sha256: ${BOOST_SHA256:-a5800f405508f5df8114558ca9855d2640a2de8f0445f051fa1c7c3383045724}"
  echo "ICU: emscripten port (see build log line 'retrieving port: icu')"
  echo
  echo "## toolchain"
  echo "emcc:    $(emcc --version | head -1)"
  echo "clang:   $(/emsdk/upstream/bin/clang --version | head -1)"
  echo "wasm-ld: $(/emsdk/upstream/bin/wasm-ld --version | head -1)"
  echo "node:    $(node --version)"
  echo "qmake:   $(qmake -v | tr '\n' ' ')"
  echo "python:  $(python --version 2>&1)"
  echo "emsdk:   $(git -C /emsdk rev-parse HEAD)"
  echo "os:      $(. /etc/os-release; echo "$PRETTY_NAME")  image base ubuntu:22.04@sha256:b000e69a50ff940390233025e7a337fb8469b509e2334fa4d018ac30f3e18cdb"
  echo
  echo "## outputs"
  for f in x2t.js x2t.wasm; do
    p="$ROOT/build/bin/linux_64/$f"
    printf '%-9s %10s bytes  sha256 %s\n' "$f" "$(stat -c %s "$p")" "$(sha256sum "$p" | cut -d' ' -f1)"
  done
} > "$R"
cp /apt-versions.txt "$OUT/apt-versions.txt"
cp "$ROOT/build/bin/linux_64/x2t.js" "$ROOT/build/bin/linux_64/x2t.wasm" "$OUT/"
node "${REPO:-/repo}/tools/wasm-interface.mjs" "$OUT/x2t.wasm" > "$OUT/x2t.wasm.interface.txt"
# which libraries went into the link (archive names + sizes)
ls -l "$ROOT/build/lib/linux_64"/*.a | awk '{print $5, $9}' | sed "s#$ROOT/##" > "$OUT/libraries.txt"
cat "$R"
