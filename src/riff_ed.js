// ---------- riff editor: your own riffs on a 6-string × 16th-note grid ----------
var TUNING = [40, 45, 50, 55, 59, 64];          // standard tuning, low E (string 0) to high e (string 5)
var STR_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];
var RIFF_STORE = 'pb-riffs', UPFX = '★ ';
function userRiffs() { try { var a = JSON.parse(localStorage.getItem(RIFF_STORE) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function setUserRiffs(a) { try { localStorage.setItem(RIFF_STORE, JSON.stringify(a)); } catch (e) { } installUserRiffs(); }
function installUserRiffs() {
  Object.keys(RIFFS).forEach(function (k) { if (RIFFS[k].user) delete RIFFS[k]; });
  userRiffs().forEach(function (r) { RIFFS[UPFX + r.name] = { user: true, data: r }; });
  RIFF_NAMES = Object.keys(RIFFS);
  if (input.mode === 'riff') buildNoteSel();
}
// add riffs that came with a design file (same name but different notes → kept under a new name)
function mergeRiffs(list) {
  if (!Array.isArray(list) || !list.length) return 0;
  var mine = userRiffs(), n = 0;
  list.forEach(function (r) {
    if (!r || !r.name || !Array.isArray(r.notes)) return;
    var same = mine.filter(function (m) { return m.name === r.name; })[0];
    if (same && JSON.stringify(same) === JSON.stringify(r)) return;
    var c = JSON.parse(JSON.stringify(r));
    if (same) { var i = 2; while (mine.some(function (m) { return m.name === r.name + ' (' + i + ')'; })) i++; c.name = r.name + ' (' + i + ')'; }
    mine.push(c); n++;
  });
  if (n) setUserRiffs(mine);
  return n;
}
// where step `at` (in 16ths) lands in time, in 16ths, after swing pushes the off-beat 8ths late
function swingPos(at, swing) {
  var o = (swing || 0) / 100 * 2 / 3, beat = Math.floor(at / 4), p = at - beat * 4;
  return beat * 4 + (p <= 2 ? p * (2 + o) / 2 : 2 + o + (p - 2) * (2 - o) / 2);
}
function renderGridRiff(r, opt) {
  var e16 = 60 / r.bpm / 4, steps = r.bars * 16, total = Math.max(1, Math.round(steps * e16 * FS)), out = new Float32Array(total);
  var groups = {};
  (r.notes || []).forEach(function (n) {
    var k = n.at + '|' + n.len + '|' + (n.pm ? 1 : 0) + '|' + (n.acc ? 1 : 0);
    (groups[k] = groups[k] || { at: n.at, len: n.len, pm: !!n.pm, acc: !!n.acc, notes: [] }).notes.push(TUNING[n.s] + n.f);
  });
  Object.keys(groups).forEach(function (key, k) {
    var e = groups[key], holdS = (e.pm ? Math.min(e.len, 2) * 0.85 : e.len * 0.97) * e16, dur = Math.min(holdS + 0.06, 4);
    var lvl = opt.level * (e.acc ? 1.25 : e.pm ? 0.75 : 0.9);
    var s = GTR.render(e.notes, { level: lvl, hardness: Math.min(1, opt.hardness + (e.acc ? 0.25 : 0)), pickPos: opt.pickPos, pickup: opt.pickup, finger: opt.finger, vib: e.len >= 3 && !e.pm ? opt.vib : null, dur: Math.max(dur, 0.2), seed: 11 + k * 7 });
    var st = Math.round(swingPos(e.at, r.swing) * e16 * FS), hold = Math.round(holdS * FS), rel = Math.round(0.025 * FS), lp = 0;
    var al = 1 - Math.exp(-2 * Math.PI * 1100 / FS), tau = 0.07 * FS;
    for (var i = 0; i < s.length && i < hold + rel; i++) {
      var g = i < hold ? 1 : 1 - (i - hold) / rel, x = s[i];
      if (e.pm) { lp += al * (x - lp); x = (0.75 * lp + 0.25 * x) * Math.exp(-i / tau) * 1.3; }
      out[(st + i) % total] += x * g;   // wrap so the loop is seamless
    }
  });
  return out;
}

// ----- the editor dialog
var RE = { r: null, orig: null, sel: null, cur: { s: 0, at: 0 }, fret: 0, len: 2, pm: false, acc: false, typed: '', typedT: 0, src: null, raf: 0, t0: 0 };
var RE_CW = 26, RE_RH = 30;
function blankRiff() { return { name: '', bpm: 110, bars: 2, swing: 0, notes: [] }; }
function openRiffEditor(name) {
  var r = name && RIFFS[name] && RIFFS[name].user ? RIFFS[name].data : null;
  RE.orig = r ? r.name : null; RE.r = r ? JSON.parse(JSON.stringify(r)) : blankRiff(); RE.sel = null; RE.cur = { s: 0, at: 0 };
  $('riffDlg').style.display = 'flex'; reFillList(); reSyncFields(); reDraw(); reMsg('');
  setTimeout(function () { $('reGrid').focus(); }, 0);
}
function closeRiffEditor() { reStop(); $('riffDlg').style.display = 'none'; }
function reMsg(t, kind) { var m = $('reMsg'); m.textContent = t || ''; m.className = 'note' + (kind ? ' ' + kind : ''); }
function reFillList() {
  var h = '<option value="">＋ New riff</option>';
  userRiffs().forEach(function (r) { h += '<option' + (r.name === RE.orig ? ' selected' : '') + '>' + esc(r.name) + '</option>'; });
  $('reList').innerHTML = h;
}
function reSyncFields() {
  $('reName').value = RE.r.name; $('reBpm').value = RE.r.bpm; $('reBars').value = RE.r.bars; $('reSwing').value = RE.r.swing; $('reSwingV').textContent = RE.r.swing + '%';
  $('reDel').style.display = RE.orig ? '' : 'none';
}
function reSteps() { return RE.r.bars * 16; }
function noteAt(s, at) { return RE.r.notes.filter(function (n) { return n.s === s && at >= n.at && at < n.at + n.len; })[0] || null; }
function nextStart(s, at, except) { var e = reSteps(); RE.r.notes.forEach(function (n) { if (n !== except && n.s === s && n.at > at && n.at < e) e = n.at; }); return e; }
function lenName(l) { return { 1: '1/16', 2: '1/8', 3: 'dotted 1/8', 4: '1/4', 6: 'dotted 1/4', 8: '1/2', 12: 'dotted 1/2', 16: 'whole' }[l] || (l + ' × 1/16'); }
function reDraw() {
  var steps = reSteps(), W = steps * RE_CW, h = '';
  // ruler
  var ru = '';
  for (var i = 0; i < steps; i++) {
    var b = Math.floor(i / 16) + 1, q = i % 16;
    ru += '<div class="rer' + (q === 0 ? ' bar'  : q % 4 === 0 ? ' beat' : '') + '" style="left:' + i * RE_CW + 'px;width:' + RE_CW + 'px">' + (q === 0 ? 'Bar ' + b : q % 4 === 0 ? (q / 4 + 1) : q % 2 === 0 ? '+' : '') + '</div>';
  }
  $('reRuler').innerHTML = ru; $('reRuler').style.width = W + 'px';
  // cells, strings and notes
  for (var r = 0; r < 6; r++) h += '<div class="restr" style="top:' + (r * RE_RH + RE_RH / 2) + 'px;width:' + W + 'px"></div>';
  for (i = 0; i <= steps; i++) h += '<div class="reline' + (i % 16 === 0 ? ' bar' : i % 4 === 0 ? ' beat' : '') + '" style="left:' + i * RE_CW + 'px"></div>';
  RE.r.notes.forEach(function (n, k) {
    var row = 5 - n.s;
    h += '<div class="renote' + (n.pm ? ' pm' : '') + (n.acc ? ' acc' : '') + (RE.sel === n ? ' sel' : '') + '" data-k="' + k + '" style="left:' + (n.at * RE_CW + 1) + 'px;top:' + (row * RE_RH + 3) + 'px;width:' + (n.len * RE_CW - 3) + 'px;height:' + (RE_RH - 6) + 'px">' + n.f + (n.pm ? '<i>PM</i>' : '') + (n.acc ? '<i>&gt;</i>' : '') + '</div>';
  });
  if (!RE.sel) h += '<div class="recur" style="left:' + RE.cur.at * RE_CW + 'px;top:' + (5 - RE.cur.s) * RE_RH + 'px;width:' + RE_CW + 'px;height:' + RE_RH + 'px"></div>';
  h += '<div id="rePlayhead" style="display:none"></div>';
  var g = $('reCells'); g.innerHTML = h; g.style.width = W + 'px'; g.style.height = 6 * RE_RH + 'px';
  $('reLabels').innerHTML = [5, 4, 3, 2, 1, 0].map(function (s) { return '<div style="height:' + RE_RH + 'px;line-height:' + RE_RH + 'px">' + STR_NAMES[s] + '</div>'; }).join('');
  // toolbar shows the selected note, or what the next new note will be
  var n = RE.sel;
  $('reFret').textContent = n ? n.f : RE.fret; $('reLen').textContent = lenName(n ? n.len : RE.len);
  $('rePM').classList.toggle('on', n ? !!n.pm : RE.pm); $('reAcc').classList.toggle('on', n ? !!n.acc : RE.acc);
  $('reNoteDel').disabled = !n;
  $('reSelInfo').textContent = n ? 'Selected: ' + STR_NAMES[n.s] + ' string, fret ' + n.f + ' (' + midiName(TUNING[n.s] + n.f) + '), bar ' + (Math.floor(n.at / 16) + 1) + ' beat ' + (Math.floor(n.at % 16 / 4) + 1) : 'Tap an empty spot to add a note (fret ' + RE.fret + '), or tap a note to change it.';
}
function rePlace(s, at, f) {
  // a string plays one note at a time: cut short any note that would overlap the new one
  RE.r.notes = RE.r.notes.filter(function (n) { return !(n.s === s && n.at === at); });
  RE.r.notes.forEach(function (n) { if (n.s === s && n.at < at && n.at + n.len > at) n.len = at - n.at; });
  var n = { s: s, f: f, at: at, len: Math.max(1, Math.min(RE.len, nextStart(s, at) - at)), pm: RE.pm, acc: RE.acc };
  RE.r.notes.push(n); RE.r.notes.sort(function (a, b) { return a.at - b.at || a.s - b.s; });
  RE.sel = n; RE.cur = { s: s, at: at }; reDraw();
}
function reSetFret(f) {
  f = Math.max(0, Math.min(24, f)); RE.fret = f;
  if (RE.sel) RE.sel.f = f; else rePlace(RE.cur.s, RE.cur.at, f);
  reDraw();
}
function reSetLen(d) {
  var steps = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32];
  var cur = RE.sel ? RE.sel.len : RE.len, i = steps.indexOf(cur);
  if (i < 0) { i = 0; while (i < steps.length - 1 && steps[i] < cur) i++; }
  var nl = steps[Math.max(0, Math.min(steps.length - 1, i + d))];
  if (RE.sel) nl = Math.max(1, Math.min(nl, nextStart(RE.sel.s, RE.sel.at, RE.sel) - RE.sel.at));
  RE.len = nl; if (RE.sel) RE.sel.len = nl; reDraw();
}
function reToggle(k) { RE[k] = !(RE.sel ? RE.sel[k] : RE[k]); if (RE.sel) RE.sel[k] = RE[k]; reDraw(); }
function reDelNote() { if (!RE.sel) return; var n = RE.sel; RE.r.notes = RE.r.notes.filter(function (x) { return x !== n; }); RE.cur = { s: n.s, at: n.at }; RE.sel = null; reDraw(); }
function reMove(ds, dat) {
  var s = RE.sel ? RE.sel.s : RE.cur.s, at = RE.sel ? RE.sel.at : RE.cur.at;
  s = Math.max(0, Math.min(5, s + ds)); at = Math.max(0, Math.min(reSteps() - 1, at + dat));
  RE.cur = { s: s, at: at }; RE.sel = noteAt(s, at); if (RE.sel) RE.cur.at = RE.sel.at; reDraw(); reScrollTo(RE.cur.at);
}
function reScrollTo(at) { var w = $('reScroll'), x = at * RE_CW; if (x < w.scrollLeft + 10 || x > w.scrollLeft + w.clientWidth - 40) w.scrollLeft = Math.max(0, x - w.clientWidth / 3); }
$('reCells').addEventListener('pointerdown', function (ev) {
  var k = ev.target.dataset && ev.target.dataset.k;
  if (k != null) { RE.sel = RE.r.notes[+k]; RE.cur = { s: RE.sel.s, at: RE.sel.at }; RE.fret = RE.sel.f; reDraw(); return; }
  var r = this.getBoundingClientRect(), at = Math.floor((ev.clientX - r.left) / RE_CW), row = Math.floor((ev.clientY - r.top) / RE_RH);
  if (at < 0 || at >= reSteps() || row < 0 || row > 5) return;
  var s = 5 - row;
  if (RE.sel || RE.cur.s !== s || RE.cur.at !== at) { RE.sel = null; RE.cur = { s: s, at: at }; }
  rePlace(s, at, RE.fret);
  $('reGrid').focus();
});
$('reGrid').addEventListener('keydown', function (ev) {
  var k = ev.key;
  if (/^[0-9]$/.test(k)) {
    var now = Date.now(), t = (now - RE.typedT < 700 && RE.typed.length === 1) ? RE.typed + k : k;
    if (+t > 24) t = k;
    RE.typed = t; RE.typedT = now; reSetFret(+t); ev.preventDefault(); return;
  }
  if (k === 'ArrowLeft') reMove(0, RE.sel ? -1 : -1); else if (k === 'ArrowRight') reMove(0, RE.sel ? RE.sel.len : 1);
  else if (k === 'ArrowUp') reMove(1, 0); else if (k === 'ArrowDown') reMove(-1, 0);
  else if (k === 'Delete' || k === 'Backspace') reDelNote();
  else if (k === 'm' || k === 'M') reToggle('pm'); else if (k === 'a' || k === 'A') reToggle('acc');
  else if (k === '+' || k === '=') reSetLen(1); else if (k === '-' || k === '_') reSetLen(-1);
  else if (k === ' ') reTogglePlay();
  else if (k === 'Escape') { if (RE.sel) { RE.sel = null; reDraw(); } else return; }
  else return;
  ev.preventDefault(); ev.stopPropagation();
});
$('reName').addEventListener('input', function () { RE.r.name = this.value; });
$('reBpm').addEventListener('change', function () { var v = Math.round(+this.value); if (!(v >= 30 && v <= 300)) { this.value = RE.r.bpm; reMsg('Tempo must be 30–300 bpm.', 'err'); return; } RE.r.bpm = v; reRestart(); });
$('reBars').addEventListener('change', function () {
  RE.r.bars = +this.value; var e = reSteps();
  var cut = RE.r.notes.filter(function (n) { return n.at >= e; }).length;
  RE.r.notes = RE.r.notes.filter(function (n) { return n.at < e; }); RE.r.notes.forEach(function (n) { n.len = Math.min(n.len, e - n.at); });
  if (RE.sel && RE.r.notes.indexOf(RE.sel) < 0) RE.sel = null; if (RE.cur.at >= e) RE.cur.at = e - 1;
  reMsg(cut ? cut + ' note' + (cut > 1 ? 's' : '') + ' past the end were removed (Cancel to undo).' : ''); reDraw(); reRestart();
});
$('reSwing').addEventListener('input', function () { RE.r.swing = +this.value; $('reSwingV').textContent = this.value + '%'; });
$('reSwing').addEventListener('change', reRestart);
$('reList').addEventListener('change', function () { reStop(); if (this.value) openRiffEditor(UPFX + this.value); else openRiffEditor(null); });
$('reFretDn').onclick = function () { reSetFret((RE.sel ? RE.sel.f : RE.fret) - 1); };
$('reFretUp').onclick = function () { reSetFret((RE.sel ? RE.sel.f : RE.fret) + 1); };
$('reLenDn').onclick = function () { reSetLen(-1); }; $('reLenUp').onclick = function () { reSetLen(1); };
$('rePM').onclick = function () { reToggle('pm'); }; $('reAcc').onclick = function () { reToggle('acc'); };
$('reNoteDel').onclick = reDelNote;
$('reClear').onclick = function () { if (!RE.r.notes.length) return; RE.r.notes = []; RE.sel = null; reDraw(); reMsg('Cleared. Cancel to get the notes back.'); };
$('reCancel').onclick = closeRiffEditor;
$('riffDlg').addEventListener('pointerdown', function (ev) { if (ev.target === this) closeRiffEditor(); });
$('reDel').onclick = function () {
  if (!RE.orig) return;
  if (!confirm('Delete the riff “' + RE.orig + '”? This can’t be undone.')) return;
  var was = UPFX + RE.orig;
  setUserRiffs(userRiffs().filter(function (r) { return r.name !== RE.orig; }));
  if (input.riff === was) { input.riff = RIFF_NAMES[0]; if (input.mode === 'riff') { buildNoteSel(); inputChanged(); } }
  closeRiffEditor(); toast('Riff deleted.');
};
$('reSave').onclick = function () {
  var nm = (RE.r.name || '').trim().replace(/\s+/g, ' ');
  if (!nm) { reMsg('Give the riff a name first.', 'err'); $('reName').focus(); return; }
  if (!RE.r.notes.length) { reMsg('Add at least one note first.', 'err'); return; }
  var list = userRiffs();
  if (nm !== RE.orig && list.some(function (r) { return r.name === nm; })) { reMsg('You already have a riff called “' + nm + '”. Pick another name.', 'err'); return; }
  RE.r.name = nm;
  var i = list.map(function (r) { return r.name; }).indexOf(RE.orig);
  if (i >= 0) list[i] = RE.r; else list.push(RE.r);
  setUserRiffs(list);
  closeRiffEditor();
  input.riff = UPFX + nm;
  if (input.mode !== 'riff') document.querySelector('#modeSeg button[data-m=riff]').click();
  buildNoteSel(); inputChanged(); syncRiffEditBtn();
  toast('Saved “' + nm + '”. It’s selected under Riff: press Play pedal to hear it through your design.');
};
// preview: plays the riff clean, looping, with a moving playhead
function reTogglePlay() { if (RE.src) reStop(); else rePlay(); }
function rePlay() {
  if (!RE.r.notes.length) { reMsg('Add some notes first.', 'err'); return; }
  var a = getAudio(); if (!a) return;
  if (a.state !== 'running') { try { a.resume(); } catch (e) { } }
  if (typeof stopAll === 'function') stopAll();
  var pr = pickOpts();
  var x = renderGridRiff(RE.r, { level: input.level, hardness: pr.hardness, pickPos: pr.pickPos, pickup: input.pickup, finger: pr.finger, vib: pr.vib });
  var buf = a.createBuffer(1, x.length, FS); buf.getChannelData(0).set(x);
  var src = a.createBufferSource(), g = a.createGain(); src.buffer = buf; src.loop = true;
  g.gain.value = 2.5 * (+$('volSl').value); src.connect(g); g.connect(a.destination);
  RE.t0 = a.currentTime + 0.05; src.start(RE.t0); RE.src = src;
  $('rePlay').textContent = '■ Stop'; $('rePlay').classList.add('on');
  var ph = $('rePlayhead'), dur = x.length / FS, e16 = 60 / RE.r.bpm / 4;
  (function tick() {
    if (!RE.src) return;
    var t = ((a.currentTime - RE.t0) % dur + dur) % dur, p = $('rePlayhead');
    if (p) { p.style.display = 'block'; p.style.left = (t / e16 * RE_CW) + 'px'; }
    RE.raf = requestAnimationFrame(tick);
  })();
}
function reStop() {
  if (RE.src) { try { RE.src.stop(); } catch (e) { } RE.src = null; }
  cancelAnimationFrame(RE.raf); var p = $('rePlayhead'); if (p) p.style.display = 'none';
  $('rePlay').textContent = '▶ Play clean'; $('rePlay').classList.remove('on');
}
function reRestart() { if (RE.src) { reStop(); rePlay(); } }
$('rePlay').onclick = reTogglePlay;
// notes changed while previewing: refresh the sound on the next pointer release / key
['pointerup', 'keyup'].forEach(function (t) { $('reGrid').addEventListener(t, function () { reRestart(); }); });
$('reToolbar').addEventListener('click', function (ev) { if (ev.target.closest('button') && ev.target.id !== 'rePlay') reRestart(); });
// the button next to the riff menu
function syncRiffEditBtn() {
  var b = $('riffEditBtn'); if (!b) return;
  b.style.display = input.mode === 'riff' ? '' : 'none';
  var mine = RIFFS[input.riff] && RIFFS[input.riff].user;
  b.textContent = mine ? '✎ Edit' : '✎ New'; b.title = mine ? 'Edit this riff in the riff editor' : 'Write your own riff in the riff editor';
}
$('riffEditBtn').onclick = function () { openRiffEditor(RIFFS[input.riff] && RIFFS[input.riff].user ? input.riff : null); };
$('noteSel').addEventListener('change', syncRiffEditBtn);
$('modeSeg').addEventListener('click', function () { setTimeout(syncRiffEditBtn, 0); });
installUserRiffs(); syncRiffEditBtn();
window.__re = { get RE() { return RE; }, userRiffs: userRiffs, payload: function () { return designPayload(); }, load: function (t) { loadDesignText(t, null, 'x'); } };
