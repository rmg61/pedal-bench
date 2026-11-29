// ===== Blocks mode =====
var mode = 'blocks';
var views = { blocks: { tx: 40, ty: 40, s: 1 }, schematic: { tx: 40, ty: 20, s: 1 } };
var BW = 170, BH = 116;
var CAT_COLOR = { 'Delay & digital': '#e48cff', 'Modulation': '#4fd6c4', 'I/O': '#b9c2bd', 'Gain & clipping': '#ff7a3d', 'Tone shaping': '#ffd166', 'Filters & wah': '#62d3ff', 'Utility': '#7ad69a', 'Custom': '#c39bff' };
function newIdFn() { return nextId++; }
function blockById(id) { var b = circuit.blocks || []; for (var i = 0; i < b.length; i++) if (b[i].id === id) return b[i]; return null; }
function blkDef(b) { return BLOCKS[b.type] || { name: 'Schematic parts', cat: 'Custom', desc: 'Parts you added or loaded in Schematic mode. They connect to other blocks through the schematic wires.' }; }
function blkSize(b) {
  if (b.type === 'loose') return [BW, 70];
  if (b.type === 'mixer') return [270, 180];
  if (b.type === 'wetmix') return [BW + 20, 140];
  if (b.type === 'output') { var nk = AMP_MODELS[ampOf().model].knobs.length; if (nk) return [Math.max(BW, 50 * nk + 30), BH]; return [130, 60]; }
  var T = BLOCKS[b.type]; if (T && T.io) return [110, 60];
  if (T && T.w) return [T.w, BH];
  if (T && T.maxKnobs === 4) return [BW + 40, BH];
  return [BW, BH];
}
function blkPortPos(b, port) {
  var s = blkSize(b);
  if (port === 'out') return [b.x + s[0], b.y + s[1] / 2];
  var ins = blkPorts(b).filter(function (p) { return p !== 'out'; }), i = ins.indexOf(port);
  if (ins.length <= 1 || i < 0) return [b.x, b.y + s[1] / 2];
  return [b.x, b.y + s[1] * (i + 1) / (ins.length + 1)];
}
function blkPorts(b) { var T = BLOCKS[b.type]; return T ? Object.keys(T.ports) : []; }
function blkParts(b) { return circuit.parts.filter(function (p) { return p.blk === b.id; }); }
function blkControls(b, all) {
  var T = BLOCKS[b.type], out = [];
  if (b.type === 'output') return AMP_MODELS[ampOf().model].knobs.map(function (k) { return { part: ampPart(), label: AMP_KNOBS[k], kind: 'pot', prop: k }; });
  if (T && !b.custom) {
    (T.knobs || []).forEach(function (k) { var p = partById(b.map[k[0]]); if (p) out.push({ part: p, label: k[1], kind: 'pot', prop: k[2] || 'pos' }); });
    (T.switches || []).forEach(function (k) { var p = partById(b.map[k[0]]); if (p) out.push({ part: p, label: k[1], kind: 'sw' }); });
  } else {
    blkParts(b).forEach(function (p) {
      if (CHIP_KNOBS[p.type]) CHIP_KNOBS[p.type].forEach(function (k) { out.push({ part: p, label: k[1], kind: 'pot', prop: k[0] }); });
      if (p.type === 'pot') out.push({ part: p, label: p.props.name || p.ref, kind: 'pot', prop: 'pos' }); else if (p.type === 'switch') out.push({ part: p, label: p.props.name || p.ref, kind: 'sw' }); });
  }
  return all ? out : out.slice(0, b.type === 'mixer' ? 5 : (T && T.maxKnobs) || 3);
}
function blkLinks() {
  return circuit.wires.filter(function (w) { return w.link && blockById(w.lf) && blockById(w.lt) && partById(w.a.split(':')[0]) && partById(w.b.split(':')[0]); });
}
// Grid snapping for blocks (on/off is remembered in this browser)
var BLK_SNAP = 20, blkSnapOn = true;
try { blkSnapOn = localStorage.getItem('pb-snap') !== '0'; } catch (e) { }
function blkSnap(v) { return blkSnapOn ? Math.round(v / BLK_SNAP) * BLK_SNAP : Math.round(v); }
// Block ports with nothing connected to them: [{b, pt}]
function blkOpenPorts() {
  var used = {};
  blkLinks().forEach(function (w) { used[w.lf + '|out'] = 1; used[w.lt + '|' + (w.lp || 'in')] = 1; });
  var other = {};   // port pins wired (in the schematic) to something outside their own block
  circuit.wires.forEach(function (w) {
    if (w.link || w.blk) return;
    var a = blkOfPin(w.a), b = blkOfPin(w.b);
    if (a !== b || !a) { other[w.a] = 1; other[w.b] = 1; }
  });
  var out = [];
  (circuit.blocks || []).forEach(function (b) {
    if (b.type === 'loose' || !BLOCKS[b.type]) return;
    blkPorts(b).forEach(function (pt) { if (!used[b.id + '|' + pt] && !other[b.ports[pt]]) out.push({ b: b, pt: pt }); });
  });
  return out;
}
// Shrink any block text that is wider than the room it has (data-fit = max width in board units)
function fitBlockText(root) {
  [].forEach.call(root.querySelectorAll('text[data-fit]'), function (t) {
    var max = +t.getAttribute('data-fit'); if (!(max > 0)) return;
    var w; try { w = t.getComputedTextLength(); } catch (e) { return; }
    if (!(w > max)) return;
    var fs = parseFloat(getComputedStyle(t).fontSize) || 12;
    t.style.fontSize = Math.max(5, fs * max / w * 0.98).toFixed(2) + 'px';
  });
}
function toggleBypass(b) {
  if (!b || !blkPassPorts(b) || (BLOCKS[b.type] && BLOCKS[b.type].io)) return;
  pushUndo(); b.bypass = !b.bypass;
  sel = { kind: 'block', id: b.id };
  changed();
  toast((BLOCKS[b.type] ? BLOCKS[b.type].name : 'Block') + (b.bypass ? ': passthrough — the signal skips it.' : ': back on.'));
}
function blkOfPin(key) { var p = partById(key.split(':')[0]); return p && p.blk ? blockById(p.blk) : null; }

