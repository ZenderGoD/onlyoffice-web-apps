// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
/**
 * Load order of the editor's own modules.
 *
 * The official 9.4.0 package starts each editor with requirejs and about 250
 * small module files. Many of them (`define([], …)`) extend a class that
 * ANOTHER file defines (`Common.UI.BaseView.extend(…)`) without naming that
 * file as a dependency, so they only work when the other file happened to run
 * first. Which one runs first is the order the files arrive in, and on a cold
 * start that order changes from run to run: about one first open in three of
 * the presentation editor failed with "Cannot read properties of undefined
 * (reading 'extend')" and never started.
 *
 * Nothing in the package is edited. This finds each such pair and writes a
 * requirejs `shim` entry, `{ module: { deps: [the file that defines the
 * class] } }`: requirejs then loads and runs the defining file before it
 * fetches the module, whatever order the network answers in. The map is put in
 * a script that runs right after requirejs loads (see assemble-editor.mjs).
 */

const SKIP_DIRS = /\/(mobile|embed|forms|locale|resources)\//;
// Each editor's built bundle (post-launch script): it holds copies of many modules and runs after start-up.
const BUNDLE = /(^|\/)main\/(ie\/)?code\.js$/;
const NAMESPACES =
  '(?:Common\\.(?:UI|Views|Models|Collections|Controllers)|(?:DE|PE|SSE|PDFE|VE)\\.(?:Views|Models|Collections|Controllers))';
