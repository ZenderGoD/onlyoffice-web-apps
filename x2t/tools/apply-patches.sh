#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Inside the build container. Applies our changes to a pristine ONLYOFFICE core checkout:
#   1. PATCHES/*.patch   edits to existing core files (git apply; fails if any hunk does not fit)
#   2. wasm-src/         new files that are added to the tree (the wasm entry point, the doctrenderer stand-in)
# usage: apply-patches.sh <core-dir>
set -euo pipefail
CORE="${1:?core dir}"
REPO="${REPO:-/repo}"
git -C "$CORE" config --global --add safe.directory '*' 2>/dev/null || true
[ -z "$(git -C "$CORE" status --porcelain)" ] || { echo "core tree is not pristine"; git -C "$CORE" status --short | head; exit 3; }
for p in "$REPO"/PATCHES/*.patch; do
  echo "== $(basename "$p")"
  git -C "$CORE" apply --check "$p"
  git -C "$CORE" apply "$p"
done
cp -r "$REPO/wasm-src/X2tConverter/." "$CORE/X2tConverter/"
echo "== added files"
git -C "$CORE" status --short