// Bring block bookkeeping up to date after schematic edits
function syncBlocks() {
  circuit.blocks = circuit.blocks || [];
  var has = {};
  circuit.parts.forEach(function (p) { if (p.blk) has[p.blk] = true; });
  circuit.blocks = circuit.blocks.filter(function (b) { return has[b.id]; });
  var loose = circuit.parts.filter(function (p) { return !p.blk || !blockById(p.blk); });
  var lb = circuit.blocks.filter(function (b) { return b.type === 'loose'; })[0];
  if (loose.length) {
    if (!lb) { lb = { id: 'b' + newIdFn(), type: 'loose', x: 0, y: 0, map: {}, ports: {}, opts: {} }; circuit.blocks.push(lb); }
    loose.forEach(function (p) { p.blk = lb.id; });
  }
  if (lb) {
    var ps = blkParts(lb);
    if (!ps.length) circuit.blocks = circuit.blocks.filter(function (b) { return b !== lb; });
    else {
      var x0 = 1e9, y0 = 1e9; ps.forEach(function (p) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); });
      lb.x = Math.round(x0 / BLK_K / 10) * 10; lb.y = Math.round(y0 / BLK_K / 10) * 10;
      // keep the card clear of other blocks (display only; its parts stay put)
      var guard = 0;
      while (guard++ < 40 && circuit.blocks.some(function (o) { if (o === lb) return false; var so = blkSize(o); return lb.x < o.x + so[0] + 10 && lb.x + BW + 10 > o.x && lb.y < o.y + so[1] + 10 && lb.y + 70 + 10 > o.y; })) lb.y += 30;
    }
  }
  // a wire drawn in the schematic from one block's output to another block's input is a block link
  circuit.wires.forEach(function (w) {
    if (w.link || w.blk) return;
    [[w.a, w.b], [w.b, w.a]].some(function (ends) {
      var fa = blkOfPin(ends[0]), tb = blkOfPin(ends[1]);
      if (!fa || !tb || fa === tb || fa.type === 'loose' || tb.type === 'loose' || !fa.ports || fa.ports.out !== ends[0]) return false;
      var port = Object.keys(tb.ports || {}).filter(function (k) { return k !== 'out' && tb.ports[k] === ends[1]; })[0];
      if (!port || circuit.wires.some(function (o) { return o.link && o.lt === tb.id && o.lp === port; })) return false;
      w.a = ends[0]; w.b = ends[1]; w.link = true; w.lf = fa.id; w.lt = tb.id; w.lp = port;
      return true;
    });
  });
  // wires drawn in the schematic between two pins of the same block belong to it
  circuit.wires.forEach(function (w) {
    if (w.link || w.blk) return;
    var a = blkOfPin(w.a), b = blkOfPin(w.b);
    if (a && b && a === b && a.type !== 'loose') w.blk = a.id;
  });
  circuit.blocks.forEach(function (b) { if (b.type !== 'loose' && !b.custom && blkSig(circuit, b) !== b.sig) b.custom = true; });
}

function addBlock(type, bx, by, dropW) {
  pushUndo();
  circuit.blocks = circuit.blocks || [];
  var lw = dropW ? linkNear(dropW[0], dropW[1]) : null;
  bx = blkSnap(bx); by = blkSnap(by);
  var b = blkInstantiate(circuit, type, bx, by, newIdFn);
  b._x0 = bx; b._y0 = by;
  if (lw && insertIntoLink(b, lw)) {
    // make room: put the new block halfway between, and push everything downstream to the right
    var A = blockById(lw.lf), Bk = blockById(lw.lt), sA = blkSize(A), sb = blkSize(b);
    b.x = A.x + sA[0] + 60; b.y = Math.round((A.y + sA[1] / 2 - sb[1] / 2) / 10) * 10;
    var need = b.x + sb[0] + 60 - Bk.x;
    var thr = Bk.x - 5, shift = Math.ceil(need / 10) * 10;
    if (need > 0) (circuit.blocks || []).forEach(function (o) { if (o !== b && o.x >= thr) moveBlock(o, o.x + shift, o.y); });
    moveBlockTo(b);
  }
  sel = { kind: 'block', id: b.id };
  changed();
  if (lw) { // keep everything on screen
    var r = svg.getBoundingClientRect(), off = false;
    (circuit.blocks || []).forEach(function (o) { var s = blkSize(o), x1 = (o.x + s[0]) * view.s + view.tx, y1 = (o.y + s[1]) * view.s + view.ty; if (x1 > r.width - 10 || y1 > r.height - 10 || o.x * view.s + view.tx < 0) off = true; });
    if (off) fitBlocks();
  }
}
function moveBlockTo(b) { var x = b.x, y = b.y; b.x = b._x0; b.y = b._y0; moveBlock(b, x, y); }
function moveBlock(b, nx, ny) {
  var dx, dy;
  if (b.type === 'loose') { dx = Math.round((nx - b.x) * BLK_K / 20) * 20; dy = Math.round((ny - b.y) * BLK_K / 20) * 20; }
  else {
    dx = Math.round(nx * BLK_K / 20) * 20 - Math.round(b.x * BLK_K / 20) * 20;
    dy = Math.round(ny * BLK_K / 20) * 20 - Math.round(b.y * BLK_K / 20) * 20;
  }
  b.x = nx; b.y = ny;
  if (dx || dy) blkParts(b).forEach(function (p) { p.x += dx; p.y += dy; });
}
function deleteBlock(b) {
  var ids = {}; blkParts(b).forEach(function (p) { ids[p.id] = 1; });
  circuit.parts = circuit.parts.filter(function (p) { return !ids[p.id]; });
  circuit.wires = circuit.wires.filter(function (w) { return !ids[w.a.split(':')[0]] && !ids[w.b.split(':')[0]]; });
  circuit.blocks = circuit.blocks.filter(function (x) { return x !== b; });
  if (probe && ids[probe.split(':')[0]]) probe = null;
}
function revertBlock(b) {
  pushUndo();
  var T = BLOCKS[b.type], keep = {};
  Object.keys(b.map).forEach(function (r) { var p = partById(b.map[r]); if (p && (p.type === 'pot' || p.type === 'switch' || CHIP_KNOBS[p.type])) keep[r] = JSON.parse(JSON.stringify(p.props)); });
  var links = circuit.wires.filter(function (w) { return w.link && (w.lf === b.id || w.lt === b.id); });
  deleteBlock(b);
  var nb = blkInstantiate(circuit, b.type, b.x, b.y, newIdFn, b.id);
  Object.keys(keep).forEach(function (r) { var p = partById(nb.map[r]); if (p) ctlProps().forEach(function (k) { if (keep[r][k] != null) p.props[k] = keep[r][k]; }); });
  nb.opts = b.opts || {}; applyDiode(nb);
  links.forEach(function (w) {
    if (w.lf === b.id) w.a = nb.ports.out;
    if (w.lt === b.id) w.b = nb.ports[w.lp];
    if (w.a && w.b) circuit.wires.push(w);
  });
  sel = { kind: 'block', id: nb.id };
  changed();
}
function applyDiode(b) {
  var T = BLOCKS[b.type]; if (!T || !T.diodes || !b.opts || !b.opts.diode) return;
  T.diodes.forEach(function (r) { var p = partById(b.map[r]); if (p) p.props.model = b.opts.diode; });
  if (!b.custom) b.sig = blkSig(circuit, b);
}

