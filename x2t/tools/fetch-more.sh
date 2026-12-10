#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Inside the build container, from the core source root. Our own wrapper around ONLYOFFICE's official fetch scripts
# for the remaining optional libraries (markdown -> md4c, Apple iWork -> librevenge/libetonyek/mdds ...).
# Then prints the commit of every library fetched.
set -euo pipefail
ROOT="$(pwd)"
for d in md apple; do
  echo "== $d/fetch.py"
  (cd "$ROOT/Common/3dParty/$d" && python fetch.py)
done
echo "== commits that were fetched"
for d in $(ls -d "$ROOT"/Common/3dParty/md/md4c "$ROOT"/Common/3dParty/apple/*/ 2>/dev/null); do
  if [ -e "$d/.git" ]; then
    printf '%s %s %s\n' "${d#$ROOT/Common/3dParty/}" "$(git -C "$d" rev-parse HEAD)" "$(git -C "$d" remote get-url origin)"
  fi
done
