# About-panel patch

## What the licence asks

ONLYOFFICE's additional terms (clause 3) ask that a modified version displays, through "a clearly accessible and
prominently visible user interface feature", notices that let users (i) identify ONLYOFFICE as the original developer,
(ii) understand that the version in use may be a modified version, and (iii) access the licence information. Clause 2 asks
for the date(s) of modification and a statement that the version is based on ONLYOFFICE by Ascensio System SIA.
The stock About panel names ONLYOFFICE and Ascensio System SIA but shows no licence name or link, and says nothing about modification.
(Not legal advice; the lawyer's reading governs.)

## Where it lives

The editor's own **About** button (left sidebar of the document, spreadsheet and presentation editors) opens
`Common.Views.About`, defined in `web-apps/apps/common/main/lib/view/About.js`: one plain, unminified file, shared by all
three editors, loaded by the editor through requirejs. No bundled copy exists (checked in 9.4.0-129: the post-launch
`code.js` bundles do not define it).

## What the patch does

`patch-about.mjs` makes one anchored edit when `assemble-editor.mjs` runs: it adds one `<table id="id-about-modified-notice">`
after the panel's last stock row, inside the panel's own template, and a one-line "modified" banner at the top of the file.
The block shows:

- **Modified version**, based on ONLYOFFICE (version from `pins.json`) by Ascensio System SIA; not affiliated with or endorsed by them.
- Modified by `notice.modifiedBy`; date of modification `notice.modificationDates`.
- Licence: clickable link to the GNU AGPL v3 text, and to the bundled `LICENSE.txt` (ONLYOFFICE's full licence with its additional terms) and `NOTICE.txt`.
- Source offer: `complete corresponding source: <notice.sourceRepository>` (clickable), the bundled `SOURCE-OFFER.txt`, and the original ONLYOFFICE source tag.

The ONLYOFFICE logo, name, version, publisher and links above it are untouched.

## Why this and not something else

- **No minified code is edited.** The target file is readable source, and the anchor (`].join(''));`, the end of the template list)
  must occur exactly once or the build stops. The package is sha256-pinned, so a changed file cannot slip in. When the
  pin moves, the patch is re-checked by `tools/verify-about.mjs` (headless browser, screenshot) before the new pin is used.
- **Nothing is hidden or replaced.** The edit only adds rows.
- **Lives inside the editor,** so it appears in every host that embeds the editor and cannot be forgotten by a host page.

## Known limits

- English only (the added strings are not in the package's locale files). Other languages see the English block under their translated stock rows.
- The mobile editors (`apps/*/mobile`) have a separate About and are not served by this build (`config/editor-headers.json` does not list them), so they are not patched.
- A host cannot hide the About button with `customization.about = false`: the stand-in server reports the open-source (Community) licence state (`branding: false`, `oo-shim.js`), and in that state the editor forces `about = true` (its `Main.js`, `hidePreloader`). `tools/verify-about.mjs` checks both the default case and the `about: false` case on the document editor.
- Live-checked only on the document editor. The spreadsheet and presentation editors load the same `About.js` file through the same requirejs path, but their About panel was not opened in a browser.
- The source-offer URL points to the planned public repository. It must exist before the service is switched on.
