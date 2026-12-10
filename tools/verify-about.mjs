// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
//
// Headless-browser check of the About-panel patch. Needs Playwright (not a dependency of this repository: install it
// yourself) and an assembled output folder.
//
//   PW_DIR=<folder whose node_modules has playwright> \
//   node tools/verify-about.mjs --root <folder that holds <version>/> --version 9.4.0-129 --shots <screenshot folder>
//
// It serves the folder with serve-assets.mjs, opens a small host page, converts a blank .docx with the bundled converter,
// opens the document editor, clicks the editor's own "About" button, and checks that:
//   - the stock ONLYOFFICE rows are still there (logo, "Ascensio System SIA", onlyoffice.com),
//   - the added block names ONLYOFFICE, says "modified version", gives the modifier and the date,
//   - the licence, NOTICE, source-offer and source links are present, clickable and point where pins.json says.
// Exit code 0 only when every check passes. Screenshots are written to --shots.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, item, i, all) => {
    if (item.startsWith('--')) pairs.push([item.slice(2), all[i + 1]]);
    return pairs;
  }, [])
);
for (const key of ['root', 'version', 'shots'])
  if (!args[key]) throw new Error(`missing --${key}`);
const pins = JSON.parse(
  fs.readFileSync(path.join(HERE, '..', 'pins.json'), 'utf8')
);
const { chromium } = createRequire(
  path.join(process.env.PW_DIR ?? process.cwd(), 'x.js')
)('playwright');
fs.mkdirSync(args.shots, { recursive: true });

// --- a blank .docx (stored zip, no compression) ---
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function zip(entries) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [name, text] of Object.entries(entries)) {
    const nameBytes = Buffer.from(name);
    const data = Buffer.from(text);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    parts.push(local, nameBytes, data);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(data.length, 20);
    c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(nameBytes.length, 28);
    c.writeUInt32LE(offset, 42);
    central.push(c, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, centralBuf, end]);
}
const docx = zip({
  '[Content_Types].xml':
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  '_rels/.rels':
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  'word/document.xml':
    '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>About-panel check</w:t></w:r></w:p></w:body></w:document>',
});

// --- serve the assembled folder ---
const PORT = 8191;
const server = spawn(
  process.execPath,
  [path.join(HERE, '..', 'serve-assets.mjs')],
  {
    env: {
      ...process.env,
      ROOT: path.resolve(args.root),
      VERSION: args.version,
      PORT: String(PORT),
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  }
);
await new Promise((resolve, reject) => {
  server.stdout.on('data', (d) => String(d).includes('listening') && resolve());
  server.on('exit', (code) => reject(new Error(`server exited ${code}`)));
});
const base = `http://127.0.0.1:${PORT}`;
const V = `${base}/${args.version}`;

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};

const harness = `<!doctype html><meta charset="utf-8"><title>About check</title>
<style>html,body,#ed{height:100%;margin:0}</style>
<div id="ed"></div>
<script src="${V}/web-apps/apps/api/documents/api.js"></script>
<script>
(async function () {
  var worker = new Worker('${V}/browser-office/x2t-worker.js');
  var call = function (msg, transfer) {
    return new Promise(function (resolve, reject) {
      msg.id = Math.random();
      worker.onmessage = function (e) {
        e.data.ok ? resolve(e.data.result) : reject(new Error(e.data.error));
      };
      worker.postMessage(msg, transfer || []);
    });
  };
  await call({ op: 'init', base: '${V}/browser-office/x2t/' });
  var bytes = new Uint8Array(await (await fetch('${base}/blank.docx')).arrayBuffer());
  var res = await call({ op: 'convert', bytes: bytes, from: 'docx', to: 'bin', name: 'Editor', reset: true });
  window.__converted = res.out.length;
  window.__boDoc = {
    binUrl: URL.createObjectURL(new Blob([res.out])), mediaUrls: {}, initialChanges: [],
    userName: 'Check', userId: 'check1', sessionIndex: 1, viewOnly: false,
    onBatch: function () {}, onMedia: function () {}, onSaveRequest: function () {}
  };
  new DocsAPI.DocEditor('ed', {
    width: '100%', height: '100%', documentType: 'word',
    document: { fileType: 'docx', key: 'check-1', title: 'check.docx', url: '${base}/blank.docx', permissions: { edit: true } },
    editorConfig: { mode: 'edit', lang: 'en', user: { id: 'check1', name: 'Check' },
      customization: Object.assign({ autosave: true, forcesave: false, chat: false, help: false, toolbarHideFileName: true },
        new URLSearchParams(location.search).get('about') === 'false' ? { about: false } : {}) }
  });
})().catch(function (e) { window.__harnessError = String(e && e.message || e); });
</script>`;

