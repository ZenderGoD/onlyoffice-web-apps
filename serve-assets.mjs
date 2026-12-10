// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Reference static host for the browser editor's files (the folder assemble-editor.mjs builds).
//
//   ROOT=<assembled folder's parent> VERSION=9.4.0-129 PORT=8190 node serve-assets.mjs
//
// It serves files read-only and puts the editor's frame header and policy on EVERY
// answer, from config/editor-headers.json. The cache line is the host's alone: long on a file it
// has, `no-store` on every other answer (the headers file has a default). A real
// deployment can use any static host, as long as it sends these headers itself:
// the editor's safety then does not depend on a proxy in front.
import fs from 'node:fs';
import { encodingWeights } from './asset-encoding.mjs';
import { editorAssetType } from './asset-content-type.mjs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const headers = JSON.parse(
  fs.readFileSync(
    path.join(here, 'config/editor-headers.json'),
    'utf8'
  )
);

const ROOT = path.resolve(process.env.ROOT ?? '');
const PORT = Number(process.env.PORT ?? 8190);
/** Required: serve only this version folder (the version you serve). */
const VERSION = process.env.VERSION ?? '';
if (!process.env.ROOT || !VERSION) {
  console.error(
    'ROOT (the folder that holds <version>/) and VERSION (e.g. 9.4.0-129) are required'
  );
  process.exit(64);
}

/** What every answer carries, including refusals. */
const COMMON = {
  'x-frame-options': headers.frameOptions,
  'content-security-policy': headers.contentSecurityPolicy.join('; '),
  'content-security-policy-report-only': headers.reportOnlyPolicy,
  'x-content-type-options': 'nosniff',
};

// Only content-addressed releases are safe to keep for a year. Local assembly folders can be rebuilt in place.
const cacheControl = /-[0-9a-f]{64}$/.test(VERSION)
  ? 'public, max-age=31536000, immutable'
  : headers.cacheControl;

http
  .createServer((req, res) => {
    // Only a file the host has may be kept: a refusal or a not-found answer is
    // never stored, so a file uploaded a moment later is seen at once.
    const send = (status, extra = {}) =>
      res.writeHead(status, {
        ...COMMON,
        'cache-control': status === 200 ? cacheControl : 'no-store',
        ...extra,
      });
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      send(405);
      return res.end();
    }
    // The host holds the line itself, whatever sits in front of it: no encoded
    // dot, slash or backslash, no "." or ".." segment, only the listed folders,
    // and (when VERSION is set) only that version.
    const rawPath = (req.url ?? '').split('?')[0] ?? '';
    let p;
    try {
      p = decodeURIComponent(rawPath);
    } catch {
      send(400);
      return res.end();
    }
    const segments = p.split('/');
    if (
      /%2e|%2f|%5c|\\/i.test(rawPath) ||
      p.includes('\\') ||
      segments.some((segment) => segment === '..' || segment === '.')
    ) {
      send(400, { 'content-type': 'text/plain' });
      return res.end('bad path');
    }
    const [, version, ...rest] = segments;
    const inside = rest.join('/');
    if (
      !version ||
      version !== VERSION ||
      inside.endsWith('.br') ||
      !headers.hostAllowed.some((pattern) => new RegExp(pattern).test(inside))
    ) {
      send(404, { 'content-type': 'text/plain' });
      return res.end('not found');
    }
    const file = path.normalize(path.join(ROOT, p));
    if (
      !file.startsWith(ROOT + path.sep) ||
      !fs.existsSync(file) ||
      fs.statSync(file).isDirectory()
    ) {
      send(404, { 'content-type': 'text/plain' });
      return res.end('not found');
    }
    const weights = encodingWeights(req.headers['accept-encoding']);
    const br =
      weights.br > 0 &&
      weights.br >= weights.identity &&
      fs.statSync(file + '.br', { throwIfNoEntry: false })?.isFile();
    if (!br && !weights.identity) {
      send(406, { vary: 'Accept-Encoding' });
      return res.end();
    }
    send(200, {
      'content-type': editorAssetType(file),
      vary: 'Accept-Encoding',
      ...(br ? { 'content-encoding': 'br' } : {}),
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(br ? file + '.br' : file).pipe(res);
  })
  .listen(PORT, '127.0.0.1', () => console.log('listening', PORT));
