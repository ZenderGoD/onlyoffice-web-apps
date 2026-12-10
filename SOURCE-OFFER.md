SPDX-License-Identifier: AGPL-3.0-only
Copyright (c) 2026 IMAI Studio Inc.

# Source offer

The browser editor served by IMAI Studio Inc. is a modified version of
ONLYOFFICE, licensed under the GNU Affero General Public License v3 (with the
additional terms published by ONLYOFFICE). You may receive its source code.

complete corresponding source: https://github.com/ZenderGoD/onlyoffice-web-apps

That repository holds everything IMAI Studio Inc. wrote or changed (the
assembly script, the patch layer, the in-page scripts, the version pins, and the
recipe for our own build of the document converter in x2t/) and
names, with a sha256, the official ONLYOFFICE package it modifies
(ONLYOFFICE 9.4.0-129; upstream tag v9.4.0.129, https://github.com/ONLYOFFICE/web-apps).
Running `node assemble-editor.mjs` on that package reproduces the served files
exactly; the served MANIFEST.json lists the sha256 of every file.

The document converter that the assembler checks is our own build of ONLYOFFICE core
v9.4.0.129 (pins.json, converter: release x2t-baseline-2026-12-10 of this repository);
the recipe, the patches and the licence notes are in x2t/. The tuned build (pins.json,
converterOwn.tuned) is not used.

The exact line that the running service shows to its users (inside the editor's
About panel, and in the served files as SOURCE-OFFER.txt) is:

    complete corresponding source: <repository URL>

where `<repository URL>` is the value of `notice.sourceRepository` in pins.json.
If the service is ever moved to another repository, change that value and
re-assemble before the service goes live.
