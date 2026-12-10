#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Inside the build container, from the core source root. Our own wrapper.
# ONLYOFFICE keeps small fetch scripts next to each third-party library (make.py / fetch.py); they clone an exact
# commit and patch it. We run those official scripts as they are (they are part of the pinned tag), then print the
# commit that every fetched library ended up on, so the record shows what was built in.
# hyphen is the one library the official scripts do not pin (they clone its newest commit); we pin it here.
set -euo pipefail
ROOT="$(pwd)"
HYPHEN_COMMIT="${HYPHEN_COMMIT:-c281a3334362f78a1a6a85561807a63856afa1ae}"   # newest commit on 10 Dec 2026

run_py() { # run_py <dir> <script>
  echo "== $1/$2"
  (cd "$ROOT/Common/3dParty/$1" && python "$2")
}
run_py harfbuzz make.py
run_py brotli make.py
run_py html fetch.py

if [ ! -d "$ROOT/Common/3dParty/hyphen/hyphen" ]; then
  echo "== hyphen (pinned here, not by ONLYOFFICE)"
  git clone -q https://github.com/hunspell/hyphen "$ROOT/Common/3dParty/hyphen/hyphen"
  [ -z "$HYPHEN_COMMIT" ] || git -C "$ROOT/Common/3dParty/hyphen/hyphen" checkout -q "$HYPHEN_COMMIT"
fi

echo "== commits that were fetched"
for d in harfbuzz/harfbuzz brotli/brotli html/gumbo-parser html/katana-parser hyphen/hyphen; do
  printf '%s %s %s\n' "$d" "$(git -C "$ROOT/Common/3dParty/$d" rev-parse HEAD)" "$(git -C "$ROOT/Common/3dParty/$d" remote get-url origin)"
done
