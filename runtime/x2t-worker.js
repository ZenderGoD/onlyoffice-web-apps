// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Converter worker: turns docx/xlsx/pptx into the editor's own binary and back, off the main thread.
let mod = null;
let busy = Promise.resolve();
function fsWrite(path, bytes) {
  const s = mod.FS.open(path, 'w');
  mod.FS.write(s, bytes, 0, bytes.length, 0);
  mod.FS.close(s);
}
function rmrf(p) {
  let st;
  try {
    st = mod.FS.stat(p);
  } catch {
    return;
  }
  if (mod.FS.isDir(st.mode)) {
    for (const e of mod.FS.readdir(p))
      if (e !== '.' && e !== '..') rmrf(`${p}/${e}`);
    mod.FS.rmdir(p);
  } else mod.FS.unlink(p);
}
function resetWorking() {
  rmrf('/working');
  mod.FS.mkdir('/working');
  mod.FS.mkdir('/working/fonts');
  mod.FS.mkdir('/working/themes');
}
async function init(base) {
  const res = await fetch(`${base}x2t.wasm`);
  const wasmBinary = new Uint8Array(await res.arrayBuffer());
  await new Promise((resolve, reject) => {
    self.Module = {
      wasmBinary,
      locateFile: (p) => `${base}${p}`,
      onRuntimeInitialized: resolve,
      onAbort: (e) => reject(new Error(String(e))),
    };
    try {
      importScripts(`${base}x2t.js`);
    } catch (e) {
      reject(e);
    }
  });
  mod = self.Module;
  resetWorking();
  return { wasmBytes: wasmBinary.length };
}
// Pictures: opening a file writes them next to the editor's binary, saving needs them there again.
function readMedia() {
  try {
    return mod.FS.readdir('/working/media')
      .filter((n) => n !== '.' && n !== '..')
      .map((n) => ({ name: n, bytes: mod.FS.readFile(`/working/media/${n}`) }));
  } catch {
    return [];
  }
}
function writeMedia(media) {
  if (!media || media.length === 0) return;
  try {
    mod.FS.mkdir('/working/media');
  } catch {
    /* exists */
  }
  for (const m of media) fsWrite(`/working/media/${m.name}`, m.bytes);
}
function convert({ bytes, from, to, name, reset, media }) {
  if (reset) resetWorking();
  writeMedia(media);
  const inName = `${name}.${from}`;
  const outName = `${name}.${to}`;
  fsWrite(`/working/${inName}`, bytes);
  const xml =
    '<?xml version="1.0" encoding="utf-8"?><TaskQueueDataConvert xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">' +
    '<m_sFontDir>/working/fonts/</m_sFontDir><m_sThemeDir>/working/themes</m_sThemeDir>' +
    `<m_sFileFrom>/working/${inName}</m_sFileFrom><m_sFileTo>/working/${outName}</m_sFileTo>` +
    '<m_bIsNoBase64>false</m_bIsNoBase64><m_nCsvTxtEncoding>46</m_nCsvTxtEncoding><m_nCsvDelimiter>4</m_nCsvDelimiter></TaskQueueDataConvert>';
  mod.FS.writeFile('/working/params.xml', xml);
  const t0 = performance.now();
  const ret = mod.ccall('main1', 'number', ['string'], ['/working/params.xml']);
  const ms = Math.round(performance.now() - t0);
  if (ret !== 0) throw new Error(`x2t failed (code ${ret}) ${from}->${to}`);
  const out = mod.FS.readFile(`/working/${outName}`);
  try {
    mod.FS.unlink(`/working/${inName}`);
  } catch {
    /* ignore */
  }
  return { out, ms, media: to === 'bin' ? readMedia() : [] };
}
self.onmessage = (e) => {
  const m = e.data;
  busy = busy.then(async () => {
    try {
      const result =
        m.op === 'init'
          ? await init(m.base)
          : m.op === 'convert'
            ? convert(m)
            : (() => {
                throw new Error('unknown op');
              })();
      self.postMessage(
        { id: m.id, ok: true, result },
        result && result.out
          ? [
              result.out.buffer,
              ...(result.media || []).map((x) => x.bytes.buffer),
            ]
          : []
      );
    } catch (err) {
      self.postMessage({
        id: m.id,
        ok: false,
        error: String((err && err.message) || err),
      });
    }
  });
};
