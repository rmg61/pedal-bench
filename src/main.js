// ===== Pedal Bench main =====
(function () {
'use strict';
var FS = 44100, DUR = 2.0, GRID = 20;
var $ = function (id) { return document.getElementById(id); };
var SVGNS = 'http://www.w3.org/2000/svg';

// ---------- part catalogue ----------
var BIN = [
  { cat: 'Passive', items: [
    { key: 'resistor', type: 'resistor', name: 'Resistor', ds: 'Sets gain, bias, current', props: { value: '10k' } },
    { key: 'cap', type: 'cap', name: 'Film capacitor', ds: 'Coupling, tone filters', props: { value: '100n' } },
    { key: 'ecap', type: 'ecap', name: 'Electrolytic cap', ds: 'Big values, polarised', props: { value: '10u' } },
    { key: 'pot', type: 'pot', name: 'Potentiometer', ds: 'A knob: drive, tone, level', props: { value: '100k', taper: 'A', pos: 5, name: 'Knob' } },
    { key: 'inductor', type: 'inductor', name: 'Inductor', ds: 'Wah-style resonance', props: { value: '500m' } }
  ] },
  { cat: 'Semiconductors', items: [
    { key: 'si', type: 'diode', name: 'Silicon diode', ds: '1N4148, clips ~0.6 V', props: { model: '1N4148' } },
    { key: 'ge', type: 'diode', name: 'Germanium diode', ds: '1N34A, soft ~0.3 V', props: { model: '1N34A' } },
    { key: 'led', type: 'led', name: 'LED', ds: 'Clips ~1.7 V, open sound', props: { model: 'LED red' } },
    { key: 'npn', type: 'npn', name: 'NPN transistor', ds: '2N3904, 2N5088, BC109', props: { model: '2N3904' } },
    { key: 'pnp', type: 'pnp', name: 'PNP transistor', ds: '2N3906', props: { model: '2N3906' } },
    { key: 'gepnp', type: 'pnp', name: 'Germanium PNP', ds: 'AC128, NKT275 fuzz', props: { model: 'AC128' } },
    { key: 'jfet', type: 'jfet', name: 'N-channel JFET', ds: 'J201, 2N5457', props: { model: 'J201' } }
  ] },
  { cat: 'Op-amps & chips', items: Object.keys(CHIPDEF).map(function (k) { var C = CHIPDEF[k], pr = { name: C.label.charAt(0) + C.label.slice(1).toLowerCase() }; C.knobs.forEach(function (kn) { pr[kn[0]] = kn[2]; }); return { key: k, type: k, name: C.name, ds: C.ds, props: pr }; }).concat([
    { key: 'opamp', type: 'opamp', name: 'TL072', ds: 'Low-noise JFET, all-rounder', props: { model: 'TL072' } },
    { key: 'op4558', type: 'opamp', name: 'JRC4558', ds: 'Classic overdrive chip', props: { model: 'JRC4558' } },
    { key: 'opa2134', type: 'opamp', name: 'OPA2134', ds: 'Hi-fi upgrade, 8 MHz', props: { model: 'OPA2134' } },
    { key: 'opa1642', type: 'opamp', name: 'OPA1642', ds: 'Low-noise, near rail-to-rail', props: { model: 'OPA1642' } },
    { key: 'opa124', type: 'opamp', name: 'OPA124', ds: 'Precision FET (needs 10 V+)', props: { model: 'OPA124' } },
    { key: 'lm308', type: 'opamp', name: 'LM308', ds: 'Slow, gritty distortion', props: { model: 'LM308' } },
    { key: 'lm741', type: 'opamp', name: 'LM741', ds: 'Old general-purpose', props: { model: 'LM741' } },
    { key: 'gate', type: 'gate', name: 'Noise gate chip', ds: 'Mutes the signal below a threshold (hum & hiss)', props: { thr: 6, decay: 4, name: 'Gate' } },
    { key: 'predelay', type: 'predelay', name: 'Pre-delay chip', ds: 'Pure delay 0–250 ms, no repeats (before a reverb)', props: { time: 4, name: 'Pre-delay' } },
    { key: 'delay', type: 'delay', name: 'Delay chip', ds: 'Echo chip (modelled), like a PT2399 module', props: { time: 6, repeats: 4, mix: 5, name: 'Delay' } },
    { key: 'crusher', type: 'crusher', name: 'Bit crusher chip', ds: 'Lo-fi digital chip (modelled)', props: { bits: 6, rate: 5, mix: 10, name: 'Crusher' } },
    { key: 'revreverb', type: 'revreverb', name: 'Reverse reverb chip', ds: 'Backwards reverb chip (modelled)', props: { time: 5, decay: 6, mix: 6, name: 'Reverse' } },
    { key: 'lfo', type: 'lfo', name: 'LFO', ds: 'Slow 0–5 V triangle wave for modulation', props: { rate: 4, name: 'Rate' } },
    { key: 'envf', type: 'envf', name: 'Envelope follower', ds: 'Turns picking strength into 0–5 V (for touch wah)', props: { sens: 5, decay: 5, name: 'Envelope' } },
    { key: 'vcr', type: 'vcr', name: 'OTA / voltage-controlled resistor', ds: '2.2k–47k set by its control pin (0–5 V)', props: { rmin: '2.2k', rmax: '47k' } }
  ]) },
  { cat: 'Connections', items: [
    { key: 'injack', type: 'injack', name: 'Input jack', ds: 'Your guitar plugs in here', props: {} },
    { key: 'outjack', type: 'outjack', name: 'Output jack', ds: 'Goes to the amp (1 MΩ)', props: {} },
    { key: 'gnd', type: 'gnd', name: 'Ground', ds: '0 V', props: {} },
    { key: 'vcc', type: 'vcc', name: '+V supply', ds: 'Battery + (9 V)', props: {} },
    { key: 'switch', type: 'switch', name: 'Toggle switch', ds: 'On/off, e.g. clipping select', props: { on: true, name: 'Switch' } }
  ] }
];
var TYPE_NAME = { resistor: 'Resistor', cap: 'Film capacitor', ecap: 'Electrolytic capacitor', pot: 'Potentiometer', inductor: 'Inductor', diode: 'Diode', led: 'LED', npn: 'NPN transistor', pnp: 'PNP transistor', jfet: 'N-channel JFET', opamp: 'Op-amp', injack: 'Input jack', outjack: 'Output jack', gnd: 'Ground', vcc: '+V supply', switch: 'Toggle switch', delay: 'Delay chip', gate: 'Noise gate chip', predelay: 'Pre-delay chip', crusher: 'Bit crusher chip', revreverb: 'Reverse reverb chip', lfo: 'LFO (low-frequency oscillator)', envf: 'Envelope follower', vcr: 'OTA / voltage-controlled resistor' };
var REF_PREFIX = { resistor: 'R', cap: 'C', ecap: 'C', pot: 'VR', inductor: 'L', diode: 'D', led: 'D', npn: 'Q', pnp: 'Q', jfet: 'Q', opamp: 'U', injack: 'J', outjack: 'J', gnd: 'G', vcc: 'V', switch: 'SW', delay: 'DL', gate: 'NG', predelay: 'PD', crusher: 'IC', revreverb: 'IC', lfo: 'LFO', envf: 'ENV', vcr: 'OTA' };
var BBOX = { resistor: [-30, -14, 60, 28], cap: [-24, -18, 48, 36], ecap: [-24, -20, 48, 40], inductor: [-30, -12, 60, 22], diode: [-24, -14, 48, 28], led: [-24, -26, 48, 40],
  npn: [-30, -26, 56, 52], pnp: [-30, -26, 56, 52], jfet: [-30, -26, 56, 52], opamp: [-32, -36, 64, 72], pot: [-30, -14, 60, 46], switch: [-26, -20, 52, 30],
  delay: [-30, -20, 60, 40], gate: [-30, -20, 60, 40], predelay: [-30, -20, 60, 40], crusher: [-30, -20, 60, 40], revreverb: [-30, -20, 60, 40], lfo: [-26, -18, 52, 36], envf: [-30, -18, 60, 36], vcr: [-30, -14, 60, 40], injack: [-26, -16, 46, 32], outjack: [-20, -16, 46, 32], gnd: [-16, -12, 32, 28], vcc: [-16, -24, 32, 36] };
var VALUE_PRESETS = {
  resistor: ['100', '470', '1k', '2.2k', '4.7k', '10k', '22k', '33k', '47k', '100k', '220k', '470k', '1M', '2.2M'],
  cap: ['100p', '470p', '1n', '2.2n', '4.7n', '10n', '22n', '47n', '100n', '220n', '470n', '1u'],
  ecap: ['1u', '2.2u', '4.7u', '10u', '22u', '47u', '100u'],
  inductor: ['100m', '250m', '500m', '1'],
  pot: ['1k', '10k', '25k', '50k', '100k', '250k', '500k', '1M']
};
var UNIT = { resistor: 'Ω', cap: 'F', ecap: 'F', inductor: 'H', pot: 'Ω' };

var CHIP_KNOBS = {
  delay: [['time', 'Time', 6], ['repeats', 'Repeats', 4], ['mix', 'Mix', 5]],
  predelay: [['time', 'Time', 4]],
  gate: [['thr', 'Threshold', 6], ['decay', 'Decay', 4]],
  crusher: [['bits', 'Bits', 6], ['rate', 'Rate', 5], ['mix', 'Mix', 10]],
  revreverb: [['time', 'Length', 5], ['decay', 'Decay', 6], ['mix', 'Level', 7]],
  lfo: [['rate', 'Rate', 4]],
  envf: [['sens', 'Sensitivity', 5], ['decay', 'Decay', 5]]
};
Object.keys(CHIPDEF).forEach(function (k) {
  var C = CHIPDEF[k];
  TYPE_NAME[k] = C.name; REF_PREFIX[k] = C.ref; BBOX[k] = [-32, -20, 64, 40];
  CHIP_KNOBS[k] = C.knobs.map(function (kn) { return [kn[0], kn[1], kn[2]]; });
});
function chipKnob(type, prop) { var C = CHIPDEF[type]; if (!C) return null; for (var i = 0; i < C.knobs.length; i++) if (C.knobs[i][0] === prop) return C.knobs[i]; return null; }

function knobText(type, prop, v) {
  v = v == null ? 5 : +v;
  var ck = chipKnob(type, prop); if (ck) { var cr = ck[3](v); return cr ? cr.text : v.toFixed(1); }
  if (type === 'predelay' && prop === 'time') return Math.round(preMs(v)) + ' ms';
  if (type === 'gate' && prop === 'thr') return Math.round(gateThrDb(v)) + ' dB';
  if (type === 'gate' && prop === 'decay') return Math.round(gateRelMs(v)) + ' ms';
  if (type === 'delay' && prop === 'time') return Math.round(delayMs(v)) + ' ms';
  if (type === 'revreverb' && prop === 'time') return Math.round(revMs(v)) + ' ms';
  if (type === 'crusher' && prop === 'bits') return crushBits(v) + ' bit';
  if (type === 'crusher' && prop === 'rate') { var k = 44.1 / crushHold(v); return (k >= 10 ? k.toFixed(0) : k.toFixed(1)) + ' kHz'; }
  if (type === 'envf' && prop === 'decay') return Math.round(envRelMs(v)) + ' ms';
  if (type === 'lfo' && prop === 'rate') { var hz = lfoHz(v); return (hz < 1 ? hz.toFixed(2) : hz.toFixed(1)) + ' Hz'; }
  return v.toFixed(1);
}
// ---------- symbols ----------
function arrowPoly(pts, cls) { return '<path class="' + (cls || 'symfill') + '" d="M' + pts.map(function (p) { return p.join(' '); }).join('L') + 'Z"/>'; }
function symbol(p) {
  var pr = p.props || {};
  if (CHIPDEF[p.type]) return '<rect class="jackbody" x="-30" y="-18" width="60" height="36" rx="4"/><path class="sym" d="M-40 0H-30M30 0H40"/><text class="chiplbl" x="0" y="4" text-anchor="middle">' + CHIPDEF[p.type].ref + '</text>';
  switch (p.type) {
    case 'resistor': return '<path class="sym" d="M-40 0H-24L-20 -8L-12 8L-4 -8L4 8L12 -8L20 8L24 0H40"/>';
    case 'cap': return '<path class="sym" d="M-40 0H-5M5 0H40M-5 -14V14M5 -14V14"/>';
    case 'ecap': return '<path class="sym" d="M-40 0H-5M-5 -14V14M8 0H40M13 -14Q5 0 13 14"/><path class="sym" style="stroke-width:1.5" d="M-18 -16h8M-14 -20v8"/>';
    case 'inductor': return '<path class="sym" d="M-40 0H-24a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0H40"/>';
    case 'diode': return '<path class="sym" d="M-40 0H-10M10 0H40M10 -10V10"/>' + arrowPoly([[-10, -10], [10, 0], [-10, 10]]);
    case 'led': return '<path class="sym" d="M-40 0H-10M10 0H40M10 -10V10"/>' + arrowPoly([[-10, -10], [10, 0], [-10, 10]], 'ledfill') +
      '<path class="sym" style="stroke-width:1.4" d="M0 -13l7 -8M12 -11l7 -8"/>' + arrowPoly([[7, -21], [2, -19], [5, -16]]) + arrowPoly([[19, -19], [14, -17], [17, -14]]);
    case 'npn': case 'pnp': {
      var s = '<circle class="sym" cx="4" cy="0" r="22" style="stroke-width:1.4;opacity:.7"/><path class="sym" d="M-40 0H-6M-6 -13V13M-6 -6L20 -20V-40M-6 6L20 20V40"/>';
      if (p.type === 'npn') s += arrowPoly([[15, 17.3], [6.8, 15.6], [10.6, 8.6]]);
      else s += arrowPoly([[0.5, 9.4], [9.5, 11], [5.6, 17.9]]);
      return s;
    }
    case 'jfet': return '<circle class="sym" cx="4" cy="0" r="22" style="stroke-width:1.4;opacity:.7"/><path class="sym" d="M-40 0H0M0 -16V16M0 -10H20V-40M0 10H20V40"/>' + arrowPoly([[-2, 0], [-11, -4.5], [-11, 4.5]]);
    case 'opamp': return '<path class="sym" d="M-30 -34L30 0L-30 34ZM-40 -20H-30M-40 20H-30M30 0H40"/>';
    case 'pot': return '<path class="sym" d="M-40 0H-24L-20 -8L-12 8L-4 -8L4 8L12 -8L20 8L24 0H40M0 40V16"/>' + arrowPoly([[0, 10], [-5, 19], [5, 19]]);
    case 'switch': return '<path class="sym" d="M-40 0H-16M16 0H40"/><circle class="symfill" cx="-16" cy="0" r="3"/><circle class="symfill" cx="16" cy="0" r="3"/>' +
      (pr.on ? '<path class="sym" d="M-16 0L15 -4"/>' : '<path class="sym" d="M-16 0L12 -17"/>');
    case 'injack': return '<rect class="jackbody" x="-22" y="-12" width="24" height="24" rx="4"/><path class="sym" d="M2 0H40"/>';
    case 'outjack': return '<rect class="jackbody" x="-2" y="-12" width="24" height="24" rx="4"/><path class="sym" d="M-40 0H-2"/>';
    case 'gnd': return '<path class="sym" d="M0 -20V0M-14 0H14M-9 6H9M-4 12H4"/>';
    case 'crusher': return '<rect class="jackbody" x="-28" y="-18" width="56" height="36" rx="4"/><path class="sym" d="M-40 0H-28M28 0H40"/><path class="sym" style="stroke-width:1.5" d="M-18 8v-4h6v-6h6v-6h6v6h6v6h6v4"/>';
    case 'revreverb': return '<rect class="jackbody" x="-28" y="-18" width="56" height="36" rx="4"/><path class="sym" d="M-40 0H-28M28 0H40"/><path class="sym" style="stroke-width:1.5" d="M18 8v-4M12 8v-7M6 8v-10M0 8v-13M-6 8v-16M-12 8v-10"/>';
    case 'lfo': return '<circle class="jackbody" cx="0" cy="0" r="17"/><path class="sym" d="M17 0H40"/><path class="sym" style="stroke-width:1.5" d="M-11 4L-5.5 -6L0 4L5.5 -6L11 4"/>';
    case 'envf': return '<rect class="body" x="-24" y="-16" width="48" height="32" rx="4"/><path class="sym" d="M-40 0H-24M24 0H40"/><path class="sym" style="stroke-width:1.5" d="M-15 8L-10 -8L-6 2L-2 -3L3 8L14 8"/>';
    case 'vcr': return '<path class="sym" d="M-40 0H-24L-20 -8L-12 8L-4 -8L4 8L12 -8L20 8L24 0H40M0 40V14"/>' + arrowPoly([[-14, 12], [14, -12], [10, -4]]) + '<path class="sym" style="stroke-width:1.4" d="M-14 12L12 -10"/>';
    case 'gate': return '<rect class="jackbody" x="-28" y="-18" width="56" height="36" rx="4"/><path class="sym" d="M-40 0H-28M28 0H40"/><path class="sym" style="stroke-width:1.5" d="M-18 6H-8V-6H8V6H18"/>';
    case 'predelay': return '<rect class="jackbody" x="-28" y="-18" width="56" height="36" rx="4"/><path class="sym" d="M-40 0H-28M28 0H40"/><path class="sym" style="stroke-width:1.5" d="M-18 6h12v-10h24"/>';
    case 'delay': return '<rect class="jackbody" x="-28" y="-18" width="56" height="36" rx="4"/><path class="sym" d="M-40 0H-28M28 0H40"/><path class="sym" style="stroke-width:1.5" d="M-18 6h6v-10h6v10h6v-10h6v10h6"/>';
    case 'vcc': return '<path class="sym" d="M0 20V0M-12 0H12"/>';
  }
  return '';
}
function binIcon(type, props) {
  var p = { type: type, props: props, x: 0, y: 0, rot: 0 };
  return '<svg viewBox="-48 -44 96 92" xmlns="' + SVGNS + '">' + symbol(p) + '</svg>';
}

// ---------- state ----------
var circuit = { parts: [], wires: [] };
var nextId = 1;
var sel = null; // {kind:'part'|'wire', id}
var probe = null; // pin key
var view = { tx: 40, ty: 20, s: 1 };
var undoStack = [], redoStack = [];
var supply = 9;
var showBias = false;
var sim = { result: null, nl: null, busy: false, sig: '', dirty: true };
var input = { mode: 'note', note: 45, chord: 'E major', riff: 'Chug · palm-muted E5 (110 bpm)', player: '', level: 0.2, pickup: 'bridge-hb', pick: 'med' };
var inputSig = null, inputKey = '';

function snapshot() { return JSON.stringify({ c: circuit, n: nextId }); }
function pushUndo() { undoStack.push(snapshot()); if (undoStack.length > 80) undoStack.shift(); redoStack.length = 0; updateUndoBtns(); }
function restore(s) { var o = JSON.parse(s); circuit = o.c; nextId = o.n; if (sel && !findSel()) sel = null; }
function undo() { if (!undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); changed(); updateUndoBtns(); }
function redo() { if (!redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); changed(); updateUndoBtns(); }
function updateUndoBtns() { $('undoBtn').disabled = !undoStack.length; $('redoBtn').disabled = !redoStack.length; }
function findSel() { if (!sel) return null; if (sel.kind === 'block') return blockById(sel.id); return sel.kind === 'part' ? partById(sel.id) : wireById(sel.id); }
function partById(id) { if (id === 'amp') return ampPart(); for (var i = 0; i < circuit.parts.length; i++) if (circuit.parts[i].id === id) return circuit.parts[i]; return null; }
function wireById(id) { for (var i = 0; i < circuit.wires.length; i++) if (circuit.wires[i].id === id) return circuit.wires[i]; return null; }
function pinPos(key) { var s = key.split(':'), p = partById(s[0]); if (!p) return null; return pinPositions(p)[+s[1]]; }
function pinLabel(key) { var s = key.split(':'), p = partById(s[0]); if (!p) return key; return p.ref + ' ' + PINNAMES[p.type][+s[1]]; }

function nextRef(type) {
  var pre = REF_PREFIX[type], mx = 0;
  circuit.parts.forEach(function (p) { if (REF_PREFIX[p.type] === pre && p.ref.indexOf(pre) === 0) { var n = parseInt(p.ref.slice(pre.length), 10); if (n > mx) mx = n; } });
  return pre + (mx + 1);
}
function addPart(item, x, y) {
  pushUndo();
  var p = { id: 'p' + (nextId++), type: item.type, ref: nextRef(item.type), x: x, y: y, rot: 0, flip: false, props: JSON.parse(JSON.stringify(item.props)) };
  p.def = ctlPick(p.props);
  if (p.type === 'pot') p.props.name = 'Knob ' + p.ref.slice(2);
  if (p.type === 'switch') p.props.name = 'Switch ' + p.ref.slice(2);
  circuit.parts.push(p);
  sel = { kind: 'part', id: p.id };
  changed();
}
function deleteSel() {
  if (!sel) return;
  pushUndo();
  if (sel.kind === 'block') { var bk = blockById(sel.id); if (bk) deleteBlock(bk); }
  else if (sel.kind === 'part') {
    var id = sel.id;
    var gone = partById(id), moved = repairPorts(id);
    // links before the delete, for the "reconnect" hint if the whole block empties
    var bk0 = gone && gone.blk ? blockById(gone.blk) : null;
    var ups = bk0 ? circuit.wires.filter(function (w) { return w.link && w.lt === bk0.id; }).map(function (w) { return blockById(w.lf); }) : [];
    var downs = bk0 ? circuit.wires.filter(function (w) { return w.link && w.lf === bk0.id; }).map(function (w) { return blockById(w.lt); }) : [];
    circuit.parts = circuit.parts.filter(function (p) { return p.id !== id; });
    circuit.wires = circuit.wires.filter(function (w) { return w.a.split(':')[0] !== id && w.b.split(':')[0] !== id; });
    // a block left with only ground/supply symbols has nothing in it any more: remove it
    if (bk0 && bk0.type !== 'loose' && !blkParts(bk0).some(function (p) { return p.type !== 'gnd' && p.type !== 'vcc'; })) {
      deleteBlock(bk0);
      moved = [blkDef(bk0).name + ' block removed (nothing left in it).' + (ups.length && downs.length ? ' Connect ' + ups.map(function (b) { return blkDef(b).name; }).join(', ') + ' to ' + downs.map(function (b) { return blkDef(b).name; }).join(', ') + ' to close the gap.' : '')];
    }
    if (probe && probe.split(':')[0] === id) probe = null;
  } else {
    var wid = sel.id;
    circuit.wires = circuit.wires.filter(function (w) { return w.id !== wid; });
  }
  sel = null; changed();
  if (moved && moved.length) toast(moved.join('<br>'));
}
// A block's input/output sits on one of its parts. If that part is deleted in the schematic, move the
// port to the part it was connected to inside the block, and keep the block-to-block connection attached.
function toast(html) {
  var t = $('toast'); t.innerHTML = html; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 6000);
}
function repairPorts(pid) {
  var notes = [], nl = null;
  (circuit.blocks || []).forEach(function (b) {
    Object.keys(b.ports || {}).forEach(function (port) {
      var key = b.ports[port]; if (!key || key.split(':')[0] !== pid) return;
      if (!nl) nl = buildNetlist(circuit, supply);
      var fixedNets = {}; nl.job.fixed.forEach(function (f) { fixedNets[f.net] = 1; });
      var p = partById(pid), npins = PINDEF[p.type].length, cand = null;
      // nets of the deleted part's other pins (the inside of the block), nearest first
      for (var k = 0; k < npins && !cand; k++) {
        var pk = pid + ':' + k; if (pk === key) continue;
        var net = nl.pinNet[pk]; if (net == null || net === 0 || fixedNets[net]) continue;   // never ground or a supply
        circuit.parts.forEach(function (q) {
          if (cand || q.id === pid || q.blk !== b.id || q.type === 'gnd' || q.type === 'vcc') return;
          for (var j = 0; j < PINDEF[q.type].length; j++) if (nl.pinNet[q.id + ':' + j] === net) { cand = q.id + ':' + j; return; }
        });
      }
      var bn = blkDef(b).name;
      if (cand) {
        b.ports[port] = cand;
        circuit.wires.forEach(function (w) {
          if (!w.link) return;
          if (w.lt === b.id && w.lp === port) w.b = cand;
          if (w.lf === b.id && port === 'out') w.a = cand;
        });
        notes.push(bn + '’s ' + (port === 'out' ? 'output' : 'input') + ' moved to ' + pinLabel(cand));
      } else {
        delete b.ports[port];
        notes.push(bn + ' has no ' + (port === 'out' ? 'output' : 'input') + ' now; wire one in the schematic');
      }
    });
  });
  return notes;
}
function rotateSel() { var p = sel && sel.kind === 'part' && partById(sel.id); if (!p) return; pushUndo(); p.rot = ((p.rot || 0) + 1) % 4; changed(); }
function flipSel() { var p = sel && sel.kind === 'part' && partById(sel.id); if (!p) return; pushUndo(); p.flip = !p.flip; changed(); }

function loadCircuit(c, fit) {
  circuit = c; var mx = 0;
  c.parts.forEach(function (p) { var n = parseInt(p.id.slice(1), 10); if (n > mx) mx = n; });
  c.wires.forEach(function (w) { var n = parseInt(w.id.slice(1), 10); if (n > mx) mx = n; });
  (c.blocks || []).forEach(function (b) { var n = parseInt(b.id.slice(1), 10); if (n > mx) mx = n; });
  nextId = mx + 1; sel = null; probe = null; ampOf(c); if (typeof syncAmpSel === 'function') syncAmpSel();
  if (mode === 'blocks') syncBlocks();
  changed(); if (fit) fitView();
}

/*BLOCKSUI*/
// ---------- rendering ----------
var pinConn = {}; // key -> count of connections
function computeConnections() {
  pinConn = {};
  var pos = {};
  circuit.parts.forEach(function (p) {
    pinPositions(p).forEach(function (q, i) {
      var k = p.id + ':' + i; pinConn[k] = 0;
      var pk = q[0] + ',' + q[1]; (pos[pk] = pos[pk] || []).push(k);
    });
  });
  Object.keys(pos).forEach(function (pk) { var arr = pos[pk]; if (arr.length > 1) arr.forEach(function (k) { pinConn[k] += arr.length - 1; }); });
  circuit.wires.forEach(function (w) { if (w.a in pinConn) pinConn[w.a]++; if (w.b in pinConn) pinConn[w.b]++; });
  return pos;
}
function wirePoints(w) {
  var a = pinPos(w.a), b = pinPos(w.b); if (!a || !b) return null;
  if (w.m == null) { var c = w.v ? [a[0], b[1]] : [b[0], a[1]]; return [a, c, b]; }
  // moved wire: the free middle segment sits at x = m (horizontal-first) or y = m (vertical-first)
  var pts = w.v ? [a, [a[0], w.m], [b[0], w.m], b] : [a, [w.m, a[1]], [w.m, b[1]], b];
  return pts.filter(function (p, i) { return !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]; });
}
var hlNet = -1, lastWireClick = { id: null, t: 0 };
function netOfPin(key) { return sim.nl && sim.nl.pinNet ? sim.nl.pinNet[key] : undefined; }
function render() {
  if (mode === 'blocks') {
    ['wiresG', 'partsG', 'dotsG', 'pinsG', 'labelsG'].forEach(function (id) { $(id).innerHTML = ''; });
    renderBlocks();
    $('world').setAttribute('transform', 'translate(' + view.tx + ' ' + view.ty + ') scale(' + view.s + ')'); placeSelBar();
    return;
  }
  $('blocksG').innerHTML = '';
  var posMap = computeConnections();
  var nl = sim.nl;
  var probeNet = probe != null && nl ? nl.pinNet[probe] : -2;
  // wires
  var ws = '';
  circuit.wires.forEach(function (w) {
    var pts = wirePoints(w); if (!pts) return;
    var d = 'M' + pts.map(function (p) { return p.join(' '); }).join('L');
    var net = nl ? nl.pinNet[w.a] : -1;
    var cls = 'wire' + (sel && sel.kind === 'wire' && sel.id === w.id ? ' sel' : '') + (net === hlNet && hlNet >= 0 ? ' hl' : '') + (net === probeNet ? ' probe' : '');
    ws += '<path class="' + cls + '" d="' + d + '"/><path class="wirehit" data-wire="' + w.id + '" d="' + d + '"/>';
  });
  $('wiresG').innerHTML = ws;
  // parts
  var ps = '', ls = '';
  circuit.parts.forEach(function (p) {
    var bb = BBOX[p.type];
    var tr = 'translate(' + p.x + ' ' + p.y + ') rotate(' + ((p.rot || 0) * 90) + ') scale(1 ' + (p.flip ? -1 : 1) + ')';
    var isSel = sel && sel.kind === 'part' && sel.id === p.id;
    ps += '<g class="part' + (isSel ? ' sel' : '') + '" transform="' + tr + '">' + symbol(p) +
      '<rect class="hit" data-part="' + p.id + '" x="' + bb[0] + '" y="' + bb[1] + '" width="' + bb[2] + '" height="' + bb[3] + '" rx="4"/></g>';
    ls += partLabels(p);
  });
  $('partsG').innerHTML = ps;
  // pins & dots
  var pn = '', dots = '';
  circuit.parts.forEach(function (p) {
    pinPositions(p).forEach(function (q, i) {
      var k = p.id + ':' + i, c = pinConn[k];
      var net = nl ? nl.pinNet[k] : -1;
      if (c >= 2 || (c >= 1 && posMap[q[0] + ',' + q[1]].length > 1)) dots += '<circle class="dot' + (net === hlNet && hlNet >= 0 ? ' hl' : '') + '" cx="' + q[0] + '" cy="' + q[1] + '" r="3.6"/>';
      pn += '<circle class="pin' + (c === 0 && p.type !== 'gnd' && p.type !== 'vcc' ? ' open' : '') + (wiring && wiring.from === k ? ' hot' : '') + '" data-pin="' + k + '" cx="' + q[0] + '" cy="' + q[1] + '" r="' + (c ? 3 : 4) + '"/>';
    });
  });
  $('dotsG').innerHTML = dots;
  $('pinsG').innerHTML = pn;
  // bias labels
  if (showBias && sim.result) {
    var done = {}, rn = sim.result;
    circuit.parts.forEach(function (p) {
      pinPositions(p).forEach(function (q, i) {
        var k = p.id + ':' + i, net = rn.pinNet[k];
        if (net == null || net === 0 || done[net] || p.type === 'vcc') return;
        if (rn.fixedNets[net]) return;
        done[net] = 1;
        ls += '<text class="biaslbl" x="' + (q[0] + 5) + '" y="' + (q[1] - 6) + '">' + sim.result.dcV[net].toFixed(2) + 'V</text>';
      });
    });
  }
  $('labelsG').innerHTML = ls;
  $('world').setAttribute('transform', 'translate(' + view.tx + ' ' + view.ty + ') scale(' + view.s + ')'); placeSelBar();
}
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function partLabels(p) {
  var pr = p.props || {}, out = '';
  function txt(lx, ly, s, cls, anchorOverride) {
    var w = xform(p, lx, ly);
    var anchor = anchorOverride || 'middle';
    out += '<text class="lbl ' + (cls || '') + '" x="' + w[0] + '" y="' + w[1] + '" text-anchor="' + anchor + '" dominant-baseline="middle">' + esc(s) + '</text>';
  }
  function side(lx, ly, main, sub, cls) {
    // place text beside the part, outside its body
    var w = xform(p, lx, ly), c = [p.x, p.y];
    var dx = w[0] - c[0], dy = w[1] - c[1];
    var anchor = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'start' : 'end') : 'middle';
    var y1 = w[1], y2 = w[1] + 12;
    if (anchor === 'middle' && dy < 0) { y1 = w[1] - 6; y2 = w[1] + 6; if (!sub) y1 = w[1]; }
    if (anchor !== 'middle') { y1 = w[1] - (sub ? 6 : 0); y2 = w[1] + 7; }
    out += '<text class="lbl ' + (cls || '') + '" x="' + w[0] + '" y="' + y1 + '" text-anchor="' + anchor + '" dominant-baseline="middle">' + esc(main) + '</text>';
    if (sub) out += '<text class="lbl ref" x="' + w[0] + '" y="' + y2 + '" text-anchor="' + anchor + '" dominant-baseline="middle">' + esc(sub) + '</text>';
  }
  switch (p.type) {
    case 'resistor': case 'cap': case 'ecap': case 'inductor':
      side(0, p.type === 'ecap' || p.type === 'cap' ? -30 : -22, fmtValue(parseValue(pr.value), '') || pr.value, p.ref); break;
    case 'diode': case 'led': side(0, -22, pr.model, p.ref); break;
    case 'npn': case 'pnp': case 'jfet': side(30, 0, pr.model, p.ref + (pr.hfe ? ' β' + pr.hfe : '')); break;
    case 'opamp':
      txt(-22, -20, '+', 'mark'); txt(-22, 20, '−', 'mark');
      side(0, p.flip ? -44 : 44, pr.model, p.ref); break;
    case 'pot': side(0, -22, (pr.name || p.ref) + ' ' + (+(pr.pos == null ? 5 : pr.pos)).toFixed(1), fmtValue(parseValue(pr.value), '') + (pr.taper || 'B'), 'knob'); break;
    case 'switch': side(0, -26, pr.name || p.ref, pr.on ? 'ON' : 'OFF', 'knob'); break;
    case 'injack': txt(-10, 1, 'IN', 'big'); txt(-10, -22, 'guitar', 'ref'); break;
    case 'outjack': txt(10, 1, 'OUT', 'big'); txt(10, -22, 'to amp', 'ref'); break;
    case 'vcc': txt(0, -10, '+' + supply + 'V', 'big'); break;
    case 'chorus': case 'ringmod': case 'comp': case 'geq': case 'pitch': case 'tape': {
      var CD = CHIPDEF[p.type]; side(0, -32, CD.label + ' ' + CD.knobs.slice(0, 2).map(function (kn) { return knobText(p.type, kn[0], pr[kn[0]] == null ? kn[2] : pr[kn[0]]); }).join(' · '), p.ref, 'knob'); break;
    }
    case 'gate': side(0, -32, 'GATE ' + knobText('gate', 'thr', pr.thr) + ' · ' + knobText('gate', 'decay', pr.decay), p.ref, 'knob'); break;
    case 'predelay': side(0, -32, 'PRE-DELAY ' + Math.round(preMs(pr.time == null ? 4 : pr.time)) + 'ms', p.ref, 'knob'); break;
    case 'delay': side(0, -32, 'DELAY ' + Math.round(delayMs(pr.time == null ? 5 : pr.time)) + 'ms', p.ref + ' · rep ' + (+(pr.repeats || 0)).toFixed(1) + ' · mix ' + (+(pr.mix || 0)).toFixed(1), 'knob'); break;
    case 'crusher': side(0, -32, 'CRUSH ' + knobText('crusher', 'bits', pr.bits) + ' ' + knobText('crusher', 'rate', pr.rate), p.ref + ' · mix ' + (+(pr.mix == null ? 10 : pr.mix)).toFixed(1), 'knob'); break;
    case 'revreverb': side(0, -32, 'REVERSE ' + knobText('revreverb', 'time', pr.time), p.ref + ' · decay ' + (+(pr.decay == null ? 6 : pr.decay)).toFixed(1) + ' · level ' + (+(pr.mix == null ? 7 : pr.mix)).toFixed(1), 'knob'); break;
    case 'lfo': side(0, -30, 'LFO ' + knobText('lfo', 'rate', pr.rate), p.ref, 'knob'); break;
    case 'envf': side(0, -30, 'ENV sens ' + knobText('envf', 'sens', pr.sens) + ' · ' + knobText('envf', 'decay', pr.decay), p.ref, 'knob'); break;
    case 'vcr': side(0, -22, (pr.rmin || '2.2k') + '–' + (pr.rmax || '47k'), p.ref + ' OTA'); break;
  }
  return out;
}