const browser = await chromium.launch({ args: ['--no-sandbox'] });
let exitCode = 1;
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
  await page.route(`${base}/harness.html*`, (r) =>
    r.fulfill({ contentType: 'text/html', body: harness })
  );
  await page.route(`${base}/blank.docx`, (r) =>
    r.fulfill({ contentType: 'application/octet-stream', body: docx })
  );
  await page.goto(`${base}/harness.html`);
  const editor = async () => {
    for (let i = 0; i < 240; i++) {
      const f = page
        .frames()
        .find((fr) => fr.url().includes('documenteditor/main/index.html'));
      if (f && (await f.$('#left-btn-about'))) return f;
      if (await page.evaluate(() => window.__harnessError))
        throw new Error(await page.evaluate(() => window.__harnessError));
      await page.waitForTimeout(500);
    }
    throw new Error('the editor did not show its left sidebar in 120 s');
  };
  const frame = await editor();
  check('converter made a document binary', await page.evaluate(() => window.__converted > 0));
  await frame.waitForSelector('#left-btn-about', { state: 'visible', timeout: 60000 });
  await page.waitForTimeout(5000); // let the blank document draw
  await page.screenshot({ path: path.join(args.shots, '1-editor-with-about-button.png') });
  check('editor has its own About button in the left sidebar', true);
  await frame.click('#left-btn-about');
  await frame.waitForSelector('#id-about-modified-notice', { state: 'visible', timeout: 30000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(args.shots, '2-about-panel.png') });

  const panel = await frame.evaluate(() => {
    const root = document.querySelector('.about-dlg') || document.body;
    const notice = document.querySelector('#id-about-modified-notice');
    return {
      stockText: root.innerText,
      noticeText: notice ? notice.innerText : '',
      hasLogo: !!document.querySelector('#id-about-licensor-logo .asc-about-office'),
      links: [...(notice ? notice.querySelectorAll('a') : [])].map((a) => ({
        text: a.textContent,
        href: a.href,
        target: a.target,
        rel: a.rel,
      })),
    };
  });
  const n = pins.notice;
  check('stock ONLYOFFICE logo block still present', panel.hasLogo);
  check('stock publisher row still present (Ascensio System SIA)', panel.stockText.includes('Ascensio System SIA'));
  check('stock publisher link still present (onlyoffice.com)', panel.stockText.includes('onlyoffice.com'));
  check('notice says modified version', /modified version/i.test(panel.noticeText));
  check('notice names ONLYOFFICE as original developer', /ONLYOFFICE/.test(panel.noticeText) && /Ascensio System SIA/.test(panel.noticeText));
  check('notice has the modifier', panel.noticeText.includes(n.modifiedBy));
  check('notice has the modification date', n.modificationDates.every((d) => panel.noticeText.includes(d)));
  check('notice has the source-offer line', panel.noticeText.includes(`complete corresponding source: ${n.sourceRepository}`));
  const has = (re) => panel.links.find((l) => re.test(l.href));
  check('AGPL licence link', has(new RegExp(n.licenseUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))));
  check('bundled LICENSE.txt link', has(/\/LICENSE\.txt$/));
  check('bundled NOTICE.txt link', has(/\/NOTICE\.txt$/));
  check('source repository link', has(new RegExp(n.sourceRepository.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$')));
  check('all links open in a new tab with noopener', panel.links.length >= 5 && panel.links.every((l) => l.target === '_blank' && /noopener/.test(l.rel)));
  // The bundled files the links point at are really served.
  for (const f of ['LICENSE.txt', 'NOTICE.txt', 'SOURCE-OFFER.txt', 'license/Bootstrap.license', '3rd-Party.txt']) {
    const r = await page.request.get(`${V}/${f}`);
    check(`served: ${f}`, r.status() === 200, `status ${r.status()}`);
  }
  // A host that asks for `customization.about = false` must not be able to hide the About button (the editor forces it on
  // when branding rights are not reported; see the editor's Main.js `hidePreloader`).
  await page.goto(`${base}/harness.html?about=false`);
  const hiddenAsked = await editor();
  await page.waitForTimeout(4000);
  check(
    'About button stays visible when the host sends customization.about=false',
    await hiddenAsked.isVisible('#left-btn-about')
  );
  console.log('page errors:', errors.length, errors.slice(0, 3).join(' | '));
  exitCode = results.every((r) => r.ok) ? 0 : 1;
} finally {
  await browser.close();
  server.kill();
}
console.log(exitCode === 0 ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED');
process.exit(exitCode);