// ---------- rendering ----------
function renderBlocks() {
  var h = '';
  var blocks = circuit.blocks || [];
  var openP = {}; blkOpenPorts().forEach(function (o) { openP[o.b.id + '|' + o.pt] = 1; });
  var probeNet = probe != null && sim.result ? sim.result.pinNet[probe] : null;
  // schematic-made connections between blocks (dotted)
  circuit.wires.forEach(function (w) {
    if (w.link || w.blk) return;
    var a = blkOfPin(w.a), b = blkOfPin(w.b);
    if (!a || !b || a === b) return;
    var sa = blkSize(a), sb = blkSize(b);
    h += '<path class="blink dotted" d="M' + (a.x + sa[0] / 2) + ' ' + (a.y + sa[1] / 2) + 'L' + (b.x + sb[0] / 2) + ' ' + (b.y + sb[1] / 2) + '"/>';
  });
  blkLinks().forEach(function (w) {
    var a = blockById(w.lf), b = blockById(w.lt);
    var p1 = blkPortPos(a, 'out'), p2 = blkPortPos(b, w.lp), c = Math.max(40, Math.abs(p2[0] - p1[0]) / 2), back = p2[0] < p1[0] + 20, d, bo = w.bo || [0, 0], M = null;
    if (back) {
      // a backward (feedback) connection: loop out to the right, under the blocks, and back in from the left
      var yb = 0; (circuit.blocks || []).forEach(function (o) { var so = blkSize(o); if (o.x + so[0] > p2[0] - 30 && o.x < p1[0] + 30) yb = Math.max(yb, o.y + so[1]); });
      yb += 36 + bo[1];
      d = 'M' + p1[0] + ' ' + p1[1] + 'C' + (p1[0] + 60) + ' ' + p1[1] + ' ' + (p1[0] + 60) + ' ' + yb + ' ' + (p1[0] + 10) + ' ' + yb +
        'L' + (p2[0] - 10) + ' ' + yb + 'C' + (p2[0] - 60) + ' ' + yb + ' ' + (p2[0] - 60) + ' ' + p2[1] + ' ' + p2[0] + ' ' + p2[1];
    } else if (w.bo) {
      // moved link: a smooth path through its dragged middle point
      M = [(p1[0] + p2[0]) / 2 + bo[0], (p1[1] + p2[1]) / 2 + bo[1]];
      var c1 = Math.max(30, Math.abs(M[0] - p1[0]) / 2), c2 = Math.max(30, Math.abs(p2[0] - M[0]) / 2), k = Math.min(c1, c2);
      d = 'M' + p1[0] + ' ' + p1[1] + 'C' + (p1[0] + c1) + ' ' + p1[1] + ' ' + (M[0] - k) + ' ' + M[1] + ' ' + M[0] + ' ' + M[1] +
        'C' + (M[0] + k) + ' ' + M[1] + ' ' + (p2[0] - c2) + ' ' + p2[1] + ' ' + p2[0] + ' ' + p2[1];
    } else d = 'M' + p1[0] + ' ' + p1[1] + 'C' + (p1[0] + c) + ' ' + p1[1] + ' ' + (p2[0] - c) + ' ' + p2[1] + ' ' + p2[0] + ' ' + p2[1];
    var isSel = sel && sel.kind === 'link' && sel.id === w.id;
    var isProbe = probeNet != null && sim.result.pinNet[w.a] === probeNet;
    var mid = back ? [(p1[0] + p2[0]) / 2, yb] : M || bezPt(bezier(p1, p2), 0.5);
    h += '<g class="lgrp' + (isSel ? ' sel' : '') + '"><path class="blink' + (back ? ' fback' : '') + (isSel ? ' sel' : '') + (isProbe ? ' probe' : '') + '" d="' + d + '"/>' + (back ? '<text class="fblbl" x="' + mid[0] + '" y="' + (mid[1] - 8) + '" text-anchor="middle">feedback ↺</text>' : '') + '<path class="wirehit" data-link="' + w.id + '" d="' + d + '"><title>Click to select or probe this signal</title></path>' +
      '<g class="ldel"><circle data-dellink="' + w.id + '" cx="' + mid[0] + '" cy="' + mid[1] + '" r="11"><title>Disconnect</title></circle><path d="M' + (mid[0] - 4) + ' ' + (mid[1] - 4) + 'l8 8m0 -8l-8 8"/></g></g>';
  });
  blocks.forEach(function (b) {
    var D = blkDef(b), col = CAT_COLOR[b.custom ? 'Custom' : D.cat] || '#aaa', s = blkSize(b), isSel = sel && sel.kind === 'block' && sel.id === b.id;
    var pass = blkPassPorts(b) && !(BLOCKS[b.type] && BLOCKS[b.type].io) ? (b.ports.in ? 'in' : blkPorts(b).filter(function (k) { return /^in/.test(k); })[0]) : null;
    h += '<g class="blk' + (isSel ? ' sel' : '') + (pass && b.bypass ? ' byp' : '') + '">';
    h += '<rect class="blkbody" data-block="' + b.id + '" x="' + b.x + '" y="' + b.y + '" width="' + s[0] + '" height="' + s[1] + '" rx="10"><title>Drag to move · double-click to open its schematic</title></rect>';
    h += '<rect x="' + b.x + '" y="' + b.y + '" width="' + s[0] + '" height="5" rx="2" fill="' + col + '" pointer-events="none"/>';
    var title = D.name;
    if (b.type === 'output') title = ampOf().model === 'none' ? 'Output (direct)' : 'Amp: ' + AMP_MODELS[ampOf().model].short;
    h += '<text class="btitle" data-fit="' + (s[0] - 20) + '" x="' + (b.x + s[0] / 2) + '" y="' + (b.y + 22) + '" text-anchor="middle">' + esc(title) + '</text>';
    if (b.custom) h += '<text class="bbadge" x="' + (b.x + (pass ? 16 : 4)) + '" y="' + (b.y - 6) + '">EDITED</text>';
    if (pass && b.bypass) {
      var pi = blkPortPos(b, pass), po = blkPortPos(b, 'out');
      h += '<path class="bpass" d="M' + pi[0] + ' ' + pi[1] + 'L' + po[0] + ' ' + po[1] + '"/>';
      h += '<text class="bpasslbl" x="' + (b.x + s[0] / 2) + '" y="' + (b.y + s[1] + 15) + '" text-anchor="middle">PASSTHROUGH</text>';
    }
    if (b.type === 'loose') h += '<text class="bsub" data-fit="' + (s[0] - 20) + '" x="' + (b.x + s[0] / 2) + '" y="' + (b.y + 40) + '" text-anchor="middle">' + blkParts(b).length + ' parts · edit in Schematic</text>';
    if (b.opts && b.opts.diode && BLOCKS[b.type] && BLOCKS[b.type].diodes) {
      var dn = DIODE_CHOICES.filter(function (c) { return c[0] === b.opts.diode; })[0];
      h += '<text class="bsub" data-fit="' + (s[0] - 20) + '" x="' + (b.x + s[0] / 2) + '" y="' + (b.y + 36) + '" text-anchor="middle">' + esc(dn ? dn[1] + ' diodes' : b.opts.diode) + '</text>';
    }
    var ctr = blkControls(b);
    ctr.forEach(function (c, i) {
      var cx = b.x + s[0] * (i + 1) / (ctr.length + 1), cy = b.y + 62, fw = Math.min(s[0] / (ctr.length + 1) - 4, 2 * Math.min(cx - b.x, b.x + s[0] - cx) - 8);
      if (c.kind === 'pot') {
        var pos = c.part.props[c.prop] == null ? 5 : c.part.props[c.prop], ang = (-135 + 27 * pos) * Math.PI / 180;
        h += '<line class="bdet" x1="' + cx + '" y1="' + (cy - 17) + '" x2="' + cx + '" y2="' + (cy - 14) + '"/>';
        h += '<circle class="bknob' + (pos === 5 ? ' atdet' : '') + '" data-knob="' + c.part.id + '" data-prop="' + c.prop + '" cx="' + cx + '" cy="' + cy + '" r="13"><title>Drag up/down to turn · clicks in at the middle (5)</title></circle>';
        h += '<line class="bknobptr" x1="' + cx + '" y1="' + cy + '" x2="' + (cx + 11 * Math.sin(ang)) + '" y2="' + (cy - 11 * Math.cos(ang)) + '"/>';
        h += '<text class="bklbl" data-fit="' + fw + '" x="' + cx + '" y="' + (cy + 26) + '" text-anchor="middle">' + esc(c.label) + '</text><text class="bkval edit" data-kedit="' + c.part.id + '|' + c.prop + '" x="' + cx + '" y="' + (cy + 38) + '" text-anchor="middle">' + (c.prop === 'pos' ? (+pos).toFixed(1) : knobText(c.part.type, c.prop, pos)) + '<title>Click to type a value</title></text>';
      } else {
        var on = !!c.part.props.on;
        h += '<rect class="bsw' + (on ? ' on' : '') + '" data-sw="' + c.part.id + '" x="' + (cx - 16) + '" y="' + (cy - 9) + '" width="32" height="18" rx="9"/>';
        h += '<circle cx="' + (cx + (on ? 7 : -7)) + '" cy="' + cy + '" r="6" fill="#eee" pointer-events="none"/>';
        h += '<text class="bklbl" data-fit="' + fw + '" x="' + cx + '" y="' + (cy + 26) + '" text-anchor="middle">' + esc(c.label) + '</text><text class="bkval" x="' + cx + '" y="' + (cy + 38) + '" text-anchor="middle">' + (on ? 'on' : 'off') + '</text>';
      }
    });
    blkPorts(b).forEach(function (pt) {
      var q = blkPortPos(b, pt), ok = !!(b.ports[pt] && partById(b.ports[pt].split(':')[0]));
      h += '<circle class="bporthit" data-port="' + b.id + '|' + pt + '" cx="' + q[0] + '" cy="' + q[1] + '" r="18"><title>' + (pt === 'out' ? 'Output: drag onto another block to connect' : 'Input: drag from here to connect, or drag a wire off to disconnect') + '</title></circle>' +
        '<circle class="bport' + (pt === 'out' ? ' out' : '') + (ok ? '' : ' dead') + (openP[b.id + '|' + pt] ? ' open' : '') + (linking && linking.port === pt && linking.bid === b.id ? ' hot' : '') + '" cx="' + q[0] + '" cy="' + q[1] + '" r="8"/>';
      var PL = BLOCKS[b.type] && BLOCKS[b.type].portLabels;
      if (PL && PL[pt]) h += '<text class="bsub" x="' + (q[0] + 11) + '" y="' + (q[1] + 4) + '">' + PL[pt] + '</text>';
    });
    if (pass) h += '<g class="bfs' + (b.bypass ? ' off' : '') + '"><circle data-bypass="' + b.id + '" cx="' + b.x + '" cy="' + b.y + '" r="11"><title>' + (b.bypass ? 'Passthrough: the signal skips this block. Click to switch the block back on' : 'Block is on. Click to make it a passthrough (the signal skips it)') + ' · shortcut B</title></circle><circle class="led" cx="' + b.x + '" cy="' + b.y + '" r="4.5"/></g>';
    h += '<g class="bdel"><circle data-delblk="' + b.id + '" cx="' + (b.x + s[0]) + '" cy="' + b.y + '" r="12"><title>Delete block</title></circle><path d="M' + (b.x + s[0] - 4.5) + ' ' + (b.y - 4.5) + 'l9 9m0 -9l-9 9"/></g>';
    h += '</g>';
  });
  $('blocksG').innerHTML = h;
  fitBlockText($('blocksG'));
}

