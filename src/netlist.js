// ===== Part models, value parsing, netlist builder (main thread) =====
var MODELS = {
  diode: {
    '1N4148': { is: 2.52e-9, n: 1.752, desc: 'Silicon signal diode, ~0.6 V' },
    '1N914': { is: 2.6e-9, n: 1.75, desc: 'Silicon signal diode, ~0.6 V' },
    '1N34A': { is: 2e-7, n: 1.3, desc: 'Germanium diode, ~0.3 V, soft clipping' },
    '1N5817': { is: 3e-6, n: 1.1, desc: 'Schottky diode, ~0.2 V' },
    'LED red': { is: 1e-20, n: 1.6, desc: 'Red LED, ~1.7 V, loud & open' }
  },
  npn: {
    '2N3904': { is: 6.7e-15, bf: 250, br: 0.7, desc: 'General-purpose silicon NPN' },
    '2N5088': { is: 5e-15, bf: 500, br: 1, desc: 'High-gain silicon NPN' },
    'BC109': { is: 1.8e-14, bf: 300, br: 2, desc: 'Classic silicon fuzz NPN' }
  },
  pnp: {
    '2N3906': { is: 1.4e-15, bf: 180, br: 4, desc: 'General-purpose silicon PNP' },
    'AC128': { is: 1e-7, bf: 90, br: 5, desc: 'Germanium PNP, vintage fuzz' },
    'NKT275': { is: 6e-8, bf: 75, br: 4, desc: 'Germanium PNP, vintage fuzz' }
  },
  jfet: {
    'J201': { idss: 0.6e-3, vto: -0.8, lambda: 0.01, desc: 'Low-cutoff N-JFET, amp-like stages' },
    '2N5457': { idss: 3e-3, vto: -1.8, lambda: 0.01, desc: 'N-JFET, buffers & boosters' }
  },
  opamp: {
    'TL072': { gbw: 3e6, slew: 13e6, a0: 2e5, head: 1.5, desc: 'Low-noise JFET-input op-amp' },
    'JRC4558': { gbw: 3e6, slew: 1.7e6, a0: 1e5, head: 1.1, desc: 'Classic overdrive op-amp' },
    'LM308': { gbw: 1e6, slew: 0.3e6, a0: 1e5, head: 1.0, desc: 'Slow, gritty distortion op-amp' },
    'LM741': { gbw: 1e6, slew: 0.5e6, a0: 2e5, head: 2.0, desc: 'Old general-purpose op-amp' },
    'OPA2134': { gbw: 8e6, slew: 20e6, a0: 1e6, head: 1.0, desc: 'TI audio op-amp, popular TL072/4558 upgrade. 8 MHz, 20 V/µs' },
    'OPA1642': { gbw: 11e6, slew: 20e6, a0: 2e6, head: 0.3, desc: 'TI low-noise JFET audio op-amp, near rail-to-rail output. 11 MHz, 20 V/µs' },
    'OPA124': { gbw: 1.5e6, slew: 1.6e6, a0: 1.8e6, head: 3.0, rout: 100, desc: 'Burr-Brown precision FET op-amp. Rated for ±5 V (10 V) minimum, so 9 V is below spec' }
  }
};

var PREFIX = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9, R: 1 };
function parseValue(str) {
  if (typeof str === 'number') return str;
  var s = String(str).trim().replace(/\s+/g, '').replace(/(ohms?|Ω|F|H)$/i, '');
  if (!s) return NaN;
  // 4k7 style
  var m = s.match(/^(\d+)([pnuµmkKMGR])(\d+)$/);
  if (m) return parseFloat(m[1] + '.' + m[3]) * PREFIX[m[2]];
  m = s.match(/^([0-9]*\.?[0-9]+(?:e[-+]?\d+)?)([pnuµmkKMGR]?)$/);
  if (!m) return NaN;
  return parseFloat(m[1]) * (m[2] ? PREFIX[m[2]] : 1);
}
function fmtValue(v, unit) {
  if (!isFinite(v)) return '?';
  var a = Math.abs(v), pre = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  for (var i = 0; i < pre.length; i++) {
    if (a >= pre[i][0] * 0.9999 || i === pre.length - 1) {
      var x = v / pre[i][0];
      var s = x >= 100 ? x.toFixed(0) : x >= 10 ? (+x.toFixed(1)).toString() : (+x.toFixed(2)).toString();
      return s + pre[i][1] + (unit || '');
    }
  }
}

