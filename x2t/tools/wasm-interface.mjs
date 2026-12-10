// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Prints a wasm file's imports and exports, one per line, sorted, so two builds can be diffed.
// usage: node wasm-interface.mjs file.wasm
import { readFileSync } from 'node:fs';
const file = process.argv[2];
if (!file) {
  console.error('usage: node wasm-interface.mjs file.wasm');
  process.exit(2);
}
const mod = new WebAssembly.Module(readFileSync(file));
const imports = WebAssembly.Module.imports(mod).map((i) => `import ${i.module}.${i.name} ${i.kind}`);
const exports = WebAssembly.Module.exports(mod).map((e) => `export ${e.name} ${e.kind}`);
const lines = [...exports.sort(), ...imports.sort()];
console.log(`# ${exports.length} exports, ${imports.length} imports`);
for (const l of lines) console.log(l);
