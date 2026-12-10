#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# From the core source root. For each third-party component, lists which of our static libraries contain
# an object file belonging to it (object names, from llvm-ar). Evidence for "this component is built into x2t.wasm".
set -u
AR=/emsdk/upstream/bin/llvm-ar
cd build/lib/linux_64 || exit 1
scan() { # scan <label> <egrep-pattern on member names>
  local label="$1" pat="$2" hits="" a n
  for a in *.a; do
    n=$($AR t "$a" | grep -ciE "$pat")
    [ "$n" -gt 0 ] && hits="$hits $a($n)"
  done
  printf '%-14s %s\n' "$label" "${hits:- NOT BUILT IN}"
}
scan gpc          '(^|[^a-z])gpc[a-z_]*\.o'
scan jbigkit      '^jbig(_tab)?\.o'
scan libpsd       '^libpsd'
scan libmng       '^libmng_'
scan libpng       '^png(error|get|mem|pread|read|rio|rtran|rutil|set|trans|wio|write|wtran|wutil)?\.o'
scan libtiff      '^tif_'
scan libjpeg      '^(jdapimin|jcapimin|jdmaster|jcmaster)\.o'
scan giflib       '^(rdgif|wrgif)\.o'
scan jasper       '^jp2_(cod|dec|enc)\.o'
scan openjpeg     '^(openjpeg|j2k|tcd|t1|t2)\.o'
scan freetype     '^ftbase\.o'
scan harfbuzz     '^(hb-|harfbuzz)'
scan brotli       '^(decode|encode|bit_reader)\.o'
scan katana       '^katana'
scan hyphen       'Hyphen'
scan djvulibre    '^(DjVuFile|GBitmap|DjVuPalette|IW44)'
scan xpdf-splash  '^(Splash|XRef|Gfx|JBIG2Stream)'
scan zlib         '^(inftrees|gzlib)\.o'
scan minizip      '^minizip\.o'
scan libxml2      'libxml2_all'
scan cryptopp     '^(aes|sha|rijndael|osrng|pwdbased)\.o'
scan agg          '^agg_'
scan pole         '^pole\.o'
