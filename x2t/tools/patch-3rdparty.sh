#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Inside the build container, from the core source root. Edits to fetched third-party code (outside the core git tree),
# each one a checked text replacement: the script fails if the text it expects is not there.
# Every edit is listed in PATCHES/README.md with its reason.
set -euo pipefail
ROOT="$(pwd)"
replace() { # replace <file> <old> <new>
  local f="$1" old="$2" new="$3"
  grep -qF -- "$old" "$f" || { echo "PATCH TARGET NOT FOUND in $f: $old"; exit 4; }
  python3 -I - "$f" "$old" "$new" <<'EOF'
import sys
f, old, new = sys.argv[1:4]
s = open(f, encoding='utf-8', errors='surrogateescape').read()
assert s.count(old) == 1, f"expected exactly one match in {f}"
open(f, 'w', encoding='utf-8', errors='surrogateescape').write(s.replace(old, new))
EOF
  echo "patched $f"
}
# T1: katana-parser's generated lexer calls isatty(fileno(file)); emscripten's strict C mode has no fileno() declaration
# and a wasm module has no terminal anyway.
if grep -qF 'isatty( fileno(file) )' "$ROOT/Common/3dParty/html/katana-parser/src/katana.lex.c"; then
  replace "$ROOT/Common/3dParty/html/katana-parser/src/katana.lex.c" \
    'b->yy_is_interactive = file ? (isatty( fileno(file) ) > 0) : 0;' \
    'b->yy_is_interactive = 0;'
fi
