<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (c) 2026 IMAI Studio Inc. -->
# x2t: a reproducible build of ONLYOFFICE's document converter (WebAssembly)

`x2t.js` + `x2t.wasm` are ONLYOFFICE core's `x2t` converter compiled to WebAssembly with Emscripten. In the editor,
`runtime/x2t-worker.js` loads the pair, converts `docx`/`xlsx`/`pptx` to the editor's own binary format and back, and
returns the result. This folder is the recipe that builds the pair from the upstream source, with every change we make
written down.

Everything here is licensed **AGPL-3.0-only**, the same terms as the ONLYOFFICE code it builds and modifies
(see [LICENSES.md](LICENSES.md) for every component that ends up in the binary, and the open licence questions).
Scripts written by IMAI Studio Inc. carry an SPDX line and `Copyright (c) 2026 IMAI Studio Inc.`. The patches in
[PATCHES/](PATCHES/) are changes to ONLYOFFICE files and keep those files' own licence headers; nothing in them is relicensed.
This is not an ONLYOFFICE product and is not affiliated with or endorsed by ONLYOFFICE or Ascensio System SIA.

## The two binaries

There is no binary in this git repository (`x2t.wasm` and `x2t.js` are in `.gitignore`). Each build is published as a
release asset or object-store file next to its sha256; the hashes are in [SHA256SUMS](SHA256SUMS).

| | `x2t.wasm` bytes | gzip -9 | brotli -q 11 | sha256 of `x2t.wasm` |
|---|---:|---:|---:|---|
| **baseline** (`./build.sh`): every library the source links | 53,562,679 | 12,137,837 | 8,279,942 | `032374675e5e3821cce342e854b39b7ba1042df6a082f53c03c8dcc3d93316ec` |
| **tuned** (`tuned/build-tuned.sh`): nine unused format libraries left out of the link | 46,045,504 | 9,477,326 | 6,157,165 | `b0a0b805afd8334d0ae9c8d7ad49dbd6850576a3b7308ec45e179e726359907e` |

Where the files are: the baseline `x2t.wasm` and `x2t.js` are release assets at
https://github.com/ZenderGoD/onlyoffice-web-apps/releases/tag/x2t-baseline-2026-12-10 (check the sha256 above after
download; `SHA256SUMS` is attached too). The tuned build is not published; build it from `tuned/`. Compression columns are measurements only: serve-time compression is a separate step.

Which one the editor uses: **the baseline.** `pins.json` (`converter`) names the baseline files of release
`x2t-baseline-2026-12-10`, and the assembler checks them. The tuned build is not used and has not been run in a browser.
Both builds went through the smoke test below; the baseline was also compared with the earlier third-party converter in
headless Chrome (see "Not proven" for what that did not cover).

## Reproduce

Needs Docker with BuildKit (Docker 23 or newer), 8 cores recommended, about 15 GB of disk and a network connection
(every source is fetched by tag or commit and checked).

```sh
cd x2t
./build.sh out                 # baseline: about 18 minutes on 8 cores. Writes out/x2t.js, out/x2t.wasm, out/RECORD.txt ...
tuned/build-tuned.sh out-tuned # tuned: about 15 to 16 minutes. Same, plus out-tuned/TUNE.txt
sha256sum out/x2t.wasm out-tuned/x2t.wasm   # compare with SHA256SUMS
```

Both builds run `docker build --no-cache`: nothing is reused from an earlier build, so two runs are comparable.

| Result of | How many times | Outcome |
|---|---|---|
| baseline, from the recipe as first written | 3 fresh directories on one machine | byte-identical `x2t.wasm` and `x2t.js` |
| baseline, from this staged copy of the recipe | 1 | byte-identical `x2t.wasm` and `x2t.js` to the first baseline (1,089 s) |
| tuned, from this staged copy | 2 fresh directories, same machine, same day | byte-identical `x2t.wasm` and `x2t.js` (888 s and 976 s). The first ran before five formatting-only lines of the recipe were changed (two quoted commit ids, three lines of one flag moved into a variable) and still came out identical to the second |