function crushBits(k) { return Math.max(2, Math.round(16 - 1.4 * Math.max(0, Math.min(10, k)))); }
function crushHold(k) { return Math.max(1, Math.round(Math.exp(Math.log(40) * Math.max(0, Math.min(10, k)) / 10))); }
function revMs(t) { return 200 + 100 * Math.max(0, Math.min(10, t)); }
function envGain(t) { return 60 * Math.pow(10, (Math.max(0, Math.min(10, t)) - 5) / 8); }
function envRelMs(t) { return 40 * Math.pow(15, Math.max(0, Math.min(10, t)) / 10); }
function lfoHz(t) { return 0.1 * Math.exp(Math.log(80) * Math.max(0, Math.min(10, t)) / 10); }
function gateThrDb(t) { return -80 + 6 * Math.max(0, Math.min(10, t)); }   // noise gate threshold: -80 to -20 dBV (peak)
function gateRelMs(t) { return 10 * Math.pow(60, Math.max(0, Math.min(10, t)) / 10); } // 10-600 ms close time
function preMs(t) { return 25 * Math.max(0, Math.min(10, t)); }   // pre-delay: 0-250 ms, linear
function delayMs(t) { return 30 * Math.exp(Math.log(800 / 30) * Math.max(0, Math.min(10, t)) / 10); }
function potTaper(p, taper) {
  p = Math.max(0, Math.min(1, p));
  if (taper === 'A') return (Math.pow(10, 2 * p) - 1) / 99; // audio/log
  if (taper === 'C') return 1 - (Math.pow(10, 2 * (1 - p)) - 1) / 99; // reverse log
  return p;
}

// Pin layout per type (local coords, grid 20)

