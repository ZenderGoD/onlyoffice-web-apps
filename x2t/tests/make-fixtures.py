#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
"""Writes three tiny synthetic Office files (docx, xlsx, pptx) with the Python standard library only.
No customer data: every text in them is made up here. usage: make-fixtures.py <out-dir>"""
import sys
import os
import zipfile

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
FIXED = (2026, 1, 1, 0, 0, 0)  # fixed zip timestamps so the fixtures themselves are reproducible


def write_zip(path, files):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data in files:
            info = zipfile.ZipInfo(name, FIXED)
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, data)


NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
NS_S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main'
HDR = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
PKG_RELS = 'http://schemas.openxmlformats.org/package/2006/relationships'
CT = 'http://schemas.openxmlformats.org/package/2006/content-types'

# ---------------- docx ----------------
docx = [
    ('[Content_Types].xml', HDR + f'<Types xmlns="{CT}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'),
    ('_rels/.rels', HDR + f'<Relationships xmlns="{PKG_RELS}"><Relationship Id="rId1" Type="{NS_R}/officeDocument" Target="word/document.xml"/></Relationships>'),
    ('word/_rels/document.xml.rels', HDR + f'<Relationships xmlns="{PKG_RELS}"><Relationship Id="rId1" Type="{NS_R}/styles" Target="styles.xml"/></Relationships>'),
    ('word/styles.xml', HDR + f'<w:styles xmlns:w="{NS_W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style></w:styles>'),
    ('word/document.xml', HDR + f'<w:document xmlns:w="{NS_W}"><w:body>'
     '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Quarterly notes (synthetic)</w:t></w:r></w:p>'
     '<w:p><w:r><w:t xml:space="preserve">Plain text, then </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>bold words</w:t></w:r><w:r><w:t xml:space="preserve"> and accents: café über 中文.</w:t></w:r></w:p>'
     '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/></w:tblGrid>'
     '<w:tr><w:tc><w:p><w:r><w:t>Item</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Count</w:t></w:r></w:p></w:tc></w:tr>'
     '<w:tr><w:tc><w:p><w:r><w:t>Apples</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>3</w:t></w:r></w:p></w:tc></w:tr></w:tbl>'
     '<w:p><w:r><w:t>End of document.</w:t></w:r></w:p>'
     '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>'
     '</w:body></w:document>'),
]
write_zip(os.path.join(out, 'tiny.docx'), docx)