What this does **not** show: different machines or days. Pinned: the base image by digest, Emscripten by commit, every source
by tag or commit, Boost/OpenSSL/ICU by checksum or commit. **Not pinned:** the versions of Ubuntu packages (a dated package
snapshot was unreachable on build day); the versions that were installed are in `evidence/apt-versions.txt`. A later build
can differ if those versions have moved.

## What is in the folder

| Path | What |
|---|---|
| `Dockerfile`, `build.sh` | the baseline build: pinned Ubuntu 22.04, Emscripten 4.0.11, sources, patches, build |
| `tools/` | the build steps (`build-all.sh` is the order; `embuild.sh` drives qmake with Emscripten as the compiler; `link-x2t.sh` is the final link; `write-record.sh` writes `RECORD.txt`) |
| `PATCHES/` | our changes to ONLYOFFICE core, each with its reason ([PATCHES/README.md](PATCHES/README.md)): 3 edits to core files, 1 edit to a fetched library by a checked text replacement, 3 flag-level changes |
| `wasm-src/` | the two C++ files and one JS file we add (`main1` entry point, a stand-in for `doctrenderer`, `--pre-js`) |
| `tests/` | `make-fixtures.py` (writes five synthetic Office files; no customer data), `smoke-x2t.mjs` (20 conversions through the editor's own `runtime/x2t-worker.js`), `compare-results.py` |
| `tuned/` | the tuned variant: `Dockerfile`, `build-tuned.sh`, two overlay scripts, and the measuring tools used to choose it |
| `RECORD.txt` | every commit, version and hash that went into the baseline build |
| `evidence/` | the licence inventory, component versions, which static library holds which third-party code, library sizes, installed package versions |
| `SHA256SUMS` | file names, sizes and sha256 of both builds |
| `LICENSES.md` | licence of every component in the binary, and the questions still open for a lawyer |

## The tuned variant

Same sources, same patches, same compiler flags. The only difference: nine static libraries are **left out of the final link**:
DjVu, XPS, OFD, iWork (Apple Pages/Numbers/Keynote), HWP (Hangul), EPUB, FB2, PDF, and the PDF-to-docx renderer
(`DocxRenderer`). The editor passes only `docx`, `xlsx` and `pptx` to and from the editor binary
(the host application's converter wrapper types the format as `'docx' | 'xlsx' | 'pptx'`), so none of them is
reachable from it. No source file is edited for this (the switch is in `tuned/overlay/`: `X2T_DROP`).

What a caller sees: asking the tuned build for one of those formats **aborts the module** with `missing function: ...`
(Emscripten's stub for a function that was not linked) instead of returning an error code; the worker must be started again.
RTF, HTML, TXT and CSV conversions still work (checked, see below). ODF, DOC/XLS/PPT, RTF, HTML and the other libraries stay
because other libraries call into them (see `tuned/tools/who-calls-dropped.sh`; a link without the legacy MS formats or without
the ODF library fails).

| Smoke test (20 conversions, 5 files) | baseline | tuned |
|---|---|---|
| conversions that succeeded | 20 of 20 | 20 of 20 |
| editor-binary files | reference | byte-identical, all 10 |
| re-exported docx/xlsx/pptx | reference | every zip member byte-identical, all 10 (whole-file bytes differ only by the zip timestamp, which differs between two runs of the same binary) |

### What was tried (one change at a time, each against the baseline, each through the same smoke test)

| Change | `x2t.wasm` bytes | brotli | Outcome |
|---|---:|---:|---|
| baseline | 53,562,679 | 8,279,942 | reference |
| `wasm-opt -Os` over the finished file | 53,526,973 | 8,276,344 | output identical; 0.07% smaller: not worth a step |
| `wasm-opt -Oz` over the finished file | 48,827,905 | 8,287,206 | output identical; 8.8% smaller **raw**, but over the wire (brotli) 0.1% **bigger** |
| `-flto` on every library and the link (full LTO) | 54,223,248 | 8,956,298 | output identical; **bigger** (+1.2% raw, +8% brotli); build 24 min, link peaks above 12 GB of memory: rejected |
| drop DjVu, XPS, OFD, iWork, HWP, EPUB, FB2 | 49,660,637 | 7,667,065 | output identical; -7.3% raw, -7.4% brotli |
| drop RTF | 51,972,201 | 8,071,743 | output identical, but RTF import stops working: not used |
| drop PDF, HTML, DocxRenderer | 49,154,909 | 6,685,404 | output identical; HTML import stops working |
| drop DOC/PPT/XLS, or ODF + StarMath | link fails | | the editor-binary reader refers to the XLS code, the converter to ODF's logging |
| drop the first seven **plus PDF and DocxRenderer** (**the tuned build**) | 46,045,504 | 6,157,165 | output identical; -14% raw, -26% brotli; RTF, HTML, TXT, CSV still convert |
| drop the first seven plus RTF, PDF, HTML, DocxRenderer | 43,250,596 | 5,754,968 | output identical, but RTF and HTML conversions abort. Not chosen: the docx-to-editor-binary code (`OOXML/Binary/Document/BinWriter/BinaryWriterD.cpp`) calls the HTML, MHT and RTF converters for pieces embedded in a docx (`altChunk`), which the smoke test does not exercise |
| `-Wl,--gc-sections`, `-Wl,-s` (strip) | no change | | already on in the baseline: wasm-ld removes unreachable code by default, and the file has no name or debug section (`tuned/tools/wasm-sections.mjs`) |

The `wasm-opt` rows were run on the finished baseline file; the drop rows were relinked from the baseline's libraries
(`tuned/tools/relink.sh`, which reproduces the baseline's own hash when nothing is changed). Only the tuned row was built from
scratch twice.

## Not proven

1. The smoke test in this folder is only five tiny synthetic files, twenty conversions. A separate run (not part of this folder)
   put the baseline into the editor's own browser-office tests (1,575 cases, same results as with the third-party converter)
   and opened, edited, saved and reopened real-size docx, xlsx and pptx files in headless Chrome 151 with equal content. That
   run did not cover the tuned build, `.odt` inputs or a 50,000-row `.xls`. Calls into a dropped library abort the module. A docx
   with an embedded HTML/RTF part (`altChunk`) was not tried; HTML and RTF code is kept for that reason.
2. Only headless Chrome was used for the baseline; Safari and Firefox were not tried, and the tuned build has not run in any
   browser. Inside this folder the converter's output was compared with the third-party converter's output on the five files
   (byte-identical editor binary) and between our own builds.
3. The 9.4.0.129 editor loading our baseline converter's output was exercised in the Chrome run above; the third-party converter
   was 9.4.0.131.
4. Memory ceiling on big files (`ALLOW_MEMORY_GROWTH`, 1 MiB stack: chosen, not tuned). In the Chrome run both converters
   opened a 20-column xlsx up to 150,000 rows and failed at 175,000 (a 2 GiB heap cap); ours opened large sheets about 10-25 % slower.
5. Reproducibility on another machine or another day (see "Reproduce").
6. Licence conclusions: see [LICENSES.md](LICENSES.md), section 4. Items for a lawyer include GPL-family code and OpenSSL 1.1.1f
   inside an AGPL binary.
7. What the converter reports about itself: both builds stamp `ONLYOFFICE/2.5.565.0` as the producing application in files
   they write (the upstream release build sets the product version; ours does not).

## Differences from the third-party converter the editor used before

No JavaScript engine (`doctrenderer` is a stand-in that reports failure: PDF/HTML/image rendering through the JS editors and
server-side change lists are not available); no HEIC decoding; legacy code pages use ONLYOFFICE's own tables instead of ICU;
HarfBuzz shaping is off. Details and reasons: [PATCHES/README.md](PATCHES/README.md). The editor does not use any of them.