const DEFINES = new RegExp(
  `(?<![A-Za-z0-9_.$])(${NAMESPACES}\\.[A-Za-z0-9_]+)\\s*=(?!=)`,
  'g'
);
// `Common.UI = _.extend(Common.UI || {}, { BaseView: Backbone.View.extend({ … }), … })`: the names inside are defined here too.
const MERGED_NAMESPACE = new RegExp(
  `(?<![A-Za-z0-9_.$])(${NAMESPACES})\\s*=\\s*_\\.extend\\(\\s*\\1\\s*\\|\\|\\s*\\{\\}`,
  'g'
);
const MEMBER_CLASS = /^\s+([A-Za-z0-9_]+)\s*:\s*[A-Za-z0-9_.$]+\.extend\(/gm;
const EXTENDS = new RegExp(
  `(?<![A-Za-z0-9_.$])(${NAMESPACES}\\.[A-Za-z0-9_]+)\\.extend\\(`,
  'g'
);
// A name another file assigns, for the start-up reads below: `Common.UI.blockOperations = {`, `Common.localStorage = new …`.
const ASSIGNED =
  /^ {0,8}((?:Common|DE|PE|SSE|PDFE|VE)(?:\.[A-Za-z0-9_]+){1,3})\s*=(?!=)/gm;
// `    var ApplyEditRights = Common.UI.blockOperations.ApplyEditRights;` right in the module's own body (4 or 8 spaces in,
// not inside a function): read while the module first runs, so it fails when the file that assigns it has not run yet.
const START_READS =
  /^(?: {4}| {8})(?:var|let|const)\s+[A-Za-z0-9_$]+\s*=\s*((?:Common|DE|PE|SSE|PDFE|VE)(?:\.[A-Za-z0-9_]+){1,3})\.[A-Za-z0-9_]/gm;
const DEFINE_CALL = /\bdefine\(\s*(?:\[([\s\S]*?)\]\s*,)?\s*function/;

/** Module id of a file path under `web-apps/apps` (`common/main/lib/component/BaseView`), or null when it is not an editor module. */
export function moduleIdOf(relativePath) {
  const normalized = `/${relativePath.replaceAll('\\', '/')}`;
  if (!normalized.endsWith('.js') || SKIP_DIRS.test(normalized)) return null;
  if (BUNDLE.test(normalized)) return null;
  return normalized.slice(1, -3);
}

function declaredDeps(source) {
  const match = DEFINE_CALL.exec(source);
  if (!match || match[1] === undefined) return [];
  return [...match[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]);
}

/**
 * @param {Record<string, string>} sources module id -> file text
 * @returns {{ shim: Record<string, { deps: string[] }>, dropped: Array<{ module: string, needs: string }> }}
 */
export function analyzeLoadOrder(sources) {
  const definedIn = new Map(); // class name -> module ids that assign it
  for (const [id, text] of Object.entries(sources))
    for (const m of text.matchAll(DEFINES)) {
      const set = definedIn.get(m[1]) ?? new Set();
      set.add(id);
      definedIn.set(m[1], set);
    }
  for (const [id, text] of Object.entries(sources))
    for (const space of text.matchAll(MERGED_NAMESPACE))
      for (const member of text.matchAll(MEMBER_CLASS)) {
        const name = `${space[1]}.${member[1]}`;
        const set = definedIn.get(name) ?? new Set();
        set.add(id);
        definedIn.set(name, set);
      }
  const assignedIn = new Map(); // any name a module assigns -> module ids
  for (const [id, text] of Object.entries(sources))
    for (const m of text.matchAll(ASSIGNED)) {
      const set = assignedIn.get(m[1]) ?? new Set();
      set.add(id);
      assignedIn.set(m[1], set);
    }
  // Several files assign the same name (one per editor): the one in the same editor, else the shared one.
  const pickDefiner = (id, definers) => {
    const area = id.split('/')[0];
    return (
      definers.find((d) => d.split('/')[0] === area) ??
      definers.find((d) => d.startsWith('common/')) ??
      [...definers].sort()[0]
    );
  };
  const real = {}; // what each module already waits for (its own dependency list)
  for (const [id, text] of Object.entries(sources))
    real[id] = declaredDeps(text);

  const wanted = {}; // module id -> definers it needs first and does not name
  for (const [id, text] of Object.entries(sources)) {
    const named = new Set(real[id]);
    for (const m of text.matchAll(EXTENDS)) {
      const definers = [...(definedIn.get(m[1]) ?? [])].filter((d) => d !== id);
      if (definers.length === 0 || definers.some((d) => named.has(d))) continue;
      (wanted[id] ??= new Set()).add(pickDefiner(id, definers));
    }
    for (const m of text.matchAll(START_READS)) {
      // The longest prefix of the read path that some file assigns (`Common.UI.blockOperations` of `Common.UI.blockOperations.X`).
      const parts = m[1].split('.');
      for (let n = parts.length; n >= 2; n -= 1) {
        const definers = [
          ...(assignedIn.get(parts.slice(0, n).join('.')) ?? []),
        ].filter((d) => d !== id);
        if (definers.length === 0) continue;
        if (!definers.some((d) => named.has(d)))
          (wanted[id] ??= new Set()).add(pickDefiner(id, definers));
        break;
      }
    }
  }

  // An edge that would close a loop (the definer already waits, directly or not, for this module) is left out:
  // two modules each waiting for the other would never start.
  const waitsFor = (from, target, seen = new Set()) => {
    if (from === target) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    const next = [...(real[from] ?? []), ...(wanted[from] ?? [])];
    return next.some((n) => waitsFor(n, target, seen));
  };
  const shim = {};
  const dropped = [];
  for (const id of Object.keys(wanted).sort()) {
    for (const needs of [...wanted[id]].sort()) {
      if (waitsFor(needs, id)) {
        dropped.push({ module: id, needs });
        wanted[id].delete(needs);
        continue;
      }
      (shim[id] ??= { deps: [] }).deps.push(needs);
    }
  }
  return { shim, dropped };
}

/** The script that runs right after requirejs loads (before the page starts the editor): it adds the map to requirejs's configuration, which the editor's own later configuration adds to and does not replace. */
export function renderLoadOrderScript(shim) {
  return (
    '// Written by assemble-editor.mjs (load-order.mjs).\n' +
    `require.config({ shim: ${JSON.stringify(shim, null, 1)} });\n`
  );
}