// ---------- parts bin ----------
function buildBin() {
  if (mode === 'blocks') { buildBlockBin(); return; }
  var html = '';
  BIN.forEach(function (c) {
    html += '<div class="bgrp"><h4>' + c.cat + '</h4><div class="items">';
    c.items.forEach(function (it) {
      html += '<div class="bitem" data-key="' + it.key + '" title="' + it.name + ' — ' + it.ds + '. Drag onto the board, or click to add.">' + binIcon(it.type, it.props) +
        '<div class="nm">' + it.name + '</div></div>';
    });
    html += '</div></div>';
  });
  $('bin').innerHTML = html;
}
function binItem(key) { for (var i = 0; i < BIN.length; i++) for (var j = 0; j < BIN[i].items.length; j++) if (BIN[i].items[j].key === key) return BIN[i].items[j]; }

// ---------- coordinates ----------
var svg = $('board');
function toWorld(cx, cy) { var r = svg.getBoundingClientRect(); return [(cx - r.left - view.tx) / view.s, (cy - r.top - view.ty) / view.s]; }
function snap(v) { return Math.round(v / GRID) * GRID; }
function fitView() {
  if (mode === 'blocks') { fitBlocks(); return; }
  if (!circuit.parts.length) { view = { tx: 40, ty: 20, s: 1 }; render(); return; }
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  circuit.parts.forEach(function (p) {
    var bb = BBOX[p.type], corners = [[bb[0], bb[1]], [bb[0] + bb[2], bb[1]], [bb[0], bb[1] + bb[3]], [bb[0] + bb[2], bb[1] + bb[3]]].map(function (c) { return xform(p, c[0], c[1]); });
    pinPositions(p).concat(corners).forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
  });
  x0 -= 46; y0 -= 40; x1 += 46; y1 += 22;
  var r = svg.getBoundingClientRect();
  var s = Math.min(r.width / (x1 - x0), r.height / (y1 - y0), 2.4);
  s = Math.max(0.3, s);
  view.s = s; view.tx = (r.width - (x1 - x0) * s) / 2 - x0 * s; view.ty = (r.height - (y1 - y0) * s) / 2 - y0 * s;
  render();
}
function zoomAt(f, cx, cy) {
  var r = svg.getBoundingClientRect();
  if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
  var w = toWorld(cx, cy);
  view.s = Math.max(0.25, Math.min(4, view.s * f));
  view.tx = cx - r.left - w[0] * view.s; view.ty = cy - r.top - w[1] * view.s;
  render();
}