// ---------- interaction ----------
var linking = null, bdrag = null, lastBlkClick = null;
function portNear(wx, wy, wantOut) {
  var best = null, bd = 28 / view.s;
  (circuit.blocks || []).forEach(function (b) {
    blkPorts(b).forEach(function (pt) {
      if ((pt === 'out') !== wantOut) return;
      var q = blkPortPos(b, pt), d = Math.hypot(q[0] - wx, q[1] - wy);
      if (d < bd) { bd = d; best = { bid: b.id, port: pt }; }
    });
  });
  return best;
}
function drawLinkRubber(wx, wy) {
  if (!linking) { $('tempG').innerHTML = ''; return; }
  var b = blockById(linking.bid), p1 = blkPortPos(b, linking.port);
  var tgt = linkTarget(wx, wy), p2 = tgt ? blkPortPos(blockById(tgt.bid), tgt.port) : [wx, wy];
  var h = '';
  if (tgt) { var tb = blockById(tgt.bid), s = blkSize(tb); h += '<rect x="' + (tb.x - 4) + '" y="' + (tb.y - 4) + '" width="' + (s[0] + 8) + '" height="' + (s[1] + 8) + '" rx="13" fill="none" stroke="var(--hl)" stroke-width="2.5" stroke-dasharray="7 5"/>'; }
  if (linking.port !== 'out') { var t = p1; p1 = p2; p2 = t; }
  var B = bezier(p1, p2);
  h += '<path class="rubber" d="M' + B[0].join(' ') + 'C' + B[1].join(' ') + ' ' + B[2].join(' ') + ' ' + B[3].join(' ') + '"/>';
  $('tempG').innerHTML = h;
}
function blockAt(wx, wy) {
  var bl = circuit.blocks || [], hit = null;
  bl.forEach(function (b) { var s = blkSize(b); if (wx >= b.x && wx <= b.x + s[0] && wy >= b.y && wy <= b.y + s[1]) hit = b; });
  return hit;
}
function linkOnInput(bid, port) { return circuit.wires.filter(function (w) { return w.link && w.lt === bid && w.lp === port; })[0]; }
function choosePort(b, wantOut) {
  var ps = blkPorts(b);
  if (wantOut) return ps.indexOf('out') >= 0 ? 'out' : null;
  var ins = ps.filter(function (p) { return p !== 'out'; });
  for (var i = 0; i < ins.length; i++) if (!linkOnInput(b.id, ins[i])) return ins[i];
  return ins[0] || null;
}
// where would a link being dragged land?
function linkTarget(wx, wy) {
  if (!linking) return null;
  var wantOut = linking.port !== 'out';
  var t = portNear(wx, wy, wantOut);
  if (t && t.bid !== linking.bid) return t;
  var b = blockAt(wx, wy);
  if (b && b.id !== linking.bid) { var pt = choosePort(b, wantOut); if (pt) return { bid: b.id, port: pt }; }
  return null;
}
function bezier(p1, p2) { var c = Math.max(40, Math.abs(p2[0] - p1[0]) / 2); return [p1, [p1[0] + c, p1[1]], [p2[0] - c, p2[1]], p2]; }
function bezPt(B, t) { var u = 1 - t; return [u * u * u * B[0][0] + 3 * u * u * t * B[1][0] + 3 * u * t * t * B[2][0] + t * t * t * B[3][0], u * u * u * B[0][1] + 3 * u * u * t * B[1][1] + 3 * u * t * t * B[2][1] + t * t * t * B[3][1]]; }
function linkBez(w) { return bezier(blkPortPos(blockById(w.lf), 'out'), blkPortPos(blockById(w.lt), w.lp)); }
function linkNear(wx, wy, exceptBid) {
  var best = null, bd = 18 / view.s;
  blkLinks().forEach(function (w) {
    if (w.lf === exceptBid || w.lt === exceptBid) return;
    var B = linkBez(w);
    for (var i = 0; i <= 24; i++) { var q = bezPt(B, i / 24), d = Math.hypot(q[0] - wx, q[1] - wy); if (d < bd) { bd = d; best = w; } }
  });
  return best;
}
// Put block nb into the middle of link w (A → nb → B)
function insertIntoLink(nb, w) {
  var a = blockById(w.lf), b = blockById(w.lt), inP = choosePort(nb, false);
  if (!a || !b || !inP || !nb.ports.out) return false;
  circuit.wires = circuit.wires.filter(function (x) { return x !== w; });
  blkLink(circuit, a, nb, inP, newIdFn);
  blkLink(circuit, nb, b, w.lp, newIdFn);
  return true;
}
function overBin(ev) { var r = $('bin').getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; }
var lastLinkClick = { id: null, t: 0 };
function blkDown(ev) {
  var t = ev.target, w = toWorld(ev.clientX, ev.clientY), d = t.dataset || {};
  if (d.kedit) { ev.preventDefault(); ev.stopPropagation(); setTimeout(function () { openKnobEdit(t); }, 0); return; }
  if (linking && linking.sticky) {
    // second click of click-to-connect
    var save = linking; linking.sticky = false;
    var tg = linkTargetFor(save, w[0], w[1]);
    linking = save;
    if (tg || save.picked) { finishWithTarget(save, tg); return; }
    linking = null; $('tempG').innerHTML = ''; setHint(); render(); return;
  }
  if (d.bypass) { ev.stopPropagation(); toggleBypass(blockById(d.bypass)); return; }
  if (d.delblk) { sel = { kind: 'block', id: d.delblk }; deleteSel(); return; }
  if (d.dellink) { sel = { kind: 'link', id: d.dellink }; deleteSel(); return; }
  if (d.port) {
    var sp = d.port.split('|');
    var existing = sp[1] !== 'out' ? linkOnInput(sp[0], sp[1]) : null;
    if (existing && blockById(existing.lf)) {
      // pick the wire up off this input
      pushUndo();
      circuit.wires = circuit.wires.filter(function (x) { return x !== existing; });
      linking = { bid: existing.lf, port: 'out', picked: true, sx: ev.clientX, sy: ev.clientY, moved: true };
      render();
    } else linking = { bid: sp[0], port: sp[1], sx: ev.clientX, sy: ev.clientY, moved: false };
    svg.setPointerCapture(ev.pointerId); drawLinkRubber(w[0], w[1]); return;
  }
  if (d.knob) {
    var p = partById(d.knob), kp = d.prop || 'pos';
    bdrag = { kind: 'knob', part: p, prop: kp, sy: ev.clientY, v: p.props[kp] == null ? 5 : +p.props[kp], moved: false, undo: snapshot() };
    svg.setPointerCapture(ev.pointerId); return;
  }
  if (d.sw) { var sw = partById(d.sw); pushUndo(); sw.props.on = !sw.props.on; changed(); return; }
  if (d.block) {
    var b = blockById(d.block), now = Date.now();
    if (lastBlkClick && lastBlkClick.id === b.id && now - lastBlkClick.t < 400) { lastBlkClick = null; setMode('schematic', b); return; }
    lastBlkClick = { id: b.id, t: now };
    sel = { kind: 'block', id: b.id };
    bdrag = { kind: 'block', b: b, ox: w[0] - b.x, oy: w[1] - b.y, moved: false, undo: snapshot() };
    svg.setPointerCapture(ev.pointerId); render(); renderSide(); return;
  }
  if (d.link) {
    sel = { kind: 'link', id: d.link }; probe = wireById(d.link).a;
    var lw = wireById(d.link), now = Date.now();
    if (lastLinkClick.id === lw.id && now - lastLinkClick.t < 450) { lastLinkClick.id = null; if (lw.bo) { pushUndo(); delete lw.bo; persist(); render(); toast('Wire path reset.'); } return; }
    lastLinkClick = { id: lw.id, t: now };
    bdrag = { kind: 'link', w: lw, sx: w[0], sy: w[1], csx: ev.clientX, csy: ev.clientY, bo0: (lw.bo || [0, 0]).slice(), moved: false, undo: snapshot() };
    svg.setPointerCapture(ev.pointerId);
    render(); renderSide(); drawScope(); return;
  }
  bdrag = { kind: 'pan', sx: ev.clientX, sy: ev.clientY, tx: view.tx, ty: view.ty, moved: false };
  svg.classList.add('panning'); svg.setPointerCapture(ev.pointerId);
}
function linkTargetFor(L, wx, wy) { var keep = linking; linking = L; var t = linkTarget(wx, wy); linking = keep; return t; }
function finishWithTarget(L, tgt) {
  linking = null; $('tempG').innerHTML = ''; setHint();
  if (tgt) {
    var from = L.port === 'out' ? L : tgt, to = L.port === 'out' ? tgt : L;
    var fb = blockById(from.bid), tb = blockById(to.bid);
    if (fb && tb && fb.ports.out && tb.ports[to.port]) {
      // dropping onto an input that's already connected: never silently throw the old connection away
      var old = linkOnInput(tb.id, to.port);
      if (old && !L.picked && old.lf !== fb.id) {
        var PL = (BLOCKS[tb.type] && BLOCKS[tb.type].portLabels) || {}, pn = function (k) { return PL[k] || (k === 'in' ? 'In' : k); };
        var free = blkPorts(tb).filter(function (k) { return k !== 'out' && !linkOnInput(tb.id, k); })[0];
        if (free) { toast('“' + esc(pn(to.port)) + '” already had a connection, so this one went to “' + esc(pn(free)) + '”.'); to = { bid: to.bid, port: free }; }
        else toast('Replaced the connection from ' + esc(blkDef(blockById(old.lf)).name) + ' into ' + esc(blkDef(tb).name) + '. Undo brings it back.');
      }
      if (!L.picked) pushUndo();
      var lw = blkLink(circuit, fb, tb, to.port, newIdFn);
      if (lw) sel = { kind: 'link', id: lw.id };
      changed(); return;
    }
  }
  if (L.picked) { changed(); return; }
  render();
}
// a second finger landed (pinch): abandon whatever the first finger started
function blkCancel() {
  var b = bdrag, L = linking; bdrag = null; linking = null; $('tempG').innerHTML = ''; $('bin').classList.remove('trash');
  if ((b && b.moved && (b.kind === 'block' || b.kind === 'knob')) || (L && L.picked)) { undo(); return; }
  render();
}
function blkMove(ev) {
  var w = toWorld(ev.clientX, ev.clientY);
  if (linking) {
    if (Math.hypot(ev.clientX - linking.sx, ev.clientY - linking.sy) > 5) linking.moved = true;
    drawLinkRubber(w[0], w[1]); return;
  }
  if (!bdrag) return;
  if (bdrag.kind === 'link') {
    if (!bdrag.moved && Math.hypot(ev.clientX - bdrag.csx, ev.clientY - bdrag.csy) < 5) return;
    var st = blkSnapOn ? 10 : 1, nb = [Math.round((bdrag.bo0[0] + w[0] - bdrag.sx) / st) * st, Math.round((bdrag.bo0[1] + w[1] - bdrag.sy) / st) * st];
    if (!bdrag.moved) { undoStack.push(bdrag.undo); redoStack.length = 0; updateUndoBtns(); bdrag.moved = true; }
    bdrag.w.bo = nb; render(); return;
  }
  if (bdrag.kind === 'knob') {
    // 20 px per step of 1 (Shift: 200 px, for fine settings); the centre click only applies without Shift
    bdrag.v = Math.max(0, Math.min(10, bdrag.v + (bdrag.sy - ev.clientY) / (ev.shiftKey ? 200 : 20))); bdrag.sy = ev.clientY;
    var np = ev.shiftKey ? Math.round(bdrag.v * 100) / 100 : detent(Math.round(bdrag.v * 10) / 10);
    if (np !== bdrag.part.props[bdrag.prop]) {
      if (!bdrag.moved) { undoStack.push(bdrag.undo); redoStack.length = 0; updateUndoBtns(); bdrag.moved = true; }
      bdrag.part.props[bdrag.prop] = np; render(); renderKnobs(); scheduleSim(150);
    }
  } else if (bdrag.kind === 'block') {
    var nx = blkSnap(w[0] - bdrag.ox), ny = blkSnap(w[1] - bdrag.oy);
    $('bin').classList.toggle('trash', overBin(ev));
    if (nx !== bdrag.b.x || ny !== bdrag.b.y) {
      if (!bdrag.moved) { undoStack.push(bdrag.undo); redoStack.length = 0; updateUndoBtns(); bdrag.moved = true; }
      moveBlock(bdrag.b, nx, ny); render();
    }
  } else if (bdrag.kind === 'pan') {
    view.tx = bdrag.tx + ev.clientX - bdrag.sx; view.ty = bdrag.ty + ev.clientY - bdrag.sy;
    if (Math.hypot(ev.clientX - bdrag.sx, ev.clientY - bdrag.sy) > 3) bdrag.moved = true;
    $('world').setAttribute('transform', 'translate(' + view.tx + ' ' + view.ty + ') scale(' + view.s + ')'); placeSelBar();
  }
}
function blkUp(ev) {
  var w = toWorld(ev.clientX, ev.clientY);
  if (linking) {
    if (!linking.moved && !linking.picked) {
      linking.sticky = true; render(); drawLinkRubber(w[0], w[1]);
      setHint(linking.port === 'out' ? 'Now click the block (or its blue input dot) to send the signal to. Esc cancels.' : 'Now click the block (or its orange output dot) the signal comes from. Esc cancels.');
      return;
    }
    var L = linking; finishWithTarget(L, linkTargetFor(L, w[0], w[1])); return;
  }
  if (!bdrag) return;
  if (bdrag.kind === 'knob' && bdrag.moved) { persist(); renderInspectorSoft(); }
  if (bdrag.kind === 'link') { if (bdrag.moved) persist(); bdrag = null; return; }
  if (bdrag.kind === 'block') {
    $('bin').classList.remove('trash');
    if (overBin(ev)) { var bb = bdrag.b; bdrag = null; deleteBlock(bb); sel = null; changed(); return; }
    if (bdrag.moved) changed();
  }
  if (bdrag.kind === 'pan') { svg.classList.remove('panning'); if (!bdrag.moved) { sel = null; render(); renderSide(); } }
  bdrag = null;
}
function blkDbl(ev) {
  var d = ev.target.dataset || {};
  if (d.link) { var lw = wireById(d.link); if (lw && lw.bo) { pushUndo(); delete lw.bo; persist(); render(); toast('Wire path reset.'); } return; }
  if (d.block) { var b = blockById(d.block); setMode('schematic', b); }
}
function fitBlocks() {
  var bl = circuit.blocks || [];
  if (!bl.length) { view.tx = 40; view.ty = 40; view.s = 1; render(); return; }
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  bl.forEach(function (b) { var s = blkSize(b); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + s[0]); y1 = Math.max(y1, b.y + s[1]); });
  x0 -= 50; y0 -= 40; x1 += 50; y1 += 40;
  var r = svg.getBoundingClientRect();
  var s = Math.max(0.3, Math.min(r.width / (x1 - x0), r.height / (y1 - y0), 1.6));
  view.s = s; view.tx = (r.width - (x1 - x0) * s) / 2 - x0 * s; view.ty = (r.height - (y1 - y0) * s) / 2 - y0 * s;
  render();
}
function focusSchematicOn(b) {
  var ps = blkParts(b); if (!ps.length) { fitView(); return; }
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  ps.forEach(function (p) { pinPositions(p).forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }); });
  x0 -= 80; y0 -= 80; x1 += 80; y1 += 60;
  var r = svg.getBoundingClientRect();
  var s = Math.max(0.3, Math.min(r.width / (x1 - x0), r.height / (y1 - y0), 2));
  view.s = s; view.tx = (r.width - (x1 - x0) * s) / 2 - x0 * s; view.ty = (r.height - (y1 - y0) * s) / 2 - y0 * s;
  render();
}
function partsBox(ps) {
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  ps.forEach(function (p) {
    var bb = BBOX[p.type], cs = [[bb[0], bb[1]], [bb[0] + bb[2], bb[1] + bb[3]], [bb[0], bb[1] + bb[3]], [bb[0] + bb[2], bb[1]]].map(function (c) { return xform(p, c[0], c[1]); });
    pinPositions(p).concat(cs).forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
  });
  return [x0, y0, x1, y1];
}
// Pack each block's sub-circuit into a tidy schematic that follows the block arrangement
function layoutSchematic() {
  var bl = (circuit.blocks || []).filter(function (b) { return b.type !== 'loose' && blkParts(b).length; });
  bl.sort(function (a, b) { return a.x - b.x || a.y - b.y; });
  var KY = 2.6, placed = [];
  bl.forEach(function (b) {
    var ps = blkParts(b), box = partsBox(ps), w = box[2] - box[0];
    var s = blkSize(b);
    var x = 0;
    placed.forEach(function (o) {
      var ob = o.b, os = blkSize(ob);
      x = Math.max(x, o.x + (b.x - ob.x));
      var yOverlap = b.y < ob.y + os[1] + 20 && b.y + s[1] + 20 > ob.y;
      if (yOverlap) x = Math.max(x, o.x + o.w + 110);
      var feeds = circuit.wires.some(function (w) { return w.link && w.lf === ob.id && w.lt === b.id; });
      if (feeds) x = Math.max(x, o.x + o.w + 110);
    });
    var port = b.ports.in || b.ports.inA || b.ports.out, py = port && pinPos(port) ? pinPos(port)[1] : (box[1] + box[3]) / 2;
    var ty = (b.y + s[1] / 2) * KY;
    var dx = Math.round((x - box[0]) / 20) * 20, dy = Math.round((ty - py) / 20) * 20;
    if (dx || dy) ps.forEach(function (p) { p.x += dx; p.y += dy; });
    placed.push({ b: b, x: box[0] + dx, w: w });
  });
}
function setMode(m, focusBlock) {
  if (m === mode && !focusBlock) return;
  wiring = null; linking = null; drag = null; bdrag = null; $('tempG').innerHTML = '';
  views[mode] = view;
  if (m === 'blocks') syncBlocks();
  if (m === 'schematic') { layoutSchematic(); persist(); }
  mode = m; view = views[m];
  document.querySelectorAll('#modeSw button').forEach(function (x) { x.classList.toggle('on', x.dataset.mode === m); });
  $('app').classList.toggle('blocksMode', m === 'blocks');
  if (sel && (m === 'blocks') !== (sel.kind === 'block' || sel.kind === 'link')) sel = null;
  if (focusBlock) sel = null;
  buildBin(); setHint();
  if (focusBlock && m === 'schematic') focusSchematicOn(focusBlock); else fitView();
  renderSide();
}

