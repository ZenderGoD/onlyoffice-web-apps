#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Prints raw size, gzip -9 size, brotli -q 11 size and sha256 of one file (compression here is only a measurement:
# serve-time compression is a separate step and is not part of the binary).
# usage: size.sh <file>
set -uo pipefail
f="${1:?file}"
raw=$(stat -c %s "$f" 2>/dev/null || stat -f %z "$f")
gz=$(gzip -9n -c "$f" | wc -c | tr -d ' ')
if command -v brotli >/dev/null 2>&1; then br=$(brotli -q 11 -c "$f" | wc -c | tr -d ' '); elif docker exec x2tdev which brotli >/dev/null 2>&1; then br=$(docker exec -i x2tdev brotli -q 11 -c < "$f" | wc -c | tr -d ' ')
else br=n/a; fi
printf '%s raw=%s gzip9=%s brotli11=%s sha256=%s\n' "$(basename "$f")" "$raw" "$gz" "$br" "$(sha256sum "$f" | cut -d' ' -f1)"
