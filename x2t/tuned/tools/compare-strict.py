#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
"""Byte-by-byte comparison of the smoke-test output files of two x2t builds.
usage: compare-strict.py <smoke-root> <reference-label> <candidate-label>
Every file in <reference-label>/ (except results.json, which holds timings) must exist in <candidate-label>/ with the
same sha256. For Office files (zip) whose bytes differ, it also says whether every zip member is identical (zip
timestamps are the usual reason for a whole-file difference). Exit 0 only if every file is byte-identical or a zip whose members are all identical (the same binary run twice
gives different zip timestamps, so that is the strictest check that can pass)."""
import sys
import os
import hashlib
import zipfile

root, ref, cand = sys.argv[1:4]


def sha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()


def members(p):
    with zipfile.ZipFile(p) as z:
        return {n: hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()}


names = sorted(f for f in os.listdir(os.path.join(root, ref)) if f != 'results.json')
same = diff = missing = zipnote = 0
for n in names:
    a, b = os.path.join(root, ref, n), os.path.join(root, cand, n)
    if not os.path.exists(b):
        missing += 1
        print('MISSING   ', n)
        continue
    if sha(a) == sha(b):
        same += 1
        continue
    diff += 1
    note = ''
    if n.endswith(('.docx', '.xlsx', '.pptx')):
        try:
            if members(a) == members(b):
                zipnote += 1
                note = ' (zip members all identical: only zip timestamps differ)'
            else:
                note = ' (zip MEMBERS DIFFER)'
        except Exception as e:  # noqa: BLE001
            note = f' (not comparable as zip: {e})'
    print('DIFFERENT ', n, os.path.getsize(a), 'vs', os.path.getsize(b), note)
real = diff - zipnote
print(f'compare {ref} -> {cand}: files {len(names)}, byte-identical {same}, zip-timestamp-only {zipnote}, REAL DIFFERENCES {real}, missing {missing}')
sys.exit(0 if real == 0 and missing == 0 else 1)