// ---------- board interaction ----------
var drag = null;   // {kind:'part', id, ox, oy, moved, undoPushed} | {kind:'pan', sx, sy, tx, ty}
var wiring = null; // {from:key, sticky:bool, moved:bool}
function pinNear(wx, wy, exclude) {
  var best = null, bd = 12 / view.s;
  circuit.parts.forEach(function (p) {
    pinPositions(p).forEach(function (q, i) {
      var k = p.id + ':' + i; if (k === exclude) return;
      var d = Math.hypot(q[0] - wx, q[1] - wy); if (d < bd) { bd = d; best = k; }
    });
  });
  return best;
}
function drawRubber(wx, wy) {
  if (!wiring) { $('tempG').innerHTML = ''; return; }
  var a = pinPos(wiring.from); if (!a) return;
  var tgt = pinNear(wx, wy, wiring.from), b = tgt ? pinPos(tgt) : [wx, wy];
  $('tempG').innerHTML = '<path class="rubber" d="M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1] + '"/>' +
    (tgt ? '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="7" fill="none" stroke="var(--hl)" stroke-width="2"/>' : '');
}
function finishWire(toKey) {
  var from = wiring.from; wiring = null; $('tempG').innerHTML = '';
  if (!toKey || toKey === from) { render(); return; }
  var dup = circuit.wires.some(function (w) { return (w.a === from && w.b === toKey) || (w.a === toKey && w.b === from); });
  if (dup) { render(); return; }
  pushUndo();
  var w = { id: 'w' + (nextId++), a: from, b: toKey, v: false };
  circuit.wires.push(w);
  sel = { kind: 'wire', id: w.id };
  changed();
}
svg.addEventListener('pointerdown', function (ev) {
  if (ev.button === 2) return;
  if (mode === 'blocks') { hideTip(); blkDown(ev); return; }
  var t = ev.target, w = toWorld(ev.clientX, ev.clientY);
  hideTip();
  if (wiring && wiring.sticky) {
    var k = t.dataset && t.dataset.pin ? t.dataset.pin : pinNear(w[0], w[1], wiring.from);
    finishWire(k); return;
  }
  if (t.dataset.pin) {
    wiring = { from: t.dataset.pin, sticky: false, moved: false, sx: ev.clientX, sy: ev.clientY };
    svg.setPointerCapture(ev.pointerId); drawRubber(w[0], w[1]); render(); return;
  }
  if (t.dataset.part) {
    var p = partById(t.dataset.part);
    sel = { kind: 'part', id: p.id };
    drag = { kind: 'part', id: p.id, ox: w[0] - p.x, oy: w[1] - p.y, moved: false, undo: snapshot() };
    svg.setPointerCapture(ev.pointerId); render(); renderSide(); return;
  }
  if (t.dataset.wire) {
    sel = { kind: 'wire', id: t.dataset.wire };
    var wr = wireById(t.dataset.wire); probe = wr.a; var wnow = Date.now();
    if (lastWireClick.id === wr.id && wnow - lastWireClick.t < 450) {   // double-click: reset a moved wire, or flip its corner
      lastWireClick.id = null; pushUndo();
      if (wr.m != null) { delete wr.m; toast('Wire path reset.'); } else wr.v = !wr.v;
      persist(); render(); return;
    }
    lastWireClick = { id: wr.id, t: wnow };
    // grab the segment under the pointer: dragging slides it sideways and the corners follow
    var pts = wirePoints(wr), best = null, bd = 1e9;
    for (var si = 0; si + 1 < pts.length; si++) {
      var A = pts[si], B = pts[si + 1], horiz = A[1] === B[1] && A[0] !== B[0];
      var dd = horiz ? Math.abs(w[1] - A[1]) + Math.max(0, Math.min(A[0], B[0]) - w[0], w[0] - Math.max(A[0], B[0]))
                     : Math.abs(w[0] - A[0]) + Math.max(0, Math.min(A[1], B[1]) - w[1], w[1] - Math.max(A[1], B[1]));
      if (dd < bd) { bd = dd; best = horiz; }
    }
    drag = { kind: 'wire', id: wr.id, horiz: !!best, sx: ev.clientX, sy: ev.clientY, moved: false, undo: snapshot() };
    svg.setPointerCapture(ev.pointerId);
    render(); renderSide(); drawScope(); return;
  }
  // background → pan / deselect
  drag = { kind: 'pan', sx: ev.clientX, sy: ev.clientY, tx: view.tx, ty: view.ty, moved: false };
  svg.classList.add('panning'); svg.setPointerCapture(ev.pointerId);
});
svg.addEventListener('pointermove', function (ev) {
  if (mode === 'blocks') { blkMove(ev); return; }
  var w = toWorld(ev.clientX, ev.clientY);
  if (wiring) {
    if (Math.hypot(ev.clientX - (wiring.sx || 0), ev.clientY - (wiring.sy || 0)) > 4) wiring.moved = true;
    drawRubber(w[0], w[1]); return;
  }
  if (drag && drag.kind === 'part') {
    var p = partById(drag.id), nx = snap(w[0] - drag.ox), ny = snap(w[1] - drag.oy);
    if (nx !== p.x || ny !== p.y) {
      if (!drag.moved) { undoStack.push(drag.undo); redoStack.length = 0; updateUndoBtns(); drag.moved = true; }
      p.x = nx; p.y = ny; render();
    }
    var overBin = ev.clientY > $('bin').getBoundingClientRect().top && $('bin').offsetParent !== null;
    $('bin').classList.toggle('trash', overBin && drag.moved); drag.overBin = overBin;
    return;
  }
  if (drag && drag.kind === 'wire') {
    if (!drag.moved && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) < 5) return;
    var wr = wireById(drag.id); if (!wr) return;
    var nv = drag.horiz, nm = snap(drag.horiz ? w[1] : w[0]);
    if (wr.v !== nv || wr.m !== nm) {
      if (!drag.moved) { undoStack.push(drag.undo); redoStack.length = 0; updateUndoBtns(); }
      wr.v = nv; wr.m = nm; render();
    }
    drag.moved = true; return;
  }
  if (drag && drag.kind === 'pan') {
    view.tx = drag.tx + ev.clientX - drag.sx; view.ty = drag.ty + ev.clientY - drag.sy;
    if (Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) > 3) drag.moved = true;
    $('world').setAttribute('transform', 'translate(' + view.tx + ' ' + view.ty + ') scale(' + view.s + ')'); placeSelBar();
    return;
  }
  hoverTip(ev);
});
svg.addEventListener('pointerup', function (ev) {
  if (mode === 'blocks') { blkUp(ev); return; }
  var w = toWorld(ev.clientX, ev.clientY);
  if (wiring && !wiring.sticky) {
    if (!wiring.moved) { wiring.sticky = true; render(); setHint('Now click the pin to connect to (Esc to cancel).'); return; }
    finishWire(pinNear(w[0], w[1], wiring.from)); setHint(); return;
  }
  if (drag) {
    $('bin').classList.remove('trash');
    if (drag.kind === 'part' && drag.moved && drag.overBin) { undo(); sel = { kind: 'part', id: drag.id }; drag = null; deleteSel(); return; }
    if (drag.kind === 'part' && drag.moved) changed();
    if (drag.kind === 'wire' && drag.moved) persist();
    if (drag.kind === 'pan') { svg.classList.remove('panning'); if (!drag.moved) { sel = null; render(); renderSide(); } }
    drag = null;
  }
});
// double-click detection that survives the re-render between clicks: second click on the same part edits its value
var lastPartClick = { id: null, t: 0 }, pendingEdit = null;
svg.addEventListener('pointerdown', function (ev) {
  if (mode === 'blocks') return;
  var t = ev.target, id = t.dataset && t.dataset.part, now = Date.now();
  if (id && lastPartClick.id === id && now - lastPartClick.t < 400) { pendingEdit = id; lastPartClick.id = null; }
  else { lastPartClick.id = id || null; lastPartClick.t = now; pendingEdit = null; }
}, true);
window.addEventListener('pointerup', function () {
  var id = pendingEdit; pendingEdit = null; if (!id || (drag && drag.moved)) return;
  var p = partById(id); if (!p || p.type === 'switch') return;
  setTimeout(function () { sel = { kind: 'part', id: id }; render(); var f = $('selBar').querySelector('[data-sbf=value]') || $('selBar').querySelector('[data-sbf]'); if (f) { f.focus(); if (f.select) f.select(); } }, 0);
});
svg.addEventListener('dblclick', function (ev) {
  if (mode === 'blocks') { blkDbl(ev); return; }
  var t = ev.target;
  if (t.dataset.part) {
    var p = partById(t.dataset.part);
    if (p.type === 'switch') { pushUndo(); p.props.on = !p.props.on; changed(); }
    else { sel = { kind: 'part', id: p.id }; render(); var f = $('selBar').querySelector('[data-sbf=value]') || $('selBar').querySelector('[data-sbf]'); if (f) { f.focus(); if (f.select) f.select(); } }
  }
});
svg.addEventListener('wheel', function (ev) { ev.preventDefault(); zoomAt(ev.deltaY < 0 ? 1.12 : 1 / 1.12, ev.clientX, ev.clientY); }, { passive: false });
svg.addEventListener('pointerleave', function () { hideTip(); });
svg.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

var defaultHint = $('hint').innerHTML;
var hintTimer = 0;
var blocksHint = '<b>Connect:</b> drag from a block’s orange output dot onto another block (or click the dot, then click the block). Drop a new block onto a wire to insert it. <b>Disconnect:</b> drag a wire off its blue input, or hover the wire and click ✕. <b>Delete a block:</b> hover it and click ✕, drag it onto the parts box, or press Delete. <b>Move a wire:</b> drag it (double-click to reset). <b>B</b> or the red light: passthrough.';
function setHint(s) { var h = $('hint'); h.innerHTML = s || (mode === 'blocks' ? blocksHint : defaultHint); h.style.opacity = 1; clearTimeout(hintTimer); if (!s) hintTimer = setTimeout(function () { h.style.opacity = 0; }, mode === 'blocks' ? 30000 : 14000); }
setHint();

// tooltip
function hoverTip(ev) {
  var t = ev.target, key = null, txt = '';
  if (t.dataset && t.dataset.pin) key = t.dataset.pin;
  else if (t.dataset && t.dataset.wire) key = wireById(t.dataset.wire).a;
  var net = key && sim.nl ? sim.nl.pinNet[key] : -1;
  if (net !== hlNet) { hlNet = net == null ? -1 : net; render(); }
  if (!key) { hideTip(); return; }
  if (t.dataset.pin) txt = '<b>' + esc(pinLabel(key)) + '</b><br>';
  else txt = '<b>Wire</b> · click to probe<br>';
  var rnet = sim.result ? sim.result.pinNet[key] : null;
  if (rnet != null) txt += 'DC bias ' + sim.result.dcV[rnet].toFixed(3) + ' V';
  else if (sim.nl && sim.nl.errors.length) txt += 'not solved yet';
  else txt += 'solving…';
  var tip = $('tip'), r = $('boardWrap').getBoundingClientRect();
  tip.innerHTML = txt; tip.style.display = 'block';
  tip.style.left = (ev.clientX - r.left + 14) + 'px'; tip.style.top = (ev.clientY - r.top + 12) + 'px';
}
function hideTip() { $('tip').style.display = 'none'; if (hlNet !== -1) { hlNet = -1; render(); } }

