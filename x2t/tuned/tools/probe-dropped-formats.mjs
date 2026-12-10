#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Shows what a build does when asked for a format it may not contain: converts a tiny RTF, HTML, TXT and CSV file to
// docx/xlsx and prints, per file, success or the error. Each file runs in its own node process (a module that aborted
// cannot be reused).
// usage: node probe-dropped-formats.mjs <dist-dir with x2t.js and x2t.wasm> <x2t-worker.js>
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [dist, workerPath, only] = process.argv.slice(2);
if (!workerPath) { console.error('usage: node probe-dropped-formats.mjs <dist-dir> <x2t-worker.js>'); process.exit(2); }
const enc = (s) => new TextEncoder().encode(s);
const inputs = [
  ['rtf', 'docx', enc('{\\rtf1\\ansi Hello world.\\par}')],
  ['html', 'docx', enc('<html><body><p>Hello world.</p></body></html>')],
  ['txt', 'docx', enc('Hello world.\n')],
  ['csv', 'xlsx', enc('a,b\n1,2\n')],
];

if (only === undefined) {
  for (let i = 0; i < inputs.length; i++) {
    const r = spawnSync(process.execPath, [process.argv[1], dist, workerPath, String(i)], { encoding: 'utf8', timeout: 120000 });
    process.stdout.write(r.stdout || `${inputs[i][0]} -> ${inputs[i][1]}: no output (exit ${r.status}) ${String(r.stderr).slice(0, 120)}\n`);
  }
  process.exit(0);
}

const [from, to, bytes] = inputs[Number(only)];
const realProcess = globalThis.process;
const g = globalThis;
g.self = g;
g.WorkerGlobalScope = function WorkerGlobalScope() {};
g.location = { href: `file://${path.resolve(dist)}/x2t.js` };
g.importScripts = (u) => { const f = u.replace(/^file:\/\//, ''); vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f }); };
g.fetch = async (u) => { const b = fs.readFileSync(u.replace(/^file:\/\//, '')); return { arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const waiting = new Map();
g.postMessage = (m) => { const w = waiting.get(m.id); if (w) { waiting.delete(m.id); m.ok ? w.resolve(m.result) : w.reject(new Error(m.error)); } };
vm.runInThisContext(fs.readFileSync(workerPath, 'utf8'), { filename: workerPath });
let id = 1;
const call = (msg) => new Promise((resolve, reject) => { const i = id++; waiting.set(i, { resolve, reject }); g.onmessage({ data: { id: i, ...msg } }); });
process.on('uncaughtException', (e) => { console.log(`${from} -> ${to}: ABORT (uncaught): ${String(e && e.message ? e.message : e).slice(0, 160)}`); process.exit(0); });
process.on('unhandledRejection', (e) => { console.log(`${from} -> ${to}: ABORT (rejection): ${String(e && e.message ? e.message : e).slice(0, 160)}`); process.exit(0); });
try {
  g.process = undefined;
  await call({ op: 'init', base: `file://${path.resolve(dist)}/` });
  g.process = realProcess;
  const r = await call({ op: 'convert', bytes: Buffer.from(bytes), from, to, name: 'doc', reset: true, media: [] });
  console.log(`${from} -> ${to}: OK, ${r.out.length} bytes`);
} catch (e) {
  g.process = realProcess;
  console.log(`${from} -> ${to}: FAILED: ${String(e && e.message ? e.message : e).slice(0, 160)}`);
}
process.exit(0);
