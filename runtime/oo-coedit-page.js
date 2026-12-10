// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Co-editing stand-in, part 2: what the page tells the editor (batches, people, cursors), its block locks and its
// save protocol. Loaded right after oo-coedit.js, whose prototype it extends.
//
// Locks. The editor drops keystrokes while it waits (a ~0.8 s round trip lost six characters), so a block nobody holds is
// granted AT ONCE and the server arbitrates in the background (first come wins); if another session won, the lock is
// taken back and the editor is told it is theirs.
//
// Save lock. As ONLYOFFICE's own server: one client saves at a time, and only after applying everything others saved.
// With more than one editor in, `isSaveLock` waits for the page's answer (CoHostPort.onSaveLockRequest); alone, at once.
(function () {
  var co = window.__boCo;
  if (!co) return;
  var CoServer = co.CoServer;
  var host = co.host;
  var dict = co.dict;

  // ---- locks (see the header: a free block is granted at once, the server arbitrates in the background).
  CoServer.prototype.getLock = function (m) {
    var blocks = m.block && m.block.length ? m.block : [];
    // Instant grants are proven for Word text only; slides and sheets rely on locks, so there the editor waits for the server.
    var instant = (host() || {}).ext === 'docx';
    var ask = [];
    var answer = {};
    var now = Date.now();
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      var key =
        typeof b === 'string'
          ? b
          : b && b.guid
            ? String(b.guid)
            : JSON.stringify(b);
      if (!this.locks[key]) {
        var payload = JSON.stringify(b);
        if (instant) {
          this.mine[key] = true;
          this.locks[key] = {
            session: this.index,
            payload: payload,
            time: now,
          };
        }
        ask.push({ block: key, payload: payload });
      }
      var entry = this.locks[key] ? this.lockEntry(key) : null;
      if (entry) answer[key] = entry;
    }
    if (instant || !ask.length) this.emit({ type: 'getLock', locks: answer });
    if (!ask.length) return;
    var id = window.__boCo.nextRequest();
    this.pending[id] = { ask: ask, answer: answer, instant: instant };
    host().co.onLockRequest({ reqId: id, blocks: ask });
  };
  CoServer.prototype.lockAnswer = function (a) {
    var p = this.pending[a.reqId];
    if (!p) return;
    delete this.pending[a.reqId];
    var payloadOf = dict();
    p.ask.forEach(function (x) {
      payloadOf[x.block] = x.payload;
    });
    var now = Date.now();
    var out = p.instant ? {} : p.answer;
    var self = this;
    // Not instant: the editor has been waiting, so the granted ones are answered now as well.
    if (!p.instant)
      (a.granted || []).forEach(function (key) {
        self.mine[key] = true;
        self.locks[key] = {
          session: self.index,
          payload: payloadOf[key],
          time: now,
        };
        var e = self.lockEntry(key);
        if (e) out[key] = e;
      });
    // Word granted these at once, before the server spoke. A block the reply neither grants nor gives to someone else
    // (a refusal with no holder) was never ours: take it back and tell the editor it is free again.
    if (p.instant) {
      var said = dict();
      (a.granted || []).forEach(function (key) {
        said[key] = true;
      });
      (a.taken || []).forEach(function (t) {
        said[t.block] = true;
      });
      var undone = {};
      p.ask.forEach(function (x) {
        var held = self.locks[x.block];
        // Only a claim this session still holds: another writer's lock (from a newer snapshot) is theirs to release.
        if (
          said[x.block] ||
          !self.mine[x.block] ||
          !held ||
          held.session !== self.index
        )
          return;
        var e = self.lockEntry(x.block);
        delete self.mine[x.block];
        delete self.locks[x.block];
        if (e) undone[x.block] = e;
      });
      if (Object.keys(undone).length)
        this.emit({ type: 'releaseLock', locks: undone });
    }
    (a.taken || []).forEach(function (t) {
      delete self.mine[t.block];
      self.locks[t.block] = {
        session: t.bySessionIndex,
        payload: payloadOf[t.block],
        time: now,
      };
      var e = self.lockEntry(t.block);
      if (e) out[t.block] = e;
    });
    if (!p.instant || Object.keys(out).length)
      this.emit({ type: 'getLock', locks: out });
  };
  CoServer.prototype.unlock = function (m) {
    var keys = Object.keys(this.mine);
    if (m.releaseLocks && keys.length) {
      var released = {};
      for (var i = 0; i < keys.length; i++)
        released[keys[i]] = this.lockEntry(keys[i]);
      host().co.onLockRelease(keys);
      this.dropMine();
      this.emit({ type: 'releaseLock', locks: released });
    }
    if (m.isSave) this.emit({ type: 'unSaveLock', time: -1, index: -1 });
  };

  CoServer.prototype.setLocks = function (list) {
    var old = this.locks;
    var next = dict();
    var gone = {};
    var fresh = {};
    var k;
    // Rebuilt from the server's list every time, row by row: a row that cannot be used is dropped, and the table heals itself.
    for (var i = 0; i < list.length; i++) {
      var l = list[i];
      if (
        l &&
        typeof l.block === 'string' &&
        l.block !== '__proto__' &&
        typeof l.payload === 'string'
      )
        next[l.block] = {
          session: l.sessionIndex,
          payload: l.payload,
          time: l.time,
        };
    }
    // Mine that the server has not recorded yet stay (the answer is on its way).
    for (k in this.mine) if (!next[k] && old[k]) next[k] = old[k];
    // The server says someone else holds it: it is not mine any more (a tentative Word claim must not outlive that).
    for (k in next) if (next[k].session !== this.index) delete this.mine[k];
    for (k in old)
      if (old[k].session !== this.index && !next[k]) {
        var e = this.lockEntry(k);
        if (e) gone[k] = e;
      }
    this.locks = next;
    for (k in next)
      if (
        next[k].session !== this.index &&
        !(old[k] && old[k].session === next[k].session)
      ) {
        var f = this.lockEntry(k);
        if (f) fresh[k] = f;
      }
    if (Object.keys(gone).length)
      this.emit({ type: 'releaseLock', locks: gone });
    if (Object.keys(fresh).length) this.emit({ type: 'getLock', locks: fresh });
  };

  CoServer.prototype.participantsKey = function () {
    return JSON.stringify(
      this.participants().map(function (p) {
        return [p.id, p.username, p.view];
      })
    );
  };
  CoServer.prototype.deliver = function (b) {
    if (!this.authorized) return;
    // Locks the author held are released with their save (the editor expects them in the same message).
    var released = {}; // sent to the editor: an ordinary object (it calls hasOwnProperty on it)
    for (var k in this.locks)
      if (this.locks[k].session === b.sessionIndex) {
        var gone = this.lockEntry(k);
        if (gone) released[k] = gone;
        delete this.locks[k];
      }
    var user = this.idOf(b.sessionIndex);
    var orig = this.origOf(b.sessionIndex);
    this.total += b.changes.length;
    this.emit({
      type: 'saveChanges',
      changes: b.changes.map(function (c) {
        return {
          docid: 'd',
          change: JSON.stringify(c),
          time: b.at,
          user: user,
          useridoriginal: orig,
        };
      }),
      changesIndex: this.total,
      syncChangesIndex: this.total,
      locks: released,
      startSaveChanges: true,
      endSaveChanges: true,
    });
  };
  CoServer.prototype.setPeople = function (people) {
    var before = this.editors();
    this.people = people.slice();
    if (!this.authorized) return;
    // Once a second editor is in, the editor drops its saved history points: counts restart from everything known.
    if (before <= 1 && this.editors() > 1) this.base = this.total;
    var key = this.participantsKey();
    if (key === this.peopleKey) return;
    this.peopleKey = key;
    this.ts = Math.max(this.ts + 1, Date.now());
    this.emit({
      type: 'connectState',
      participantsTimestamp: this.ts,
      participants: this.participants(),
      waitAuth: false,
    });
  };
  // Same rule as isEditorCursor in the contract (a test runs both on the same samples): only the editor's own message
  // shape is ever passed on, whatever another person stored: `<byte count>;<base64>` with exactly that many bytes.
  var CURSOR_OK =
    /^[0-9]{1,5};(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
  function cursorOk(text) {
    if (typeof text !== 'string' || text.length > 2000 || !CURSOR_OK.test(text))
      return false;
    var at = text.indexOf(';');
    var encoded = text.slice(at + 1);
    var padding = /==$/.test(encoded) ? 2 : /=$/.test(encoded) ? 1 : 0;
    return (
      encoded.length > 0 &&
      (encoded.length / 4) * 3 - padding === Number(text.slice(0, at))
    );
  }
  CoServer.prototype.setCursors = function (list) {
    var self = this;
    var ok = list.filter(function (c) {
      return cursorOk(c.cursor);
    });
    if (!ok.length) return;
    this.emit({
      type: 'cursor',
      messages: ok.map(function (c) {
        return {
          cursor: c.cursor,
          time: Date.now(),
          user: self.idOf(c.sessionIndex),
          useridoriginal: self.origOf(c.sessionIndex),
        };
      }),
    });
  };

  CoServer.prototype.askSaveLock = function (m) {
    if (this.editors() <= 1)
      return this.emit({ type: 'saveLock', saveLock: false });
    var id = window.__boCo.nextRequest();
    this.pendingSave = { id: id };
    host().co.onSaveLockRequest({ reqId: id });
    return undefined;
  };
  /** The editor gave up the save it asked the lock for: the request is dead here and on the page. */
  CoServer.prototype.cancelSave = function () {
    // Waiting for the lock, or already holding it (granted, the batch not yet sent): both are over.
    var had = this.pendingSave || this.saveHeld;
    this.pendingSave = null;
    this.saveHeld = false;
    this.answering = 0;
    var h = host();
    if (had && h && h.co && h.co.onSaveLockCancel) h.co.onSaveLockCancel();
  };
  CoServer.prototype.saveLockAnswer = function (a) {
    if (!this.pendingSave || this.pendingSave.id !== a.reqId) return;
    this.pendingSave = null;
    this.saveHeld = !!a.granted;
    // granted: the editor may send its changes; not granted: it asks again. Not sent if the editor cancels before it is due.
    var self = this;
    var id = (this.answering = a.reqId);
    this.emit({ type: 'saveLock', saveLock: !a.granted }, function () {
      return self.answering === id;
    });
  };
})();