// bin drag
var binDrag = null;
$('bin').addEventListener('pointerdown', function (ev) {
  var el = ev.target.closest('.bitem'); if (!el) return;
  if (ev.pointerType !== 'touch') ev.preventDefault();   // touch: let the strip scroll sideways; drag a part upward to place it
  if (el.dataset.block) {
    binDrag = { block: el.dataset.block, sx: ev.clientX, sy: ev.clientY, moved: false };
    $('ghost').innerHTML = blockIcon(el.dataset.block); return;
  }
  var it = binItem(el.dataset.key);
  binDrag = { it: it, sx: ev.clientX, sy: ev.clientY, moved: false };
  var g = $('ghost'); g.innerHTML = binIcon(it.type, it.props);
});
$('bin').addEventListener('pointercancel', function () { binDrag = null; $('ghost').style.display = 'none'; });
window.addEventListener('pointermove', function (ev) {
  if (!binDrag) return;
  var ddx = ev.clientX - binDrag.sx, ddy = ev.clientY - binDrag.sy;
  if (!binDrag.moved && Math.hypot(ddx, ddy) > (ev.pointerType === 'touch' ? 10 : 4)) {
    if (ev.pointerType === 'touch' && Math.abs(ddx) > Math.abs(ddy)) { binDrag = null; return; } // sideways = scrolling
    binDrag.moved = true; $('ghost').style.display = 'block';
  }
  if (binDrag.moved) { var g = $('ghost'); g.style.left = (ev.clientX - 46) + 'px'; g.style.top = (ev.clientY - 30) + 'px'; }
});
window.addEventListener('pointerup', function (ev) {
  if (!binDrag) return;
  var it = binDrag.it, bkey = binDrag.block, moved = binDrag.moved; binDrag = null; $('ghost').style.display = 'none';
  var r = svg.getBoundingClientRect();
  if (bkey) {
    var bw, inside = ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
    if (!moved) {
      bw = toWorld(r.left + r.width / 2, r.top + r.height / 2);
      var bx = Math.round((bw[0] - 85) / 10) * 10, by = Math.round((bw[1] - 58) / 10) * 10;
      while ((circuit.blocks || []).some(function (b) { return Math.abs(b.x - bx) < 40 && Math.abs(b.y - by) < 40; })) { bx += 30; by += 30; }
      addBlock(bkey, bx, by);
    } else if (inside) { bw = toWorld(ev.clientX, ev.clientY); addBlock(bkey, Math.round((bw[0] - 85) / 10) * 10, Math.round((bw[1] - 58) / 10) * 10, bw); }
    return;
  }
  if (!moved) {
    var c = toWorld(r.left + r.width / 2, r.top + r.height / 2);
    var x = snap(c[0]), y = snap(c[1]);
    while (circuit.parts.some(function (p) { return p.x === x && p.y === y; })) { x += 40; y += 40; }
    addPart(it, x, y); return;
  }
  if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
    var w = toWorld(ev.clientX, ev.clientY); addPart(it, snap(w[0]), snap(w[1]));
  }
});

$('pedalPanel').addEventListener('click', function (ev) { var t = ev.target.closest && ev.target.closest('.pled[data-byp]'); if (t) toggleBypass(blockById(t.dataset.byp)); });
$('knobs').addEventListener('click', function (ev) { var t = ev.target.closest && ev.target.closest('[data-byp]'); if (t) toggleBypass(blockById(t.dataset.byp)); });
// keyboard
window.addEventListener('keydown', function (ev) {
  var tag = (ev.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'select' || tag === 'textarea') { if (ev.key === 'Escape') ev.target.blur(); return; }
  var mod = ev.ctrlKey || ev.metaKey;
  if (mod && (ev.key === 'z' || ev.key === 'Z')) { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); return; }
  if (mod && (ev.key === 'y')) { ev.preventDefault(); redo(); return; }
  if (mod && (ev.key === 's' || ev.key === 'S')) { ev.preventDefault(); quickSave(); return; }
  if (mod && (ev.key === 'o' || ev.key === 'O')) { ev.preventDefault(); openOpen(); return; }
  if (mod) return;
  if ((ev.key === 'b' || ev.key === 'B') && mode === 'blocks' && sel && sel.kind === 'block') { toggleBypass(blockById(sel.id)); return; }
  if (ev.key === 'r' || ev.key === 'R') rotateSel();
  else if (ev.key === 'f' || ev.key === 'F') flipSel();
  else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); deleteSel(); }
  else if (ev.key === 'Escape' && linking) { linking = null; $('tempG').innerHTML = ''; setHint(); render(); }
  else if (ev.key === 'Escape') { if (wiring) { wiring = null; $('tempG').innerHTML = ''; setHint(); render(); } else { sel = null; render(); renderSide(); } }
  else if (ev.key === ' ') { ev.preventDefault(); play(ev.shiftKey ? 'clean' : 'fx'); }
});

// ---------- side panel ----------
function renderSide() { renderKnobs(); renderInspector(); renderMsgs(); }
function renderKnobs() {
  var ae = document.activeElement; if (ae && ae.classList && ae.classList.contains('kv') && $('knobs').contains(ae)) return; // don't wipe what's being typed
  var parts = circuit.parts.filter(function (p) { return p.type === 'pot' || p.type === 'switch' || CHIP_KNOBS[p.type]; });
  var AM = AMP_MODELS[ampOf().model];
  if (!parts.length && !AM.knobs.length) { $('knobs').innerHTML = '<div class="note">Add a block with knobs (or a potentiometer or switch) and its controls show up here.</div>'; return; }
  // group controls by the block they belong to, in block order
  var groups = [], byKey = {};
  var order = (circuit.blocks || []).map(function (b) { return b.id; });
  parts.forEach(function (p) {
    var b = p.blk && blockById(p.blk), key = b ? b.id : '_', name = b ? blkDef(b).name : 'Schematic parts';
    if (!byKey[key]) { byKey[key] = { key: key, name: name, items: [], idx: b ? order.indexOf(b.id) : 1e9 }; groups.push(byKey[key]); }
    byKey[key].items.push(p);
  });
  groups.sort(function (a, b) { return a.idx - b.idx; });
  var h = '';
  groups.forEach(function (g) {
    var gb = g.key !== '_' && blockById(g.key), canByp = gb && blkPassPorts(gb) && !(BLOCKS[gb.type] && BLOCKS[gb.type].io);
    h += '<div class="kgrp">' + esc(g.name) + (canByp ? '<button class="kbyp' + (gb.bypass ? ' off' : '') + '" data-byp="' + gb.id + '" title="Click to ' + (gb.bypass ? 'switch this block back on' : 'make this block a passthrough') + '">' + (gb.bypass ? 'Passthrough' : 'On') + '</button>' : '') + '</div>';
    g.items.forEach(function (p) {
      var pr = p.props;
      if (CHIP_KNOBS[p.type]) {
        CHIP_KNOBS[p.type].forEach(function (k) {
          var v = pr[k[0]] == null ? k[2] : pr[k[0]];
          h += '<div class="krow" title="' + esc(p.ref + ' · ' + TYPE_NAME[p.type]) + '"><span class="kl">' + k[1] + '</span><input type="range" list="detent5" min="0" max="10" step="0.1" value="' + v + '" data-knob="' + p.id + '" data-prop="' + k[0] + '"><input class="kv" type="text" inputmode="decimal" spellcheck="false" title="Type a value and press Enter" value="' + knobText(p.type, k[0], v) + '" data-kv="' + p.id + '" data-prop="' + k[0] + '"></div>';
        });
      } else if (p.type === 'pot') {
        var pos = pr.pos == null ? 5 : pr.pos;
        h += '<div class="krow" title="' + esc(p.ref + ' · ' + fmtValue(parseValue(pr.value), 'Ω') + ' ' + (pr.taper === 'A' ? 'audio taper' : pr.taper === 'C' ? 'reverse audio taper' : 'linear')) + '"><span class="kl">' + esc(pr.name || p.ref) + '</span><input type="range" list="detent5" min="0" max="10" step="0.1" value="' + pos + '" data-knob="' + p.id + '"><input class="kv" type="text" inputmode="decimal" spellcheck="false" title="Type a value (0–10) and press Enter" value="' + (+pos).toFixed(1) + '" data-kv="' + p.id + '"></div>';
      } else {
        h += '<div class="krow" title="' + esc(p.ref) + '"><span class="kl">' + esc(pr.name || p.ref) + '</span><span><button class="sw' + (pr.on ? ' on' : '') + '" data-sw="' + p.id + '" title="Toggle"></button></span><span class="kv">' + (pr.on ? 'on' : 'off') + '</span></div>';
      }
    });
  });
  if (AM.knobs.length) {
    var A = ampOf();
    h += '<div class="kgrp">Amp · ' + esc(AM.short) + '</div>';
    AM.knobs.forEach(function (k) {
      var v = A[k] == null ? AM.def[k] : A[k];
      h += '<div class="krow" title="Amplifier ' + AMP_KNOBS[k] + '"><span class="kl">' + AMP_KNOBS[k] + '</span><input type="range" list="detent5" min="0" max="10" step="0.1" value="' + v + '" data-knob="amp" data-prop="' + k + '"><input class="kv" type="text" inputmode="decimal" spellcheck="false" title="Type a value (0–10) and press Enter" value="' + (+v).toFixed(1) + '" data-kv="amp" data-prop="' + k + '"></div>';
    });
  }
  $('knobs').innerHTML = h;
}
$('knobs').addEventListener('input', function (ev) {
  var id = ev.target.dataset.knob; if (!id) return;
  var p = partById(id), prop = ev.target.dataset.prop || 'pos';
  if (!ev.target._undo) { pushUndo(); ev.target._undo = true; }
  var dv = detent(+ev.target.value); if (dv !== +ev.target.value) ev.target.value = dv;
  p.props[prop] = dv;
  ev.target.closest('.krow').querySelector('.kv').value = prop === 'pos' ? (+ev.target.value).toFixed(1) : knobText(p.type, prop, +ev.target.value);
  render(); scheduleSim(150); renderInspectorSoft();
});
$('knobs').addEventListener('change', function (ev) { ev.target._undo = false; persist(); });
$('resetKnobs').addEventListener('click', resetControls);
// ----- typing a knob value -----
// knobs that show real units (ms, Hz, kHz, bits) take values in those units; plain knobs take 0-10
function knobReal(type, prop, v) {
  var ck = chipKnob(type, prop); if (ck) { var cr = ck[3](v); return cr && cr.u !== '' ? { v: cr.v, u: cr.u } : cr ? { v: cr.v, u: 'n' } : null; }
  if (type === 'predelay' && prop === 'time') return { v: preMs(v), u: 'ms' };
  if (type === 'gate' && prop === 'thr') return { v: gateThrDb(v), u: 'dB' };
  if (type === 'gate' && prop === 'decay') return { v: gateRelMs(v), u: 'ms' };
  if (type === 'delay' && prop === 'time') return { v: delayMs(v), u: 'ms' };
  if (type === 'revreverb' && prop === 'time') return { v: revMs(v), u: 'ms' };
  if (type === 'envf' && prop === 'decay') return { v: envRelMs(v), u: 'ms' };
  if (type === 'crusher' && prop === 'bits') return { v: crushBits(v), u: 'bit' };
  if (type === 'crusher' && prop === 'rate') return { v: 44.1 / crushHold(v), u: 'kHz' };
  if (type === 'lfo' && prop === 'rate') return { v: lfoHz(v), u: 'Hz' };
  return null;
}
function parseKnobValue(type, prop, text) {
  var t = String(text).trim().toLowerCase().replace(',', '.'), mm = /^(-?\d*\.?\d+)\s*([a-z]*)$/.exec(t);
  if (!mm) return null;
  var n = parseFloat(mm[1]), unit = mm[2];
  if (!isFinite(n)) return null;
  var r0 = knobReal(type, prop, 5);
  if (!r0) return Math.max(0, Math.min(10, Math.round(n * 10) / 10));
  var target = n;
  if (r0.u === 'ms' && unit === 's') target = n * 1000;
  if (r0.u === 'Hz' && unit === 'khz') target = n * 1000;
  if (r0.u === 'kHz' && unit === 'hz') target = n / 1000;
  if (r0.u === 'dB' && n > 0 && type === 'gate') target = -n;   // "50 dB" for a gate threshold means -50 dB
  // knob mappings are monotonic: pick the position whose value is closest
  var best = 0, bd = 1e18;
  for (var i = 0; i <= 1000; i++) { var pos = i / 100, d = Math.abs(knobReal(type, prop, pos).v - target); if (d < bd - 1e-9) { bd = d; best = pos; } }
  return best;
}
function applyTyped(input) {
  var p = partById(input.dataset.kv); if (!p) return;
  var prop = input.dataset.prop || 'pos', cur = p.props[prop] == null ? (prop === 'pos' ? 5 : 0) : +p.props[prop];
  var v = parseKnobValue(p.type, prop, input.value);
  if (v == null) { input.classList.add('bad'); setTimeout(function () { input.classList.remove('bad'); }, 600); input.value = prop === 'pos' ? cur.toFixed(1) : knobText(p.type, prop, cur); return; }
  if (Math.abs(v - cur) < 1e-9) { input.value = prop === 'pos' ? cur.toFixed(1) : knobText(p.type, prop, cur); return; }
  pushUndo(); p.props[prop] = v;
  input.value = prop === 'pos' ? v.toFixed(1) : knobText(p.type, prop, v);
  var sl = input.closest('.krow') && input.closest('.krow').querySelector('input[type=range]'); if (sl) sl.value = v;
  render(); scheduleSim(50); renderInspectorSoft(); persist();
}
$('knobs').addEventListener('focusin', function (ev) { if (ev.target.classList.contains('kv')) { ev.target.select(); ev.target._fresh = true; } });
// keep the whole value selected after the click that focused the box, so typing replaces it
$('knobs').addEventListener('mouseup', function (ev) { if (ev.target._fresh) { ev.preventDefault(); ev.target._fresh = false; } });
$('knobs').addEventListener('keydown', function (ev) { if (ev.target.classList && ev.target.classList.contains('kv')) ev.target._fresh = false; }, true);
$('knobs').addEventListener('keydown', function (ev) {
  if (!ev.target.classList.contains('kv')) return;
  if (ev.key === 'Enter') { ev.preventDefault(); ev.target.blur(); }
  else if (ev.key === 'Escape') { var p = partById(ev.target.dataset.kv), pr = ev.target.dataset.prop || 'pos', c = p.props[pr] == null ? 5 : +p.props[pr]; ev.target.value = pr === 'pos' ? c.toFixed(1) : knobText(p.type, pr, c); ev.target.blur(); }
  ev.stopPropagation();   // typing digits shouldn't trigger board shortcuts
});
$('knobs').addEventListener('focusout', function (ev) { if (ev.target.classList.contains('kv')) applyTyped(ev.target); });
// value under a knob on a block card: click it to type
function openKnobEdit(textEl) {
  var sp = textEl.dataset.kedit.split('|'), p = partById(sp[0]), prop = sp[1]; if (!p) return;
  var ed = $('kedit'), r = textEl.getBoundingClientRect(), br = $('boardWrap').getBoundingClientRect();
  ed.dataset.kv = p.id; ed.dataset.prop = prop;
  var cur = p.props[prop] == null ? 5 : +p.props[prop];
  ed.value = prop === 'pos' ? cur.toFixed(1) : knobText(p.type, prop, cur);
  ed.style.left = (r.left + r.width / 2 - br.left) + 'px'; ed.style.top = (r.top + r.height / 2 - br.top) + 'px';
  ed.style.display = 'block'; ed.focus(); ed.select();
}
$('kedit').addEventListener('keydown', function (ev) {
  ev.stopPropagation();
  if (ev.key === 'Enter') { ev.preventDefault(); this.blur(); }
  else if (ev.key === 'Escape') { this.dataset.cancel = '1'; this.blur(); }
});
$('kedit').addEventListener('blur', function () {
  var c = this.dataset.cancel; this.dataset.cancel = ''; this.style.display = 'none';
  if (!c) { var p = partById(this.dataset.kv); if (p) { var v = parseKnobValue(p.type, this.dataset.prop, this.value); if (v != null) { pushUndo(); p.props[this.dataset.prop] = v; changed(); } } }
});
$('kedit').addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
$('knobs').addEventListener('click', function (ev) {
  var id = ev.target.dataset.sw; if (!id) return;
  var p = partById(id); pushUndo(); p.props.on = !p.props.on; changed();
});
var CTL_KEYS = ctlProps();
function ctlPick(props) { var o = {}; CTL_KEYS.forEach(function (k) { if (props && props[k] != null) o[k] = props[k]; }); return o; }
// Center detent: within ±0.4 of the middle, knobs and sliders click into 5
function detent(v) { return Math.abs(v - 5) < 0.4 ? 5 : v; }
function ctlDefaults(p) {
  if (p.def) return p.def;
  var b = p.blk && blockById(p.blk), T = b && BLOCKS[b.type];
  if (T && b.map) { for (var r in b.map) if (b.map[r] === p.id) { for (var i = 0; i < T.parts.length; i++) if (T.parts[i][1] === r) return ctlPick(T.parts[i][6]); } }
  if (p.type === 'pot') return { pos: 5 };
  if (p.type === 'switch') return { on: true };
  if (CHIP_KNOBS[p.type]) { var o = {}; CHIP_KNOBS[p.type].forEach(function (k) { o[k[0]] = k[2]; }); return o; }
  return {};
}
function resetControls() {
  var parts = circuit.parts.filter(function (p) { return p.type === 'pot' || p.type === 'switch' || CHIP_KNOBS[p.type]; });
  if (input.level !== 0.2) { input.level = 0.2; $('levelSl').value = 0.2; $('levelTxt').textContent = '0.20 V'; inputChanged(); }
  // playback volume back to its default too
  var VOL0 = +$('volSl').defaultValue || 0.85;
  if (+$('volSl').value !== VOL0) { $('volSl').value = VOL0; $('volSl').dispatchEvent(new Event('input')); }
  var A0 = ampOf(), AD = ampDefaults(A0.model); pushUndo(); for (var ak in AD) A0[ak] = AD[ak];
  toast('Knobs, amp, pick strength and volume are back to their starting settings.' + (parts.length ? ' Undo brings your settings back.' : ''));
  if (!parts.length) return;
  pushUndo();
  parts.forEach(function (p) { var d = ctlDefaults(p); for (var k in d) p.props[k] = d[k]; });
  changed();
}
function renderInspectorSoft() { var a = document.activeElement; if (a && a.closest && a.closest('#insp')) return; renderInspector(); }

