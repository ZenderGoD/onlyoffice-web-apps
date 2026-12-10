# Patches to ONLYOFFICE core v9.4.0.129 (and to the third-party code it fetches)

Every change we make to upstream source. All of it is licensed like the file it touches (core: AGPL-3.0-only with
ONLYOFFICE's Additional Terms). Nothing here is copied from another project's patch set.

## Edits to existing core files (`PATCHES/*.patch`, applied with `git apply`)

| File | What and why |
|---|---|
| `0001-x2t-wasm-build-switch.patch` | `X2tConverter/build/Qt/X2tConverter.pri`: new qmake switch `x2t_wasm`. When set: no link to ICU shared libraries (emscripten supplies ICU), no `doctrenderer` library (it needs V8/JavaScriptCore, which a wasm module does not have), and our two wasm source files are compiled in. Without the switch the file builds exactly as before. |
| `0002-no-heif-in-wasm.patch` | `DesktopEditor/graphics/pro/raster.pri`: HEIC/HEIF picture decoding is left out. It pulls in libheif, libde265 and x265 (GPL-2.0), which we do not want in a browser binary, and IMAI's editors never read HEIC. |
| `0003-proclimits-include-stddef.patch` | `Common/3dParty/misc/proclimits.h`: `size_t` is used by the no-op fallback but only declared in the other branch; the wasm build takes the fallback. One include moved. |

## New files added to the tree (`wasm-src/`)

| File | What and why |
|---|---|
| `X2tConverter/src/wasm/x2t_wasm_main1.cpp` | `main1(char* paramsXml)`: the one function the browser worker calls (`Module.ccall('main1', ...)`); runs x2t's normal `main()` with that one argument. |
| `X2tConverter/src/wasm/x2t_wasm_doctrenderer_stub.cpp` | Stand-in for `doctrenderer`: the few functions x2t calls into it report "not available". Only the paths that need ONLYOFFICE's JavaScript editors (applying collaborative-edit change lists on a server, PDF/HTML/image rendering through the JS editors) are affected; docx/xlsx/pptx <-> editor binary does not go through it. |
| `pre-js.js` | Linked with `--pre-js`: `noInitialRun` and `noExitRuntime`, so the runtime waits for `main1` calls. |

## Edits to fetched third-party code (`tools/patch-3rdparty.sh`, each a checked text replacement)

| Library | What and why |
|---|---|
| katana-parser (`src/katana.lex.c`) | `isatty(fileno(file))` replaced by `0`: the generated lexer calls `fileno()`, which emscripten's strict C mode does not declare, and a wasm module has no terminal anyway. |

## Build-flag level changes (in `tools/build-all.sh`, not source edits)

| Where | What and why |
|---|---|
| graphics library, `-DNSCSS=NSCSS_graphics` | graphics and HtmlFile2 each compile ONLYOFFICE's CSS calculator with different options (different class layouts). Natively they are separate shared libraries; in one static link their `NSCSS` names collide. The macro gives graphics' copy its own namespace name. |
| EpubFile library, `-Dreplace_all=epub_replace_all` | Fb2File and EpubFile each define a global helper `replace_all(std::wstring&, ...)`; one is renamed for the static link. |
| UnicodeConverter, `DEFINES+=DISABLE_ICU` | Legacy code pages use ONLYOFFICE's own tables instead of ICU conversion. UTF-8/UTF-16 (everything in docx/xlsx/pptx) is unaffected. |

## Not changed

No edit to any file under `OOXML/`, `MsBinaryFile/`, `OdfFile/`, `RtfFile/`, `PdfFile/` etc. The format code is exactly the
tagged source.