# ---------------- xlsx ----------------
xlsx = [
    ('[Content_Types].xml', HDR + f'<Types xmlns="{CT}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'),
    ('_rels/.rels', HDR + f'<Relationships xmlns="{PKG_RELS}"><Relationship Id="rId1" Type="{NS_R}/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    ('xl/_rels/workbook.xml.rels', HDR + f'<Relationships xmlns="{PKG_RELS}"><Relationship Id="rId1" Type="{NS_R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="{NS_R}/styles" Target="styles.xml"/></Relationships>'),
    ('xl/workbook.xml', HDR + f'<workbook xmlns="{NS_S}" xmlns:r="{NS_R}"><sheets><sheet name="Numbers" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    ('xl/styles.xml', HDR + f'<styleSheet xmlns="{NS_S}"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.00"/></numFmts><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>'),
    ('xl/worksheets/sheet1.xml', HDR + f'<worksheet xmlns="{NS_S}"><dimension ref="A1:B5"/><sheetData>'
     '<row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c><c r="B1" t="inlineStr"><is><t>Value</t></is></c></row>'
     '<row r="2"><c r="A2" t="inlineStr"><is><t>alpha</t></is></c><c r="B2" s="1"><v>1.5</v></c></row>'
     '<row r="3"><c r="A3" t="inlineStr"><is><t>beta</t></is></c><c r="B3" s="1"><v>2.25</v></c></row>'
     '<row r="4"><c r="A4" t="inlineStr"><is><t>gamma é</t></is></c><c r="B4" s="1"><v>4</v></c></row>'
     '<row r="5"><c r="A5" t="inlineStr"><is><t>total</t></is></c><c r="B5" s="1"><f>SUM(B2:B4)</f><v>7.75</v></c></row>'
     '</sheetData></worksheet>'),
]
write_zip(os.path.join(out, 'tiny.xlsx'), xlsx)

# ---------------- pptx ----------------
theme = (HDR + f'<a:theme xmlns:a="{NS_A}" name="Synthetic"><a:themeElements>'
         '<a:clrScheme name="S"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F2937"/></a:dk2><a:lt2><a:srgbClr val="F3F4F6"/></a:lt2><a:accent1><a:srgbClr val="2563EB"/></a:accent1><a:accent2><a:srgbClr val="DC2626"/></a:accent2><a:accent3><a:srgbClr val="16A34A"/></a:accent3><a:accent4><a:srgbClr val="CA8A04"/></a:accent4><a:accent5><a:srgbClr val="7C3AED"/></a:accent5><a:accent6><a:srgbClr val="0891B2"/></a:accent6><a:hlink><a:srgbClr val="2563EB"/></a:hlink><a:folHlink><a:srgbClr val="7C3AED"/></a:folHlink></a:clrScheme>'
         '<a:fontScheme name="S"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>'
         '<a:fmtScheme name="S"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>'
         '<a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="28575"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>'
         '<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>'
         '<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>'
         '</a:themeElements></a:theme>')
GRP = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
pptx = [
    ('[Content_Types].xml', HDR + f'<Types xmlns="{CT}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/></Types>'),
    ('_rels/.rels', HDR + f'<Relationships xmlns="{PKG_RELS}"><Relationship Id="rId1" Type="{NS_R}/officeDocument" Target="ppt/presentation.xml"/></Relationships>'),
    ('ppt/presentation.xml', HDR + f'<p:presentation xmlns:a="{NS_A}" xmlns:r="{NS_R}" xmlns:p="{NS_P}"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="9144000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>'),
    ('ppt/_rels/presentation.xml.rels', HDR + f'<Relationships xmlns="{PKG_RELS}"><Relationship Id="rId1" Type="{NS_R}/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="{NS_R}/slide" Target="slides/slide1.xml"/><Relationship Id="rId3" Type="{NS_R}/theme" Target="theme/theme1.xml"/></Relationships>'),
    ('ppt/theme/theme1.xml', theme),
    ('ppt/slideMasters/slideMaster1.xml', HDR + f'<p:sldMaster xmlns:a="{NS_A}" xmlns:r="{NS_R}" xmlns:p="{NS_P}"><p:cSld><p:spTree>{GRP}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>'),
    ('ppt/slideMasters/_rels/slideMaster1.xml.rels', HDR + f'<Relationships xmlns="{PKG_RELS}"><Relationship Id="rId1" Type="{NS_R}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="{NS_R}/theme" Target="../theme/theme1.xml"/></Relationships>'),
    ('ppt/slideLayouts/slideLayout1.xml', HDR + f'<p:sldLayout xmlns:a="{NS_A}" xmlns:r="{NS_R}" xmlns:p="{NS_P}" type="blank"><p:cSld name="Blank"><p:spTree>{GRP}</p:spTree></p:cSld></p:sldLayout>'),
    ('ppt/slideLayouts/_rels/slideLayout1.xml.rels', HDR + f'<Relationships xmlns="{PKG_RELS}"><Relationship Id="rId1" Type="{NS_R}/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>'),
    ('ppt/slides/slide1.xml', HDR + f'<p:sld xmlns:a="{NS_A}" xmlns:r="{NS_R}" xmlns:p="{NS_P}"><p:cSld><p:spTree>{GRP}'
     '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="685800" y="685800"/><a:ext cx="7772400" cy="1143000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>'
     '<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="3200" b="1"/><a:t>Synthetic slide</a:t></a:r></a:p><a:p><a:r><a:rPr lang="en-US" sz="1800"/><a:t>Second line with café</a:t></a:r></a:p></p:txBody></p:sp>'
     '</p:spTree></p:cSld></p:sld>'),
    ('ppt/slides/_rels/slide1.xml.rels', HDR + f'<Relationships xmlns="{PKG_RELS}"><Relationship Id="rId1" Type="{NS_R}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>'),
]
write_zip(os.path.join(out, 'tiny.pptx'), pptx)
# ---------------- pictures: a 24x24 PNG made here (gradient), used in a docx and a pptx ----------------
import struct
import zlib


def make_png(w=24, h=24):
    raw = b''.join(b'\x00' + b''.join(bytes((x * 10 % 256, y * 10 % 256, (x + y) * 5 % 256)) for x in range(w)) for y in range(h))

    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')


PNG = make_png()
NS_WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'
NS_PIC = 'http://schemas.openxmlformats.org/drawingml/2006/picture'
pic_docx = [list(f) for f in docx]
pic_docx[0][1] = pic_docx[0][1].replace('<Default Extension="xml"', '<Default Extension="png" ContentType="image/png"/><Default Extension="xml"')
pic_docx[2][1] = pic_docx[2][1].replace('</Relationships>', f'<Relationship Id="rId2" Type="{NS_R}/image" Target="media/image1.png"/></Relationships>')
drawing = (f'<w:p><w:r><w:drawing><wp:inline xmlns:wp="{NS_WP}" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="952500" cy="952500"/><wp:docPr id="1" name="Picture 1"/>'
           f'<a:graphic xmlns:a="{NS_A}"><a:graphicData uri="{NS_PIC}"><pic:pic xmlns:pic="{NS_PIC}"><pic:nvPicPr><pic:cNvPr id="0" name="p.png"/><pic:cNvPicPr/></pic:nvPicPr>'
           f'<pic:blipFill><a:blip xmlns:r="{NS_R}" r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
           '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="952500" cy="952500"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>')
pic_docx[4][1] = pic_docx[4][1].replace('<w:p><w:r><w:t>End of document.</w:t></w:r></w:p>', drawing + '<w:p><w:r><w:t>End of document.</w:t></w:r></w:p>')
pic_docx.append(('word/media/image1.png', PNG))
write_zip(os.path.join(out, 'pic.docx'), [tuple(f) for f in pic_docx])

pic_pptx = [list(f) for f in pptx]
pic_pptx[0][1] = pic_pptx[0][1].replace('<Default Extension="xml"', '<Default Extension="png" ContentType="image/png"/><Default Extension="xml"')
idx = [i for i, f in enumerate(pic_pptx) if f[0] == 'ppt/slides/_rels/slide1.xml.rels'][0]
pic_pptx[idx][1] = pic_pptx[idx][1].replace('</Relationships>', f'<Relationship Id="rId2" Type="{NS_R}/image" Target="../media/image1.png"/></Relationships>')
idx = [i for i, f in enumerate(pic_pptx) if f[0] == 'ppt/slides/slide1.xml'][0]
pic_pptx[idx][1] = pic_pptx[idx][1].replace('</p:spTree>', '<p:pic><p:nvPicPr><p:cNvPr id="3" name="Picture 3"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="685800" y="2286000"/><a:ext cx="1905000" cy="1905000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree>')
pic_pptx.append(('ppt/media/image1.png', PNG))
write_zip(os.path.join(out, 'pic.pptx'), [tuple(f) for f in pic_pptx])

for n in sorted(os.listdir(out)):
    print(n, os.path.getsize(os.path.join(out, n)))