// ---------- chip registry: behavioural chips defined in one place ----------
// knobs: [prop, label, default, toReal(v) -> {v, u, text}] ; build(props) -> DSP element parameters
function lg(a, b, t) { return a * Math.pow(b / a, Math.max(0, Math.min(10, t)) / 10); }
function knv(pr, k, d) { return pr[k] == null ? d : +pr[k]; }
var PITCH_STEPS = [-24, -12, -7, -5, -2, 0, 2, 5, 7, 12, 24];
function pitchSemis(t) { return PITCH_STEPS[Math.round(Math.max(0, Math.min(10, t)))]; }
function semisText(s) { if (s === 0) return 'unison'; var a = Math.abs(s), n = a === 24 ? '2 oct' : a === 12 ? '1 oct' : a === 7 ? '5th' : a === 5 ? '4th' : a === 2 ? 'whole step' : a + ' st'; return (s > 0 ? '+' : '−') + n; }
var TAPE_MODES = ['', 'head 1', 'head 2', 'head 3', 'heads 1+2', 'heads 2+3', 'heads 1+3', 'heads 1+2+3'];
var CHIPDEF = {
  chorus: { name: 'Chorus chip', ref: 'CH', label: 'CHORUS', ds: 'BBD-style chorus (like a Boss CE-2)',
    desc: 'A chorus chip, modelled as one part (like the bucket-brigade delay chip and LFO in a Boss CE-2): it mixes your signal with a copy delayed by a few milliseconds, with the delay swept slowly up and down, so the copy goes slightly in and out of tune. The delayed copy is darkened like a BBD.',
    knobs: [['rate', 'Rate', 4, function (v) { var h = lg(0.2, 6, v); return { v: h, u: 'Hz', text: (h < 1 ? h.toFixed(2) : h.toFixed(1)) + ' Hz' }; }], ['depth', 'Depth', 5], ['mix', 'Mix', 7]],
    build: function (pr) { return { kind: 'chorus', rate: lg(0.2, 6, knv(pr, 'rate', 4)), depth: 0.0002 + 0.0045 * knv(pr, 'depth', 5) / 10, mix: knv(pr, 'mix', 7) / 10, dryG: 1 - 0.3 * knv(pr, 'mix', 7) / 10 }; } },
  ringmod: { name: 'Ring modulator chip', ref: 'RM', label: 'RING MOD', ds: 'Multiplies the signal by a tone: bells, robots',
    desc: 'A ring modulator, modelled as one part (an oscillator and a four-quadrant multiplier, the job a diode ring does in a vintage unit): the output is your signal times a sine-wave carrier, so every note becomes the sum and difference of its frequencies with the carrier — metallic, bell-like and out of key.',
    knobs: [['freq', 'Frequency', 5, function (v) { var h = lg(30, 2000, v); return { v: h, u: 'Hz', text: h < 100 ? h.toFixed(1) + ' Hz' : Math.round(h) + ' Hz' }; }], ['mix', 'Mix', 10]],
    build: function (pr) { var m = knv(pr, 'mix', 10) / 10; return { kind: 'ring', freq: lg(30, 2000, knv(pr, 'freq', 5)), mix: m, dryG: 1 - m }; } },
  comp: { name: 'Compressor chip', ref: 'CP', label: 'COMP', ds: 'Evens out volume, adds sustain (Dyna Comp style)',
    desc: 'A compressor, modelled as one part (the detector and gain cell that an OTA does in an MXR Dyna Comp or Ross): it turns loud picking down and lets quiet notes and decaying tails come up, so chords sustain and the volume stays even. Sustain sets how hard it squeezes, Attack how quickly it reacts (slow lets the pick click through), Level the output.',
    knobs: [['sus', 'Sustain', 5, function (v) { return { v: 2 + 1.8 * v, u: ':1', text: (2 + 1.8 * v).toFixed(1) + ':1' }; }], ['att', 'Attack', 4, function (v) { var a = lg(1, 50, v); return { v: a, u: 'ms', text: a.toFixed(a < 10 ? 1 : 0) + ' ms' }; }], ['lvl', 'Level', 5, function (v) { var d = (v - 5) * 2.4; return { v: d, u: 'dB', text: (d > 0 ? '+' : '') + d.toFixed(1) + ' dB' }; }]],
    build: function (pr) { var s = knv(pr, 'sus', 5); return { kind: 'comp', ratio: 2 + 1.8 * s, thr: Math.pow(10, (-24 - 2.2 * s) / 20), att: lg(1, 50, knv(pr, 'att', 4)) / 1000, rel: 0.25, lvl: Math.pow(10, (knv(pr, 'lvl', 5) - 5) * 2.4 / 20), dryG: 0 }; } },
  geq: { name: '7-band EQ chip', ref: 'EQ', label: '7-BAND EQ', ds: 'Graphic EQ: 100 Hz to 6.4 kHz sliders',
    desc: 'A 7-band graphic equaliser, modelled as one part (the band filters a Boss GE-7 builds from gyrators): seven sliders at 100, 200, 400, 800 Hz and 1.6, 3.2, 6.4 kHz, each ±15 dB, plus an overall Level (±15 dB). 5 is flat.',
    knobs: [['b1', '100', 5, eqT], ['b2', '200', 5, eqT], ['b3', '400', 5, eqT], ['b4', '800', 5, eqT], ['b5', '1.6k', 5, eqT], ['b6', '3.2k', 5, eqT], ['b7', '6.4k', 5, eqT], ['lvl', 'Level', 5, eqT]],
    build: function (pr) { var g = []; for (var i = 1; i <= 7; i++) g.push((knv(pr, 'b' + i, 5) - 5) * 3); return { kind: 'geq', gains: g.join(','), lvl: Math.pow(10, (knv(pr, 'lvl', 5) - 5) * 3 / 20), dryG: 0 }; } },
  pitch: { name: 'Pitch shifter chip', ref: 'PS', label: 'PITCH', ds: 'Whammy-style pitch shift with a treadle',
    desc: 'A pitch shifter, modelled as one part (the DSP inside a Whammy-style pedal): it re-plays your signal faster or slower from a short memory, crossfading two read heads so the shift is continuous. Interval picks how far the pedal shifts at full treadle; Position is the treadle (0 = no shift, 10 = the full interval — sweep it for dive bombs and octave screams); Mix blends the dry signal back in for harmonies.',
    knobs: [['intv', 'Interval', 9, function (v) { var s = pitchSemis(v); return { v: s, u: 'st', text: semisText(s) }; }], ['pos', 'Position', 10, function (v) { return { v: v * 10, u: '%', text: Math.round(v * 10) + '%' }; }], ['mix', 'Mix', 10]],
    build: function (pr) { var m = knv(pr, 'mix', 10) / 10; return { kind: 'pitch', semis: pitchSemis(knv(pr, 'intv', 9)) * knv(pr, 'pos', 10) / 10, mix: m, dryG: 1 - m }; } },
  tape: { name: 'Tape echo chip', ref: 'TE', label: 'TAPE ECHO', ds: 'Space Echo–style tape delay with 3 heads',
    desc: 'A tape echo, modelled as one part (the tape loop, record head and three playback heads of a Roland Space Echo–style machine): repeats come off up to three heads at 1×, 2× and 3× the repeat time, each pass through the tape gets darker and slightly saturated, and the tape speed wobbles a little (wow and flutter). Intensity is the feedback — past about 8 it runs away into the classic self-oscillation.',
    knobs: [['time', 'Repeat', 5, function (v) { var t = lg(60, 400, v); return { v: t, u: 'ms', text: Math.round(t) + ' ms' }; }], ['inten', 'Intensity', 5], ['echo', 'Echo', 6], ['mode', 'Mode', 7, function (v) { var k = Math.max(1, Math.min(7, Math.round(1 + v * 0.6))); return { v: k, u: '', text: TAPE_MODES[k] }; }]],
    build: function (pr) { return { kind: 'tape', tms: lg(60, 400, knv(pr, 'time', 5)), fb: 1.15 * knv(pr, 'inten', 5) / 10, echo: knv(pr, 'echo', 6) / 10 * 1.2, mode: Math.max(1, Math.min(7, Math.round(1 + knv(pr, 'mode', 7) * 0.6))), dryG: 1 }; } }
};
function eqT(v) { var d = Math.round((v - 5) * 30) / 10; return { v: d, u: 'dB', text: (d > 0 ? '+' : '') + d + 'dB' }; }
Object.keys(CHIPDEF).forEach(function (k) {
  var C = CHIPDEF[k];
  C.knobs.forEach(function (kn) { if (!kn[3]) kn[3] = function (v) { return null; }; });
});
var CTL_BASE = ['pos', 'on', 'time', 'repeats', 'mix', 'bits', 'rate', 'decay', 'sens', 'thr'];
function ctlProps() { var o = CTL_BASE.slice(); Object.keys(CHIPDEF).forEach(function (k) { CHIPDEF[k].knobs.forEach(function (kn) { if (o.indexOf(kn[0]) < 0) o.push(kn[0]); }); }); return o; }
var PINDEF = {
  resistor: [[-40, 0], [40, 0]],
  cap: [[-40, 0], [40, 0]],
  ecap: [[-40, 0], [40, 0]],
  inductor: [[-40, 0], [40, 0]],
  diode: [[-40, 0], [40, 0]],
  led: [[-40, 0], [40, 0]],
  npn: [[-40, 0], [20, -40], [20, 40]],
  pnp: [[-40, 0], [20, -40], [20, 40]],
  jfet: [[-40, 0], [20, -40], [20, 40]],
  opamp: [[-40, -20], [-40, 20], [40, 0]],
  pot: [[-40, 0], [0, 40], [40, 0]],
  switch: [[-40, 0], [40, 0]],
  delay: [[-40, 0], [40, 0]], gate: [[-40, 0], [40, 0]], predelay: [[-40, 0], [40, 0]], crusher: [[-40, 0], [40, 0]], revreverb: [[-40, 0], [40, 0]],
  lfo: [[40, 0]], envf: [[-40, 0], [40, 0]], vcr: [[-40, 0], [40, 0], [0, 40]],
  injack: [[40, 0]],
  outjack: [[-40, 0]],
  gnd: [[0, -20]],
  vcc: [[0, 20]]
};
var PINNAMES = {
  resistor: ['1', '2'], cap: ['1', '2'], ecap: ['+', '−'], inductor: ['1', '2'],
  diode: ['anode', 'cathode'], led: ['anode', 'cathode'],
  npn: ['base', 'collector', 'emitter'], pnp: ['base', 'collector', 'emitter'],
  jfet: ['gate', 'drain', 'source'], opamp: ['+ input', '− input', 'output'],
  pot: ['lug 1', 'wiper (lug 2)', 'lug 3'], switch: ['1', '2'],
  delay: ['in', 'out'], gate: ['in', 'out'], predelay: ['in', 'out'], crusher: ['in', 'out'], revreverb: ['in', 'out'], lfo: ['out'], envf: ['in', 'out'], vcr: ['1', '2', 'control'], injack: ['tip'], outjack: ['tip'], gnd: ['ground'], vcc: ['+V']
};

