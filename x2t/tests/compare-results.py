#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
"""Compares smoke-test outputs of two x2t builds. usage: compare-results.py <out-dir> <labelA> <labelB>
Prints, per fixture: is the editor binary byte-identical, and are the re-exported Office files identical
(compared member by member inside the zip, ignoring zip timestamps)."""
import sys
import os
import zipfile
import hashlib

root, a, b = sys.argv[1:4]


def members(path):
    with zipfile.ZipFile(path) as z:
        return {n: hashlib.sha256(z.read(n)).hexdigest() for n in sorted(z.namelist())}


def sha(path):
    return hashlib.sha256(open(path, 'rb').read()).hexdigest()


rows = 0
names = sorted({f.rsplit('.r1.', 1)[0] for f in os.listdir(os.path.join(root, a)) if '.r1.' in f})
for name in names:
    ext = name.rsplit('.', 1)[1]
    for kind in ('bin', f'back.{ext}'):
        fa = os.path.join(root, a, f'{name}.r1.{kind}')
        fb = os.path.join(root, b, f'{name}.r1.{kind}')
        if not (os.path.exists(fa) and os.path.exists(fb)):
            print(f'{name:10} {kind:10} MISSING ({"A" if not os.path.exists(fa) else ""}{"B" if not os.path.exists(fb) else ""})')
            continue
        rows += 1
        if kind == 'bin':
            same = sha(fa) == sha(fb)
            print(f'{name:10} {kind:10} bytes {os.path.getsize(fa)} vs {os.path.getsize(fb)}  {"IDENTICAL" if same else "DIFFERENT"}')
        else:
            ma, mb = members(fa), members(fb)
            same_names = set(ma) == set(mb)
            diff = sorted(n for n in set(ma) & set(mb) if ma[n] != mb[n])
            print(f'{name:10} {kind:10} members {len(ma)} vs {len(mb)}  names {"same" if same_names else "DIFFER"}  differing members: {diff if diff else "none"}')
            if not same_names:
                print('        only A:', sorted(set(ma) - set(mb)), ' only B:', sorted(set(mb) - set(ma)))
print('rows compared:', rows)
