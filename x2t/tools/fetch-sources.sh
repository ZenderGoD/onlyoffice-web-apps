#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Fetches the pinned ONLYOFFICE sources by tag and checks the commit sha.
# usage: fetch-sources.sh <dest-dir>
set -eu
DEST="${1:?dest dir}"
TAG=v9.4.0.129
CORE_SHA="a016fc2868b9f99f59dd30aa2088e68bbe5104af"
BT_SHA=cf4cac0846d03e2e00a6fec5d1ecd4e9463086d5
mkdir -p "$DEST"
get() { # get <repo> <expected-sha> <dir>
  if [ ! -d "$3/.git" ]; then
    git init -q "$3"
    git -C "$3" remote add origin "https://github.com/ONLYOFFICE/$1.git"
    git -C "$3" fetch -q --depth=1 origin "refs/tags/$TAG:refs/tags/$TAG"
    git -C "$3" checkout -q "$TAG"
  fi
  got=$(git -C "$3" rev-parse HEAD)
  echo "$1 $TAG commit=$got"
  [ "$got" = "$2" ] || { echo "SHA MISMATCH for $1 (expected $2)"; exit 3; }
}
get core "$CORE_SHA" "$DEST/core"
get build_tools "$BT_SHA" "$DEST/build_tools"
