// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Co-editing stand-in server. Loaded in the editor frame AFTER oo-shim.js (not edited); it takes over only when
// window.parent.__boDoc.coedit === true, otherwise the single-user stand-in of oo-shim.js stays in charge. What has to be agreed between people
// goes to the host page (window.parent.__boDoc.co); the host calls back into window.__boCoShim.
// Rules: a multi-part save is joined here and sent as ONE batch; the
// editor's id for a person is its configured id plus the session index; a free lock is granted at once (see getLock).
(function () {
  var host = function () {
    return window.parent && window.parent.__boDoc;
  };
  var wanted = function () {
    var h = host();
    return !!(h && h.coedit && h.co);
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

  var dict = function () {
    return Object.create(null); // block names are other people's text: `__proto__` must be a name like any other
  };
  var current = null; // the one live server, for window.__boCoShim
  // The last few hundred messages in and out with their times: for finding out what happened, never read by the app.
  var ring = (window.__boCoDebug = []);
  var note = function (what) {
    if (ring.length >= 400) ring.shift();
    ring.push(Math.round(performance.now()) + ' ' + what);
  };

  function CoServer(emit) {
    var h = host();
    this.rawEmit = emit;
    this.index = h.sessionIndex > 0 ? h.sessionIndex : 1;
    this.selfId = String(h.userId || 'member');
    this.meId = this.selfId + this.index;
    this.people = (h.people || []).slice();
    this.locks = dict(); // block key -> { session, payload, time }: the server's table as last heard, plus mine
    this.mine = dict(); // block key -> true: locks this session holds
    this.pending = dict(); // request id -> { ask, answer }
    this.total = h.initialChangeCount || 0; // changes the editor knows, own and others'
    this.base = this.total; // the count its own saved history starts after (single-editor cut point base)
    this.ts = 0;
    this.parts = null;
    this.taken = dict(); // picture addresses already registered: never registered again with other bytes
    this.authorized = false;
    this.peopleKey = '';
    (h.locks || []).forEach(
      function (l) {
        this.locks[l.block] = {
          session: l.sessionIndex,
          payload: l.payload,
          time: l.time,
        };
      }.bind(this)
    );
    current = this;
  }
  // `keep` (optional) is asked again when the message is due: a message whose reason is over is not sent.
  CoServer.prototype.emit = function (m, keep) {
    var self = this;
    note(
      'out ' + (m && m.type) + (m && m.changes ? ' n=' + m.changes.length : '')
    );
    setTimeout(function () {
      if (!keep || keep()) self.rawEmit(m);
    }, 0);
  };
  CoServer.prototype.person = function (session) {
    for (var i = 0; i < this.people.length; i++)
      if (this.people[i].sessionIndex === session) return this.people[i];
    return null;
  };
  CoServer.prototype.origOf = function (session) {
    if (session === this.index) return this.selfId;
    var p = this.person(session);
    return p ? String(p.userKey) : 'gone';
  };
  CoServer.prototype.idOf = function (session) {
    return this.origOf(session) + session;
  };
  CoServer.prototype.editors = function () {
    var n = 0;
    for (var i = 0; i < this.people.length; i++)
      if (this.people[i].canWrite) n++;
    return n;
  };
  CoServer.prototype.participants = function () {
    var self = this;
    return this.people.map(function (p) {
      return {
        id: self.idOf(p.sessionIndex),
        idOriginal: self.origOf(p.sessionIndex),
        username: p.isMe ? (host() || {}).userName || p.name : p.name,
        indexUser: p.sessionIndex,
        connectionId: 'c' + p.sessionIndex,
        isCloseCoAuthoring: false,
        view: !p.canWrite,
      };
    });
  };
  // A row someone else stored that cannot be read is skipped, never thrown: one bad row must not stop an editor.
  CoServer.prototype.lockEntry = function (key) {
    var l = this.locks[key];
    try {
      return {
        time: l.time,
        user: this.idOf(l.session),
        block: JSON.parse(l.payload),
      };
    } catch (e) {
      return null;
    }
  };
  // What goes to the editor is an ordinary object (it calls hasOwnProperty); only OUR tables have no prototype.
  CoServer.prototype.allLocks = function () {
    var out = {};
    for (var k in this.locks) {
      var entry = this.lockEntry(k);
      if (entry) out[k] = entry;
    }
    return out;
  };
  /** What a save is cut back to, as the editor adds it: the base in single mode, everything once others are in. */
  CoServer.prototype.reportIndex = function () {
    return this.editors() > 1 ? this.total : this.base;
  };

  CoServer.prototype.handle = function (m) {
    note('in ' + (m && m.type));
    switch (m.type) {
      case 'auth':
        return this.auth();
      case 'openDocument':
        return this.openDoc();
      case 'isSaveLock':
        return this.askSaveLock(m);
      case 'getMessages':
        return this.emit({ type: 'message' });
      case 'getLock':
        return this.getLock(m);
      case 'saveChanges':
        return this.saveChanges(m);
      case 'unLockDocument':
        return this.unlock(m);
      case 'unSaveLock':
        // The editor gave up handing its changes over: drop the abandoned attempt and answer as oo-shim.js does.
        this.parts = null;
        if (this.cancelSave) this.cancelSave();
        return this.emit({ type: 'unSaveLock', time: -1, index: -1 });
      case 'cursor':
        if (host() && host().co) host().co.onCursor(m.cursor);
        return undefined;
      default:
        return undefined; // chat, client log, acks: nothing to do
    }
  };

  CoServer.prototype.auth = function () {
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
    this.emit({
      type: 'auth',
      result: 1,
      sessionId: 's' + this.index,
      sessionTimeConnect: Date.now(),
      indexUser: this.index,
      participants: this.participants(),
      locks: this.allLocks(),
      messages: [],
      buildVersion: '9.4.0',
      buildNumber: 129,
      licenseType: community().type,
      settings: {},
    });
    this.authorized = true;
    this.peopleKey = this.participantsKey();
    this.openDoc();
  };
  CoServer.prototype.openDoc = function () {
    var h = host() || {};
    var urls = { 'Editor.bin': h.binUrl };
    var media = h.mediaUrls || {};
    var taken = this.taken;
    Object.keys(media).forEach(function (name) {
      taken['media/' + name] = true;
      urls[name] = media[name];
      urls['media/' + name] = media[name];
    });
    this.emit({
      type: 'documentOpen',
      data: { type: 'open', status: 'ok', openedAt: Date.now(), data: urls },
    });
  };

  // ---- the editor's own save: parts are joined, then one batch goes out
  CoServer.prototype.saveChanges = function (m) {
    var h = host() || {};
    var list =
      typeof m.changes === 'string' ? JSON.parse(m.changes) : m.changes;
    if (m.startSaveChanges || !this.parts)
      this.parts = { changes: [], deleteIndex: m.deleteIndex };
    for (var i = 0; i < list.length; i++) this.parts.changes.push(list[i]);
    if (!m.endSaveChanges) {
      this.emit({
        type: 'savePartChanges',
        changesIndex: -1,
        time: Date.now(),
      });
      return;
    }
    var done = this.parts;
    this.parts = null;
    this.saveHeld = false;
    try {
      if (!h.viewOnly && h.co)
        h.co.onSave({ changes: done.changes, deleteIndex: done.deleteIndex });
      this.total += done.changes.length;
    } finally {
      // However the page's side went, the editor is told its hand-over ended (or it holds its save lock for good).
      this.emit({
        type: 'unSaveLock',
        index: this.reportIndex(),
        time: Date.now(),
      });
      // A saved batch ends the session's locks; the server drops them with the batch.
      this.dropMine();
    }
  };
  CoServer.prototype.dropMine = function () {
    for (var k in this.mine) delete this.locks[k];
    this.mine = dict();
  };

  // ---- from the host page: pictures other people added: registered under media/<name> before the change that uses them is delivered
  function blobUrlOf(dataUrl) {
    var m = /^data:([^;,]*);base64,(.*)$/s.exec(dataUrl);
    if (!m) return dataUrl;
    var raw = atob(m[2]);
    var bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return URL.createObjectURL(
      new Blob([bytes], { type: m[1] || 'application/octet-stream' })
    );
  }

  window.__boCoShim = {
    deliver: function (b) {
      if (current) current.deliver(b);
    },
    setPeople: function (p) {
      if (current) current.setPeople(p);
    },
    setLocks: function (l) {
      if (current) current.setLocks(l);
    },
    lockAnswer: function (a) {
      if (current) current.lockAnswer(a);
    },
    saveLockAnswer: function (a) {
      if (current) current.saveLockAnswer(a);
    },
    setCursors: function (c) {
      if (current) current.setCursors(c);
    },
    note: function (text) {
      note('page ' + String(text).slice(0, 200));
    },
    setReadOnly: function (on) {
      var ed = window.Asc && window.Asc.editor;
      if (ed && ed.asc_setRestriction) ed.asc_setRestriction(!!on);
    },
    addMedia: function (name, dataUrl) {
      // An address that holds a picture keeps it: a later picture under the same name is refused.
      var taken = current && current.taken;
      if (taken && taken['media/' + name]) return;
      if (taken) taken['media/' + name] = true;
      var du = window.AscCommon && window.AscCommon.g_oDocumentUrls;
      var urls = {};
      urls['media/' + name] = blobUrlOf(dataUrl);
      if (du && du.addUrls) du.addUrls(urls);
    },
  };

  // A throw inside one call from the page must never leave the editor half-updated or stop the next call.
  Object.keys(window.__boCoShim).forEach(function (name) {
    var fn = window.__boCoShim[name];
    window.__boCoShim[name] = function () {
      try {
        return fn.apply(window.__boCoShim, arguments);
      } catch (e) {
        note('! ' + name + ' ' + (e && e.message));
      }
    };
  });

  function fakeIo() {
    return function io() {
      var handlers = {};
      var fire = function (ev) {
        var args = Array.prototype.slice.call(arguments, 1);
        (handlers[ev] || []).forEach(function (cb) {
          cb.apply(null, args);
        });
      };
      var server = new CoServer(function (m) {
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

  // The lock and save-lock logic lives in oo-coedit-page.js, which extends this prototype.
  // Request numbers count up for the whole frame (not per connection), so a late answer never matches a newer request.
  var requests = 0;
  window.__boCo = {
    CoServer: CoServer,
    host: host,
    note: note,
    dict: dict,
    nextRequest: function () {
      return ++requests;
    },
  };

  // the stand-in of oo-shim.js hooks AscCommon.getSocketIO when window.AscCommon is set. Wrap that setter: let it run, then put
  // this one in its place, for EVERY frame, and decide when the editor connects (not when this object is made): a frame
  // prepared in advance runs this before the page has said which session it is for.
  var first = Object.getOwnPropertyDescriptor(window, 'AscCommon');
  var ac;
  Object.defineProperty(window, 'AscCommon', {
    configurable: true,
    get: function () {
      return first && first.get ? first.get.call(window) : ac;
    },
    set: function (v) {
      if (first && first.set) first.set.call(window, v);
      else ac = v;
      if (!v || v.__boCoHooked) return;
      v.__boCoHooked = true;
      var prior = Object.getOwnPropertyDescriptor(v, 'getSocketIO');
      var io = null;
      Object.defineProperty(v, 'getSocketIO', {
        configurable: true,
        get: function () {
          if (wanted())
            return function () {
              return io || (io = fakeIo());
            };
          return prior && prior.get ? prior.get.call(v) : prior && prior.value;
        },
        // Writes are ignored, exactly as the definition in oo-shim.js ignores them: the editor's SDK assigns its stock socket
        // factory here at startup, and keeping that would send the editor to a real server instead of this page.
        set: function () {},
      });
    },
  });
})();
