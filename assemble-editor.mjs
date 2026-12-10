#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
/**
 * Builds the static folder the browser editor is served from. Run on Linux
 * (needs `dpkg-deb`; the font tool in the package is a Linux binary).
 *
 *   node scripts/browser-office/assemble-editor.mjs \
 *     --deb <onlyoffice-documentserver_amd64.deb> --x2t <dir with x2t.js and x2t.wasm> --out <dir>
 *
 * Inputs are pinned by sha256 in pins.json and refused if they differ. The
 * editor files come from ONLYOFFICE's own 9.4.0 package, with these differences,
 * all listed in MANIFEST.json:
 *  - one file gets a legal-notice block added to the editor's own About panel (patch-about.mjs; nothing in it is
 *    removed): web-apps/apps/common/main/lib/view/About.js, shared by the document, spreadsheet and presentation editors;
 *  - four files edited by hand: the three editors' index.html get six script tags, five at the top of <head> (our
 *    stand-in server, runtime/oo-shim.js; the picture handling, runtime/oo-pictures.js; the sheet-table handling,
 *    runtime/oo-tables.js; and the two of co-editing, runtime/oo-coedit.js and runtime/oo-coedit-page.js, which stay
 *    idle unless the page starts a co-editing session) and one right after requirejs (the module load order, written
 *    here from the package's own files, see load-order.mjs),
 *    and api.js is rendered from the
 *    package's api.js.tpl with the build number;
 *  - files the package's own font and theme tools write while assembling (the fonts/ folder,
 *    sdkjs/common/AllFonts.js, sdkjs/slide/themes/themes.js, and any changed sdkjs/common/Images file), measured
 *    and listed as `generatedHere`;
 *  - the service worker file copied to the folder root (`copiedToRoot`);
 *  - added: plugins.json and themes.json (empty lists) and everything in browser-office/
 *    (the load-order script, our stand-in server and worker, and the third-party converter named in pins.json).
 * Every other file is byte-identical to the package, with its sha256 in MANIFEST.json.
 *
 * The package's own licence files are kept: LICENSE.txt, 3rd-Party.txt and the whole license/ folder (the third-party
 * licence texts that 3rd-Party.txt points at). This repository's NOTICE and SOURCE-OFFER are added beside them.
 *
 * Output layout (serve the OUT folder at any static path):
 *   <out>/9.4.0-129/{web-apps,sdkjs,fonts,license/,browser-office/,LICENSE.txt,3rd-Party.txt,NOTICE.txt,SOURCE-OFFER.txt,MANIFEST.json}
 */
import { addPreparedFrameApi } from './prepare-frame-api.mjs';
import { patchAboutSource } from './patch-about.mjs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  analyzeLoadOrder,
  moduleIdOf,
  renderLoadOrderScript,
} from './load-order.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const pins = JSON.parse(fs.readFileSync(path.join(HERE, 'pins.json'), 'utf8'));
const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, item, i, all) => {
    if (item.startsWith('--')) pairs.push([item.slice(2), all[i + 1]]);
    return pairs;
  }, [])
);
for (const key of ['deb', 'x2t', 'out'])
  if (!args[key]) throw new Error(`missing --${key}`);

const sha256 = (file) =>
  createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const mustMatch = (file, expected, what) => {
  const actual = sha256(file);
  if (actual !== expected)
    throw new Error(
      `${what} sha256 ${actual} does not match the pin ${expected}`
    );
};

mustMatch(args.deb, pins.editors.sha256, 'editor package');
for (const [name, expected] of Object.entries(pins.converter.files))
  mustMatch(path.join(args.x2t, name), expected, `converter ${name}`);

const version = pins.editors.version; // 9.4.0-129
const root = path.join(args.out, version);
fs.mkdirSync(root, { recursive: true });
const stage = fs.mkdtempSync(path.join(args.out, '.stage-'));
execFileSync('dpkg-deb', ['-x', args.deb, stage], { stdio: 'inherit' });
const DS = path.join(stage, 'var/www/onlyoffice/documentserver');

