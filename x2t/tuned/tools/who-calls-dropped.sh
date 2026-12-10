#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Inside the build container: for each static library that stays in the tuned link, lists how many of its object files
# refer to a symbol that is DEFINED only in a library the tuned link leaves out. Run before trusting a drop set.
# usage: who-calls-dropped.sh <drop-regex, e.g. 'RtfFormatLib|PdfFile|HtmlFile2|DocxRenderer|DjVuFile|...'>
set -uo pipefail
DROP="${1:?drop regex}"
. /emsdk/emsdk_env.sh >/dev/null 2>&1
L=/work/core/build/lib/linux_64
NM=/emsdk/upstream/bin/llvm-nm
T=$(mktemp -d)
# defined symbols of the dropped libraries
for f in $L/lib*.a; do n=$(basename "$f" .a); n=${n#lib}
  if echo "$n" | grep -q -E "^($DROP)$"; then $NM --defined-only -C "$f" 2>/dev/null | awk '$2 ~ /^[TDBRWV]$/ {$1="";$2=""; print}' | sed 's/^ *//' ; fi
done | sort -u > "$T/dropped-defs"
# symbols that a kept library also defines (e.g. the same inline function in two libraries) do not count
for f in $L/lib*.a; do n=$(basename "$f" .a); n=${n#lib}
  echo "$n" | grep -q -E "^($DROP)$" && continue
  $NM --defined-only -C "$f" 2>/dev/null | awk '$2 ~ /^[TDBRWV]$/ {$1="";$2=""; print}' | sed 's/^ *//'
done | sort -u > "$T/kept-defs"
grep -F -x -v -f "$T/kept-defs" "$T/dropped-defs" > "$T/only-dropped" || true
mv "$T/only-dropped" "$T/dropped-defs"
echo "symbols defined ONLY by the dropped libraries: $(wc -l < "$T/dropped-defs")"
# undefined references from the kept libraries, per object
for f in $L/lib*.a; do n=$(basename "$f" .a); n=${n#lib}
  echo "$n" | grep -q -E "^($DROP)$" && continue
  $NM -u -C -A "$f" 2>/dev/null | sed -E 's/^[^:]*:([^:]*):[ ]*U /\1\t/' | sort -u > "$T/und-$n"
  c=$(cut -f2- "$T/und-$n" | sort -u | grep -F -x -f "$T/dropped-defs" | wc -l)
  if [ "$c" -gt 0 ]; then printf '%-22s refers to %s symbols defined only in dropped libs\n' "$n" "$c"
    if [ "$c" -le 12 ]; then cut -f2- "$T/und-$n" | sort -u | grep -F -x -f "$T/dropped-defs" | sed 's/^/      /' | cut -c1-200; fi; fi
done
echo done
