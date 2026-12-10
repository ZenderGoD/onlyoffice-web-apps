// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Runs first inside the editor frame (added to the editor's index.html by assemble-editor.mjs).
//
// The editor believes it talks to a document server over a socket. Here the "socket" is a small stand-in in the
// page: it answers the editor's lock and save-lock messages at once (the editor drops keystrokes while it waits),
// hands the editor its document and the change batches to replay, and gives every new change batch to the host page.
// It touches no ONLYOFFICE file. The licence answer is the open-source state a stock Community server reports
// (editing allowed, no branding rights, no customization), never a paid state; the logo and About are not hidden.
//
// The host page sets window.__boDoc before it starts the editor:
//   { binUrl, mediaUrls, initialChanges: string[], userName, userId, sessionIndex, viewOnly, onBatch(batch), onMedia({name,dataUrl}), onSaveRequest() }
(function () {
  var MAX_PART_CHARS = 250000;
  var host = function () {
    return window.parent && window.parent.__boDoc;
  };
  var ring = (window.__boDebug = []);
  var note = function (what) {
    if (ring.length >= 200) ring.shift();
    ring.push(Math.round(performance.now()) + ' ' + what);
  };

  function community() {
    var Asc = window.Asc || {};
    var h = host() || {};
    return {
      type: Asc.c_oLicenseResult ? Asc.c_oLicenseResult.Success : 3,
      mode: 0,
      rights: Asc.c_oRights
        ? h.viewOnly
          ? Asc.c_oRights.View
          : Asc.c_oRights.Edit
        : 0,
      branding: false,
      customization: false,
      light: false,
      liveViewerSupport: false,
      buildVersion: '9.4.0',
      buildNumber: 129,
    };
  }

  // Answers waiting for their timer. The page can have them delivered at once (window.__boFlush): an editor that is
  // half way through handing its typing over is waiting for one of them, and refuses a new ask until it comes.
  var pending = [];
  window.__boFlush = function () {
    while (pending.length) pending.shift()();
  };

  function StandIn(emit) {
    this.emit = function (m) {
      note('out ' + (m && m.type));
      // Normally the answer comes a moment later, as a server's would. While the host page asks the editor to hand
      // its typing over (host.handOverNow), it comes inside the same call, so the page has the typing when the call returns.
      if (window.__boSync) return emit(m);
      var done = false;
      var run = function () {
        if (done) return;
        done = true;
        emit(m);
      };
      pending.push(run);
      setTimeout(function () {
        var at = pending.indexOf(run);
        if (at >= 0) pending.splice(at, 1);
        run();
      }, 0);
    };
    this.mine = {};
    // How many changes the editor believes the "server" holds: what was loaded at open. In single mode it stays
    // that number: the editor adds it to its own undo position before it sends `deleteIndex`.
    this.loadedCount = 0;
    // The editor numbers the objects it creates by this index: new for every session, never reused.
    var h = host() || {};
    this.index = h.sessionIndex > 0 ? h.sessionIndex : 1;
    // The editor is its configured user id plus this index: a lock granted to any other id counts as someone else's.
    this.userId = String(h.userId || 'member');
    this.meId = this.userId + this.index;
  }
  StandIn.prototype.handle = function (m) {
    note('in ' + (m && m.type));
    switch (m.type) {
      case 'auth':
        return this.auth();
      case 'openDocument':
        return this.openDoc();
      case 'isSaveLock':
        return this.emit({ type: 'saveLock', saveLock: false });
      case 'getMessages':
        return this.emit({ type: 'message' });
      case 'getLock':
        return this.getLock(m);
      case 'saveChanges':
        return this.saveChanges(m);
      case 'unLockDocument':
        return this.unlock(m);
      case 'unSaveLock':
        // The editor gave up a hand-over that a long action cut in on and asks for the save lock to be let go: until
        // this is answered it refuses every new hand-over, and the bar would say "Saved" while nothing was kept.
        return this.emit({ type: 'unSaveLock', time: -1, index: -1 });
      default:
        return undefined; // cursor, chat, client log, acks: nothing to do for one editor
    }
  };
  StandIn.prototype.me = function () {
    var h = host() || {};
    return [
      {
        id: this.meId,
        idOriginal: this.userId,
        username: h.userName || 'You',
        indexUser: this.index,
        connectionId: 'c1',
        isCloseCoAuthoring: false,
        view: false,
      },
    ];
  };
  StandIn.prototype.auth = function () {
    var h = host() || {};
    var init = h.initialChanges || [];
    for (var i = 0; i < init.length; i += 500) {
      this.emit({
        type: 'authChanges',
        changes: init.slice(i, i + 500).map(function (c) {
          return {
            docid: 'd',
            change: JSON.stringify(c),
            time: Date.now(),
            user: '10000',
            useridoriginal: '1000',
          };
        }),
      });
    }
    this.loadedCount = init.length;
    this.emit({
      type: 'auth',
      result: 1,
      sessionId: 's1',
      sessionTimeConnect: Date.now(),
      indexUser: this.index,
      participants: this.me(),
      locks: {},
      messages: [],
      buildVersion: '9.4.0',
      buildNumber: 129,
      licenseType: community().type,
      // The editor cuts one hand-over into parts of at most this many characters. The backend takes a batch of at
      // most 900,000 bytes, and a character can be up to 3 bytes, so a part must stay under 300,000 characters.
      settings: { websocketMaxPayloadSize: MAX_PART_CHARS },
    });
    // The open command travels inside the auth message; the server answers with the document.
    this.openDoc();
  };
  StandIn.prototype.openDoc = function () {
    var h = host() || {};
    var urls = { 'Editor.bin': h.binUrl };
    // The pictures the file holds, under the names the editor's binary uses.
    var media = h.mediaUrls || {};
    Object.keys(media).forEach(function (name) {
      urls[name] = media[name];
      urls['media/' + name] = media[name];
    });
    this.emit({
      type: 'documentOpen',
      data: { type: 'open', status: 'ok', openedAt: Date.now(), data: urls },
    });
  };
  StandIn.prototype.getLock = function (m) {
    // Several blocks can be asked for at once: all are granted.
    var blocks = m.block && m.block.length ? m.block : [undefined];
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      this.mine[
        typeof b === 'string' ? b : Math.random().toString(36).slice(2)
      ] = { time: Date.now(), user: this.meId, block: b };
    }
    this.emit({ type: 'getLock', locks: this.mine });
  };
  StandIn.prototype.saveChanges = function (m) {
    var h = host() || {};
    var list =
      typeof m.changes === 'string' ? JSON.parse(m.changes) : m.changes;
    // Undoing something already sent does not write an inverse change: the editor sends the list cut back to
    // `deleteIndex` (an absolute length) plus what is new. A real server cuts its list; here the host keeps the
    // cut in the log. Only the first part of a save carries it.
    var cut =
      m.startSaveChanges &&
      typeof m.deleteIndex === 'number' &&
      m.deleteIndex >= 0
        ? m.deleteIndex
        : undefined;
    // The editor is told "taken care of" at once; the host keeps the batch until the backend confirms it.
    try {
      if (!h.viewOnly && h.onBatch)
        h.onBatch({
          changes: list,
          deleteIndex: cut,
          start: !!m.startSaveChanges,
          end: !!m.endSaveChanges,
        });
    } finally {
      // A page that fails must not leave the editor waiting for its answer (it would hold its save lock for a minute).
      if (!m.endSaveChanges)
        this.emit({
          type: 'savePartChanges',
          changesIndex: -1,
          time: Date.now(),
        });
      else
        this.emit({
          type: 'unSaveLock',
          index: this.loadedCount,
          time: Date.now(),
        });
      this.mine = {};
    }
  };
  StandIn.prototype.unlock = function (m) {
    if (m.releaseLocks && Object.keys(this.mine).length) {
      this.emit({
        type: 'releaseLock',
        locks: Object.keys(this.mine).map((k) => this.mine[k]),
      });
      this.mine = {};
    }
    if (m.isSave) this.emit({ type: 'unSaveLock', time: -1, index: -1 });
  };

  function fakeIo() {
    return function io() {
      var handlers = {};
      var fire = function (ev) {
        var args = Array.prototype.slice.call(arguments, 1);
        (handlers[ev] || []).forEach(function (cb) {
          cb.apply(null, args);
        });
      };
      var server = new StandIn(function (m) {
        fire('message', m);
      });
      var socket = {
        io: {
          opts: {},
          on: function () {},
          reconnectionAttempts: function () {},
          reconnectionDelay: function () {},
          reconnectionDelayMax: function () {},
        },
        on: function (ev, cb) {
          (handlers[ev] = handlers[ev] || []).push(cb);
        },
        emit: function (ev, data) {
          if (ev === 'message') server.handle(data);
        },
        send: function () {},
        connect: function () {},
        close: function () {},
        disconnect: function () {},
        setOpenToken: function () {},
        setSessionToken: function () {},
      };
      setTimeout(function () {
        fire('connect');
        server.emit({
          type: 'license',
          license: community(),
          aiPluginSettings: null,
        });
      }, 0);
      return socket;
    };
  }

  function hookAsc(ac) {
    if (!ac || ac.__boHooked) return;
    ac.__boHooked = true;
    var io = fakeIo();
    Object.defineProperty(ac, 'getSocketIO', {
      configurable: true,
      get: function () {
        return function () {
          return io;
        };
      },
      set: function () {},
    });
  }
  var _ac;
  Object.defineProperty(window, 'AscCommon', {
    configurable: true,
    get: function () {
      return _ac;
    },
    set: function (v) {
      _ac = v;
      hookAsc(v);
    },
  });

  // The editor's own Save button and Ctrl/Cmd+S would only "save" into the change log. Route them to the host,
  // which writes a new version of the document.
  var askHostToSave = function (e) {
    var h = host();
    if (!h || !h.onSaveRequest) return;
    e.preventDefault();
    e.stopPropagation();
    h.onSaveRequest();
  };
  document.addEventListener(
    'click',
    function (e) {
      var el = e.target;
      if (el && el.closest && el.closest('#slot-btn-dt-save, #fm-btn-save'))
        askHostToSave(e);
    },
    true
  );
  window.addEventListener(
    'keydown',
    function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S'))
        askHostToSave(e);
    },
    true
  );

  // The host page's toolbar has the one Save: the editor's own save buttons would only write into the change log.
  var hideSave = document.createElement('style');
  hideSave.textContent =
    // The file name is shown once, by the file header above the editor (the editor's setting for this is ignored in this version).
    '#slot-btn-dt-save, #fm-btn-save, #slot-btn-dt-print, #fm-btn-print, #fm-btn-print-with-preview, #box-doc-name, #id-box-doc-name, #title-doc-name { display: none !important; }';
  (document.head || document.documentElement).appendChild(hideSave);

  // With no server the first page layout is never triggered after a document is opened from a binary.
  var lastRecalc = 0;
  setInterval(function () {
    var ed = (window.Asc && window.Asc.editor) || window.editor;
    var ld = ed && ed.WordControl && ed.WordControl.m_oLogicDocument;
    if (!ld || !ed.isDocumentLoadComplete || !ld.Content || !ld.Content.length)
      return;
    if (ld.Pages && ld.Pages.length > 0) return;
    var now = Date.now();
    if (
      now - lastRecalc < 1000 ||
      !(window.AscFonts && window.AscFonts.isEngineReady)
    )
      return;
    lastRecalc = now;
    try {
      ld.RecalculateFromStart(true);
    } catch (e) {
      /* retried */
    }
  }, 100);
})();