// Fonts: the package's own generator, from the package's own font set.
const env = {
  ...process.env,
  LD_LIBRARY_PATH: `${DS}/server/FileConverter/bin:${process.env.LD_LIBRARY_PATH ?? ''}`,
};
fs.mkdirSync(path.join(DS, 'fonts'), { recursive: true });
fs.mkdirSync(path.join(DS, 'sdkjs/common/Images'), { recursive: true });
// What the font tool changes inside the package's own folders: measured, not assumed.
const snapshot = (dir) => {
  const seen = {};
  (function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else seen[path.relative(DS, full)] = sha256(full);
    }
  })(dir);
  return seen;
};
const beforeFonts = {
  ...snapshot(path.join(DS, 'sdkjs/common/Images')),
  ...snapshot(path.join(DS, 'sdkjs/slide/themes')),
  ...snapshot(path.join(DS, 'fonts')),
  ...(fs.existsSync(path.join(DS, 'sdkjs/common/AllFonts.js'))
    ? {
        'sdkjs/common/AllFonts.js': sha256(
          path.join(DS, 'sdkjs/common/AllFonts.js')
        ),
      }
    : {}),
};
fs.chmodSync(path.join(DS, 'server/tools/allfontsgen'), 0o755);
fs.chmodSync(path.join(DS, 'server/tools/allthemesgen'), 0o755);
execFileSync(
  path.join(DS, 'server/tools/allfontsgen'),
  [
    `--input=${DS}/core-fonts`,
    `--allfonts-web=${DS}/sdkjs/common/AllFonts.js`,
    `--allfonts=${DS}/server/FileConverter/bin/AllFonts.js`,
    `--images=${DS}/sdkjs/common/Images`,
    `--selection=${DS}/server/FileConverter/bin/font_selection.bin`,
    `--output-web=${DS}/fonts`,
    '--use-system=false',
    '--use-system-user-fonts=false',
  ],
  { stdio: 'inherit', env }
);
// The presentation editor loads sdkjs/slide/themes/themes.js when it starts; the stock install writes it with
// this second tool, next to the font tool (documentserver-generate-allfonts.sh). Without it that request fails.
execFileSync(
  path.join(DS, 'server/tools/allthemesgen'),
  [
    `--converter-dir=${DS}/server/FileConverter/bin`,
    `--src=${DS}/sdkjs/slide/themes`,
    `--output=${DS}/sdkjs/common/Images`,
  ],
  { stdio: 'inherit', env }
);
const afterFonts = {
  ...snapshot(path.join(DS, 'sdkjs/common/Images')),
  ...snapshot(path.join(DS, 'sdkjs/slide/themes')),
  ...snapshot(path.join(DS, 'fonts')),
  ...(fs.existsSync(path.join(DS, 'sdkjs/common/AllFonts.js'))
    ? {
        'sdkjs/common/AllFonts.js': sha256(
          path.join(DS, 'sdkjs/common/AllFonts.js')
        ),
      }
    : {}),
};
// Files the tool created, or changed from what the package shipped.
const generatedHere = Object.keys(afterFonts)
  .filter((file) => beforeFonts[file] !== afterFonts[file])
  .sort();

for (const dir of ['web-apps', 'sdkjs', 'fonts'])
  fs.cpSync(path.join(DS, dir), path.join(root, dir), { recursive: true });
for (const file of ['LICENSE.txt', '3rd-Party.txt'])
  if (fs.existsSync(path.join(DS, file)))
    fs.copyFileSync(path.join(DS, file), path.join(root, file));
// The package's third-party licence texts (3rd-Party.txt points at "license/<name>.license"). They must travel
// with the editor files, so a package without them is refused rather than published without its notices.
const licenseDir = path.join(DS, 'license');
if (!fs.existsSync(licenseDir) || fs.readdirSync(licenseDir).length === 0)
  throw new Error('the package has no license/ folder; refusing to assemble without its licence texts');
fs.cpSync(licenseDir, path.join(root, 'license'), { recursive: true });
// This repository's own notices, served next to the editor so the About panel can link to them.
fs.copyFileSync(path.join(HERE, 'NOTICE'), path.join(root, 'NOTICE.txt'));
fs.copyFileSync(path.join(HERE, 'SOURCE-OFFER.md'), path.join(root, 'SOURCE-OFFER.txt'));
// The legal-notice block in the editor's own About panel (see patch-about.mjs).
const aboutFile = path.join(root, 'web-apps/apps/common/main/lib/view/About.js');
fs.writeFileSync(
  aboutFile,
  patchAboutSource(
    fs.readFileSync(aboutFile, 'utf8'),
    pins.notice,
    version.replace('-', '.')
  )
);
fs.copyFileSync(
  path.join(
    root,
    'sdkjs/common/serviceworker/document_editor_service_worker.js'
  ),
  path.join(root, 'document_editor_service_worker.js')
);

