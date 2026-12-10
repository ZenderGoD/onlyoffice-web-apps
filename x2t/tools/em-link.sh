#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Linker front end for qmake: ONLYOFFICE's base.pri adds GNU-ld options for Linux builds (-rpath, --disable-new-dtags,
# --exclude-libs ...) that wasm-ld does not know. Drop exactly those, pass everything else to em++ unchanged.
args=()
for a in "$@"; do
  case "$a" in
    -Wl,-rpath,*|-Wl,--disable-new-dtags|-Wl,--exclude-libs,*|-Wl,-z,*) ;;
    *) args+=("$a");;
  esac
done
exec em++ "${args[@]}"
