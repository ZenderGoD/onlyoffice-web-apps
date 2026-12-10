# Modification notice

Date of modification: **2026-12-10**. Modified by **IMAI Studio Inc.**

This is a **modified version** of the ONLYOFFICE editors (web-apps and sdkjs, package 9.4.0-129, upstream tag
v9.4.0.129), the original software developed by **Ascensio System SIA**. ONLYOFFICE's licence (AGPL-3.0 with the
additional terms in its LICENSE file, clauses 2 and 3) asks for this notice.

This repository does not contain the ONLYOFFICE source. The assembler (`assemble-editor.mjs`) downloads nothing by
itself: you give it the official package, it checks the sha256 in `pins.json`, and it makes the changes below. Every file
it does not list here is byte-identical to the package; the assembled `MANIFEST.json` carries the sha256 of every file.

## Changed files (in the assembled output)

| File (under `<version>/`) | What changed |
|---|---|
| `web-apps/apps/common/main/lib/view/About.js` | A legal-notice block is added to the About panel (modified-version statement, date, modifier, licence links, source offer). Nothing is removed. A one-line modification banner is added at the top. See [ABOUT-PATCH.md](ABOUT-PATCH.md). |
| `web-apps/apps/documenteditor/main/index.html`, `.../spreadsheeteditor/main/index.html`, `.../presentationeditor/main/index.html` | Six `<script>` tags added: five at the top of `<head>` (the in-page scripts under `browser-office/`), one right after requirejs (`browser-office/oo-load-order.js`). |
| `web-apps/apps/api/documents/api.js` | Rendered from the package's `api.js.tpl` with the build number, and two small additions at the frame factory (`prepare-frame-api.mjs`). |

## Generated while assembling (by ONLYOFFICE's own tools, from the package's own inputs)

`fonts/`, `sdkjs/common/AllFonts.js`, `sdkjs/slide/themes/themes.js`, and any changed file in `sdkjs/common/Images/`
(listed as `generatedHere` in `MANIFEST.json`).

## Copied

`document_editor_service_worker.js` to the folder root (the address the editor asks for). The package's `LICENSE.txt`,
`3rd-Party.txt` and the whole `license/` folder, unchanged.

## Added (not in the package)

`plugins.json` and `themes.json` (empty lists); `NOTICE.txt` and `SOURCE-OFFER.txt` (this repository's notices);
everything in `browser-office/`: the load-order script, the in-page scripts from `runtime/`, and the converter files
named in `pins.json` under `converter` (a third-party build, not part of this repository; the recipe for our own build is in
`x2t/`, recorded in `pins.json` as `converterOwn`, not yet loaded by the assembler).

## Not changed

The ONLYOFFICE name, logo, version line, publisher details and links in the About panel, the licence headers in every
ONLYOFFICE source file, and the editor's own source code (sdkjs and the rest of web-apps) are exactly as shipped.