// ---------- block palette ----------
function blockIcon(key) {
  var T = BLOCKS[key], col = CAT_COLOR[T.cat], n = (T.knobs || []).length + (T.switches || []).length, s = '';
  s += '<rect x="-38" y="-24" width="76" height="48" rx="8" fill="#1d2f29" stroke="#5f7d72" stroke-width="2"/><rect x="-38" y="-24" width="76" height="6" rx="3" fill="' + col + '"/>';
  for (var i = 0; i < n; i++) { var cx = -38 + 76 * (i + 1) / (n + 1); s += '<circle cx="' + cx + '" cy="6" r="8" fill="#2c3d37" stroke="#d9d2bf" stroke-width="2"/><line x1="' + cx + '" y1="6" x2="' + (cx + 4) + '" y2="0" stroke="#ffd166" stroke-width="2"/>'; }
  var nin = Object.keys(T.ports).filter(function (k) { return k !== 'out'; }).length;
  for (var j = 0; j < nin; j++) s += '<circle cx="-38" cy="' + (nin > 1 ? -16 + 32 * j / (nin - 1) : 0) + '" r="5" fill="#8fb8ff"/>';
  if (T.ports.out) s += '<circle cx="38" cy="0" r="5" fill="#ff9a5c"/>';
  return '<svg viewBox="-48 -34 96 68" xmlns="' + SVGNS + '">' + s + '</svg>';
}
function buildBlockBin() {
  var html = '';
  BLOCK_CATS.forEach(function (cat) {
    html += '<div class="bgrp"><h4>' + cat + '</h4><div class="items">';
    Object.keys(BLOCKS).forEach(function (k) {
      var T = BLOCKS[k]; if (T.cat !== cat) return;
      html += '<div class="bitem" data-block="' + k + '" title="' + esc(T.name + ' — ' + T.desc) + ' Drag onto the board, or click to add.">' + blockIcon(k) + '<div class="nm">' + esc(T.name) + '</div></div>';
    });
    html += '</div></div>';
  });
  $('bin').innerHTML = html;
}