function biasText(p) {
  if (!sim.result) return '';
  var names = PINNAMES[p.type], s = [];
  pinPositions(p).forEach(function (_, i) {
    var net = sim.result.pinNet[p.id + ':' + i];
    if (net != null) s.push(names[i] + ': ' + sim.result.dcV[net].toFixed(2) + ' V');
  });
  return '<div class="bias">DC bias<br>' + s.join('<br>') + '</div>';
}
function renderInspector() {
  var el = $('insp'), s = findSel();
  if (s && (sel.kind === 'block' || sel.kind === 'link')) { renderBlockInspector(el); return; }
  if (!s) { el.innerHTML = '<div class="note">Click a part or wire on the board to edit it.</div>'; return; }
  if (sel.kind === 'wire') {
    var net = sim.result ? sim.result.pinNet[s.a] : null;
    el.innerHTML = '<div class="title">Wire</div><div class="desc">' + esc(pinLabel(s.a)) + ' → ' + esc(pinLabel(s.b)) + '</div>' +
      (sim.result && net != null ? '<div class="bias">DC bias: ' + sim.result.dcV[net].toFixed(3) + ' V</div>' : '') +
      '<div class="btns"><button id="iProbe">Probe this wire</button><button id="iBend">Swap bend</button><button id="iDel">Delete</button></div>';
    $('iProbe').onclick = function () { probe = s.a; render(); drawScope(); };
    $('iBend').onclick = function () { pushUndo(); s.v = !s.v; changed(); };
    $('iDel').onclick = deleteSel;
    return;
  }
  var p = s, pr = p.props, h = '<div class="title">' + esc(p.ref) + ' · ' + TYPE_NAME[p.type] + '</div>';
  var family = { diode: 'diode', led: 'diode', npn: 'npn', pnp: 'pnp', jfet: 'jfet', opamp: 'opamp' }[p.type];
  if (family) {
    var m = MODELS[family][pr.model];
    h += '<div class="desc">' + (m ? esc(m.desc) : '') + '</div>';
    h += '<div class="row"><label>Model</label><select id="iModel">' + Object.keys(MODELS[family]).map(function (k) { return '<option' + (k === pr.model ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>';
    if (p.type === 'npn' || p.type === 'pnp') h += '<div class="row"><label>Gain (hFE)</label><input type="text" id="iHfe" placeholder="' + (m ? m.bf : '') + ' (model)" value="' + esc(pr.hfe || '') + '"></div>';
  }
  if (UNIT[p.type]) {
    h += '<div class="row"><label>' + (p.type === 'pot' ? 'Total value' : 'Value') + '</label><input type="text" id="iVal" list="iPresets" value="' + esc(pr.value) + '"><datalist id="iPresets">' +
      (VALUE_PRESETS[p.type] || []).map(function (v) { return '<option value="' + v + '">'; }).join('') + '</datalist></div>';
    h += '<div class="desc" id="iValHint">' + fmtValue(parseValue(pr.value), UNIT[p.type]) + ' · type e.g. 4.7k, 4k7, 100n, 22u</div>';
  }
  if (p.type === 'pot') {
    h += '<div class="row"><label>Knob name</label><input type="text" id="iName" value="' + esc(pr.name || '') + '"></div>';
    h += '<div class="row"><label>Taper</label><select id="iTaper"><option value="A"' + (pr.taper === 'A' ? ' selected' : '') + '>A · audio (log)</option><option value="B"' + (pr.taper === 'B' ? ' selected' : '') + '>B · linear</option><option value="C"' + (pr.taper === 'C' ? ' selected' : '') + '>C · reverse audio</option></select></div>';
    h += '<div class="row"><label>Position</label><input type="range" list="detent5" id="iPos" min="0" max="10" step="0.1" value="' + (pr.pos == null ? 5 : pr.pos) + '"></div>';
    h += '<div class="desc">Lug 1 → wiper resistance grows as the knob turns up (toward lug 3).</div>';
  }
  if (p.type === 'switch') {
    h += '<div class="row"><label>Name</label><input type="text" id="iName" value="' + esc(pr.name || '') + '"></div>';
    h += '<div class="toggle"><span>State</span><button class="sw' + (pr.on ? ' on' : '') + '" id="iSw"></button></div>';
  }
  if (p.type === 'crusher') h += '<div class="desc">A digital lo-fi chip, modelled as one part: it holds each sample for a while (lower sample rate) and rounds it to fewer bits, then blends that with the dry signal. Knobs are in Knobs &amp; switches.</div>';
  if (p.type === 'revreverb') h += '<div class="desc">A digital reverse-reverb chip, modelled as one part: a dense reverb is recorded and played back backwards in overlapping crossfaded windows, so each note swells up out of nothing. It outputs only the wet (reversed) signal; blend it with dry using a Wet/dry blend. Knobs are in Knobs &amp; switches.</div>';
  if (p.type === 'envf') h += '<div class="desc">Envelope follower: reads the voltage on its input, and outputs 0–5 V that jumps up when you pick and falls back as the note dies (Decay sets how fast). Sensitivity sets how much picking it takes to reach 5 V. Wire it to an OTA’s control pin for a touch wah.</div>';
  if (p.type === 'lfo') h += '<div class="desc">Low-frequency oscillator: a slow triangle wave from 0 to 5 V, used to sweep modulation effects like phasers. Rate is in Knobs &amp; switches.</div>';
  if (p.type === 'vcr') {
    h += '<div class="desc">A resistance set by the voltage on its control pin: 0 V gives the low value, 5 V the high value (sweeping smoothly in between). This is how OTA chips like the CA3094/LM13700 act in phasers.</div>';
    h += '<div class="row"><label>Low</label><input type="text" id="iRmin" value="' + esc(pr.rmin || '2.2k') + '"></div><div class="row"><label>High</label><input type="text" id="iRmax" value="' + esc(pr.rmax || '47k') + '"></div>';
  }
  if (CHIPDEF[p.type]) {
    h += '<div class="desc">' + esc(CHIPDEF[p.type].desc) + '</div>';
    h += '<div class="bias">' + CHIPDEF[p.type].knobs.map(function (kn) { return kn[1] + ' ' + knobText(p.type, kn[0], pr[kn[0]] == null ? kn[2] : pr[kn[0]]); }).join(' · ') + '</div>';
  }
  if (p.type === 'gate') {
    h += '<div class="desc">A noise gate chip, modelled as one part (like the VCA and detector in a Boss NS-2): it lets the signal through while it is louder than the threshold, and fades it to silence (over the Decay time) once you stop playing. It opens in under a millisecond and stays open 30 ms after the signal drops, closing only 6 dB below the threshold so it doesn’t chatter.</div>';
    h += '<div class="bias">Threshold ' + knobText('gate', 'thr', pr.thr) + 'V peak · Decay ' + knobText('gate', 'decay', pr.decay) + '</div>';
  }
  if (p.type === 'predelay') {
    h += '<div class="desc">A pre-delay chip, modelled as one part: it outputs exactly what went in, a set time later (0–250 ms). No repeats, no tone change and no dry signal. Use it ahead of a reverb in a wet path.</div>';
    h += '<div class="bias">Time ' + Math.round(preMs(pr.time == null ? 4 : pr.time)) + ' ms</div>';
  }
  if (p.type === 'delay') {
    h += '<div class="desc">A delay chip, modelled as one part (like a PT2399 echo module): it plays back the input after a delay, feeds some back for repeats (each one a little darker), and mixes the echoes with the dry signal. Use the knobs in Knobs &amp; switches.</div>';
    h += '<div class="bias">Time ' + Math.round(delayMs(pr.time == null ? 5 : pr.time)) + ' ms · Repeats ' + (+(pr.repeats || 0)).toFixed(1) + ' · Mix ' + (+(pr.mix || 0)).toFixed(1) + '</div>';
  }
  if (p.type === 'opamp') h += '<div class="desc">Powered from +' + supply + ' V and ground automatically.' + (pr.model === 'OPA124' && supply < 10 ? ' <span style="color:var(--warn)">The real OPA124 needs at least 10 V; set Supply to 12 V or 18 V to stay in spec.</span>' : '') + '</div>';
  if (p.type === 'injack') h += '<div class="desc">Feeds the guitar signal (picked in the Play panel). Sleeve is grounded.</div>';
  if (p.type === 'outjack') h += '<div class="desc">Loaded by a 1 MΩ amp input. This is what you hear and see as Output.</div>';
  if (p.type === 'ecap') h += '<div class="desc">The + side is marked. (Polarity is drawn but not simulated.)</div>';
  if (p.type !== 'gnd' && p.type !== 'vcc') h += biasText(p);
  h += '<div class="btns"><button id="iRot">⟳ Rotate</button><button id="iFlip">⇅ Flip</button><button id="iDel">Delete</button></div>';
  el.innerHTML = h;
  function bind(id, evn, fn) { var e = $(id); if (e) e.addEventListener(evn, fn); }
  bind('iModel', 'change', function () { pushUndo(); pr.model = this.value; changed(); });
  bind('iHfe', 'change', function () { var v = this.value.trim(); if (v && !(parseValue(v) > 0)) { this.classList.add('bad'); return; } pushUndo(); if (v) pr.hfe = v; else delete pr.hfe; changed(); });
  bind('iVal', 'input', function () { var v = parseValue(this.value); this.classList.toggle('bad', !(v > 0)); $('iValHint').textContent = v > 0 ? fmtValue(v, UNIT[p.type]) : 'Not a value I understand'; });
  bind('iVal', 'change', function () { var v = parseValue(this.value); if (!(v > 0)) return; pushUndo(); pr.value = this.value.trim(); changed(); });
  bind('iName', 'change', function () { pushUndo(); pr.name = this.value; changed(); });
  bind('iTaper', 'change', function () { pushUndo(); pr.taper = this.value; changed(); });
  bind('iPos', 'input', function () { if (!this._u) { pushUndo(); this._u = 1; } var dv = detent(+this.value); if (dv !== +this.value) this.value = dv; pr.pos = dv; render(); renderKnobs(); scheduleSim(150); });
  bind('iPos', 'change', function () { this._u = 0; persist(); });
  bind('iSw', 'click', function () { pushUndo(); pr.on = !pr.on; changed(); });
  bind('iRmin', 'change', function () { if (!(parseValue(this.value) > 0)) { this.classList.add('bad'); return; } pushUndo(); pr.rmin = this.value.trim(); changed(); });
  bind('iRmax', 'change', function () { if (!(parseValue(this.value) > 0)) { this.classList.add('bad'); return; } pushUndo(); pr.rmax = this.value.trim(); changed(); });
  bind('iRot', 'click', rotateSel); bind('iFlip', 'click', flipSel); bind('iDel', 'click', deleteSel);
}
function renderMsgs() {
  var h = '', nl = sim.nl;
  if (nl) {
    nl.errors.forEach(function (e) { h += '<div class="msg err">' + esc(e) + '</div>'; });
    nl.warnings.forEach(function (e) { h += '<div class="msg warn">' + esc(e) + '</div>'; });
  }
  if (sim.result && nl && !nl.errors.length) {
    sim.result.warnings.forEach(function (e) { h += '<div class="msg warn">' + esc(e) + '</div>'; });
    var open = 0; computeConnections();
    circuit.parts.forEach(function (p) { pinPositions(p).forEach(function (_, i) { if (!pinConn[p.id + ':' + i] && p.type !== 'gnd' && p.type !== 'vcc') open++; }); });
    if (open) h += '<div class="msg warn">' + open + ' pin' + (open > 1 ? 's are' : ' is') + ' not connected (orange rings).</div>';
    var r = sim.result;
    // a passive diode clipper only works if the signal reaching it is bigger than the diodes' turn-on voltage
    var VTH = { '1N4148': 0.55, '1N914': 0.55, '1N34A': 0.25, '1N5817': 0.25, 'LED red': 1.5 };
    (circuit.blocks || []).forEach(function (b) {
      if (b.type !== 'clipper') return;
      var sw = partById(b.map.SW), d = partById(b.map.D1); if (!d || (sw && !sw.props.on)) return;
      var na = r.pinNet[d.id + ':0'], nk = r.pinNet[d.id + ':1']; if (na == null || nk == null) return;
      var pk = 0; for (var i = 0; i < r.steps; i++) { var v = Math.abs(r.data[i * r.rec + na] - r.data[i * r.rec + nk]); if (v > pk) pk = v; }
      var vth = VTH[d.props.model] || 0.55;
      if (pk < 0.85 * vth) h += '<div class="msg warn">Diode clipper isn’t clipping: the signal reaching its diodes peaks at ' + pk.toFixed(2) + ' V, below the ~' + vth + ' V where ' + esc(d.props.model) + ' diodes start to conduct. Put a boost or gain block before it, or switch to germanium diodes.</div>';
    });
    h += '<div class="msg info">Solved ' + r.steps.toLocaleString() + ' samples in ' + (r.ms / 1000).toFixed(2) + ' s.</div>';
    h += '<div class="msg info">Output peak ' + r.outPk.toFixed(2) + ' V' + (r.outDC > 0.05 || r.outDC < -0.05 ? ', DC offset ' + r.outDC.toFixed(2) + ' V (add an output capacitor)' : '') + ' · ' + gainText(r) + '</div>';
  }
  if (!h) h = '<div class="note">Solving…</div>';
  $('msgs').innerHTML = h;
}
function gainText(r) {
  var inRms = rms(inputSig, 0), outRms = r.outRms;
  if (!(inRms > 0) || !(outRms > 0)) return '';
  var db = 20 * Math.log10(outRms / inRms);
  return (db >= 0 ? '+' : '') + db.toFixed(1) + ' dB vs clean';
}
function rms(a, mean) { var s = 0; for (var i = 0; i < a.length; i++) { var d = a[i] - mean; s += d * d; } return Math.sqrt(s / a.length); }

// ---------- input signal (Karplus-Strong guitar) ----------
var NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
var OPEN = { 40: 'open low E', 45: 'open A', 50: 'open D', 55: 'open G', 59: 'open B', 64: 'open high E' };
var CHORDS = {
  'E major': [40, 47, 52, 56, 59, 64], 'E minor': [40, 47, 52, 55, 59, 64], 'A major': [45, 52, 57, 61, 64], 'A minor': [45, 52, 57, 60, 64],
  'C major': [48, 52, 55, 60, 64], 'D major': [50, 57, 62, 66], 'G major': [43, 47, 50, 55, 59, 67], 'E7': [40, 47, 50, 56, 59, 64],
  'E5 power chord': [40, 47, 52], 'A5 power chord': [45, 52, 57], 'D5 power chord': [50, 57, 62]
};
// ---------- riffs: short loops so time-based effects and wah sweeps can be heard ----------
// pattern letters per eighth note: m = palm-muted chug, O/G = open power chord, - = keep ringing, . = rest
var RIFFS = {
  'Chug · palm-muted E5 (110 bpm)': { bpm: 110, seq: 'mmmmO-mmmmmmG-mm', chords: { m: [40, 47, 52], O: [40, 47, 52], G: [43, 50, 55] } },
  'Lick · A minor pentatonic': { bpm: 110, notes: [57, 60, 62, 64, 67, 64, 62, 60, 57, 60, 62, 60, 57, null, null, null] },
  'Arpeggio · A minor (let ring)': { bpm: 110, notes: [45, 52, 57, 60, 64, 60, 57, 52, 45, 52, 57, 60, 64, 60, 57, 52], ring: 4 },
  'Staccato stabs · E major': { bpm: 110, seq: 'S..S..S.S...S...', chords: { S: [40, 47, 52, 56, 59, 64] }, stac: 0.45 },
  // original riffs written in the feel of two Dire Straits songs (same key, tempo and picking style, not the songs' actual notes)
  'Money for Nothing feel · G (134 bpm)': { bpm: 134, mutes: 'gbc',
    seq: 'gggbcD-g' + 'ggF-gcb.' + 'gggbcD-g' + 'F-D-C-g.',
    chords: { g: [43], b: [46], c: [48], D: [50, 55], F: [53, 58], C: [48, 53] } },
  'Sultans of Swing feel · Dm (148 bpm)': { bpm: 148, stac: 0.6,
    seq: 'D.D..D.C' + '.C..C.B.' + 'B..B.A.A' + '..xyzy.A',
    chords: { D: [62, 65, 69], C: [60, 64, 67], B: [58, 62, 65], A: [57, 61, 64], x: [64], y: [65], z: [67] } }
};
var RIFF_NAMES = Object.keys(RIFFS);
function riffEvents(rf) {
  var ev = [], i;
  if (rf.seq) {
    for (i = 0; i < rf.seq.length; i++) {
      var ch = rf.seq[i]; if (ch === '-' || ch === '.') continue;
      var len = 1; while (rf.seq[i + len] === '-') len++;
      var mu = ch === 'm' || (rf.mutes && rf.mutes.indexOf(ch) >= 0);
      ev.push({ at: i, len: mu ? 0.85 : rf.stac ? Math.min(len, rf.stac * len) : len, notes: rf.chords[ch], mute: mu, acc: mu ? 0.75 : 1 });
    }
  } else {
    for (i = 0; i < rf.notes.length; i++) {
      if (rf.notes[i] == null) continue;
      var l = 1; while (rf.notes[i + l] === null) l++;
      ev.push({ at: i, len: rf.ring ? Math.max(l, rf.ring) : l * 0.95, notes: [rf.notes[i]], mute: false, acc: i % 4 === 0 ? 1 : 0.85 });
    }
  }
  return ev;
}
function renderRiff(name, opt) {
  if (RIFFS[name] && (RIFFS[name].user || RIFFS[name].grid)) return renderGridRiff(RIFFS[name].data, opt);
  var rf = RIFFS[name] || RIFFS[RIFF_NAMES[0]], e8 = 60 / rf.bpm / 2, steps = rf.seq ? rf.seq.length : rf.notes.length;
  var total = Math.round(steps * e8 * FS), out = new Float32Array(total), ev = riffEvents(rf);
  ev.forEach(function (e, k) {
    var holdS = e.len * e8, dur = Math.min(holdS + 0.06, 3.5);
    var s = GTR.render(e.notes, { level: opt.level * e.acc, hardness: opt.hardness, pickPos: opt.pickPos, pickup: opt.pickup, finger: opt.finger, vib: e.len >= 2 ? opt.vib : null, dur: Math.max(dur, 0.2), seed: 11 + k * 7 });
    var st = Math.round(e.at * e8 * FS), hold = Math.round(holdS * FS), rel = Math.round(0.025 * FS), lp = 0;
    var al = 1 - Math.exp(-2 * Math.PI * 1100 / FS), tau = 0.07 * FS;
    for (var i = 0; i < s.length && i < hold + rel; i++) {
      var g = i < hold ? 1 : 1 - (i - hold) / rel, x = s[i];
      if (e.mute) { lp += al * (x - lp); x = (0.75 * lp + 0.25 * x) * Math.exp(-i / tau) * 1.3; }
      out[(st + i) % total] += x * g;   // wrap so the loop is seamless
    }
  });
  return out;
}
function midiName(m) { return NOTE_NAMES[m % 12] + (Math.floor(m / 12) - 1); }
var PICK = { soft: { hardness: 0.2, pickPos: 0.2 }, med: { hardness: 0.55, pickPos: 0.15 }, hard: { hardness: 0.9, pickPos: 0.12 } };
var rec = null; // {data: Float32Array (peak 1), name}
function makeInput() {
  var key = input.mode + '|' + (input.mode === 'note' ? input.note : input.mode === 'chord' ? input.chord : input.mode === 'riff' ? input.riff : (rec ? rec.name + rec.data.length : 'none')) + '|' + input.level + '|' + input.pickup + '|' + input.pick + '|' + (input.player || '') + '|' + $('noiseChk').checked;
  if (key === inputKey && inputSig) return inputSig;
  var f;
  if (input.mode === 'rec') {
    if (rec) { f = new Float32Array(rec.data.length); for (var i = 0; i < f.length; i++) f[i] = rec.data[i] * input.level; }
    else f = new Float32Array(Math.round(FS * 0.5));
  } else if (input.mode === 'riff' || input.mode === 'live') {
    var pr = pickOpts();
    f = renderRiff(input.riff, { level: input.level, hardness: pr.hardness, pickPos: pr.pickPos, pickup: input.pickup, finger: pr.finger, vib: pr.vib });
  } else {
    var notes = input.mode === 'note' ? [input.note] : CHORDS[input.chord];
    var pk = pickOpts();
    f = GTR.render(notes, { level: input.level, hardness: pk.hardness, pickPos: pk.pickPos, pickup: input.pickup, finger: pk.finger, vib: notes.length === 1 ? pk.vib : null, dur: DUR, seed: 3 + notes.length });
  }
  if ($('noiseChk').checked) f = addPickupNoise(f);
  inputSig = f; inputKey = key;
  var ms = Math.floor(f.length / FS * 1000) - 25, sl = $('posSl');
  sl.max = ms; if (+sl.value > ms) { sl.value = Math.min(250, ms); $('posTxt').textContent = sl.value + ' ms'; }
  return f;
}
// Realistic pickup noise: 60 Hz mains hum (single coils pick up far more than humbuckers) plus hiss.
function addPickupNoise(f) {
  var g = new Float32Array(f), sc = /-sc$/.test(input.pickup), hum = sc ? 1.5e-3 : 0.25e-3, hissRms = 0.15e-3;
  var seed = 12345, lp = 0, al = 1 - Math.exp(-2 * Math.PI * 5000 / FS);
  for (var i = 0; i < g.length; i++) {
    seed = (seed * 16807) % 2147483647; var wn = (seed / 2147483647 - 0.5) * 3.46;   // unit-variance white noise
    lp += al * (wn - lp);
    var t = i / FS, w = 2 * Math.PI * 60 * t;
    g[i] += hum * (Math.sin(w) + 0.5 * Math.sin(3 * w + 0.4) + 0.3 * Math.sin(5 * w + 1.1)) + hissRms * 1.8 * lp;
  }
  return g;
}
function loadRecording(file) {
  $('recInfo').textContent = 'Reading ' + file.name + '…';
  var rd = new FileReader();
  rd.onload = function () {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      actx = actx || new AC();
      actx.decodeAudioData(rd.result.slice(0), function (buf) {
        var maxLen = Math.min(buf.duration, 30);
        var off = new OfflineAudioContext(1, Math.ceil(maxLen * FS), FS);
        var src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
        off.startRendering().then(function (res) {
          var d = res.getChannelData(0), pk = 0, i;
          for (i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
          if (!(pk > 1e-4)) { $('recInfo').textContent = 'That file seems to be silent.'; return; }
          var st = 0; for (i = 0; i < d.length; i++) if (Math.abs(d[i]) > pk * 0.05) { st = Math.max(0, i - Math.round(0.01 * FS)); break; }
          var len = Math.min(d.length - st, Math.round(4 * FS)), out = new Float32Array(len);
          var fade = Math.round(0.05 * FS);
          for (i = 0; i < len; i++) { var e = i > len - fade ? (len - i) / fade : 1; out[i] = d[st + i] / pk * e; }
          rec = { data: out, name: file.name };
          $('recInfo').textContent = file.name + ' · ' + (len / FS).toFixed(2) + ' s used. Input level sets its peak voltage.';
          inputChanged();
        }, function () { $('recInfo').textContent = 'Could not process that audio file.'; });
      }, function () { $('recInfo').textContent = 'Could not decode that file. Try a WAV or MP3.'; });
    } catch (e) { $('recInfo').textContent = 'Audio decoding is not available in this browser.'; }
  };
  rd.readAsArrayBuffer(file);
}

// ---------- simulation ----------
var workerURL = URL.createObjectURL(new Blob([$('simsrc').textContent], { type: 'text/javascript' }));
var worker = null, simId = 0, simTimer = null;
function scheduleSim(ms) {
  if (typeof ampChanged === 'function') ampChanged();
  sim.stale = true; clearTimeout(simTimer);
  if (RT && RT.on && RT.kind === 'stream') { rtNotify(); return; } // the live engine picks up changes itself; solve the scope later
  simTimer = setTimeout(runSim, ms == null ? 250 : ms);
}
function setStatus(txt, prog) {
  $('statusTxt').textContent = txt; var ms = $('mStatus'); if (ms) ms.textContent = txt;
  $('prog').style.display = prog == null ? 'none' : 'block';
  if (prog != null) $('prog').firstChild.style.width = Math.round(prog * 100) + '%';
}
function runSim() {
  var nl = buildNetlist(circuit, supply);
  nl.fixedNets = {}; nl.job.fixed.forEach(function (f) { nl.fixedNets[f.net] = 1; });
  var sig = makeInput();
  var signature = JSON.stringify(nl.job) + '|' + inputKey + '|' + supply;
  if (signature === sim.sig && sim.result && !nl.errors.length) { sim.nl = nl; sim.stale = false; render(); renderSide(); if (pendingPlay) { var pw = pendingPlay; pendingPlay = null; play(pw); } return; }
  sim.nl = nl;
  if (nl.errors.length) {
    if (worker) { worker.terminate(); worker = null; }
    sim.result = null; sim.sig = ''; setStatus('Circuit needs fixing'); render(); renderSide(); drawScope(); return;
  }
  if (worker) worker.terminate();
  worker = new Worker(workerURL);
  var id = ++simId, job = nl.job;
  job.id = id; job.fs = FS; job.input = sig;
  setStatus('Solving…', 0);
  worker.onmessage = function (ev) {
    var m = ev.data; if (m.id !== simId) return;
    if (m.type === 'progress') { setStatus('Solving… ' + Math.round(m.p * 100) + '%', m.p); return; }
    worker.terminate(); worker = null;
    if (m.type === 'error') { setStatus('Solver error'); sim.result = null; sim.nl.errors.push('Solver error: ' + m.message); renderSide(); return; }
    var r = { data: m.data, rec: m.rec, steps: m.steps, dcV: m.dcV, warnings: m.warnings, ms: m.ms };
    var out = new Float32Array(r.steps), on = nl.outNet, mean = 0, i;
    for (i = 0; i < r.steps; i++) { out[i] = r.data[i * r.rec + on]; mean += out[i]; }
    mean /= r.steps;
    var pk = 0; for (i = 0; i < r.steps; i++) pk = Math.max(pk, Math.abs(out[i] - mean));
    r.out = out; r.outDC = mean; r.outPk = pk; r.outRms = rms(out, mean);
    var bad = false; for (i = 0; i < r.steps; i += 97) if (!isFinite(out[i])) { bad = true; break; }
    if (bad) r.warnings.push('The solver blew up (non-finite voltages). Check for parts shorting the supply.');
    r.pinNet = nl.pinNet; r.fixedNets = nl.fixedNets;
    sim.result = r; sim.sig = signature; sim.stale = false;
    setStatus('Solved in ' + (r.ms / 1000).toFixed(2) + ' s');
    render(); renderSide(); drawScope();
    if (pendingPlay) { var w = pendingPlay; pendingPlay = null; play(w); }
    if (RT && RT.on && RT.kind === 'prerender') { pendingLoop = false; rtSwapLoop(); }
  };
  worker.postMessage(job);
}

// ---------- scope ----------
var scope = $('scope'), sctx = scope.getContext('2d');
function drawScope() {
  var dpr = window.devicePixelRatio || 1, W = scope.clientWidth, H = scope.clientHeight;
  if (scope.width !== Math.round(W * dpr) || scope.height !== Math.round(H * dpr)) { scope.width = Math.round(W * dpr); scope.height = Math.round(H * dpr); }
  var c = sctx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  var r = sim.result, inp = inputSig, liveSnap = RT && RT.on && RT.kind === 'stream' && RT.snap;
  var probeNet = probe != null && r && !liveSnap ? r.pinNet[probe] : null;
  var lanes = [{ name: liveSnap ? 'INPUT · ' + (RT.live ? 'live guitar' : 'loop') + ' (real time)' : 'INPUT · guitar', color: '#8fb8ff', data: liveSnap ? RT.snap.inp : inp, ac: true }];
  if (liveSnap) { lanes.push({ name: 'OUTPUT · to amp (' + (RT.bypass ? 'bypassed' : $('matchChk').checked ? 'level-matched' : 'real time') + ')', color: '#ff9a5c', data: RT.snap.out, ac: true, dc: 0 }); inp = RT.snap.inp; }
  else lanes.push({ name: 'OUTPUT · to amp', color: '#ff9a5c', data: r ? r.out : null, ac: true, dc: r ? r.outDC : 0 });
  if (probeNet != null && r) {
    var pd = new Float32Array(r.steps); for (var i = 0; i < r.steps; i++) pd[i] = r.data[i * r.rec + probeNet];
    lanes.push({ name: 'PROBE · ' + probeLabel(probe), color: '#c39bff', data: pd, ac: false });
    $('probeKey').style.display = ''; $('probeName').textContent = 'Probe: ' + probeLabel(probe);
  } else $('probeKey').style.display = 'none';
  var padL = 74, padB = 16, lh = (H - padB) / lanes.length;
  var win = +$('winSel').value, total = inp ? inp.length : Math.round(FS * DUR);
  var s0, s1;
  if (liveSnap) {
    var srt = actx ? actx.sampleRate : FS, ln2 = Math.min(total, Math.round((win || 80) / 1000 * srt));
    var st2 = total - ln2 - 1; for (var k2 = total - ln2 - 1; k2 > Math.max(0, total - ln2 - 1200); k2--) if (inp[k2] <= 0 && inp[k2 + 1] > 0) { st2 = k2; break; }
    s0 = Math.max(0, st2); s1 = s0 + ln2;
  } else if (!win) { s0 = 0; s1 = total; }
  else {
    var at = Math.round(+$('posSl').value / 1000 * FS), len = Math.round(win / 1000 * FS);
    // trigger: first rising zero-crossing of input after "at"
    if (inp) { for (var k = at; k < Math.min(at + 2000, total - 1); k++) if (inp[k] <= 0 && inp[k + 1] > 0) { at = k; break; } }
    s0 = Math.max(0, Math.min(at, total - len)); s1 = s0 + len;
  }
  var pw = W - padL - 8;
  lanes.forEach(function (ln, li) {
    var y0 = li * lh, mid = y0 + lh / 2;
    c.fillStyle = li % 2 ? '#0f1216' : '#0d0f12'; c.fillRect(0, y0, W, lh);
    c.fillStyle = ln.color; c.font = '600 10px ui-monospace,Menlo,monospace'; c.fillText(ln.name.slice(0, 40), padL, y0 + 12);
    if (!ln.data) { c.fillStyle = '#555'; c.font = '11px system-ui'; c.fillText(sim.nl && sim.nl.errors.length ? 'Fix the circuit to see the output' : 'Solving…', padL + pw / 2 - 60, mid + 4); return; }
    var d = ln.data, lo, hi, mean = 0, i;
    if (ln.ac) {
      mean = ln.dc || 0; var pk = 0;
      for (i = 0; i < d.length; i += 3) pk = Math.max(pk, Math.abs(d[i] - mean));
      pk = niceUp(pk || 0.01); lo = mean - pk; hi = mean + pk;
    } else {
      lo = 1e9; hi = -1e9; for (i = s0; i < s1; i++) { if (d[i] < lo) lo = d[i]; if (d[i] > hi) hi = d[i]; }
      if (hi - lo < 0.02) { var m = (hi + lo) / 2; lo = m - 0.01; hi = m + 0.01; }
      var pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    }
    var top = y0 + 18, bot = y0 + lh - 6, yh = bot - top;
    function Y(v) { return bot - (v - lo) / (hi - lo) * yh; }
    // grid
    c.strokeStyle = '#1c2129'; c.lineWidth = 1; c.beginPath();
    for (var g = 0; g <= 4; g++) { var gy = top + yh * g / 4; c.moveTo(padL, gy); c.lineTo(padL + pw, gy); }
    c.stroke();
    c.fillStyle = '#6b717c'; c.font = '10px ui-monospace,Menlo,monospace'; c.textAlign = 'right';
    if (ln.ac) { c.fillText('+' + fmtV(hi - mean), padL - 6, top + 4); c.fillText('0', padL - 6, Y(mean) + 3); c.fillText('−' + fmtV(hi - mean), padL - 6, bot); }
    else { c.fillText(fmtV(hi), padL - 6, top + 4); c.fillText(fmtV(lo), padL - 6, bot); }
    c.textAlign = 'left';
    // trace
    c.strokeStyle = ln.color; c.lineWidth = 1.5; c.beginPath();
    var n = s1 - s0;
    if (n > pw * 2) {
      for (var x = 0; x < pw; x++) {
        var a = s0 + Math.floor(x * n / pw), b = s0 + Math.floor((x + 1) * n / pw), mn = 1e9, mx = -1e9;
        for (i = a; i < b; i++) { if (d[i] < mn) mn = d[i]; if (d[i] > mx) mx = d[i]; }
        c.moveTo(padL + x + 0.5, Y(mx)); c.lineTo(padL + x + 0.5, Y(mn) + 0.5);
      }
    } else {
      for (i = s0; i < s1; i++) { var xx = padL + (i - s0) / n * pw; if (i === s0) c.moveTo(xx, Y(d[i])); else c.lineTo(xx, Y(d[i])); }
    }
    c.stroke();
  });
  // time axis
  c.fillStyle = '#6b717c'; c.font = '10px ui-monospace,Menlo,monospace';
  var tms0 = s0 / FS * 1000, tms1 = s1 / FS * 1000;
  if (liveSnap) { tms1 = (s1 - s0) / (actx ? actx.sampleRate : FS) * 1000; tms0 = 0; }
  for (var t = 0; t <= 4; t++) {
    var tv = tms0 + (tms1 - tms0) * t / 4, tx = padL + pw * t / 4;
    c.textAlign = t === 0 ? 'left' : t === 4 ? 'right' : 'center';
    c.fillText(tv >= 1000 ? (tv / 1000).toFixed(2) + ' s' : tv.toFixed(tv < 100 ? 1 : 0) + ' ms', tx, H - 4);
  }
  c.textAlign = 'left';
  if (playMark != null && !liveSnap) { var px = padL + (playMark - s0) / (s1 - s0) * pw; if (px >= padL && px <= padL + pw) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(px, 0); c.lineTo(px, H - padB); c.stroke(); } }
}
function probeLabel(key) {
  var b = blkOfPin(key);
  if (b && b.ports) { for (var k in b.ports) if (b.ports[k] === key) return blkDef(b).name + (k === 'out' ? ' output' : ' input'); }
  return pinLabel(key);
}
function niceUp(v) { var e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; }
function fmtV(v) { var a = Math.abs(v); return a >= 1 ? v.toFixed(a >= 10 ? 1 : 2) + 'V' : (v * 1000).toFixed(a >= 0.1 ? 0 : 1) + 'mV'; }
$('winSel').addEventListener('change', drawScope);
$('scopeToggle').addEventListener('click', function () {
  var hide = !$('app').classList.contains('noscope');
  $('app').classList.toggle('noscope', hide); this.textContent = hide ? 'Show scope' : 'Hide scope';
  try { localStorage.setItem('pedalbench.noscope', hide ? '1' : ''); } catch (e) { }
  requestAnimationFrame(function () { fitView(); drawScope(); });
});
function setScopeClosed(c) {
  $('app').classList.toggle('scopeclosed', c);
  try { localStorage.setItem('pedalbench.scopeclosed', c ? '1' : ''); } catch (e) { }
  setTimeout(function () { drawScope(); render(); }, 0);
}
$('scopeClose').onclick = function () { setScopeClosed(true); };
$('scopeOpen').onclick = function () { setScopeClosed(false); };
try { if (localStorage.getItem('pedalbench.scopeclosed')) $('app').classList.add('scopeclosed'); } catch (e) { }
try { if (localStorage.getItem('pedalbench.noscope')) { $('app').classList.add('noscope'); $('scopeToggle').textContent = 'Show scope'; } } catch (e) { }
$('bin').addEventListener('wheel', function (ev) { if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) { this.scrollLeft += ev.deltaY; ev.preventDefault(); } }, { passive: false });
$('posSl').addEventListener('input', function () { $('posTxt').textContent = this.value + ' ms'; drawScope(); });
$('probeClear').addEventListener('click', function () { probe = null; render(); drawScope(); });
// ---------- resizable panels: drag the edge between the board and the side panel, or the top of the scope
(function () {
  var app = $('app');
  function setSide(w) { w = Math.max(240, Math.min(Math.round(window.innerWidth * 0.6), Math.round(w))); app.style.setProperty('--sideW', w + 'px'); return w; }
  function setScope(h) { h = Math.max(60, Math.min(Math.round(window.innerHeight * 0.6), Math.round(h))); app.style.setProperty('--scopeH', h + 'px'); return h; }
  try { var sw = +localStorage.getItem('pb-sideW'), sh = +localStorage.getItem('pb-scopeH'); if (sw) setSide(sw); if (sh) setScope(sh); } catch (e) { }
  function drag(el, onMove, key, getVal, def, setter) {
    el.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); el.setPointerCapture(ev.pointerId); el.classList.add('on');
      document.body.classList.add('resizing'); document.body.style.cursor = getComputedStyle(el).cursor;
      var sx = ev.clientX, sy = ev.clientY, v0 = getVal(), v = v0;
      function mv(e) { v = onMove(v0, e.clientX - sx, e.clientY - sy); drawScope(); placeSelBar(); }
      function up() {
        el.releasePointerCapture(ev.pointerId); el.classList.remove('on'); document.body.classList.remove('resizing'); document.body.style.cursor = '';
        el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        try { localStorage.setItem(key, v); } catch (e) { } drawScope(); render();
      }
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
    el.addEventListener('dblclick', function () { setter(def); try { localStorage.removeItem(key); } catch (e) { } drawScope(); render(); });
  }
  drag($('sideSplit'), function (v0, dx) { return setSide(v0 - dx); }, 'pb-sideW', function () { return $('side').getBoundingClientRect().width; }, 300, setSide);
  drag($('scopeSplit'), function (v0, dx, dy) { return setScope(v0 - dy); }, 'pb-scopeH', function () { return $('scope').getBoundingClientRect().height; }, 150, setScope);
})();
var rsT; window.addEventListener('resize', function () { drawScope(); clearTimeout(rsT); rsT = setTimeout(fitView, 200); });