function xform(part, lx, ly) {
  if (part.flip) ly = -ly;
  var r = ((part.rot || 0) % 4 + 4) % 4, x = lx, y = ly;
  for (var i = 0; i < r; i++) { var t = x; x = -y; y = t; }
  return [part.x + x, part.y + y];
}
function pinPositions(part) {
  return PINDEF[part.type].map(function (p) { return xform(part, p[0], p[1]); });
}

// Build netlist. Returns {nets, pinNet, job, errors, warnings, outNet, inNet}
Object.keys(CHIPDEF).forEach(function (k) { PINDEF[k] = [[-40, 0], [40, 0]]; PINNAMES[k] = ['in', 'out']; });
// [input pin, output pin] a block passes the signal between when bypassed, or null if it can't be bypassed
function blkPassPorts(b) {
  if (!b || !b.ports || !b.ports.out || b.type === 'loose') return null;
  var k = b.ports.in ? 'in' : Object.keys(b.ports).filter(function (k) { return /^in/.test(k); })[0];
  return k ? [b.ports[k], b.ports.out] : null;
}
function buildNetlist(circuit, vcc) {
  var parent = {};
  function find(a) { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; }
  function union(a, b) { a = find(a); b = find(b); if (a !== b) parent[a] = b; }
  var posMap = {};
  var parts = circuit.parts;
  // Passthrough (bypassed) blocks: leave their circuit out and join the block's input straight to its output
  var byp = (circuit.blocks || []).filter(function (b) { return b.bypass && blkPassPorts(b); });
  if (byp.length) {
    var gone = {}; byp.forEach(function (b) { gone[b.id] = 1; });
    parts = parts.filter(function (p) { return !gone[p.blk]; });
    byp.forEach(function (b) { var pp = blkPassPorts(b); parent[pp[0]] = pp[0]; parent[pp[1]] = pp[1]; });
  }
  parts.forEach(function (p) {
    pinPositions(p).forEach(function (pos, i) {
      var key = p.id + ':' + i; parent[key] = key;
      var pk = pos[0] + ',' + pos[1];
      if (posMap[pk]) union(key, posMap[pk]); else posMap[pk] = key;
    });
  });
  var errors = [], warnings = [];
  circuit.wires.forEach(function (w) {
    if (parent[w.a] === undefined || parent[w.b] === undefined) return;
    union(w.a, w.b);
  });
  if (byp && byp.length) byp.forEach(function (b) { var pp = blkPassPorts(b); union(pp[0], pp[1]); });
  // classify roots
  var rootInfo = {};
  function info(r) { return rootInfo[r] || (rootInfo[r] = { gnd: false, vcc: false, input: false, pins: [] }); }
  parts.forEach(function (p) {
    PINDEF[p.type].forEach(function (_, i) {
      var key = p.id + ':' + i, r = find(key), inf = info(r);
      inf.pins.push(key);
      if (p.type === 'gnd') inf.gnd = true;
      if (p.type === 'vcc') inf.vcc = true;
      if (p.type === 'injack') inf.input = true;
    });
  });
  var netOf = {}, nNets = 1, fixed = [];
  var roots = Object.keys(rootInfo);
  roots.forEach(function (r) {
    var inf = rootInfo[r];
    var kinds = (inf.gnd ? 1 : 0) + (inf.vcc ? 1 : 0) + (inf.input ? 1 : 0);
    if (kinds > 1) {
      var names = [];
      if (inf.gnd) names.push('ground'); if (inf.vcc) names.push('+V supply'); if (inf.input) names.push('input jack');
      errors.push('Short circuit: ' + names.join(' and ') + ' are wired together.');
    }
    if (inf.gnd) { netOf[r] = 0; return; }
    netOf[r] = nNets++;
    if (inf.vcc) fixed.push({ net: netOf[r], v: vcc });
    else if (inf.input) fixed.push({ net: netOf[r], v: 0, isInput: true });
  });
  var pinNet = {};
  Object.keys(parent).forEach(function (k) { pinNet[k] = netOf[find(k)]; });
  function N(p, i) { return pinNet[p.id + ':' + i]; }
  var els = [], inNet = -1, outNet = -1, nIn = 0, nOut = 0;
  parts.forEach(function (p) {
    var pr = p.props || {};
    switch (p.type) {
      case 'resistor': {
        var R = parseValue(pr.value);
        if (!(R > 0)) { errors.push(p.ref + ': bad resistance "' + pr.value + '"'); break; }
        els.push({ t: 'R', a: N(p, 0), b: N(p, 1), g: 1 / R }); break;
      }
      case 'cap': case 'ecap': {
        var C = parseValue(pr.value);
        if (!(C > 0)) { errors.push(p.ref + ': bad capacitance "' + pr.value + '"'); break; }
        els.push({ t: 'C', a: N(p, 0), b: N(p, 1), c: C }); break;
      }
      case 'inductor': {
        var L = parseValue(pr.value);
        if (!(L > 0)) { errors.push(p.ref + ': bad inductance "' + pr.value + '"'); break; }
        els.push({ t: 'L', a: N(p, 0), b: N(p, 1), l: L }); break;
      }
      case 'diode': case 'led': {
        var dm = MODELS.diode[pr.model] || MODELS.diode['1N4148'];
        els.push({ t: 'D', a: N(p, 0), k: N(p, 1), is: dm.is, n: dm.n }); break;
      }
      case 'npn': case 'pnp': {
        var qm = MODELS[p.type][pr.model] || MODELS[p.type][Object.keys(MODELS[p.type])[0]];
        var bf = pr.hfe ? parseValue(pr.hfe) : qm.bf;
        els.push({ t: 'Q', pol: p.type === 'npn' ? 1 : -1, b: N(p, 0), c: N(p, 1), e: N(p, 2), is: qm.is, bf: bf > 0 ? bf : qm.bf, br: qm.br }); break;
      }
      case 'jfet': {
        var jm = MODELS.jfet[pr.model] || MODELS.jfet.J201;
        els.push({ t: 'J', g: N(p, 0), d: N(p, 1), s: N(p, 2), beta: jm.idss / (jm.vto * jm.vto), vto: jm.vto, lambda: jm.lambda, pol: 1 }); break;
      }
      case 'opamp': {
        var om = MODELS.opamp[pr.model] || MODELS.opamp.TL072;
        els.push({ t: 'U', p: N(p, 0), n: N(p, 1), o: N(p, 2), gbw: om.gbw, slew: om.slew, a0: om.a0, head: om.head, rout: om.rout }); break;
      }
      case 'pot': {
        var Rt = parseValue(pr.value);
        if (!(Rt > 0)) { errors.push(p.ref + ': bad pot value "' + pr.value + '"'); break; }
        var t = potTaper((pr.pos == null ? 5 : pr.pos) / 10, pr.taper || 'B');
        els.push({ t: 'R', a: N(p, 0), b: N(p, 1), g: 1 / (Rt * t + 1) });
        els.push({ t: 'R', a: N(p, 1), b: N(p, 2), g: 1 / (Rt * (1 - t) + 1) });
        break;
      }
      case 'switch':
        els.push({ t: 'R', a: N(p, 0), b: N(p, 1), g: pr.on ? 100 : 1e-10 }); break;
      case 'gate': els.push({ t: 'DSP', kind: 'gate', a: N(p, 0), o: N(p, 1), thr: Math.pow(10, gateThrDb(pr.thr == null ? 6 : pr.thr) / 20), rel: gateRelMs(pr.decay == null ? 4 : pr.decay) / 1000, mix: 1 }); break;
      default:
        if (CHIPDEF[p.type]) els.push(Object.assign({ t: 'DSP', a: N(p, 0), o: N(p, 1) }, CHIPDEF[p.type].build(pr)));
        break;
      case 'predelay': els.push({ t: 'DSP', kind: 'pre', a: N(p, 0), o: N(p, 1), ms: preMs(pr.time == null ? 4 : pr.time), mix: 1 }); break;
      case 'delay': {
        var dms = delayMs(pr.time == null ? 5 : pr.time);
        els.push({ t: 'DSP', kind: 'delay', a: N(p, 0), o: N(p, 1), ms: dms, fb: 0.85 * (pr.repeats == null ? 4 : pr.repeats) / 10, mix: (pr.mix == null ? 5 : pr.mix) / 10 });
        break;
      }
      case 'crusher': {
        var kb = pr.bits == null ? 5 : pr.bits, kr = pr.rate == null ? 5 : pr.rate;
        els.push({ t: 'DSP', kind: 'crush', a: N(p, 0), o: N(p, 1), bits: crushBits(kb), N: crushHold(kr), mix: (pr.mix == null ? 10 : pr.mix) / 10 });
        break;
      }
      case 'revreverb': {
        var dk = pr.decay == null ? 6 : pr.decay;
        els.push({ t: 'DSP', kind: 'revrev', a: N(p, 0), o: N(p, 1), ms: revMs(pr.time == null ? 5 : pr.time), fb: 0.7 + 0.027 * dk, damp: 0.45 - 0.025 * dk, mix: 1.5 * (pr.mix == null ? 7 : pr.mix) / 10 });
        break;
      }
      case 'envf': els.push({ t: 'ENV', a: N(p, 0), o: N(p, 1), gain: envGain(pr.sens == null ? 5 : pr.sens), att: 0.004, rel: envRelMs(pr.decay == null ? 4 : pr.decay) / 1000 }); break;
      case 'lfo': els.push({ t: 'LFO', o: N(p, 0), f: lfoHz(pr.rate == null ? 4 : pr.rate), lo: 0, hi: 5 }); break;
      case 'vcr': els.push({ t: 'VCR', a: N(p, 0), b: N(p, 1), c: N(p, 2), rmin: parseValue(pr.rmin || '2.2k'), rmax: parseValue(pr.rmax || '47k'), c0: 0, c1: 5 }); break;
      case 'injack': nIn++; inNet = N(p, 0); break;
      case 'outjack': nOut++; outNet = N(p, 0); els.push({ t: 'R', a: outNet, b: 0, g: 1e-6 }); break;
    }
  });
  if (nIn === 0) errors.push('Add an Input jack so the guitar signal has somewhere to go in.');
  if (nOut === 0) errors.push('Add an Output jack so there is something to listen to.');
  if (nIn > 1) warnings.push('More than one input jack: they all get the same guitar signal.');
  if (nOut > 1) warnings.push('More than one output jack: only the last one is heard.');
  if (outNet === 0) errors.push('The output jack is wired straight to ground.');
  return { job: { nNets: nNets, fixed: fixed, vcc: vcc, elements: els }, pinNet: pinNet, errors: errors, warnings: warnings, inNet: inNet, outNet: outNet, nNets: nNets };
}

if (typeof module !== 'undefined') module.exports = { CHIPDEF: CHIPDEF, ctlProps: ctlProps, buildNetlist: buildNetlist, MODELS: MODELS, parseValue: parseValue, fmtValue: fmtValue, PINDEF: PINDEF, pinPositions: pinPositions };