// ---------- inspector ----------
function renderBlockInspector(el) {
  if (sel.kind === 'link') {
    var w = wireById(sel.id), a = blockById(w.lf), b = blockById(w.lt);
    el.innerHTML = '<div class="title">Connection</div><div class="desc">' + esc(blkDef(a).name) + ' → ' + esc(blkDef(b).name) + (w.lp === 'inA' ? ' (A, wet)' : w.lp === 'inB' ? ' (B, clean)' : '') + '</div>' +
      '<div class="btns"><button id="iProbe">Probe this signal</button><button id="iDel">Delete</button></div>';
    $('iProbe').onclick = function () { probe = w.a; render(); drawScope(); };
    $('iDel').onclick = deleteSel;
    return;
  }
  var bk = blockById(sel.id), D = blkDef(bk), T = BLOCKS[bk.type], h = '';
  if (bk.type === 'output') {
    var AMd = AMP_MODELS[ampOf().model];
    el.innerHTML = '<div class="title">Output → amplifier</div><div class="field"><label>Amp</label><select id="iAmp">' + AMP_ORDER.map(function (k) { return '<option value="' + k + '"' + (k === ampOf().model ? ' selected' : '') + '>' + esc(AMP_MODELS[k].name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="desc">' + esc(AMd.desc) + '</div><div class="desc">Turn the amp’s knobs on this block or under Knobs &amp; switches. The amp is saved with your design. The scope shows the pedal’s own output, before the amp.</div>';
    $('iAmp').onchange = function () { $('ampSel').value = this.value; $('ampSel').dispatchEvent(new Event('change')); };
    return;
  }
  h += '<div class="title">' + esc(D.name) + (bk.custom ? ' <span class="badge">Edited</span>' : '') + '</div><div class="desc">' + esc(D.desc) + '</div>';
  if (bk.custom) h += '<div class="desc" style="color:var(--warn)">You changed this block in the schematic, so your version is kept. Revert to get the stock circuit back (knob settings are kept).</div>';
  if (T && T.diodes && !bk.custom) {
    var cur = (bk.opts && bk.opts.diode) || '1N4148';
    h += '<div class="row"><label>Diodes</label><select id="iDiode">' + DIODE_CHOICES.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === cur ? ' selected' : '') + '>' + c[1] + ' (' + c[0] + ')</option>'; }).join('') + '</select></div>';
  }
  var ctr = blkControls(bk);
  if (ctr.length) h += '<div class="desc">Drag a knob on the block up or down to turn it, or use the sliders under Knobs &amp; switches.</div>';
  if (T) h += '<div class="desc">' + blkParts(bk).length + ' parts in the schematic.</div>';
  h += '<div class="btns"><button id="iSch">Show schematic</button>' + (bk.custom && T ? '<button id="iRevert">Revert to stock</button>' : '') + '<button id="iDel">Delete</button></div>';
  el.innerHTML = h;
  var dsel = $('iDiode'); if (dsel) dsel.onchange = function () { pushUndo(); bk.opts = bk.opts || {}; bk.opts.diode = this.value; applyDiode(bk); changed(); };
  $('iSch').onclick = function () { setMode('schematic', bk); };
  if ($('iRevert')) $('iRevert').onclick = function () { revertBlock(bk); };
  $('iDel').onclick = deleteSel;
}

