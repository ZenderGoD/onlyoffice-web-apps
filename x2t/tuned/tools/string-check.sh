#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Counts how often a few marker strings of third-party components occur inside one or more x2t.wasm files. A marker that is
# present in the baseline and absent in the tuned file supports (does not prove) that the component's code left the file;
# a marker present in both says nothing about where it comes from. Text search only: it cannot see code without strings.
# usage: string-check.sh <x2t.wasm>...
set -uo pipefail
markers=(DjVu DjVuLibre IW44 "Glyph & Cog" Splash JBIG2Stream librevenge libodfgen libetonyek HWP Epub FB2 "XPS" OFD
         jbig libpsd gumbo md4c katana Hyphen OpenSSL)
printf '%-14s' marker; for f in "$@"; do printf ' %-28s' "$(basename "$(dirname "$f")")/$(basename "$f")"; done; echo
for m in "${markers[@]}"; do
  printf '%-14s' "$m"
  for f in "$@"; do printf ' %-28s' "$(grep -a -o -F -- "$m" "$f" | wc -l | tr -d ' ')"; done
  echo
done
