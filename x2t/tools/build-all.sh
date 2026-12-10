#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Inside the build container, from the core source root (/work/core). Our own script.
# Builds every library x2t links, then links x2t.js + x2t.wasm.
# Environment: JOBS (make parallelism, default 8), REPO (where tools/ and wasm-src/ live, default /repo),
#              FORCE=1 rebuilds libraries that already exist.
set -euo pipefail
REPO="${REPO:-/repo}"
JOBS="${JOBS:-8}"
export JOBS
LIBDIR="build/lib/linux_64"
t0=$(date +%s)
step() { echo; echo "######## $(date -u +%H:%M:%S) +$(( $(date +%s) - t0 ))s  $*"; }

lib() { # lib <archive-name> <project> [embuild args...]
  local out="$LIBDIR/$1"; shift
  local pro="$1"; shift
  if [ -f "$out" ] && [ "${FORCE:-0}" != "1" ]; then echo "skip $out (exists)"; return; fi
  step "build $pro"
  "$REPO/tools/embuild.sh" "$@" "$pro"
}

step "boost"
"$REPO/tools/build-boost.sh"
step "third-party sources (official fetch scripts)"
"$REPO/tools/fetch-3rdparty.sh"
"$REPO/tools/fetch-more.sh"
"$REPO/tools/patch-3rdparty.sh"
step "openssl"
"$REPO/tools/build-openssl.sh" | tail -n 3

# Libraries, leaves first. DISABLE_ICU: UnicodeConverter uses its own code-page tables (ICU headers still come from
# emscripten's ICU port, see embuild.sh).
lib libUnicodeConverter.a        UnicodeConverter/UnicodeConverter.pro -q DEFINES+=DISABLE_ICU
lib libkernel.a                  Common/kernel.pro
lib libCompoundFileLib.a         Common/cfcpp/cfcpp.pro
lib libCryptoPPLib.a             Common/3dParty/cryptopp/project/cryptopp.pro
# graphics and HtmlFile2 each compile ONLYOFFICE's CSS code with different options (different class layouts). Natively they
# are separate shared libraries; in one static link their NSCSS names would collide, so graphics gets its own namespace name.
lib libgraphics.a                DesktopEditor/graphics/pro/graphics.pro -c -Wno-register -c -DNSCSS=NSCSS_graphics
lib libkernel_network.a          Common/Network/network.pro
lib libBinDocument.a             OOXML/Projects/Linux/BinDocument/BinDocument.pro
lib libDocxFormatLib.a           OOXML/Projects/Linux/DocxFormatLib/DocxFormatLib.pro
lib libPPTXFormatLib.a           OOXML/Projects/Linux/PPTXFormatLib/PPTXFormatLib.pro
lib libXlsbFormatLib.a           OOXML/Projects/Linux/XlsbFormatLib/XlsbFormatLib.pro
lib libVbaFormatLib.a            MsBinaryFile/Projects/VbaFormatLib/Linux/VbaFormatLib.pro
lib libDocFormatLib.a            MsBinaryFile/Projects/DocFormatLib/Linux/DocFormatLib.pro
lib libPptFormatLib.a            MsBinaryFile/Projects/PPTFormatLib/Linux/PPTFormatLib.pro
lib libXlsFormatLib.a            MsBinaryFile/Projects/XlsFormatLib/Linux/XlsFormatLib.pro
lib libOdfFormatLib.a            OdfFile/Projects/Linux/OdfFormatLib.pro
lib libRtfFormatLib.a            RtfFile/Projects/Linux/RtfFormatLib.pro
lib libTxtXmlFormatLib.a         TxtFile/Projects/Linux/TxtXmlFormatLib.pro
lib libPdfFile.a                 PdfFile/PdfFile.pro
lib libHtmlFile2.a               HtmlFile2/HtmlFile2.pro
# Fb2File and EpubFile each define a global helper replace_all(wstring&, ...); rename Epub's copy for the static link.
lib libEpubFile.a                EpubFile/CEpubFile.pro -c -Dreplace_all=epub_replace_all
lib libFb2File.a                 Fb2File/Fb2File.pro
lib libXpsFile.a                 XpsFile/XpsFile.pro
lib libOFDFile.a                 OFDFile/OFDFile.pro
lib libDjVuFile.a                DjVuFile/DjVuFile.pro
lib libDocxRenderer.a            DocxRenderer/DocxRenderer.pro
lib libHWPFile.a                 HwpFile/HWPFile.pro
lib libStarMathConverter.a       OdfFile/Reader/Converter/StarMath2OOXML/StarMath2OOXML.pro
lib libIWorkFile.a               Apple/IWork.pro
lib libooxmlsignature.a          DesktopEditor/xmlsec/src/ooxmlsignature.pro

step "link x2t"
"$REPO/tools/link-x2t.sh"

step "record"
"$REPO/tools/write-record.sh" "${OUT:-/out}" > /dev/null

step "done"