// Our files: the stand-in server and the converter.
const own = path.join(root, 'browser-office');
fs.mkdirSync(path.join(own, 'x2t'), { recursive: true });
// Which module files must run before which (the package relies on the order its files arrive in).
const appsDir = path.join(root, 'web-apps/apps');
const moduleSources = {};
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else {
      const id = moduleIdOf(path.relative(appsDir, full));
      if (id) moduleSources[id] = fs.readFileSync(full, 'utf8');
    }
  }
})(appsDir);
const loadOrder = analyzeLoadOrder(moduleSources);
fs.writeFileSync(
  path.join(own, 'oo-load-order.js'),
  renderLoadOrderScript(loadOrder.shim)
);
for (const file of [
  'oo-shim.js',
  'oo-pictures.js',
  'oo-tables.js',
  'oo-coedit.js',
  'oo-coedit-page.js',
  'x2t-worker.js',
])
  fs.copyFileSync(path.join(HERE, 'runtime', file), path.join(own, file));
for (const file of Object.keys(pins.converter.files))
  fs.copyFileSync(path.join(args.x2t, file), path.join(own, 'x2t', file));

// The modified files (the About panel above, the three index pages, api.js).
const modified = [path.relative(root, aboutFile)];
// One tag, right after requirejs.
const loadOrderTag =
  '<script src="../../../../browser-office/oo-load-order.js"></script>';
// Five tags, at the top of <head>.
const tag =
  '<script src="../../../../browser-office/oo-shim.js"></script>' +
  '<script src="../../../../browser-office/oo-pictures.js"></script>' +
  '<script src="../../../../browser-office/oo-tables.js"></script>' +
  '<script src="../../../../browser-office/oo-coedit.js"></script>' +
  '<script src="../../../../browser-office/oo-coedit-page.js"></script>';
for (const editor of [
  'documenteditor',
  'spreadsheeteditor',
  'presentationeditor',
]) {
  const file = path.join(root, 'web-apps/apps', editor, 'main/index.html');
  const html = fs.readFileSync(file, 'utf8');
  if (!/<head[^>]*>/.test(html))
    throw new Error(`${editor} index.html has no <head>`);
  // The load order goes right after requirejs itself, before the page starts the editor.
  const requireTag =
    /<script src="[^"]*vendor\/requirejs\/require\.js"><\/script>/;
  if (!requireTag.test(html))
    throw new Error(`${editor} index.html does not load requirejs as expected`);
  fs.writeFileSync(
    file,
    html
      .replace(/<head[^>]*>/, (m) => `${m}${tag}`)
      .replace(requireTag, (m) => `${m}${loadOrderTag}`)
  );
  modified.push(path.relative(root, file));
}
const tpl = path.join(root, 'web-apps/apps/api/documents/api.js.tpl');
const apiJs = path.join(root, 'web-apps/apps/api/documents/api.js');
fs.writeFileSync(
  apiJs,
  addPreparedFrameApi(
    fs
      .readFileSync(tpl, 'utf8')
      .replaceAll('{{HASH_POSTFIX}}', version.split('-')[1])
  )
);
modified.push(path.relative(root, apiJs));

// Two empty lists the editor asks its server for (no plugins, no extra colour themes).
const added = ['plugins.json', 'themes.json'];
fs.writeFileSync(path.join(root, 'plugins.json'), '{"pluginsData":[]}');
fs.writeFileSync(path.join(root, 'themes.json'), '{"themes":[]}');
// Everything in browser-office/ is ours (the converter inside it is third-party, see pins.json).
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else added.push(path.relative(root, full));
  }
})(own);

// Manifest: every file with its hash.
const files = {};
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name !== 'MANIFEST.json')
      files[path.relative(root, full)] = sha256(full);
  }
})(root);
fs.writeFileSync(
  path.join(root, 'MANIFEST.json'),
  JSON.stringify(
    {
      pins,
      // Edited by hand (a script tag; api.js rendered from its template).
      modifiedFromUpstream: modified,
      // Written by the package's own font tool while assembling: created, or changed from what the package shipped.
      generatedHere,
      // Modules made to wait for the file that defines what they extend (see load-order.mjs), and edges left out as loops.
      loadOrder: {
        modulesMadeToWait: Object.keys(loadOrder.shim).length,
        leftOutAsLoops: loadOrder.dropped,
      },
      // The service worker file, copied from sdkjs/common/serviceworker/ to the folder root (the address the editor asks for).
      copiedToRoot: ['document_editor_service_worker.js'],
      // Not in the package at all: two empty lists, and everything in browser-office/ (our stand-in server and
      // worker, plus the third-party converter named in pins.json).
      addedByUs: added,
      files,
    },
    null,
    1
  )
);
fs.rmSync(stage, { recursive: true, force: true });
console.log(`assembled ${Object.keys(files).length} files into ${root}`);
