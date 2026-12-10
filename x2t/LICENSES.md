<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (c) 2026 IMAI Studio Inc. -->
# Licences of everything built into x2t.wasm

Facts only: read from the source tree and from the build (10 Dec 2026). **This is not legal advice**; the items in
section 4 are for the lawyer. "Built in" means an object file of the component is inside one of the static libraries
that were linked into `x2t.wasm` (`tools/scan-archives.sh`, output in `evidence/scan-archives.txt`), or the component is
linked from the toolchain (section 3).

Machine-readable inventory of every licence-like file in the source tree: `evidence/licences.tsv` (path, size,
sha256 prefix, first licence line). Versions: `evidence/component-versions.txt`.

## 1. ONLYOFFICE core (the program)

| What | Licence | Evidence |
|---|---|---|
| ONLYOFFICE core `v9.4.0.129` (commit `a016fc2868b9f99f59dd30aa2088e68bbe5104af`): all of `X2tConverter/`, `OOXML/`, `MsBinaryFile/`, `OdfFile/`, `RtfFile/`, `TxtFile/`, `PdfFile/` (own code), `HtmlFile2/`, `Fb2File/`, `EpubFile/`, `XpsFile/`, `OFDFile/`, `DocxRenderer/`, `HwpFile/`, `Apple/`, `OfficeUtils/` (own code), `DesktopEditor/` (own code), `Common/` | GNU AGPL v3 **with ONLYOFFICE's Additional Terms**; file headers say `SPDX-License-Identifier: AGPL-3.0-only` | `LICENSE` in the core tree (37,800 bytes, sha256 `3a9b4b6ab698d668dcedcda1c2da598f4ca9789a0d8b4aefb90e00e2cb425040`); the SPDX line is in the header of `X2tConverter/build/Qt/X2tConverter.pri` (read on 10 Dec) |
| Our additions (`wasm-src/`, `tools/`, `tests/`, `tuned/`, `Dockerfile`, `build.sh`) | AGPL-3.0-only, same terms as the code they modify. The copyright holder named in the headers is **IMAI Studio Inc.** (whether that is the right legal holder is open: section 4, item 4). `PATCHES/*.patch` are changes to ONLYOFFICE files and keep those files' own headers. | SPDX line and copyright line in each file |
| Non-code elements of ONLYOFFICE core | CC BY-SA 4.0 (per the header text in the core files) | header of `X2tConverter.pri` |
| `PdfFile/Resources/Fonts` (AGPL fonts) and `PdfFile/Resources/CMap` (Adobe, BSD-3-Clause) | resource files read at run time from disk, **not compiled into the wasm** | `PdfFile/Resources/*/LICENSE*` |

## 2. Third-party code that is built in (source-level components)