// ---------- audio ----------
var actx = null, curSrc = null, pendingPlay = null, playMark = null, playRAF = 0;
function getAudio() {
  if (!actx) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { audioProblem('This browser can’t play sound (no Web Audio support). Try Chrome, Edge, Firefox or Safari.'); return null; }
    try { actx = new AC(); } catch (e) { audioProblem('This browser refused to start audio: ' + (e && e.message || e)); return null; }
  }
  if (actx.state !== 'running') { try { var pr = actx.resume(); if (pr && pr.catch) pr.catch(function () { }); } catch (e) { } }
  return actx;
}
// Browsers (Safari/iOS especially) only allow sound once it's been started inside a tap or key press
var audioUnlocked = false;
function unlockAudio() {
  if (audioUnlocked) return;
  var a = getAudio(); if (!a) return;
  try { var b = a.createBuffer(1, 1, 22050), s = a.createBufferSource(); s.buffer = b; s.connect(a.destination); s.start(0); audioUnlocked = true; } catch (e) { }
}
['pointerdown', 'touchend', 'keydown'].forEach(function (t) { window.addEventListener(t, unlockAudio, true); });
function audioProblem(msg) {
  setStatus(msg);
  var el = $('msgs'); if (el) { var d = document.createElement('div'); d.className = 'msg err'; d.textContent = msg; el.insertBefore(d, el.firstChild); }
}
function play(which) {
  try { playInner(which); }
  catch (e) { audioProblem('Couldn’t play: ' + (e && e.message || e)); }
}
function playInner(which) {
  var a = getAudio(); if (!a) return;
  var streaming = RT.on || $('loopChk').checked || input.mode === 'live';
  if (which === 'fx' && !streaming && (!sim.result || sim.stale || worker)) {
    if (sim.nl && sim.nl.errors.length) { flashMsg(); audioProblem('The circuit has a problem (see Circuit check), so there’s nothing to play yet.'); return; }
    pendingPlay = 'fx'; setStatus('Solving your latest change, will play when ready…'); if (!worker) scheduleSim(0); return;
  }
  if (a.state !== 'running') {
    var p = null; try { p = a.resume(); } catch (e) { }
    if (p && p.then) {
      p.then(function () { startPlayback(which); }, function () { audioProblem('Your browser is blocking sound for this page. Click Play again, and check the tab isn’t muted.'); });
      setTimeout(function () { if (a.state !== 'running') audioProblem('Sound is blocked: the browser hasn’t allowed audio yet. Click Play again; on an iPhone also check the silent switch.'); }, 1200);
      return;
    }
  }
  startPlayback(which);
}
// 1 V at the output jack = OUT_GAIN of full scale (clean guitar at 0.2 V peak plays at about half scale)
var OUT_GAIN = 3.5;
function prepBuffer(src, isFx) {
  var n = src.length, buf = actx.createBuffer(1, n, FS), ch = buf.getChannelData(0);
  // DC block
  var mean = 0, i; for (i = 0; i < Math.min(n, 4000); i++) mean += src[i]; mean /= Math.min(n, 4000);
  var x1 = 0, y1 = 0, R = 1 - 2 * Math.PI * 15 / FS, pk = 0;
  for (i = 0; i < n; i++) { var x = src[i] - mean; var y = x - x1 + R * y1; x1 = x; y1 = y; ch[i] = isFinite(y) ? y : 0; }
  var gain;
  gain = OUT_GAIN;
  if (isFx && $('matchChk').checked) { var cl = makeInput(); gain = OUT_GAIN * (rms(cl, 0) || 1e-6) / (rms(ch, 0) || 1e-6); } // same loudness as the clean guitar
  for (i = 0; i < n; i++) { var v = ch[i] * gain, av = v < 0 ? -v : v; if (av > 0.7) v = (v < 0 ? -1 : 1) * (0.7 + 0.3 * Math.tanh((av - 0.7) / 0.3)); ch[i] = v; }
  return buf;
}
function startPlayback(which) {
  if (RT.on) {
    if (RT.kind === 'starting') return;                       // already starting: ignore extra presses
    if ((which === 'fx') === !RT.bypass) { stopAll(); return; } // pressing the button that's playing stops it
    rtSetBypass(which === 'clean'); return;                   // the other button switches pedal <-> clean
  }
  if ($('loopChk').checked || input.mode === 'live') { rtStart(which); return; }
  if (curSrc) { try { curSrc.stop(); } catch (e) { } curSrc = null; }
  var src = which === 'fx' ? sim.result.out : makeInput();
  var n = src.length, buf = prepBuffer(src, which === 'fx');
  var s = actx.createBufferSource(); s.buffer = buf;
  var chain = outChain(actx); s.connect(chain.input);
  s.start(); curSrc = s; rtButtons();
  setStatus(which === 'fx' ? 'Playing pedal…' : 'Playing clean guitar…');
  var t0 = actx.currentTime;
  cancelAnimationFrame(playRAF);
  (function tick() {
    var t = actx.currentTime - t0;
    if (t > n / FS || curSrc !== s) { playMark = null; drawScope(); return; }
    playMark = t * FS; drawScope(); playRAF = requestAnimationFrame(tick);
  })();
  s.onended = function () { if (curSrc === s) { curSrc = null; rtButtons(); } };
}
function flashMsg() { var c = $('msgs').parentNode; c.style.borderColor = 'var(--err)'; setTimeout(function () { c.style.borderColor = ''; }, 900); }
$('playFx').addEventListener('click', function () { play('fx'); });
$('playClean').addEventListener('click', function () { play('clean'); });

