// ---------- big pedal panel: large knobs for the selected block (or pot/chip in the schematic) ----------
// Drag up/down anywhere on a knob: 200 px = full range; Shift = 10x finer. Scroll wheel: 0.1 per notch (Shift 0.01).
// Arrow keys when a knob has focus. Double-click = default. Click the value to type it.
var PANEL = { key: '', drag: null };
function panelControls() {
  if (!sel) return null;
  if (mode === 'blocks' && sel.kind === 'block') {
    var b = blockById(sel.id); if (!b) return null;
    var D = blkDef(b), cs = blkControls(b, true);
    if (!cs.length) return null;
    return { title: b.type === 'output' ? 'Amp · ' + AMP_MODELS[ampOf().model].short : D.name, color: CAT_COLOR[b.custom ? 'Custom' : D.cat] || '#999', ctls: cs };
  }
  if (mode !== 'blocks' && sel.kind === 'part') {
    var p = partById(sel.id); if (!p) return null;
    var out = [];
    if (CHIP_KNOBS[p.type]) CHIP_KNOBS[p.type].forEach(function (k) { out.push({ part: p, label: k[1], kind: 'pot', prop: k[0] }); });
    if (p.type === 'pot') out.push({ part: p, label: p.props.name || p.ref, kind: 'pot', prop: 'pos' });
    if (p.type === 'switch') out.push({ part: p, label: p.props.name || p.ref, kind: 'sw' });
    if (!out.length) return null;
    return { title: p.ref + ' · ' + (TYPE_NAME[p.type] || p.type), color: '#c9a227', ctls: out };
  }
  return null;
}
function ctlVal(c) { var v = c.part.props[c.prop]; return v == null ? (c.prop === 'pos' ? 5 : (ctlDefaults(c.part)[c.prop] != null ? ctlDefaults(c.part)[c.prop] : 5)) : +v; }
function ctlText(c, v) { return c.prop === 'pos' || c.part.type === 'amp' ? (+v).toFixed(c.fine ? 2 : 1) : knobText(c.part.type, c.prop, v); }
function knobSvg(v, big) {
  var a = (-135 + 270 * v / 10) * Math.PI / 180, r = big ? 30 : 13, cx = r + 8, cy = r + 8, s = (r + 8) * 2;
  var arc = function (from, to, cls) { var a0 = (-135 + 270 * from / 10 - 90) * Math.PI / 180, a1 = (-135 + 270 * to / 10 - 90) * Math.PI / 180, R = r + 5;
    return '<path class="' + cls + '" d="M' + (cx + R * Math.cos(a0)) + ' ' + (cy + R * Math.sin(a0)) + 'A' + R + ' ' + R + ' 0 ' + ((to - from) * 27 > 180 ? 1 : 0) + ' 1 ' + (cx + R * Math.cos(a1)) + ' ' + (cy + R * Math.sin(a1)) + '"/>'; };
  return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '">' + arc(0, 10, 'ptrack') + (v > 0.01 ? arc(0, v, 'pfill') : '') +
    '<circle class="pcap" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>' +
    '<line class="pptr" x1="' + cx + '" y1="' + cy + '" x2="' + (cx + (r - 5) * Math.sin(a)) + '" y2="' + (cy - (r - 5) * Math.cos(a)) + '"/></svg>';
}
function renderPanel() {
  var el = $('pedalPanel'), P = panelControls();
  if (!P) { el.style.display = 'none'; PANEL.key = ''; return; }
  // same selection and same set of controls: update the knobs in place (keeps focus, double-clicks and drags working)
  var key = (sel.kind + sel.id) + '|' + P.title + '|' + P.ctls.map(function (c) { return c.part.id + '.' + (c.prop || 'sw') + '.' + c.label; }).join(',');
  var pb = sel.kind === 'block' && blockById(sel.id), pled = el.querySelector('.pled');
  if (key === PANEL.key && el.style.display !== 'none') {
    PANEL.ctls = P.ctls;
    if (pled) pled.classList.toggle('off', !!(pb && pb.bypass));
    P.ctls.forEach(function (c, i) {
      if (c.kind === 'sw') { var b = el.querySelector('.psw[data-pi="' + i + '"]'); if (b) { b.classList.toggle('on', !!c.part.props.on); b.textContent = c.part.props.on ? 'ON' : 'OFF'; } }
      else updatePanelKnob(i);
    });
    return;
  }
  PANEL.key = key; PANEL.ctls = P.ctls;
  var h = '<div class="ptop"><span class="pled' + (pb && pb.bypass ? ' off' : '') + '"' + (pb && blkPassPorts(pb) && !(BLOCKS[pb.type] && BLOCKS[pb.type].io) ? ' data-byp="' + pb.id + '" title="Footswitch: click to turn this block on or make it a passthrough"' : '') + '></span><span class="ptitle">' + esc(P.title) + '</span><span class="phint">drag · Shift = fine · scroll · double-click = default</span><button class="pclose" title="Close">✕</button></div><div class="pknobs">';
  P.ctls.forEach(function (c, i) {
    if (c.kind === 'sw') { h += '<div class="pk"><button class="psw' + (c.part.props.on ? ' on' : '') + '" data-pi="' + i + '">' + (c.part.props.on ? 'ON' : 'OFF') + '</button><div class="plbl">' + esc(c.label) + '</div></div>'; return; }
    var v = ctlVal(c);
    h += '<div class="pk"><div class="pknob" tabindex="0" data-pi="' + i + '" title="' + esc(c.label) + '">' + knobSvg(v, true) + '</div><div class="plbl">' + esc(c.label) + '</div><input class="pval" data-pi="' + i + '" type="text" inputmode="decimal" spellcheck="false" value="' + esc(ctlText(c, v)) + '"></div>';
  });
  h += '</div>';
  el.innerHTML = h; el.style.display = 'block'; el.style.setProperty('--pc', P.color);
}
function updatePanelKnob(i) {
  var c = PANEL.ctls && PANEL.ctls[i]; if (!c) return;
  var k = $('pedalPanel').querySelector('.pknob[data-pi="' + i + '"]'), t = $('pedalPanel').querySelector('.pval[data-pi="' + i + '"]'), v = ctlVal(c);
  if (k) k.innerHTML = knobSvg(v, true);
  if (t && document.activeElement !== t) t.value = ctlText(c, v);
}
// one place that sets a control value (panel drag, wheel, keys) — undo is pushed once per gesture by the caller
function setCtl(c, v, fine) {
  v = Math.max(0, Math.min(10, v));
  v = fine ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10;
  if (c.part.props[c.prop] === v) return false;
  c.part.props[c.prop] = v; c.fine = fine;
  render(); renderKnobs(); scheduleSim(150);
  return true;
}
(function () {
  var el = $('pedalPanel');
  el.addEventListener('pointerdown', function (ev) {
    ev.stopPropagation();
    if (ev.target.closest('.pclose')) { sel = null; render(); renderInspectorSoft(); return; }
    var sw = ev.target.closest('.psw'); if (sw) { var cs = PANEL.ctls[+sw.dataset.pi]; pushUndo(); cs.part.props.on = !cs.part.props.on; changed(); return; }
    var k = ev.target.closest('.pknob'); if (!k) return;
    ev.preventDefault(); k.focus();
    var i = +k.dataset.pi, c = PANEL.ctls[i], now = Date.now();
    if (PANEL.lastDown && PANEL.lastDown.i === i && now - PANEL.lastDown.t < 350) { PANEL.lastDown = null; resetKnob(i); return; }   // double-click/tap
    PANEL.lastDown = { i: i, t: now };
    PANEL.drag = { i: i, c: c, y: ev.clientY, x: ev.clientX, v: ctlVal(c), undo: snapshot(), moved: false };
    k.setPointerCapture(ev.pointerId); k.classList.add('active');
  });
  el.addEventListener('pointermove', function (ev) {
    var d = PANEL.drag; if (!d) return;
    var fine = ev.shiftKey, dy = (d.y - ev.clientY) + (ev.clientX - d.x) * 0.5;   // up or right turns it up
    d.y = ev.clientY; d.x = ev.clientX;
    d.v = Math.max(0, Math.min(10, d.v + dy / (fine ? 200 : 20)));
    var nv = fine ? d.v : detent(d.v);
    if (!d.moved && Math.abs(nv - ctlVal(d.c)) > 0.001) { undoStack.push(d.undo); redoStack.length = 0; updateUndoBtns(); d.moved = true; }
    if (d.moved) setCtl(d.c, nv, fine);
    updatePanelKnob(d.i);
  });
  function end() { var d = PANEL.drag; if (!d) return; PANEL.drag = null; var k = el.querySelector('.pknob.active'); if (k) k.classList.remove('active'); if (d.moved) { persist(); renderInspectorSoft(); } updatePanelKnob(d.i); }
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  function resetKnob(i) {
    var c = PANEL.ctls[i], d0 = c.part.type === 'amp' ? ampDefaults(ampOf().model)[c.prop] : ctlDefaults(c.part)[c.prop];
    if (d0 == null) d0 = 5; pushUndo(); setCtl(c, d0, false); persist(); updatePanelKnob(i); toast(esc(c.label) + ' back to ' + esc(ctlText(c, d0)));
  }
  el.addEventListener('keydown', function (ev) {
    ev.stopPropagation();
    var t = ev.target;
    if (t.classList.contains('pval')) {
      if (ev.key === 'Enter') { ev.preventDefault(); t.blur(); }
      else if (ev.key === 'Escape') { t.value = ctlText(PANEL.ctls[+t.dataset.pi], ctlVal(PANEL.ctls[+t.dataset.pi])); t.blur(); }
      return;
    }
    if (!t.classList.contains('pknob')) return;
    var c = PANEL.ctls[+t.dataset.pi], v = ctlVal(c), st = ev.shiftKey ? 0.01 : 0.1, nv = null;
    if (ev.key === 'ArrowUp' || ev.key === 'ArrowRight') nv = v + st; else if (ev.key === 'ArrowDown' || ev.key === 'ArrowLeft') nv = v - st;
    else if (ev.key === 'PageUp') nv = v + 1; else if (ev.key === 'PageDown') nv = v - 1; else if (ev.key === 'Home') nv = 0; else if (ev.key === 'End') nv = 10;
    if (nv == null) return;
    ev.preventDefault(); pushUndo(); setCtl(c, nv, ev.shiftKey); persist(); updatePanelKnob(+t.dataset.pi);
  });
  el.addEventListener('focusin', function (ev) { if (ev.target.classList.contains('pval')) { ev.target.select(); ev.target._fresh = true; } });
  el.addEventListener('mouseup', function (ev) { if (ev.target._fresh) { ev.preventDefault(); ev.target._fresh = false; } });
  el.addEventListener('focusout', function (ev) {
    var t = ev.target; if (!t.classList.contains('pval')) return;
    var c = PANEL.ctls && PANEL.ctls[+t.dataset.pi]; if (!c) return;
    var v = parseKnobValue(c.part.type, c.prop, t.value);
    if (v == null) { t.value = ctlText(c, ctlVal(c)); return; }
    if (Math.abs(v - ctlVal(c)) > 1e-9) { pushUndo(); c.part.props[c.prop] = Math.round(v * 100) / 100; c.fine = true; changed(); persist(); }
    updatePanelKnob(+t.dataset.pi);
  });
  // scroll wheel on a panel knob
  el.addEventListener('wheel', function (ev) {
    var k = ev.target.closest('.pknob'); if (!k) return;
    ev.preventDefault(); wheelCtl(PANEL.ctls[+k.dataset.pi], ev); updatePanelKnob(+k.dataset.pi);
  }, { passive: false });
})();
// scroll wheel: one notch = 0.1 (Shift 0.01); trackpads send many small deltas, so they're accumulated
var wheelAcc = 0, wheelUndoT = 0;
function wheelCtl(c, ev) {
  wheelAcc += -ev.deltaY * (ev.deltaMode === 1 ? 33 : 1);
  var steps = Math.trunc(wheelAcc / 50); if (!steps) return;
  wheelAcc -= steps * 50;
  if (Date.now() - wheelUndoT > 800) pushUndo();   // one undo step per burst of scrolling
  wheelUndoT = Date.now();
  var st = ev.shiftKey ? 0.01 : 0.1;
  setCtl(c, ctlVal(c) + steps * st, ev.shiftKey);
  clearTimeout(wheelCtl.t); wheelCtl.t = setTimeout(function () { persist(); renderInspectorSoft(); }, 400);
}
// wheel over a knob on a block card, or over a slider in the Knobs panel
svg.addEventListener('wheel', function (ev) {
  var k = ev.target.closest && ev.target.closest('[data-knob]'); if (!k || mode !== 'blocks') return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  var p = partById(k.dataset.knob); if (!p) return;
  wheelCtl({ part: p, prop: k.dataset.prop || 'pos', label: '' }, ev);
}, { passive: false, capture: true });
$('knobs').addEventListener('wheel', function (ev) {
  var r = ev.target; if (!(r.tagName === 'INPUT' && r.type === 'range')) return;
  ev.preventDefault();
  var p = partById(r.dataset.knob); if (!p) return;
  wheelCtl({ part: p, prop: r.dataset.prop || 'pos', label: '' }, ev);
}, { passive: false });
