// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
// Runs inside the editor frame right after oo-shim.js (added to the editor's index.html by assemble-editor.mjs).
//
// With no server the editor cannot upload a picture. The picture handling lives here: a picture is read, named,
// registered with the editor as `media/<name>`, and handed to the host page (window.parent.__boDoc.onMedia), which
// keeps its bytes in the change log. Only pictures the page already holds are taken (see sendImgUrls).
(function () {
  var host = function () {
    return window.parent && window.parent.__boDoc;
  };

  // Pictures: read here, named, registered with the editor as `media/<name>`, and handed to the host, which keeps the bytes in the log.
  var knownMedia = {};
  var mediaCount = 0;
  // Letters and digits only: the name is a bar-separated key in the log.
  function cleanExt(text) {
    var e = String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 8);
    return e || 'png';
  }
  function extensionOf(file, dataUrl) {
    var name = file && file.name;
    var dot = name ? name.lastIndexOf('.') : -1;
    if (dot > 0 && dot < name.length - 1) return cleanExt(name.slice(dot + 1));
    var m = /^data:image\/([a-z0-9.+-]+)/i.exec(dataUrl || '');
    if (!m) return 'png';
    var e = m[1].toLowerCase();
    return cleanExt(e === 'jpeg' ? 'jpg' : e === 'svg+xml' ? 'svg' : e);
  }
  // A picture sits in the change history as text (a third larger than the file), the history has a size limit, and
  // the file itself may not pass 12 MiB, so a larger picture is refused before it enters the log. The editor's own
  // "too big" message names 25 MB (its own limit), which is not ours: the refusal uses its "maximum document size
  // limit exceeded" message instead, which names no number. A picture that would not fit in the history's room
  // left is refused the same way (see pictureRoom in the host page).
  var MAX_PICTURE_BYTES = 5 * 1024 * 1024;
  function dataUrlBytes(dataUrl) {
    var comma = dataUrl.indexOf(',');
    var data = dataUrl.slice(comma + 1);
    var pad = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
    return Math.floor((data.length * 3) / 4) - pad;
  }
  // A refused picture must never put the editor's raw error code on screen (PowerPoint has no text for the code Word has):
  // the editor's error event is held back while its callback runs, and the host page says it in its own words.
  function refused() {
    try {
      var h = host();
      if (h && h.onPictureRefused) h.onPictureRefused();
    } catch (e) {
      // A page that fails to say it must not leave the editor without its answer.
      void e;
    }
  }
  function quietly(run) {
    var ed = window.Asc && window.Asc.editor;
    var original = ed && ed.sendEvent;
    if (!original) return run();
    ed.sendEvent = function (name) {
      return name === 'asc_onError'
        ? undefined
        : original.apply(this, arguments);
    };
    try {
      run();
    } finally {
      ed.sendEvent = original;
    }
  }
  // Characters a picture takes in the history.
  function roomFor(cost) {
    var h = host();
    return !h || !h.pictureRoom || h.pictureRoom(cost);
  }
  var PICTURE_TYPES = /^image\/(png|jpe?g|gif|bmp|webp)$/i;
  // Chrome reads a picture stored with no type label back as text/plain: the file's own pictures are stored that way.
  var UNLABELLED = /^(application\/octet-stream|text\/plain)?$/i;
  // A picture inside something copied from an editor (this file or another) comes as an in-page address. The editor
  // keeps such a picture whatever the answer, and an empty name leaves an empty picture and a saved file naming a part
  // it does not hold. When it cannot be taken (that file was closed, too big, not a picture we take), it is answered
  // with this small grey stand-in, a real picture the file holds, so the saved file stays whole.
  var STAND_IN =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4efMmAAUaAoy1sJipAAAAAElFTkSuQmCC';

  // The editor writes its picture address into every change that uses it: a short in-page address, not the data (one change would pass the log's size limit).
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
  // A new picture's name. A co-editing session adds its own index: two writers inserting in the same millisecond
  // (each frame counts on its own) never make one name, so the whole document tells their pictures apart.
  function pictureName(ext) {
    var h = host();
    var who =
      h && h.coedit && h.sessionIndex != null
        ? 's' + h.sessionIndex.toString(36) + 'x'
        : '';
    return (
      'imagebo' +
      who +
      Date.now().toString(36) +
      (mediaCount++).toString(36) +
      '.' +
      ext
    );
  }
  window.__boPictureName = pictureName;
  function registerMedia(dataUrl, ext) {
    if (knownMedia[dataUrl]) return knownMedia[dataUrl];
    var name = pictureName(ext);
    var local = blobUrlOf(dataUrl);
    var urls = {};
    urls['media/' + name] = local;
    var du = window.AscCommon && window.AscCommon.g_oDocumentUrls;
    if (du && du.addUrls) du.addUrls(urls);
    var known = { name: name, url: local };
    knownMedia[dataUrl] = known;
    var h = host();
    if (h && h.onMedia) h.onMedia({ name: name, dataUrl: dataUrl });
    return known;
  }
  function readBlob(blob, how) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () {
        resolve(r.result);
      };
      r.onerror = function () {
        reject(r.error || new Error('read failed'));
      };
      r[how](blob);
    });
  }
  function readAsDataUrl(blob) {
    return readBlob(blob, 'readAsDataURL').then(String);
  }
  // A picture's kind from its first bytes: the file's own pictures carry no type label.
  function sniffPicture(blob) {
    return readBlob(blob.slice(0, 12), 'readAsArrayBuffer').then(
      function (buf) {
        var b = new Uint8Array(buf);
        var at = function (i, text) {
          return text.split('').every(function (c, k) {
            return b[i + k] === c.charCodeAt(0);
          });
        };
        if (b[0] === 0x89 && at(1, 'PNG')) return 'png';
        if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
        if (at(0, 'GIF8')) return 'gif';
        if (at(0, 'BM')) return 'bmp';
        if (at(0, 'RIFF') && at(8, 'WEBP')) return 'webp';
        return null;
      }
    );
  }
  function patchPictures() {
    var AC = window.AscCommon;
    if (!AC || !AC.UploadImageFiles || !AC.sendImgUrls || AC.__boPictures)
      return false;
    AC.__boPictures = true;
    // Sheet tables: oo-tables.js, loaded right after this file.
    var T = window.__boTables;
    if (T) T.patch(AC.baseEditorsApi && AC.baseEditorsApi.prototype);
    else
      console.warn(
        '[browser-office] oo-tables.js is not loaded: a sheet table whose picture is refused is dropped, and its edit can be lost. Re-assemble the editor folder (scripts/browser-office/README.md).'
      );
    // Insert > Picture > from file.
    AC.UploadImageFiles = function (files, a, b, c, d, e, f, callback) {
      var ERR =
        (window.Asc && window.Asc.c_oAscError && window.Asc.c_oAscError.ID) ||
        {};
      var list = [];
      for (var i = 0; files && i < files.length; i++) list.push(files[i]);
      if (!list.length)
        return callback(
          ERR.UplImageFileCount === undefined ? -15 : ERR.UplImageFileCount
        );
      var total = 0;
      list.forEach(function (f) {
        total += Math.ceil((f.size * 4) / 3);
      });
      if (
        list.some(function (f) {
          return f.size > MAX_PICTURE_BYTES;
        }) ||
        !roomFor(total)
      ) {
        refused();
        return quietly(function () {
          callback(
            ERR.UplDocumentSize === undefined ? -751 : ERR.UplDocumentSize
          );
        });
      }
      // The answer is given once: a callback that throws is not turned into a second, error answer.
      void Promise.all(list.map(readAsDataUrl))
        .then(function (urls) {
          return urls.map(function (u, i) {
            return registerMedia(u, extensionOf(list[i], u)).url;
          });
        })
        .then(
          function (local) {
            callback(ERR.No === undefined ? 0 : ERR.No, local);
          },
          function () {
            callback(ERR.UplImageUrl === undefined ? -13 : ERR.UplImageUrl);
          }
        );
    };
    // Pasted or dropped pictures, and addresses: made local the same way.
    AC.sendImgUrls = function (api, images, callback) {
      var T = window.__boTables;
      var forTable = !!(T && T.inTable());
      var tooBig = 0;
      var failed = 0;
      void Promise.all(
        (images || []).map(function (u) {
          // Only a picture the page already holds (data or blob), asked for with no cookies and no referrer, and it
          // must be a picture: typed as one, or untyped and starting like one. Any other address is refused (this
          // page is the app's own address; the editor's policy blocks outside ones anyway).
          var typed = /^data:image\/(png|jpe?g|gif|bmp|webp)[;,]/i.test(u);
          var held =
            /^blob:/i.test(u) ||
            /^data:(application\/octet-stream)?[;,]/i.test(u);
          var get = typed
            ? Promise.resolve(u)
            : held
              ? fetch(u, {
                  credentials: 'omit',
                  referrerPolicy: 'no-referrer',
                  cache: 'no-store',
                })
                  .then(function (r) {
                    if (!r.ok) throw new Error('HTTP ' + r.status);
                    return r.blob();
                  })
                  .then(function (blob) {
                    if (PICTURE_TYPES.test(blob.type))
                      return readAsDataUrl(blob);
                    if (!UNLABELLED.test(blob.type))
                      throw new Error('not a picture');
                    return sniffPicture(blob).then(function (kind) {
                      if (!kind) throw new Error('not a picture');
                      return readAsDataUrl(blob).then(function (url) {
                        return url.replace(
                          /^data:[^;,]*/,
                          'data:image/' + kind
                        );
                      });
                    });
                  })
              : Promise.reject(new Error('address not allowed'));
          var keep = function (dataUrl) {
            var known = registerMedia(dataUrl, extensionOf(null, dataUrl));
            return { url: known.url, path: 'media/' + known.name };
          };
          if (forTable)
            return get
              .then(
                function (dataUrl) {
                  return roomFor(dataUrl.length)
                    ? dataUrl
                    : T.picture(dataUrl, roomFor);
                },
                function () {
                  return T.picture(u, roomFor);
                }
              )
              .then(keep)
              .catch(function () {
                // The picture could not be kept at all: the plain box, and if even that fails the person is told.
                try {
                  var plain = keep(T.standIn);
                  T.kept('plain_picture');
                  return plain;
                } catch (e) {
                  refused();
                  return { url: 'error', path: '' };
                }
              });
          return get
            .then(function (dataUrl) {
              if (
                dataUrlBytes(dataUrl) > MAX_PICTURE_BYTES ||
                !roomFor(dataUrl.length)
              )
                throw new Error('picture too big');
              return keep(dataUrl);
            })
            .catch(function (e) {
              if (e && e.message === 'picture too big') tooBig += 1;
              else failed += 1;
              if (/^blob:/i.test(u)) {
                var stand = registerMedia(STAND_IN, 'png');
                return { url: stand.url, path: 'media/' + stand.name };
              }
              // A picture that failed: `url: 'error'` (the editor says it could not paste it) and an EMPTY name. The paste code
              // reads the name from `path` (a null throws and leaves its "loading picture" block up) and skips a picture
              // whose name is empty; the name 'error' would put an empty picture into the document and the saved file.
              return { url: 'error', path: '' };
            });
        })
      ).then(function (results) {
        if (!tooBig) return callback(results);
        refused();
        // Only pictures that were too big: the editor says nothing; with other failures its own message stays.
        if (failed) return callback(results);
        quietly(function () {
          callback(results);
        });
      });
    };
    return true;
  }
  var pictureTries = 0;
  var pictureTimer = setInterval(function () {
    pictureTries += 1;
    if (patchPictures() || pictureTries > 600) clearInterval(pictureTimer);
  }, 100);
})();