// ---------- schematic: action bar on the selected part or wire (works with touch) ----------
function placeSelBar() {
  if (typeof renderPanel === 'function') renderPanel();
  var bar = $('selBar');
  var it = mode !== 'blocks' && sel && (sel.kind === 'part' ? partById(sel.id) : sel.kind === 'wire' ? circuit.wires.filter(function (w) { return w.id === sel.id; })[0] : null);
  if (!it) { bar.style.display = 'none'; return; }
  var wx, wy;
  if (sel.kind === 'part') { var bb = BBOX[it.type] || [-20, -20, 40, 40]; wx = it.x; wy = it.y - Math.max(Math.abs(bb[1]), 20) - 16; }
  else { var pa = pinPos(it.a), pb = pinPos(it.b); if (!pa || !pb) { bar.style.display = 'none'; return; } wx = (pa[0] + pb[0]) / 2; wy = Math.min(pa[1], pb[1]) - 16; }
  var key = sel.kind + ':' + sel.id + ':' + JSON.stringify(it.props || {});
  if (bar.contains(document.activeElement) && bar.dataset.key && bar.dataset.key.indexOf(sel.kind + ':' + sel.id + ':') === 0) { /* being edited: only move it */ }
  else {
    bar.dataset.key = key;
    bar.innerHTML = sel.kind === 'part' ? partEditHtml(it) + '<button data-sb="rot" title="Rotate (R)">⟳</button><button data-sb="flip" title="Flip (F)">⇅</button><button data-sb="del" class="danger" title="Delete (Del)">✕ Delete</button>'
      : '<button data-sb="probe" title="Show this wire on the scope">∿ Probe</button><button data-sb="del" class="danger" title="Delete (Del)">✕ Delete</button>';
  }
  bar.style.display = 'flex';
  var r = $('boardWrap').getBoundingClientRect(), sx = wx * view.s + view.tx, sy = wy * view.s + view.ty;
  sx = Math.max(bar.offsetWidth / 2 + 6, Math.min(r.width - bar.offsetWidth / 2 - 6, sx)); sy = Math.max(bar.offsetHeight + 6, Math.min(r.height - 6, sy));
  bar.style.left = sx + 'px'; bar.style.top = sy + 'px';
}
// value / model / taper editing right on the board
function partEditHtml(p) {
  var pr = p.props || {}, h = '';
  var family = { diode: 'diode', led: 'diode', npn: 'npn', pnp: 'pnp', jfet: 'jfet', opamp: 'opamp' }[p.type];
  if (family) h += '<select class="sbm" data-sbf="model" title="Model">' + Object.keys(MODELS[family]).map(function (k) { return '<option' + (k === pr.model ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select>';
  if (UNIT[p.type]) h += '<input class="sbv" data-sbf="value" type="text" spellcheck="false" value="' + esc(pr.value) + '" title="Value: type e.g. 4.7k, 4k7, 100n, 22u and press Enter"><span class="sbu">' + esc(UNIT[p.type]) + '</span>';
  if (p.type === 'pot') h += '<select class="sbm" data-sbf="taper" title="Taper"><option value="A"' + (pr.taper === 'A' ? ' selected' : '') + '>A log</option><option value="B"' + (pr.taper === 'B' ? ' selected' : '') + '>B lin</option><option value="C"' + (pr.taper === 'C' ? ' selected' : '') + '>C rev</option></select>';
  return h ? '<span class="sbedit">' + h + '</span>' : '';
}
function applyBarField(el) {
  var p = sel && sel.kind === 'part' && partById(sel.id); if (!p) return;
  var f = el.dataset.sbf;
  if (f === 'value') {
    var v = parseValue(el.value);
    if (!(v > 0)) { el.classList.add('bad'); setTimeout(function () { el.classList.remove('bad'); el.value = p.props.value; }, 700); return; }
    if (el.value.trim() === String(p.props.value)) return;
    pushUndo(); p.props.value = el.value.trim();
    toast(esc(p.ref) + ' = ' + esc(fmtValue(v, UNIT[p.type])));
  } else { if (p.props[f] === el.value) return; pushUndo(); p.props[f] = el.value; }
  $('selBar').dataset.key = ''; changed();
}
$('selBar').addEventListener('change', function (ev) { if (ev.target.dataset.sbf) applyBarField(ev.target); });
$('selBar').addEventListener('keydown', function (ev) {
  ev.stopPropagation();   // Backspace/Delete/R/F while typing must not act on the board
  if (ev.target.dataset.sbf !== 'value') return;
  if (ev.key === 'Enter') { ev.preventDefault(); applyBarField(ev.target); ev.target.blur(); }
  else if (ev.key === 'Escape') { var p = partById(sel.id); ev.target.value = p.props.value; ev.target.blur(); }
});
$('selBar').addEventListener('input', function (ev) { if (ev.target.dataset.sbf === 'value') ev.target.classList.toggle('bad', !(parseValue(ev.target.value) > 0)); });
$('selBar').addEventListener('focusin', function (ev) { if (ev.target.dataset.sbf === 'value') { ev.target.select(); ev.target._fresh = true; } });
$('selBar').addEventListener('mouseup', function (ev) { if (ev.target._fresh) { ev.preventDefault(); ev.target._fresh = false; } });
$('selBar').addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
$('selBar').addEventListener('click', function (ev) {
  var b = ev.target.closest('button'); if (!b) return;
  var a = b.dataset.sb;
  if (a === 'del') deleteSel(); else if (a === 'rot') rotateSel(); else if (a === 'flip') flipSel();
  else if (a === 'probe') { var w = circuit.wires.filter(function (x) { return x.id === sel.id; })[0]; if (w) { probe = w.a; render(); drawScope(); } }
});
/*AMPS*/
/*PANEL*/
/*PRINT*/
/*RTUI*/
/*RIFFED*/
/*PLAYERS*/
// ---------- phone layout: tabs, menu, mini transport, pinch zoom ----------
document.body.dataset.tab = 'board';
function setTab(tb) {
  document.body.dataset.tab = tb;
  document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tb); });
  if (tb === 'scope') setTimeout(drawScope, 0);
  if (tb === 'board') setTimeout(function () { render(); }, 0);
}
document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { setTab(b.dataset.tab); }); });
$('moreBtn').addEventListener('click', function (ev) { ev.stopPropagation(); document.body.classList.toggle('moreOpen'); });
document.addEventListener('click', function (ev) {
  if (!document.body.classList.contains('moreOpen')) return;
  var inMenu = ev.target.closest && ev.target.closest('#hmore');
  if (!inMenu || ev.target.closest('button')) document.body.classList.remove('moreOpen');
});
$('mClean').addEventListener('click', function () { play('clean'); });
$('mFx').addEventListener('click', function () { play('fx'); });
$('mStop').addEventListener('click', function () { $('stopBtn').click(); });
// two-finger pinch to zoom, two-finger drag to pan (works in both views)
(function () {
  var pts = {}, pinch = null;
  function count() { return Object.keys(pts).length; }
  function pair() { var k = Object.keys(pts); return [pts[k[0]], pts[k[1]]]; }
  svg.addEventListener('pointerdown', function (ev) {
    if (ev.pointerType !== 'touch') return;
    pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    if (count() === 2) {
      var p = pair();
      pinch = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), cx: (p[0].x + p[1].x) / 2, cy: (p[0].y + p[1].y) / 2, s: view.s, tx: view.tx, ty: view.ty };
      cancelBoardGesture();
      ev.stopImmediatePropagation();
    }
  }, true);
  svg.addEventListener('pointermove', function (ev) {
    if (!pts[ev.pointerId]) return;
    pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    if (!pinch || count() < 2) return;
    ev.stopImmediatePropagation();
    var p = pair(), d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), cx = (p[0].x + p[1].x) / 2, cy = (p[0].y + p[1].y) / 2;
    var r = svg.getBoundingClientRect(), ns = Math.max(0.25, Math.min(4, pinch.s * d / Math.max(pinch.d, 1)));
    var wx = (pinch.cx - r.left - pinch.tx) / pinch.s, wy = (pinch.cy - r.top - pinch.ty) / pinch.s;
    view.s = ns; view.tx = cx - r.left - wx * ns; view.ty = cy - r.top - wy * ns;
    $('world').setAttribute('transform', 'translate(' + view.tx + ' ' + view.ty + ') scale(' + view.s + ')'); placeSelBar();
  }, true);
  function up(ev) {
    if (!pts[ev.pointerId]) return;
    delete pts[ev.pointerId];
    if (pinch) { ev.stopImmediatePropagation(); if (count() === 0) { pinch = null; render(); } }
  }
  svg.addEventListener('pointerup', up, true);
  svg.addEventListener('pointercancel', up, true);
})();
function cancelBoardGesture() {
  if (drag && drag.kind === 'part' && drag.moved) { undo(); }
  drag = null; wiring = null; $('tempG').innerHTML = ''; svg.classList.remove('panning');
  if (typeof blkCancel === 'function') blkCancel();
}
// ---------- play controls ----------
function buildNoteSel() {
  var s = $('noteSel'), h = '';
  if (input.mode === 'note') {
    for (var m = 40; m <= 76; m++) h += '<option value="' + m + '"' + (m === input.note ? ' selected' : '') + '>' + midiName(m) + (OPEN[m] ? ' · ' + OPEN[m] : '') + ' (' + (440 * Math.pow(2, (m - 69) / 12)).toFixed(0) + ' Hz)</option>';
  } else if (input.mode === 'riff') {
    RIFF_NAMES.forEach(function (k) { h += '<option' + (k === input.riff ? ' selected' : '') + '>' + k + '</option>'; });
  } else {
    Object.keys(CHORDS).forEach(function (k) { h += '<option' + (k === input.chord ? ' selected' : '') + '>' + k + '</option>'; });
  }
  s.innerHTML = h;
}
$('modeSeg').addEventListener('click', function (ev) {
  var b = ev.target.closest('button'); if (!b) return;
  var was = input.mode;
  input.mode = b.dataset.m;
  if (RT.on && (was === 'live') !== (input.mode === 'live')) rtStop();
  Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
  var isRec = input.mode === 'rec', isLive = input.mode === 'live';
  document.querySelectorAll('.synthOnly').forEach(function (e) { e.style.display = isRec || isLive ? 'none' : ''; });
  if (!isRec && !isLive && typeof renderPlayerInfo === 'function') renderPlayerInfo();
  document.querySelector('.recOnly').style.display = isRec ? '' : 'none';
  document.querySelector('.liveOnly').style.display = isLive ? '' : 'none';
  $('loopRow').style.display = isLive ? 'none' : '';
  $('levelLbl').textContent = isRec || isLive ? 'Input level' : 'Pick strength';
  if (!isRec && !isLive) buildNoteSel();
  inputChanged();
});
$('pickupSel').addEventListener('change', function () { input.pickup = this.value; inputChanged(); });
$('pickSeg').addEventListener('click', function (ev) {
  var b = ev.target.closest('button'); if (!b) return;
  input.pick = b.dataset.h;
  Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
  inputChanged();
});
$('recBtn').addEventListener('click', function () { $('recFile').click(); });
$('recFile').addEventListener('change', function () { var f = this.files[0]; if (f) loadRecording(f); this.value = ''; });
$('noteSel').addEventListener('change', function () { if (input.mode === 'note') input.note = +this.value; else if (input.mode === 'riff') input.riff = this.value; else input.chord = this.value; inputChanged(); });
$('levelSl').addEventListener('input', function () { input.level = +this.value; $('levelTxt').textContent = input.level.toFixed(2) + ' V'; if (RT.on && RT.live) rtInputChanged(); });
$('levelSl').addEventListener('change', function () { if (input.mode !== 'live') inputChanged(); });
function inputChanged() { makeInput(); sim.result = null; drawScope(); scheduleSim(50); if (RT) rtInputChanged(); }

