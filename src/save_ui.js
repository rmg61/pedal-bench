// ===== Saving & opening designs =====
// Designs are kept in the viewer's own private space in this page's database when it is
// available (follows them to any browser where they're signed in), otherwise in this browser.
var lib = { mode: 'local', db: null, uid: null, ready: false, dl: null };
var current = { id: null, name: 'Untitled design', dirty: false };
var LIBKEY = 'pedalbench.designs';

function markDirty() { current.dirty = true; showDocName(); }
function showDocName() { var e = $('docName'); e.textContent = current.name; e.classList.toggle('dirty', current.dirty); e.title = current.dirty ? 'Unsaved changes' : 'Saved'; }
function designPayload() { return JSON.stringify({ app: 'pedal-bench', version: 2, supply: supply, circuit: circuit, riffs: userRiffs() }); }
function summary(c) { var n = (c.blocks || []).filter(function (b) { return b.type !== 'loose'; }).length; return n ? n + ' blocks' : (c.parts || []).length + ' parts'; }

(function initLib() {
  if (!window.claude || typeof window.claude.use !== 'function') { lib.ready = true; return; }
  Promise.all([window.claude.use('db'), window.claude.use('user'), window.claude.use('downloads')]).then(function (r) {
    var db = r[0], user = r[1]; lib.dl = r[2];
    if (lib.dl) $('saveDown').style.display = '';
    if (!db || !user || typeof user.id !== 'function') return;
    return Promise.resolve(user.id()).then(function (uid) {
      if (uid) { lib.db = db; lib.uid = String(uid); lib.mode = 'cloud'; }
    });
  }).catch(function () { }).then(function () { lib.ready = true; });
})();

function libCol() { return lib.db.collection('data/users/' + lib.uid); }
function localLib() { try { return JSON.parse(localStorage.getItem(LIBKEY) || '{}') || {}; } catch (e) { return {}; } }
function localLibSet(o) { localStorage.setItem(LIBKEY, JSON.stringify(o)); }

function libList() {
  if (lib.mode === 'cloud') {
    return libCol().get().then(function (snap) {
      return snap.docs.filter(function (d) { return d.id.indexOf('design-') === 0; }).map(function (d) { var v = d.data() || {}; return { id: d.id, name: String(v.name || 'Untitled'), savedAt: +v.savedAt || 0, info: String(v.info || '') }; });
    });
  }
  var o = localLib();
  return Promise.resolve(Object.keys(o).map(function (k) { return { id: k, name: o[k].name, savedAt: o[k].savedAt, info: o[k].info || '' }; }));
}
function libSave(id, name, data, info) {
  var rec = { name: name, savedAt: Date.now(), data: data, info: info };
  if (lib.mode === 'cloud') return libCol().doc(id).set(rec);
  return new Promise(function (res) { var o = localLib(); o[id] = rec; localLibSet(o); res(); });
}
function libGet(id) {
  if (lib.mode === 'cloud') return libCol().doc(id).get().then(function (d) { return d.exists ? d.data() : null; });
  return Promise.resolve(localLib()[id] || null);
}
function libDelete(id) {
  if (lib.mode === 'cloud') return libCol().doc(id).delete();
  return new Promise(function (res) { var o = localLib(); delete o[id]; localLibSet(o); res(); });
}
function withRetry(fn) { return fn().catch(function (e) { if (e && e.code === 'unavailable') return new Promise(function (r) { setTimeout(r, 400 + Math.random() * 400); }).then(fn); throw e; }); }
function whereText() {
  return lib.mode === 'cloud' ? 'Saved designs are kept in your own private space for this page, so they’re there whenever you open it signed in to Claude.'
    : 'Saved designs are kept in this browser. Use Download file (or Copy as text) to keep a copy elsewhere.';
}
function errText(e) {
  var c = e && e.code;
  if (c === 'quota_exceeded') return 'Your saved-design space is full. Delete some old designs and try again.';
  if (c === 'invalid_argument') return 'This design is too large to save here. Use Download file instead.';
  if (e && e.name === 'QuotaExceededError') return 'This browser’s storage is full. Delete some old designs, or use Download file.';
  return 'Couldn’t save right now. Try again in a moment, or use Download file.';
}

