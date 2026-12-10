// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Runs inside the editor frame right after oo-pictures.js (added to the editor's index.html by assemble-editor.mjs).
//
// Embedded sheet tables (Insert > Table > spreadsheet): their picture is never refused, and an edit reaches the table
// its window was opened for. oo-pictures.js calls in through window.__boTables when it answers a table's picture.
(function () {
  var host = function () {
    return window.parent && window.parent.__boDoc;
  };
  // An embedded sheet table (Insert > Table > spreadsheet) comes back from its window with a picture of what shows, and
  // the editor DROPS the table, data and all, when that picture is not taken (upstream addTableOleObject /
  // editTableOleObject). The picture is only a preview, so a table is always kept: its own picture when it fits (no
  // 5 MiB cap: only the history's room and the file's size are real limits), else the same picture as a JPEG, else a
  // plain box. Both keep the picture's pixel size, which the editor sizes the table from; a plain one is said.
  var tableDepth = 0;
  var TABLE_STAND_IN =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAeAAAAEOCAIAAADe+FMwAAAC9UlEQVR42u3UMREAAAgDMfwrww8GQARDh+SuBjp8NQCR6jYAhBFoAIEGQKABBBoAgQYQaAAEGgCBBhBoAAQaQKABEGgABBpAoAEQaACBBkCgAQQaAIEGQKABBBoAgQYQaAAEGgCBBhBoAAQaQKABEGgAgXYEgEADINAAAg2AQAMINAACDYBAAwg0AAININAACDSAQAs0gEADINAAAg2AQAMINAACDYBAAwg0AAININAACDQAAg0g0AAINIBAAyDQAAINgEADINAAAg2AQAMINAACDYBAAwg0AAININAACDSAQAMg0AAINIBAAyDQAAINgEADINAAAg2AQAMINAACDSDQAg0g0AAINIBAAyDQAAINgEADINAAAg2AQAMINAACDYBAAwg0AAININAACDSAQAMg0AAINIBAAyDQAAINgEADINAAAg2AQAMINAACDSDQAAg0AAININAACDSAQAMg0AAINIBAAyDQAAINgEADCLRAAwg0AAININAACDSAQAMg0AAINIBAAyDQAAINgEADINAAAg2AQAMINAACDSDQAAg0AAININAACDSAQAMg0AAINIBAAyDQAAINgEADCDQAAg2AQAMINAACDSDQAAg0AAININAACDSAQAMg0AACLdAAAg2AQAMINAACDSDQAAg0AAININAACDSAQAMg0AAINIBAAyDQAAINgEADCDQAAg2AQAMINAACDSDQAAg0AAININAACDSAQAMg0AACDYBAAyDQAAINgEADCDQAAg2AQAMINAACDSDQAAg0gEALNIBAAyDQAAINgEADCDQAAg2AQAMINAACDSDQAAg0AAININAACDSAQAMg0AACDYBAAyDQAAINgEADCDQAAg2AQAMINAACDSDQAAg0gEADINAACDSAQAMg0AACDYBAAyDQAAINgEADCDQAAg0g0AININAACDSAQAMg0AACDYBAAyDQAAINgEADCDQAAg2AQAMINAACDSDQAAg0gEADINAACDSAQAPwGWgAAi1dUgK6//F7hgAAAABJRU5ErkJggg==';
  function tableKept(how) {
    try {
      var h = host();
      if (h && h.onTableKept) h.onTableKept(how);
    } catch (e) {
      void e; // the table is kept either way
    }
  }
  function pngSize(dataUrl) {
    var m = /^data:image\/png;base64,([A-Za-z0-9+/]{32})/.exec(dataUrl || '');
    var b = m ? atob(m[1]) : '';
    if (b.slice(12, 16) !== 'IHDR') return null;
    var at = function (i) {
      return (
        ((b.charCodeAt(i) << 24) >>> 0) +
        (b.charCodeAt(i + 1) << 16) +
        (b.charCodeAt(i + 2) << 8) +
        b.charCodeAt(i + 3)
      );
    };
    return { w: at(16), h: at(20) };
  }
  function canvasOf(size) {
    try {
      var c = document.createElement('canvas');
      c.width = size.w;
      c.height = size.h;
      var g = c.getContext('2d');
      return g && c.width === size.w && c.height === size.h
        ? { c: c, g: g }
        : null;
    } catch (e) {
      return null;
    }
  }
  function loadImage(dataUrl) {
    return new Promise(function (resolve) {
      var img = new Image();
      var t = setTimeout(function () {
        resolve(null);
      }, 5000);
      img.onload = function () {
        clearTimeout(t);
        resolve(img);
      };
      img.onerror = function () {
        clearTimeout(t);
        resolve(null);
      };
      img.src = dataUrl;
    });
  }
  // A table's preview that does not fit (or cannot be read): the same picture as a JPEG, else a plain box.
  function tablePicture(dataUrl, roomFor) {
    var size = pngSize(dataUrl);
    var box = size && size.w > 0 && size.h > 0 ? canvasOf(size) : null;
    var plain = function (url) {
      tableKept('plain_picture');
      return url;
    };
    if (!box) return Promise.resolve(plain(TABLE_STAND_IN));
    return loadImage(dataUrl)
      .then(function (img) {
        if (img) {
          box.g.fillStyle = '#ffffff';
          box.g.fillRect(0, 0, size.w, size.h);
          box.g.drawImage(img, 0, 0);
          var jpeg = box.c.toDataURL('image/jpeg', 0.8);
          if (/^data:image\/jpeg;base64,./.test(jpeg) && roomFor(jpeg.length))
            return jpeg;
        }
        box.g.fillStyle = '#f3f3f3';
        box.g.fillRect(0, 0, size.w, size.h);
        box.g.strokeStyle = '#c8c8c8';
        box.g.strokeRect(0.5, 0.5, size.w - 1, size.h - 1);
        var flat = box.c.toDataURL('image/png');
        return plain(
          /^data:image\/png;base64,./.test(flat) && roomFor(flat.length)
            ? flat
            : TABLE_STAND_IN
        );
      })
      .catch(function () {
        return plain(TABLE_STAND_IN);
      });
  }
  // An edit goes to the table its window was opened for. The editor's last step (after the picture is in, which can
  // take seconds) changes whichever ONE embedded object is selected then, and skips the edit otherwise; meanwhile the
  // person may have selected words or another table. So the table is taken at the first step and the last step runs
  // as though it were still the one selected. Only a table deleted meanwhile gets its edit as a new table. A new
  // table never goes over a selection made after its insert started: the editor's add replaces what is selected
  // (upstream Document.js controller_AddOleObject), so that selection is cleared first.
  var editTargets = new WeakMap();
  var insertSelected = new WeakMap();
  var CLEAR_TRIES = 10;
  var CLEAR_EVERY_MS = 500;
  // The one selected embedded object; null when none (or several); undefined when the selection cannot be read.
  function selectedOle(api) {
    try {
      var F = window.AscFormat;
      if (
        typeof api.getGraphicController !== 'function' ||
        !F ||
        !F.getObjectsByTypesFromArr
      )
        return undefined;
      var c = api.getGraphicController();
      var oles = c
        ? F.getObjectsByTypesFromArr(c.selectedObjects).oleObjects
        : [];
      return oles.length === 1 ? oles[0] : null;
    } catch (e) {
      return undefined;
    }
  }
  // Whether the add put a table in: the editor selects a table it adds. PowerPoint keeps a list per pane and selects
  // the new table on the slide whichever pane has the focus, so the slide's own list is read there (none: no slide).
  function wentIn(api) {
    try {
      var doc = api.WordControl && api.WordControl.m_oLogicDocument;
      var F = window.AscFormat;
      if (!F || !F.getObjectsByTypesFromArr) return true; // cannot tell: not said either way
      var c =
        doc && typeof doc.GetCurrentSlideController === 'function'
          ? doc.GetCurrentSlideController()
          : api.getGraphicController();
      return (
        !!c &&
        F.getObjectsByTypesFromArr(c.selectedObjects).oleObjects.length === 1
      );
    } catch (e) {
      return true;
    }
  }
  // A table step went in: a "not added" line still up can go.
  function tableIn() {
    try {
      var h = host();
      if (h && h.onTableIn) h.onTableIn();
    } catch (e) {
      void e;
    }
  }
  function inDocument(o) {
    try {
      return (
        typeof o.IsUseInDocument !== 'function' || o.IsUseInDocument() !== false
      );
    } catch (e) {
      return true;
    }
  }
  // Text selected in the document (Word). PowerPoint has no such reading, and its add removes nothing.
  function selecting(api) {
    var doc = api.WordControl && api.WordControl.m_oLogicDocument;
    try {
      return !!(
        doc &&
        typeof doc.IsSelectionUse === 'function' &&
        doc.IsSelectionUse()
      );
    } catch (e) {
      return false;
    }
  }
  // Clears the selection, trying again for a few seconds (a selection that cannot be cleared now is usually passing),
  // then calls `then(cleared)`: at once when it clears at once.
  function whenClear(api, then) {
    var doc = api.WordControl && api.WordControl.m_oLogicDocument;
    var tries = 0;
    (function attempt() {
      try {
        if (selecting(api) && typeof doc.RemoveSelection === 'function')
          doc.RemoveSelection();
      } catch (e) {
        void e; // checked below
      }
      if (!selecting(api) || tries >= CLEAR_TRIES) return then(!selecting(api));
      tries += 1;
      setTimeout(attempt, CLEAR_EVERY_MS);
    })();
  }
  function patchTables(B) {
    if (
      !B ||
      typeof B.addTableOleObject !== 'function' ||
      typeof B.editTableOleObject !== 'function'
    )
      return;
    var add = B.addTableOleObject;
    var edit = B.editTableOleObject;
    var asTable = function (self, step, args) {
      tableDepth += 1;
      try {
        return step.apply(self, args);
      } finally {
        tableDepth -= 1;
      }
    };
    // The editor's own last step, with `target` as the one selected object.
    var editAs = function (api, target, args) {
      var own = Object.prototype.hasOwnProperty.call(
        api,
        'getGraphicController'
      );
      var real = api.getGraphicController;
      api.getGraphicController = function () {
        var c = real.call(this);
        return c && Object.create(c, { selectedObjects: { value: [target] } });
      };
      try {
        return asTable(api, edit, args);
      } finally {
        if (own) api.getGraphicController = real;
        else delete api.getGraphicController;
      }
    };
    // The edit of a table deleted meanwhile, as a new table (the editor selects a table it adds: none means none went in).
    var addAsNew = function (api, info) {
      whenClear(api, function (cleared) {
        if (!cleared) return tableKept('not_added');
        api.addTableOleObject(info);
        tableKept(wentIn(api) ? 'added_new' : 'not_added');
      });
    };
    B.addTableOleObject = function (info) {
      if (info && !info['imageUrl'] && !insertSelected.has(info))
        insertSelected.set(info, selecting(this));
      if (!info || !info['imageUrl']) return asTable(this, add, arguments);
      if (insertSelected.get(info) !== false || !selecting(this)) {
        var result = asTable(this, add, arguments);
        tableIn();
        return result;
      }
      // The last step of an insert, with a selection made after it started: cleared first, then the add runs again
      // through the editor (its table tracker) with nothing left to clear. A selection that will not clear is never
      // replaced: the table is not added, and the person is told.
      var self = this;
      whenClear(this, function (cleared) {
        if (!cleared) return tableKept('not_added');
        insertSelected.set(info, true);
        self.addTableOleObject(info);
      });
    };
    B.editTableOleObject = function (info) {
      if (!info || !info['imageUrl']) {
        if (info && !editTargets.has(info))
          editTargets.set(info, selectedOle(this));
        return asTable(this, edit, arguments);
      }
      var target = editTargets.get(info);
      // Could not tell which table at the first step: the editor's own step decides, as it does without this file.
      var result;
      if (target === undefined) result = asTable(this, edit, arguments);
      else if (target && selectedOle(this) === target)
        result = asTable(this, edit, arguments);
      else if (target && inDocument(target))
        result = editAs(this, target, arguments);
      // None taken at the first step, or deleted since: never a table selected later.
      else return addAsNew(this, info);
      tableIn();
      return result;
    };
    // Read by the table tracker (sheet-window.ts): steps it wraps without this mark are not handled here.
    B.addTableOleObject.__boTable = B.editTableOleObject.__boTable = true;
    B.__boTables = true;
  }

  window.__boTables = {
    inTable: function () {
      return tableDepth > 0;
    },
    picture: tablePicture,
    standIn: TABLE_STAND_IN,
    kept: tableKept,
    patch: patchTables,
  };
})();
