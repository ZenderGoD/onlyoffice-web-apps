# onlyoffice-web-apps

Scripts that assemble a **static, browser-only office editor** (documents, spreadsheets, presentations) from the
official [ONLYOFFICE](https://www.onlyoffice.com) 9.4.0 package, plus the small in-page scripts that let the editor run
with no document server behind it.

Copyright (c) 2026 IMAI Studio Inc. Licensed under **AGPL-3.0-only** (see [LICENSE](LICENSE) and [NOTICE](NOTICE)).

## What this is

- `assemble-editor.mjs`: takes the official `onlyoffice-documentserver_amd64.deb` (hash-pinned in `pins.json`),
  unpacks `web-apps`, `sdkjs` and `fonts`, applies the changes listed below, and writes a folder you can serve from any
  static host. It also writes a `MANIFEST.json` with the sha256 of every output file.
- `runtime/`: scripts that run inside the editor's page. They stand in for the document server (answer the editor's
  lock and save messages, hand it the document, hand each change batch to the page that embeds the editor, handle
  pictures and embedded sheet tables, co-editing hooks) and run the converter in a worker. See the header comment of each file.
- `patch-about.mjs`: the patch layer that adds the legal notices to the editor's own About panel
  (see [docs/ABOUT-PATCH.md](docs/ABOUT-PATCH.md)).
- `load-order.mjs`, `prepare-frame-api.mjs`: build-time helpers (module load order; the frame hook in `api.js`).
- `serve-assets.mjs` + `config/editor-headers.json`: a small reference static host that sends the editor's security
  headers (CSP, frame options) on every answer.
- `pins.json`: the exact package (version, URL, sha256), the converter files (sha256), and the notice values
  (modified by, date of modification, source repository).

## What this is NOT

- **Not ONLYOFFICE.** It is not affiliated with, endorsed by or supported by ONLYOFFICE or Ascensio System SIA.
  "ONLYOFFICE" is their name; no trademark right is granted or claimed here. The editor says so in its About panel.
- **Not a copy of the editor.** No ONLYOFFICE source or binary is in this repository; the build downloads the official
  package and checks its sha256 first.
- **Not the host application.** The page that embeds the editor (accounts, storage, sharing, billing) is not part of this
  repository. The editor talks to its host through a plain object on the parent page (`window.parent.__boDoc`,
  described at the top of `runtime/oo-shim.js`).
- **Not a document store.** See "Security note".

## Build

Needs Linux (the package's font tool is a Linux binary), Node 20+ and `dpkg-deb`.

```sh
# 1. get the pinned package (the URL and sha256 are in pins.json; the build refuses any other file)
curl -fLO "$(node -p "require('./pins.json').editors.source")"
# 2. put the pinned converter files (names and sha256 in pins.json "converter.files") in one folder, e.g. ./x2t
# 3. assemble
node assemble-editor.mjs --deb onlyoffice-documentserver_amd64.deb --x2t ./x2t --out ./out
# 4. serve and open (the folder name is the version in pins.json)
ROOT=$PWD/out VERSION=9.4.0-129 PORT=8190 node serve-assets.mjs
```

Output: `out/9.4.0-129/{web-apps, sdkjs, fonts, license, browser-office, LICENSE.txt, 3rd-Party.txt, NOTICE.txt,
SOURCE-OFFER.txt, MANIFEST.json}`. `MANIFEST.json` lists which files differ from the package
(`modifiedFromUpstream`), which the package's own font tool wrote (`generatedHere`), and which are added by this repository (`addedByUs`).
Every other file is byte-identical to the official package. The change list is also in
[docs/MODIFICATION-NOTICE.md](docs/MODIFICATION-NOTICE.md).

## The AGPL source offer

The edited editor is served to users over a network, so AGPL section 13 applies. The complete corresponding source of what
IMAI Studio Inc. serves is **this repository plus the hash-pinned ONLYOFFICE package** named in `pins.json`. The editor's own
About panel (the "About" button in the editor's left sidebar) shows the offer, the licence link, the modification date and the ONLYOFFICE credit;
[SOURCE-OFFER.md](SOURCE-OFFER.md) holds the exact line. If you run your own copy, change `notice.sourceRepository`,
`notice.modifiedBy` and `notice.modificationDates` in `pins.json` to describe *your* modified version before you serve it.

## Converter (`x2t.wasm`)

The editor converts docx/xlsx/pptx to and from its own format with ONLYOFFICE's `x2t` converter compiled to WebAssembly.
**This repository holds our own build recipe for it: [x2t/](x2t/README.md)** (Dockerfile, the three patches and two added
source files with their reasons, a smoke test, the build record, a licence inventory). It builds ONLYOFFICE core at tag
`v9.4.0.129`, the same build number as the editor package. The binary files are **not** in git; they are published as release
assets with their sha256 (`x2t/SHA256SUMS`). There are two builds: a baseline and a smaller "tuned" one that leaves nine
unused format libraries out of the link.

Where this stands, without rounding up: both builds converted five synthetic files through the editor's own worker with
output equal to the earlier third-party converter's (editor binary byte-identical), and the tuned build came out
byte-identical twice from scratch on one machine. The baseline build was then compared with that third-party converter in
headless Chrome, on the editor's own test set and on real-size documents, with the same results; the tuned build has not
been run there. The licence questions in `x2t/LICENSES.md` are open. **`pins.json` now names the baseline build**
(`converter`: release `x2t-baseline-2026-12-10`, sha256 of both files) and that is what `assemble-editor.mjs` checks. The tuned
build's hashes stay beside it (`converterOwn`) and it is not used. A service built from this repository loads our baseline
converter once an editor folder is assembled with these pins.

## Security note: static code only

Everything this repository builds and serves is **static editor code**: JavaScript, CSS, fonts, WebAssembly, licence
texts. Nothing in it stores, receives or serves a user's documents. Documents stay in the page that embeds the editor;
the static host answers only `GET`/`HEAD` for the files listed in `config/editor-headers.json` and sets no cookies
(`serve-assets.mjs` is the reference). Do not point an upload or save endpoint at the asset host.

## Layout

```
LICENSE                  GNU AGPL v3 text
NOTICE                   copyright, ONLYOFFICE attribution, third-party list
SOURCE-OFFER.md          the AGPL section 13 source offer
pins.json                package + converter hashes (the one the assembler checks, and our own build's), notice values
x2t/                     our own build recipe for the converter (Dockerfile, patches, tests, build record, licences)
assemble-editor.mjs      the assembler
patch-about.mjs          the About-panel patch layer
load-order.mjs  prepare-frame-api.mjs   build helpers
runtime/                 in-page scripts and the converter worker
serve-assets.mjs  asset-content-type.mjs  asset-encoding.mjs  config/editor-headers.json   reference static host
tools/verify-about.mjs   headless-browser check of the About panel
docs/                    MODIFICATION-NOTICE.md, ABOUT-PATCH.md
third-party/             copies of ONLYOFFICE's LICENSE and 3rd-Party.txt (as shipped in 9.4.0-129)
```