// ---------- save dialog ----------
function saveMsg(txt, cls) { var m = $('saveMsg'); m.textContent = txt; m.className = 'msg ' + (cls || 'info'); m.style.display = txt ? 'block' : 'none'; }
function openSave() {
  $('saveName').value = current.name === 'Untitled design' ? '' : current.name;
  $('saveWhere').textContent = whereText();
  $('saveAsNew').style.display = current.id ? '' : 'none';
  saveMsg('');
  $('saveDlg').style.display = 'flex';
  setTimeout(function () { $('saveName').focus(); $('saveName').select(); }, 30);
}
function doSave(asNew) {
  var name = $('saveName').value.trim() || 'Untitled design';
  var data = designPayload();
  var id = (!asNew && current.id) ? current.id : 'design-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  $('saveGo').disabled = true; saveMsg('Saving…');
  withRetry(function () { return libSave(id, name, data, summary(circuit)); }).then(function () {
    current.id = id; current.name = name; current.dirty = false; showDocName(); persist();
    saveMsg('Saved “' + name + '”.', 'ok'); $('saveAsNew').style.display = '';
    setTimeout(function () { if ($('saveMsg').classList.contains('ok')) $('saveDlg').style.display = 'none'; }, 900);
  }, function (e) { saveMsg(errText(e), 'err'); }).then(function () { $('saveGo').disabled = false; });
}
function quickSave() {
  if (current.id && lib.ready) {
    var data = designPayload();
    withRetry(function () { return libSave(current.id, current.name, data, summary(circuit)); }).then(function () {
      current.dirty = false; showDocName(); persist(); setStatus('Saved “' + current.name + '”');
    }, function () { openSave(); });
  } else openSave();
}
$('exportBtn').addEventListener('click', openSave);
$('saveGo').addEventListener('click', function () { doSave(false); });
$('saveAsNew').addEventListener('click', function () { doSave(true); });
$('saveName').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); doSave(false); } });
$('saveClose').addEventListener('click', function () { $('saveDlg').style.display = 'none'; });
$('saveDlg').addEventListener('click', function (ev) { if (ev.target === this) this.style.display = 'none'; });
$('saveCopy').addEventListener('click', function () {
  var txt = designPayload();
  try { navigator.clipboard.writeText(txt).then(function () { saveMsg('Copied. Paste it into a note or a .json file; Open → “from pasted text” loads it back.', 'ok'); }, function () { saveMsg('Your browser blocked copying here. Use Download file instead.', 'err'); }); }
  catch (e) { saveMsg('Your browser blocked copying here. Use Download file instead.', 'err'); }
});
$('saveDown').addEventListener('click', function () {
  if (!lib.dl) return;
  var name = ($('saveName').value.trim() || current.name || 'pedal-design').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'pedal-design';
  lib.dl.save({ filename: name + '.json', data: designPayload() }).then(function (r) {
    if (r && r.status === 'saved') saveMsg('File saved.', 'ok');
  }, function (e) {
    var c = e && e.code;
    if (c === 'declined') saveMsg('Download cancelled.', 'info');
    else if (c === 'rate_limited') saveMsg('A download prompt is already open. Try again in a moment.', 'info');
    else if (c === 'host_unavailable') { saveMsg('This app can’t save files. Open the page in a browser to download, or use Copy as text.', 'err'); }
    else { saveMsg('Download isn’t available here. Use Copy as text instead.', 'err'); $('saveDown').style.display = 'none'; }
  });
});

