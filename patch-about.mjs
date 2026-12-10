// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
//
// Patch layer: puts the legal notices into the editor's OWN About panel.
//
// ONLYOFFICE's licence (LICENSE.txt, Additional Terms, clauses 1-3) asks that a modified version
//   (i)   identifies ONLYOFFICE as the original developer,
//   (ii)  says it may be a modified version, with the date(s) of modification, and
//   (iii) gives access to the licence information,
// through "a clearly accessible and prominently visible user interface feature".
// The stock About panel (web-apps/apps/common/main/lib/view/About.js, the "About" button of the editor's
// left sidebar) names ONLYOFFICE and Ascensio System SIA but shows no licence name and no link.
//
// What this does: one anchored edit of that one file. It ADDS a block of rows after the stock ones. It removes
// nothing: the ONLYOFFICE logo, name, version, publisher, address and links stay exactly as shipped.
// The edit refuses to run (throws) if the anchor is not found exactly once, so a different package build
// can never be patched by accident. The package itself is pinned by sha256 in pins.json.
//
// The edited file is listed in MANIFEST.json (`modifiedFromUpstream`) and in docs/MODIFICATION-NOTICE.md.

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const ANCHOR = "].join(''));";
// Relative to <editor>/main/index.html: the root of the assembled version folder (where LICENSE.txt sits).
const BUNDLED_LICENSE = '../../../../LICENSE.txt';
const BUNDLED_NOTICE = '../../../../NOTICE.txt';
const BUNDLED_SOURCE_OFFER = '../../../../SOURCE-OFFER.txt';

/** The rows added to the About panel, as HTML (placed inside the panel's own underscore template). */
export function aboutNoticeHtml(notice, upstreamVersion) {
  for (const key of [
    'modifiedBy',
    'modificationDates',
    'sourceRepository',
    'licenseUrl',
    'upstreamSourceTag',
  ])
    if (!notice?.[key]) throw new Error(`pins.json notice.${key} is missing`);
  const dates = escapeHtml(notice.modificationDates.join(', '));
  const by = escapeHtml(notice.modifiedBy);
  const repo = escapeHtml(notice.sourceRepository);
  const licenseUrl = escapeHtml(notice.licenseUrl);
  const tag = escapeHtml(notice.upstreamSourceTag);
  const version = escapeHtml(upstreamVersion);
  const link = (href, text) =>
    `<a href="${href}" target="_blank" rel="noopener noreferrer" style="font-family: inherit; font-size: inherit; text-decoration: underline;">${text}</a>`;
  const row = (inner, extra = '') =>
    `<tr><td align="center" class="padding-small" style="padding: 4px 16px;${extra}">${inner}</td></tr>`;
  const text = (inner) =>
    `<div style="white-space: normal; text-align: center; line-height: 1.4;">${inner}</div>`;
  return [
    '<table id="id-about-modified-notice" cols="1" style="width: 100%; margin-top: 12px;" class="margin-bottom"><tbody>',
    '<tr><td align="center" style="padding: 8px 16px 0;"><div class="separator horizontal"></div></td></tr>',
    row(
      '<label class="asc-about-header" style="white-space: normal;">Modified version</label>'
    ),
    row(
      text(
        `This is a <b>modified version</b> of ONLYOFFICE ${version} (web-apps), the original software developed by ` +
          `Ascensio System SIA. It is not affiliated with or endorsed by ONLYOFFICE or Ascensio System SIA.`
      )
    ),
    row(text(`Modified by ${by} Date of modification: ${dates}.`)),
    row(
      text(
        `ONLYOFFICE is licensed under the ${link(licenseUrl, 'GNU Affero General Public License v3 (AGPL-3.0)')} ` +
          `with additional terms. Licence text: ${link(BUNDLED_LICENSE, 'LICENSE')}, ` +
          `${link(BUNDLED_NOTICE, 'NOTICE')}.`
      )
    ),
    row(
      text(
        `Source offer (AGPL section 13), complete corresponding source: ${link(repo, repo)} ` +
          `(${link(BUNDLED_SOURCE_OFFER, 'source offer text')}). ` +
          `Original ONLYOFFICE source: ${link(`https://github.com/ONLYOFFICE/web-apps/tree/${tag}`, `web-apps ${tag}`)}.`
      )
    ),
    '</tbody></table>',
  ].join('');
}

/**
 * @param {string} source text of About.js from the pinned package
 * @param {object} notice pins.json `notice` block
 * @param {string} upstreamVersion for example "9.4.0.129"
 * @returns {string} patched text
 */
export function patchAboutSource(source, notice, upstreamVersion) {
  if (source.split(ANCHOR).length !== 2)
    throw new Error(
      'About.js does not look like the pinned build (template end not found exactly once). Review patch-about.mjs before changing the pinned package.'
    );
  if (!source.includes("Common.Views.About = Common.UI.BaseView.extend("))
    throw new Error('About.js: the About view definition was not found.');
  const html = aboutNoticeHtml(notice, upstreamVersion);
  if (html.includes('<%') || html.includes("'"))
    throw new Error(
      'About notice HTML may not contain underscore-template or single-quote characters.'
    );
  const banner =
    `/* Modified ${notice.modificationDates.join(', ')} by ${notice.modifiedBy}: a legal-notice block was added to the About panel ` +
    `(see patch-about.mjs in the onlyoffice-web-apps source). Everything else in this file is as shipped by ONLYOFFICE. */\n`;
  return (
    banner +
    source.replace(ANCHOR, () => `,\n                '${html}'\n            ${ANCHOR}`)
  );
}
