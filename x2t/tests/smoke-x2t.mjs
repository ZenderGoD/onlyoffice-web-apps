// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Runtime smoke test: loads x2t.js + x2t.wasm through the repo's own runtime/x2t-worker.js
// (unmodified copy, run here with the few browser globals a Worker has) and converts tiny synthetic files
// docx/xlsx/pptx -> editor binary -> docx/xlsx/pptx.
// usage: node smoke-x2t.mjs <dist-dir> <x2t-worker.js> <fixtures-dir> <out-dir> <label>
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';

const [dist, workerPath, fixtures, outRoot, label] = process.argv.slice(2);
if (!label) {
  console.error('usage: node smoke-x2t.mjs <dist-dir> <x2t-worker.js> <fixtures-dir> <out-dir> <label>');
  process.exit(2);
}
const outDir = path.join(outRoot, label);
fs.mkdirSync(outDir, { recursive: true });
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

// ---- the globals a browser Worker has and the worker file uses
const realProcess = globalThis.process;
globalThis.self = globalThis;
globalThis.WorkerGlobalScope = function WorkerGlobalScope() {};
globalThis.location = { href: `file://${path.resolve(dist)}/x2t.js` };
globalThis.importScripts = (u) => {
  const f = u.replace(/^file:\/\//, '');
  vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f });
};
globalThis.fetch = async (u) => {
  const b = fs.readFileSync(u.replace(/^file:\/\//, ''));
  return { arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
};
const waiting = new Map();
globalThis.postMessage = (msg) => {
  const w = waiting.get(msg.id);
  if (w) {
    waiting.delete(msg.id);
    msg.ok ? w.resolve(msg.result) : w.reject(new Error(msg.error));
  }
};
vm.runInThisContext(fs.readFileSync(workerPath, 'utf8'), { filename: workerPath });
let nextId = 1;
const call = (message) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    globalThis.onmessage({ data: { id, ...message } });
  });

const results = { label, dist: path.resolve(dist), steps: [] };
const record = (name, extra) => {
  results.steps.push({ name, ...extra });
  console.log(label, name, JSON.stringify(extra));
};

try {
  // Same as a real browser worker: no `process` object while the glue decides which environment it is in.
  globalThis.process = undefined;
  const t0 = Date.now();
  const init = await call({ op: 'init', base: `file://${path.resolve(dist)}/` });
  globalThis.process = realProcess;
  record('init', { ms: Date.now() - t0, wasmBytes: init.wasmBytes });
} catch (e) {
  globalThis.process = realProcess;
  record('init', { error: String(e && e.message ? e.message : e) });
  fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2));
  process.exit(1);
}

let failed = 0;
for (const file of fs.readdirSync(fixtures).filter((f) => /\.(docx|xlsx|pptx)$/.test(f)).sort()) {
  const ext = file.split('.').pop();
  const base = file.replace(/\.[^.]+$/, '');
  const input = fs.readFileSync(path.join(fixtures, file));
  for (const round of [1, 2]) {
    // round 2 repeats the same conversion in the same worker: results must not depend on earlier calls
    try {
      const a = await call({ op: 'convert', bytes: input.slice(), from: ext, to: 'bin', name: 'doc', reset: true, media: [] });
      const bin = Buffer.from(a.out);
      fs.writeFileSync(path.join(outDir, `${base}.${ext}.r${round}.bin`), bin);
      const b = await call({ op: 'convert', bytes: bin.slice(), from: 'bin', to: ext, name: 'doc', reset: true, media: a.media || [] });
      const back = Buffer.from(b.out);
      fs.writeFileSync(path.join(outDir, `${base}.${ext}.r${round}.back.${ext}`), back);
      record(`${file}#${round}`, {
        toBin: { bytes: bin.length, sha256: sha(bin), ms: a.ms, media: (a.media || []).map((m) => `${m.name}:${m.bytes.length}`) },
        fromBin: { bytes: back.length, sha256: sha(back), ms: b.ms },
      });
    } catch (e) {
      failed++;
      record(`${file}#${round}`, { error: String(e && e.message ? e.message : e) });
    }
  }
}
results.failed = failed;
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2));
process.exit(failed ? 1 : 0);