// ---------- open dialog ----------
var pendingDelete = null;
function ioError(m) { $('ioErr').textContent = m; $('ioErr').style.display = m ? 'block' : 'none'; }
function fmtDate(ms) { if (!ms) return ''; var d = new Date(ms); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
function renderLib() {
  var el = $('libList'); el.innerHTML = '<div class="empty">Loading your designs…</div>';
  var timer = setTimeout(function () { el.innerHTML = '<div class="empty">Your saved designs can’t be reached right now. Try again in a moment.</div>'; }, 10000);
  libList().then(function (items) {
    clearTimeout(timer);
    items.sort(function (a, b) { return b.savedAt - a.savedAt; });
    if (!items.length) { el.innerHTML = '<div class="empty">No saved designs yet. Use Save to keep the one you’re working on.</div>'; return; }
    el.innerHTML = items.map(function (it) {
      var del = pendingDelete === it.id;
      return '<div class="it' + (it.id === current.id ? ' cur' : '') + '"><div class="nm"><b>' + esc(it.name) + '</b><span>' + esc(fmtDate(it.savedAt)) + (it.info ? ' · ' + esc(it.info) : '') + (it.id === current.id ? ' · open now' : '') + '</span></div>' +
        '<button class="primary" data-open="' + esc(it.id) + '">Open</button><button class="del" data-del="' + esc(it.id) + '">' + (del ? 'Really delete?' : 'Delete') + '</button></div>';
    }).join('');
  }, function () { clearTimeout(timer); el.innerHTML = '<div class="empty">Your saved designs can’t be reached right now. Try again in a moment.</div>'; });
}
function openOpen() {
  pendingDelete = null; ioError('');
  $('openWhere').textContent = whereText();
  $('openDlg').style.display = 'flex';
  if (lib.ready) renderLib();
  else { $('libList').innerHTML = '<div class="empty">Loading your designs…</div>'; var t0 = Date.now(), iv = setInterval(function () { if (lib.ready || Date.now() - t0 > 11000) { clearInterval(iv); lib.ready = true; renderLib(); } }, 200); }
}
function loadDesignText(text, id, name) {
  var o = JSON.parse(text), c = o.circuit || o;
  if (!c.parts || !c.wires || !c.parts.every(function (p) { return PINDEF[p.type] && p.id && p.props; })) throw new Error('bad');
  pushUndo(); if (o.supply) { supply = +o.supply; $('supplySel').value = String(supply); }
  loadCircuit(c, true);
  var nr = mergeRiffs(o.riffs); if (nr) setTimeout(function () { toast(nr + ' riff' + (nr > 1 ? 's' : '') + ' from this design added under Riff.'); }, 600);
  if (mode === 'blocks') fitView();
  current.id = id || null; current.name = name || 'Untitled design'; current.dirty = false; showDocName(); persist();
}
$('libList').addEventListener('click', function (ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.open) {
    var id = b.dataset.open; ioError('');
    libGet(id).then(function (rec) {
      if (!rec) { ioError('That design couldn’t be found. It may have been deleted on another device.'); renderLib(); return; }
      try { loadDesignText(String(rec.data), id, String(rec.name || 'Untitled')); $('openDlg').style.display = 'none'; }
      catch (e) { ioError('That saved design couldn’t be read.'); }
    }, function () { ioError('Couldn’t open it right now. Try again in a moment.'); });
  } else if (b.dataset.del) {
    var did = b.dataset.del;
    if (pendingDelete !== did) { pendingDelete = did; renderLib(); return; }
    pendingDelete = null;
    withRetry(function () { return libDelete(did); }).then(function () { if (current.id === did) { current.id = null; current.dirty = true; showDocName(); } renderLib(); }, function () { ioError('Couldn’t delete it right now.'); });
  }
});
$('importBtn').addEventListener('click', openOpen);
$('openClose').addEventListener('click', function () { $('openDlg').style.display = 'none'; });
$('openDlg').addEventListener('click', function (ev) { if (ev.target === this) this.style.display = 'none'; });
$('ioFile').addEventListener('change', function () {
  var f = this.files[0]; if (!f) return; var rd = new FileReader();
  rd.onload = function () {
    try { loadDesignText(String(rd.result), null, f.name.replace(/\.json$/i, '')); markDirty(); $('openDlg').style.display = 'none'; }
    catch (e) { ioError('That file isn’t a Pedal Bench design.'); }
  };
  rd.readAsText(f); this.value = '';
});
$('ioLoad').addEventListener('click', function () {
  try { loadDesignText($('ioText').value, null, 'Pasted design'); markDirty(); $('openDlg').style.display = 'none'; }
  catch (e) { ioError('That isn’t a Pedal Bench design. Paste the full text from Save → Copy as text.'); }
});
window.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { $('saveDlg').style.display = 'none'; $('openDlg').style.display = 'none'; } });
