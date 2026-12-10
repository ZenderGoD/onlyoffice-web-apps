#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Lists licence-like files inside the core tree and in the fetched third-party sources,
# with size and sha256, so LICENSES.md can name the licence of each built-in component from the source itself.
# usage: list-licences.sh <core-dir>
set -u
CORE="${1:?core dir}"
find "$CORE" \( -path '*/.git' -o -path '*/build' -o -path '*/core_build' -o -path '*/test' -o -path '*/tests' -o -path '*/Test' -o -path '*/node_modules' \) -prune -o \
  -type f \( -iname 'LICEN[CS]E*' -o -iname 'COPYING*' -o -iname 'COPYRIGHT*' -o -iname 'NOTICE*' -o -iname 'license.txt' -o -iname 'ftl.txt' -o -iname 'gpl*.txt' -o -iname 'lgpl*.txt' \) -print 2>/dev/null \
  | sort | while read -r f; do
    printf '%s\t%s\t%s\t%s\n' "${f#$CORE/}" "$(stat -c %s "$f")" "$(sha256sum "$f" | cut -c1-16)" "$(grep -m1 -iE 'license|licence|copyright|permission|GNU|Mozilla|Apache|Boost|MIT|BSD|Freetype' "$f" | tr -d '\r' | cut -c1-90)"
  done
