#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# Version strings of the vendored third-party code inside the core tree, read from their own headers.
# usage: component-versions.sh <core-dir>
C="${1:?core dir}"
first() { grep -rhIm1 -E "$1" "${@:2}" 2>/dev/null | head -1 | tr -d '\r' | cut -c1-110; }
echo "freetype   $(first '#define +FREETYPE_(MAJOR|MINOR|PATCH)' "$C/DesktopEditor/freetype-2.10.4/include/freetype/freetype.h" | head -1) ; dir freetype-2.10.4"
echo "zlib       $(first '#define +ZLIB_VERSION' "$C"/OfficeUtils/src/zlib-1.2.11/zlib.h)"
echo "libxml2    $(first '#define +LIBXML_DOTTED_VERSION' "$C"/DesktopEditor/xml/libxml2/include/libxml/xmlversion.h)"
echo "cryptopp   $(first 'CRYPTOPP_VERSION +[0-9]+' "$C"/Common/3dParty/cryptopp/config*.h)"
echo "libpng     $(first '#define +PNG_LIBPNG_VER_STRING' "$C"/DesktopEditor/cximage/png/png.h)"
echo "libjpeg    $(first '#define +JPEG_LIB_VERSION' "$C"/DesktopEditor/cximage/jpeg/jpeglib.h)"
echo "libtiff    $(first '#define +TIFFLIB_VERSION_STR' "$C"/DesktopEditor/cximage/tiff/tiffvers.h)"
echo "libmng     $(first '#define +MNG_VERSION_TEXT' "$C"/DesktopEditor/cximage/mng/libmng.h)"
echo "jasper     $(first '#define +JAS_VERSION' "$C"/DesktopEditor/cximage/jasper/include/jasper/jas_config*.h)"
echo "openjpeg   dir $(ls -d "$C"/DesktopEditor/raster/Jp2/openjpeg/openjpeg-* 2>/dev/null | xargs -n1 basename | tr '\n' ' ')"
echo "agg        dir $(ls -d "$C"/DesktopEditor/agg-* 2>/dev/null | xargs -n1 basename | tr '\n' ' ')"
echo "jbig       $(first 'JBIG-KIT|Version' "$C"/DesktopEditor/cximage/jbig/jbig.h)"
echo "libpsd     $(first 'version|Version' "$C"/DesktopEditor/cximage/libpsd/README 2>/dev/null)"
echo "djvulibre  $(first 'DjVuLibre-[0-9.]+' "$C"/DjVuFile/libdjvu/GBitmap.cpp)"
echo "xpdf       $(first 'Glyph & Cog' "$C"/PdfFile/lib/splash/SplashMath.h)"
echo "pole       dir Common/3dParty/pole: $(ls "$C"/Common/3dParty/pole | tr '\n' ' ')"
echo "giflib     $(first 'GIF_LIB|Version' "$C"/DesktopEditor/cximage/CxImage/ximagif.cpp)"
echo "emscripten ICU port: icu4c-68_2 (from the build log)"
