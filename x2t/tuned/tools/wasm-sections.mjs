#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Prints the section sizes of a .wasm file, the custom sections (names, debug) and the biggest data segments.
// usage: node wasm-sections.mjs <file.wasm> [top-n-data-segments]
import fs from 'node:fs';

const file = process.argv[2];
const topN = Number(process.argv[3] || 8);
const b = fs.readFileSync(file);
let p = 8;
const leb = () => {
  let r = 0, s = 0, x;
  do { x = b[p++]; r += (x & 0x7f) * 2 ** s; s += 7; } while (x & 0x80);
  return r;
};
const ids = ['custom', 'type', 'import', 'function', 'table', 'memory', 'global', 'export', 'start', 'element', 'code', 'data', 'datacount', 'tag'];
const rows = [];
let dataStart = 0, dataEnd = 0;
while (p < b.length) {
  const id = b[p++];
  const size = leb();
  const start = p;
  let name = ids[id] || `id${id}`;
  if (id === 0) { const n = leb(); name = 'custom:' + b.toString('utf8', p, p + n); p = start; }
  rows.push({ name, size });
  if (id === 11) { dataStart = start; dataEnd = start + size; }
  p = start + size;
}
let total = 0;
for (const r of rows) { total += r.size; console.log(String(r.size).padStart(10), r.name); }
console.log(String(b.length).padStart(10), 'FILE TOTAL');
// data segments
p = dataStart;
const count = leb();
const segs = [];
for (let i = 0; i < count; i++) {
  const flag = leb();
  if (flag === 0) { p++; /* i32.const */ leb(); p++; /* end */ }
  else if (flag === 2) { leb(); p++; leb(); p++; }
  const len = leb();
  segs.push({ i, len, head: b.toString('latin1', p, p + 24).replace(/[^\x20-\x7e]/g, '.') });
  p += len;
}
segs.sort((a, c) => c.len - a.len);
console.log(`data segments: ${count}, sum ${segs.reduce((a, s) => a + s.len, 0)}`);
for (const s of segs.slice(0, topN)) console.log(String(s.len).padStart(10), `#${s.i}`, s.head);