| Component | Version / commit | Licence declared in the source | Licence file in tree | Built in |
|---|---|---|---|---|
| Boost (regex, header-only parts) | 1.84.0, archive sha256 `a5800f405508f5df8114558ca9855d2640a2de8f0445f051fa1c7c3383045724` | Boost Software License 1.0 | `boost_1_84_0/LICENSE_1_0.txt` (in the release archive) | yes |
| ICU (emscripten port) | icu4c 68.2 | ICU / Unicode licence | in the port archive, fetched by emscripten from `unicode-org/icu` release-68-2 | yes (headers + `libicu_common`, `libicu_i18n`, stub data) |
| FreeType | 2.10.4 (`DesktopEditor/freetype-2.10.4`) | FreeType Licence (FTL) or GPL-2.0 (dual) | FTL text in `DesktopEditor/freetype_names/freetype-2.5.3/docs/FTL.TXT`; the 2.10.4 `docs/` folder is not in the tree | yes |
| Anti-Grain Geometry | 2.4 (`DesktopEditor/agg-2.4`) | Modified BSD (3-clause) | `DesktopEditor/agg-2.4/copying` | yes |
| zlib + minizip | 1.2.11 | zlib licence | `OfficeUtils/src/zlib-1.2.11/` (licence in `zlib.h`) | yes |
| libxml2 (ONLYOFFICE-vendored copy) | header says `LIBXML_DOTTED_VERSION "1.2.3"` | MIT | `DesktopEditor/xml/libxml2/Copyright` | yes |
| Crypto++ | 8.7.0 (`CRYPTOPP_VERSION 870`) | Boost Software License 1.0 | `Common/3dParty/cryptopp/License.txt` | yes |
| OpenSSL | tag `OpenSSL_1_1_1f` (commit in `RECORD.txt`) | OpenSSL License + original SSLeay License | `Common/3dParty/openssl/openssl/LICENSE` (6,121 bytes) | yes (only for document signing) |
| libpng | 1.5.26 | libpng licence | `DesktopEditor/cximage/png/LICENSE` | yes |
| libjpeg | IJG 8.x | IJG licence | in `DesktopEditor/cximage/jpeg/` (README) | yes |
| libtiff | 3.9.4 | libtiff licence (BSD-style) | in `DesktopEditor/cximage/tiff/` | yes |
| libmng | 1.0.x | libmng licence (zlib-like) | `DesktopEditor/cximage/mng/LICENSE.txt` | yes |
| JasPer | 1.900.1 | JasPer licence 2.0 | `DesktopEditor/cximage/jasper/LICENSE` | yes |
| OpenJPEG | 2.4.0 | BSD-2-Clause | `DesktopEditor/raster/Jp2/openjpeg/openjpeg-2.4.0/LICENSE` | yes |
| CxImage | (ONLYOFFICE-vendored) | CxImage licence (permissive) | `DesktopEditor/cximage/CxImage/license.txt` | yes |
| giflib (inside CxImage) | n/a | MIT-style | n/a | yes |
| **JBIG-KIT** (`cximage/jbig`) | n/a | **GPL-2.0-or-later** | `DesktopEditor/cximage/jbig/copying.txt` (17,982 bytes, GPLv2) | yes (`jbig.o`, `jbig_tab.o`) |
| **libpsd** (`cximage/libpsd`) | n/a | **LGPL-2.0 ("GNU Library General Public License v2")** | `DesktopEditor/cximage/libpsd/COPYING` | yes |
| brotli | commit `a47d7475063eb223c87632eed806c0070e70da29` | MIT | `Common/3dParty/brotli/brotli/LICENSE` | yes |
| katana-parser | commit `be6df458d4540eee375c513958dcb862a391cdd1` (one edit, see `PATCHES/README.md`) | MIT | `.../katana-parser/LICENSE` | yes |
| gumbo-parser | commit `aa91b27b02c0c80c482e24348a457ed7c3c088e0` | Apache-2.0 | `.../gumbo-parser/COPYING` | yes (HtmlFile2) |
| hyphen | commit `c281a3334362f78a1a6a85561807a63856afa1ae` (newest on 10 Dec 2026; ONLYOFFICE's script does not pin it) | tri-licence GPL-2.0 / LGPL-2.1 / MPL-1.1 | `.../hyphen/COPYING` (+ `.LGPL`, `.MPL`) | yes |
| md4c | commit `481fbfbdf72daab2912380d62bb5f2187d438408` | MIT | `.../md4c/LICENSE.md` | yes (HtmlFile2) |
| librevenge, libodfgen | commits in `RECORD.txt` | MPL-2.0 or LGPL-2.1+ | `COPYING.MPL`, `COPYING.LGPL` | yes (IWorkFile) |
| libetonyek | commit in `RECORD.txt` | MPL-2.0 | `COPYING` | yes (IWorkFile) |
| mdds, glm | commits in `RECORD.txt` | MIT (mdds); MIT or "Happy Bunny" (glm) | `LICENSE`, `copying.txt` | yes (IWorkFile, headers) |
| **DjVuLibre-derived code** (`DjVuFile/libdjvu`) | DjVuLibre 3.5 | **GPL-2.0-or-later** (header text: "version 2 ... or (at your option) any later version") | headers of `DjVuFile/libdjvu/*.cpp` | yes |
| **Xpdf-derived code** (`PdfFile/lib/splash`, `PdfFile/lib/*`) | Glyph & Cog, 2003-2013 headers | Xpdf's licence is GPL-2.0 / GPL-3.0; the files carry the Glyph & Cog copyright | headers of `PdfFile/lib/splash/*.h` | yes |
| pole (OLE reader) | in `Common/3dParty/pole` | listed as "FREE" in ONLYOFFICE's own `3DPARTY.md` | file header in `pole.cpp` | yes |

Fetched and present in the build tree but **not compiled in**: HarfBuzz (commit `894a1f72ee93a1fd8dc1d9218cb3fd8f048be29a`, MIT):
text shaping is switched off by ONLYOFFICE's own `textshaper.pri` rule `build_gcc_less_5` because emscripten's `em++ -dumpversion`
reports 4.2.1. The General Polygon Clipper `agg-2.4/gpc` ("free for non-commercial use") is in the source tree and **not built**
(no object file in any archive; `gpc` line in `evidence/scan-archives.txt`). HEIC support (libheif, libde265, x265 GPL-2.0) is
switched off by `PATCHES/0002`, so none of it is fetched or built.

## 3. Toolchain code that ends up inside every emscripten wasm

Linked from emscripten 4.0.11's sysroot (not from our tree): musl libc (MIT), LLVM libc++ / libc++abi / libunwind
(Apache-2.0 with LLVM exception), compiler-rt builtins (Apache-2.0 with LLVM exception), dlmalloc (public domain / CC0), and
the emscripten JS runtime in `x2t.js` (MIT or University of Illinois/NCSA). Source and licences: emscripten-core/emscripten
tag `4.0.11` and its LLVM build (`RECORD.txt` lists the exact versions).

## 4. Questions for the lawyer (nothing here is decided)

1. **GPL-family code inside an AGPL-3.0 binary**: JBIG-KIT (GPL-2.0+), DjVuLibre-derived code (GPL-2.0+), Xpdf-derived code
   (GPL-2.0/3.0), libpsd (LGPL-2.0), hyphen (offered under GPL-2.0/LGPL-2.1/MPL-1.1; we use it under the licence of our choice).
   ONLYOFFICE ships the same code in its own AGPL-3.0 x2t, and GPL-2.0-*or-later* is compatible with AGPL-3.0, but "GPL-2.0 only"
   or "GPL-2.0 / GPL-3.0" wording on the Xpdf files needs a read. If any of this is not wanted, DjVu, PDF, XPS and iWork are
   not used by IMAI's editors and could be taken out of the link (the baseline binary still contains them; the tuned binary, section 5, does not).
2. **OpenSSL 1.1.1f (OpenSSL licence with advertising clause) linked with AGPL code**: the OpenSSL licence is generally
   treated as GPL-incompatible unless there is a system-library exception or an explicit exception. ONLYOFFICE's Additional
   Terms and 3DPARTY.md say nothing about an exception. OpenSSL is used only by the document-signing library; IMAI does not sign.
   It could be removed (stub `ooxmlsignature`) if the lawyer wants.
3. The licence texts that must travel with a binary: this file points at them; a public repo should carry a copy of each in
   `third-party-licenses/` (collect them with `tools/list-licences.sh`, then copy the files named above). **Not done yet** in this repository.
4. Whether `IMAI Studio Inc.` is the legal entity that should hold the copyright for our own additions.

## 5. The tuned binary (`tuned/`)

Facts from the archive inventory (`evidence/scan-archives.txt`, made on the baseline's libraries); the tuned wasm file itself
was checked by the string search in `tuned/STRING-CHECK.txt` only where noted there.

The tuned build links the same sources and patches but leaves nine static libraries out of the final link: `libDjVuFile`,
`libXpsFile`, `libOFDFile`, `libIWorkFile`, `libHWPFile`, `libEpubFile`, `libFb2File`, `libPdfFile`, `libDocxRenderer`. Effect on
section 2, by which archive holds the component:

| Component (section 2) | Held by | In the tuned link |
|---|---|---|
| DjVuLibre-derived code (GPL-2.0-or-later) | `libDjVuFile.a` | **no** |
| Xpdf-derived code (GPL-2.0 / GPL-3.0) | `libPdfFile.a` | **no** |
| OpenJPEG (BSD-2-Clause) | `libPdfFile.a` | **no** |
| librevenge, libodfgen, libetonyek (MPL-2.0 or LGPL-2.1+), glm, mdds | `libIWorkFile.a` (headers for glm, mdds) | **no** |
| JBIG-KIT (GPL-2.0+), libpsd (LGPL-2.0), libmng, libpng, libtiff, libjpeg, JasPer, giflib, AGG, hyphen (tri-licence) | `libgraphics.a` | yes |
| gumbo-parser (Apache-2.0), md4c (MIT), katana-parser (MIT) | `libHtmlFile2.a`, `libgraphics.a` | yes |
| Crypto++, OpenSSL 1.1.1f, pole, Boost, FreeType, zlib, libxml2, brotli, ICU | kernel/graphics/signature/other libraries | yes |

So for the lawyer's item 1 in section 4: with the tuned binary, the DjVuLibre-derived and Xpdf-derived code is not in the file;
JBIG-KIT, libpsd and hyphen still are, and so is OpenSSL (item 2). Nothing about this is decided.