// ---------- header ----------
(function () {
  var h = '<optgroup label="Block designs">'; Object.keys(BLOCK_PRESETS).forEach(function (k) { h += '<option value="B:' + k + '">' + BLOCK_PRESETS[k].name.replace('Blocks: ', '') + '</option>'; });
  h += '</optgroup><optgroup label="Schematics">'; Object.keys(EXAMPLES).forEach(function (k) { h += '<option value="' + k + '">' + EXAMPLES[k].name.replace(' (starter)', '') + '</option>'; });
  h += '</optgroup>';
  $('exSel').innerHTML = h;
})();
function loadExample() {
  var v = $('exSel').value; pushUndo();
  var isBlocks = v.indexOf('B:') === 0, keepAmp = JSON.parse(JSON.stringify(ampOf()));
  if (!isBlocks && mode === 'blocks') setMode('schematic');   // schematic examples are drawn as schematics
  if (isBlocks && mode === 'schematic') setMode('blocks');     // block designs open in Blocks view
  if (isBlocks) loadCircuit(buildPreset(BLOCK_PRESETS[v.slice(2)]), true);
  else loadCircuit(expandExample(EXAMPLES[v]), true);
  circuit.amp = keepAmp; ampChanged(); syncAmpSel(); render(); renderKnobs(); if (mode === 'blocks') fitView();
  current.id = null; current.name = $('exSel').selectedOptions[0].textContent.replace(' (starter)', ''); current.dirty = false; showDocName(); persist();
  if (!(RT && RT.on)) setStatus('Loaded “' + current.name + '” (Undo brings back what you had)');
}
$('exSel').addEventListener('change', loadExample);
$('exLoad').addEventListener('click', loadExample);
document.querySelectorAll('#modeSw button').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.mode); }); });
$('undoBtn').addEventListener('click', undo);
$('redoBtn').addEventListener('click', redo);
$('supplySel').addEventListener('change', function () { supply = +this.value; changed(); });
$('biasChk').addEventListener('change', function () { showBias = this.checked; render(); });
// ---------- grid, snap and the incomplete-connection notifier
function connIssues() {
  var out = [];
  if (mode === 'blocks') {
    blkOpenPorts().forEach(function (o) {
      var T = BLOCKS[o.b.type], nm = T ? T.name : o.b.type, PL = T && T.portLabels;
      var what = o.pt === 'out' ? 'output' : (PL && PL[o.pt] ? PL[o.pt] + ' input' : (o.pt === 'in' ? 'input' : 'input ' + o.pt.replace(/^in/, '')));
      out.push({ at: blkPortPos(o.b, o.pt), text: nm + ': ' + what + ' not connected' });
    });
  } else {
    circuit.parts.forEach(function (p) {
      if (p.type === 'gnd' || p.type === 'vcc') return;
      pinPositions(p).forEach(function (q, i) { if (!pinConn[p.id + ':' + i]) out.push({ at: q, text: p.ref + ' ' + ((PINNAMES[p.type] || [])[i] || 'pin ' + (i + 1)) + ' not connected' }); });
    });
  }
  return out;
}
var connIdx = 0;
function updateConnWarn() {
  var el = $('connWarn'); if (!el) return;
  var n = connIssues().length;
  if (!n) { el.classList.remove('show'); connIdx = 0; return; }
  el.textContent = '⚠ ' + n + (mode === 'blocks' ? ' block connection' + (n > 1 ? 's' : '') + ' missing' : ' pin' + (n > 1 ? 's' : '') + ' not connected') + ' · show';
  el.classList.add('show');
}
function showNextConn() {
  var L = connIssues(); if (!L.length) return;
  var it = L[connIdx++ % L.length], r = svg.getBoundingClientRect();
  if (view.s < 0.8) view.s = 0.8;
  view.tx = r.width / 2 - it.at[0] * view.s; view.ty = r.height / 2 - it.at[1] * view.s;
  render();
  var NS = 'http://www.w3.org/2000/svg';
  [0, 350].forEach(function (d) { setTimeout(function () { var c = document.createElementNS(NS, 'circle'); c.setAttribute('class', 'flashring'); c.setAttribute('cx', it.at[0]); c.setAttribute('cy', it.at[1]); c.setAttribute('r', 6); $('world').appendChild(c); setTimeout(function () { c.remove(); }, 1300); }, d); });
  toast(it.text + (L.length > 1 ? ' (' + ((connIdx - 1) % L.length + 1) + ' of ' + L.length + ')' : ''));
}
var gridOn = true; try { gridOn = localStorage.getItem('pb-grid') !== '0'; } catch (e) { }
function syncGridBtns() {
  svg.classList.toggle('nogrid', !gridOn);
  $('gridBtn').classList.toggle('on', gridOn); $('snapBtn').classList.toggle('on', blkSnapOn);
}
$('gridBtn').onclick = function () { gridOn = !gridOn; try { localStorage.setItem('pb-grid', gridOn ? '1' : '0'); } catch (e) { } syncGridBtns(); };
$('snapBtn').onclick = function () {
  blkSnapOn = !blkSnapOn; try { localStorage.setItem('pb-snap', blkSnapOn ? '1' : '0'); } catch (e) { } syncGridBtns();
  toast(blkSnapOn ? 'Blocks snap to the grid when you move them.' : 'Snap off: blocks move freely.');
};
$('connWarn').onclick = showNextConn;
syncGridBtns();
var renderNoWarn = render;
render = function () { renderNoWarn(); updateConnWarn(); };
$('zIn').onclick = function () { zoomAt(1.2); }; $('zOut').onclick = function () { zoomAt(1 / 1.2); }; $('zFit').onclick = fitView;
$('helpBtn').onclick = function () { $('help').style.display = 'flex'; };
$('helpClose').onclick = function () { $('help').style.display = 'none'; };
$('help').addEventListener('click', function (ev) { if (ev.target === this) this.style.display = 'none'; });
/*SAVEUI*/

// ---------- persistence ----------
var STORE = 'pedalbench.v1';
var noPersist = true;
function persist() { if (noPersist) return; try { localStorage.setItem(STORE, JSON.stringify({ circuit: circuit, supply: supply, doc: current })); } catch (e) { } }
function changed() { render(); renderSide(); persist(); scheduleSim(); markDirty(); }

// ---------- boot ----------
buildBin(); buildNoteSel(); updateUndoBtns();
var saved = null; try { saved = localStorage.getItem(STORE); } catch (e) { }
var starter = buildPreset(BLOCK_PRESETS.starter);
loadCircuit(JSON.parse(JSON.stringify(starter)), false);
$('app').classList.add('blocksMode'); buildBin();
noPersist = false;
current.dirty = false; showDocName();
requestAnimationFrame(function () { fitView(); drawScope(); });
if (saved) {
  try {
    var so = JSON.parse(saved);
    if (so && so.circuit && JSON.stringify(so.circuit) !== JSON.stringify(starter)) {
      $('restoreBar').style.display = 'flex';
      $('restoreBtn').onclick = function () { pushUndo(); if (so.supply) { supply = +so.supply; $('supplySel').value = String(supply); } loadCircuit(so.circuit, true); if (mode === 'blocks') fitView(); if (so.doc && so.doc.name) { current.id = so.doc.id || null; current.name = String(so.doc.name); current.dirty = !!so.doc.dirty; showDocName(); persist(); } $('restoreBar').style.display = 'none'; };
      $('restoreX').onclick = function () { $('restoreBar').style.display = 'none'; };
    }
  } catch (e) { }
}
// expose for testing
window.__pb = { changed: function () { changed(); }, get sim() { return sim; }, get circuit() { return circuit; }, play: play, setMode: setMode, get mode() { return mode; }, get rt() { return RT; }, printDoc: function (w) { $('printDoc').innerHTML = buildPrintDoc(w || { sch: 1, blk: 1, bom: 1 }); return $('printDoc').querySelectorAll('.psheet').length; }, ampTest: function (model, set, sig) {
    // render a signal through one amp model offline; returns loudness and harmonic distortion
    var A = Object.assign(ampDefaults(model), set || {}), x = sig === 'sine' ? null : makeInput();
    var n = x ? x.length : FS, oc = new OfflineAudioContext(2, n, FS), buf = oc.createBuffer(1, n, FS), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (x ? x[i] : (set && set._amp || 0.2) * Math.sin(2 * Math.PI * 220 * i / FS)) * OUT_GAIN;
    var src = oc.createBufferSource(); src.buffer = buf; var amp = buildAmp(oc, A); src.connect(amp.input); amp.output.connect(oc.destination); src.start();
    return oc.startRendering().then(function (r) {
      var L = r.getChannelData(0), R = r.getChannelData(1), s0 = Math.round(n * 0.25), e = 0, eR = 0, pk = 0;
      for (var i = s0; i < n; i++) { e += L[i] * L[i]; eR += R[i] * R[i]; pk = Math.max(pk, Math.abs(L[i])); }
      var res = { rms: Math.sqrt(e / (n - s0)), rmsR: Math.sqrt(eR / (n - s0)), pk: pk };
      if (!x) { var h = []; for (var k = 1; k <= 6; k++) { var c = 0, s = 0, w = 2 * Math.PI * 220 * k / FS; for (i = s0; i < n; i++) { c += L[i] * Math.cos(w * i); s += L[i] * Math.sin(w * i); } h.push(Math.hypot(c, s)); }
        var hs = 0; for (k = 1; k < 6; k++) hs += h[k] * h[k]; res.thd = Math.sqrt(hs) / h[0]; }
      return res;
    });
  }, dbg: function () { return { workers: liveWorkers.length, master: !!masterBus, on: RT.on, kind: RT.kind, fx: $('playFx').textContent }; }, changed: function () { changed(); }, tap: function () { if (!RT.chain) return null; if (!RT.an) { RT.an = actx.createAnalyser(); RT.an.fftSize = 8192; } RT.chain.vol.connect(RT.an); var d = new Float32Array(8192); RT.an.getFloatTimeDomainData(d); var s = 0; for (var i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / d.length); } };
})();
