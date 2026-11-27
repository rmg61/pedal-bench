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
function buildNetlist(circuit, vcc) {
  var parent = {};
  function find(a) { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; }
  function union(a, b) { a = find(a); b = find(b); if (a !== b) parent[a] = b; }
  var posMap = {};
  var parts = circuit.parts;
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

if (typeof module !== 'undefined') module.exports = { buildNetlist: buildNetlist, MODELS: MODELS, parseValue: parseValue, fmtValue: fmtValue, PINDEF: PINDEF, pinPositions: pinPositions };