// ---------- presets ----------
var BLOCK_PRESETS = {
  starter: { name: 'Blocks: Overdrive → Tone → Volume (starter)', blocks: [['input', 0, 60], ['overdrive', 170, 30, { VRL: 10 }], ['tone', 380, 30], ['volume', 590, 30, { VR1: 9.1 }], ['output', 800, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  blendfuzz: { name: 'Blocks: Fuzz with clean blend', blocks: [['input', 0, 190], ['buffer', 160, 180], ['highpass', 370, 20], ['fuzz', 580, 20], ['blend', 790, 180], ['output', 1000, 210]], links: [[0, 1], [1, 2], [2, 3], [3, 4, 'inA'], [1, 4, 'inB'], [4, 5]] },
  wahdist: { name: 'Blocks: Wah into distortion', blocks: [['input', 0, 60], ['wah', 160, 30], ['distortion', 370, 30, { VRL: 10 }], ['eq', 580, 30], ['volume', 790, 30, { VR1: 7.4 }], ['output', 1000, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] },
  delaymix: { name: 'Blocks: Buffered overdrive + delay', blocks: [['input', 0, 160], ['inbuf', 160, 150], ['overdrive', 370, 150, { VRL: 5.2 }], ['delay', 580, 150], ['outamp', 790, 150], ['output', 1000, 160]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] },
  parallel: { name: 'Blocks: Mixer (clean, fuzz, delay)', blocks: [['input', 0, 200], ['inbuf', 160, 190], ['fuzz', 380, 20], ['delay', 380, 360], ['mixer', 600, 170], ['output', 920, 230]], links: [[0, 1], [1, 2], [1, 3], [1, 4, 'inA'], [2, 4, 'inB'], [3, 4, 'inC'], [4, 5]] },
  phaser: { name: 'Blocks: Small Stone–style phaser', blocks: [['input', 0, 60], ['inbuf', 160, 50], ['phaser', 370, 50], ['volume', 580, 50, { VR1: 10 }], ['output', 790, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  tonebender: { name: 'Blocks: Tone Bender Mk II–style fuzz', blocks: [['input', 0, 60], ['tonebender', 160, 30, { VR2: 2.2 }], ['output', 400, 60]], links: [[0, 1], [1, 2]] },
  opmuff: { name: 'Blocks: Op-amp Big Muff–style fuzz', blocks: [['input', 0, 60], ['opmuff', 160, 30, { VR3: 3.2 }], ['output', 400, 60]], links: [[0, 1], [1, 2]] },
  gatefuzz: { name: 'Blocks: Noise gate + fuzz (turn on Hum & hiss)', blocks: [['input', 0, 60], ['gate', 160, 30], ['fuzz', 370, 30, { VR2: 2.3 }], ['output', 580, 60]], links: [[0, 1], [1, 2], [2, 3]] },
  chorus: { name: 'Blocks: Chorus (CE-2 style)', blocks: [['input', 0, 60], ['inbuf', 160, 50], ['chorus', 370, 50], ['output', 580, 60]], links: [[0, 1], [1, 2], [2, 3]] },
  whammy: { name: 'Blocks: Whammy-style octave (play the Lick riff, sweep Position)', blocks: [['input', 0, 60], ['inbuf', 160, 50], ['pitch', 370, 50], ['output', 580, 60]], links: [[0, 1], [1, 2], [2, 3]] },
  spaceecho: { name: 'Blocks: Space Echo–style tape echo', blocks: [['input', 0, 60], ['inbuf', 160, 50], ['tape', 370, 50], ['output', 630, 60]], links: [[0, 1], [1, 2], [2, 3]] },
  ringmod: { name: 'Blocks: Ring modulator', blocks: [['input', 0, 60], ['inbuf', 160, 50], ['ringmod', 370, 50], ['output', 580, 60]], links: [[0, 1], [1, 2], [2, 3]] },
  compod: { name: 'Blocks: Compressor into overdrive', blocks: [['input', 0, 60], ['comp', 160, 50], ['overdrive', 370, 50, { VRL: 5 }], ['output', 580, 60]], links: [[0, 1], [1, 2], [2, 3]] },
  geqdist: { name: 'Blocks: Distortion with 7-band EQ', blocks: [['input', 0, 60], ['distortion', 160, 50], ['geq', 370, 50], ['output', 790, 60]], links: [[0, 1], [1, 2], [2, 3]] },
  predelayrev: { name: 'Blocks: Pre-delay + reverse reverb', blocks: [['input', 0, 190], ['hizbuf', 160, 180], ['predelay', 380, 20], ['revreverb', 590, 20], ['wettone', 800, 20], ['wetmix', 1010, 0], ['wetdry', 1240, 180], ['output', 1450, 210]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5, 'inA'], [5, 6, 'inA'], [1, 6, 'inB'], [6, 7]] },
  reverse: { name: 'Blocks: Reverse reverb (wet/dry)', blocks: [['input', 0, 190], ['hizbuf', 160, 180], ['revreverb', 380, 20], ['wettone', 590, 20], ['wetmix', 800, 0], ['wetdry', 1030, 180], ['output', 1240, 210]], links: [[0, 1], [1, 2], [2, 3], [3, 4, 'inA'], [4, 5, 'inA'], [1, 5, 'inB'], [5, 6]] },
  crush: { name: 'Blocks: Bit crusher fuzz', blocks: [['input', 0, 60], ['fuzz', 160, 50, { VR2: 2.3 }], ['crusher', 370, 50], ['lowpass', 580, 50], ['output', 790, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  lead: { name: 'Blocks: Treble booster lead', blocks: [['input', 0, 60], ['treble', 170, 30], ['clipper', 380, 30], ['lowpass', 590, 30], ['output', 800, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  autowah: { name: 'Blocks: Auto-wah into overdrive', blocks: [['input', 0, 60], ['inbuf', 160, 50], ['autowah', 370, 50], ['overdrive', 580, 50, { VRL: 10 }], ['volume', 790, 50, { VR1: 6.1 }], ['output', 1000, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] },
  fbloop: { name: 'Blocks: Feedback loop (overdrive + delay fed back)', blocks: [['input', 0, 60], ['feedback', 160, 40, { VR1: 7.6 }], ['overdrive', 370, 50, { VRL: 5 }], ['delay', 580, 50, { 'DL.repeats': 0 }], ['output', 800, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 1, 'fb']] },
  touchwah: { name: 'Blocks: Touch wah (envelope filter, funk)', blocks: [['input', 0, 60], ['inbuf', 160, 50], ['touchwah', 370, 50], ['volume', 580, 50, { VR1: 10 }], ['output', 790, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 4]] }
};
// a preset block may carry knob settings: { 'VR1': 8, 'LFO.rate': 3 } (template refs); they also become its Reset values
function presetKnobs(c, def, made) {
  def.blocks.forEach(function (b, i) {
    var set = b[3]; if (!set) return;
    Object.keys(set).forEach(function (k) {
      var sp = k.split('.'), id = made[i].map[sp[0]], prop = sp[1] || 'pos';
      var p = c.parts.filter(function (q) { return q.id === id; })[0]; if (!p) return;
      p.props[prop] = set[k]; if (p.def) p.def[prop] = set[k];
    });
  });
}
function buildPreset(def) {
  var c = { parts: [], wires: [], blocks: [] }, n = 1, nid = function () { return n++; }, made = [];
  def.blocks.forEach(function (b) { made.push(blkInstantiate(c, b[0], b[1], b[2], nid)); });
  def.links.forEach(function (l) { blkLink(c, made[l[0]], made[l[1]], l[2] || 'in', nid); });
  presetKnobs(c, def, made);
  return c;
}
