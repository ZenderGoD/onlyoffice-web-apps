// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Adapt the pinned API at its frame factory. Both cold and prepared frames use
// upstream's URL, validation, message dispatcher and document-opening sequence.
export function addPreparedFrameApi(source) {
  function replaceOnce(before, after) {
    if (source.split(before).length !== 2)
      throw new Error(
        'Review the editor frame API before changing the pinned build.'
      );
    source = source.replace(before, after);
  }
  replaceOnce(
    '    DocsAPI.DocEditor.warmUp = function(id)',
    `    DocsAPI.DocEditor.imaiPreviewFrame = createIframe;

    DocsAPI.DocEditor.warmUp = function(id)`
  );
  replaceOnce(
    `target.parentNode && target.parentNode.replaceChild(iframe, target);
            var _msgDispatcher = new MessageDispatcher(_onMessage, this);`,
    `var prepared = _config.imaiTakeFrame && _config.imaiTakeFrame(target, iframe);
            if (prepared) iframe = prepared;
            else target.parentNode && target.parentNode.replaceChild(iframe, target);
            var _msgDispatcher = new MessageDispatcher(_onMessage, this);
            // The prepared frame already announced app-ready before this dispatcher existed.
            if (prepared) Promise.resolve().then(function () { if (_config) _onAppReady(); });`
  );
  return source;
}
