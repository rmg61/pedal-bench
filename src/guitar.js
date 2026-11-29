// ===== Electric guitar synth: digital waveguide strings + magnetic pickup model =====
var GTR = (function () {
  var FS = 44100;
  var STR_OPEN = [40, 45, 50, 55, 59, 64];          // E A D G B e
  var PICKUPS = {
    'bridge-hb': { name: 'Bridge humbucker', coils: [0.055, 0.095], f: 3300, q: 1.7 },
    'neck-hb': { name: 'Neck humbucker', coils: [0.22, 0.26], f: 2800, q: 1.5 },
    'bridge-sc': { name: 'Bridge single-coil', coils: [0.065], f: 5000, q: 2.3 },
    'neck-sc': { name: 'Neck single-coil', coils: [0.25], f: 4300, q: 2.1 },
    // Strat in-between: bridge and middle coils together (lower load, so a less peaky resonance) — the “quack”
    'bm-sc': { name: 'Bridge + middle single-coils', coils: [0.065, 0.15], f: 5600, q: 1.3 }
  };
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // phase delay (samples) of a filter given as numerator/denominator in z^-1, at w
  function phaseDelay(num, den, w) {
    function ev(c) { var re = 0, im = 0; for (var k = 0; k < c.length; k++) { re += c[k] * Math.cos(-w * k); im += c[k] * Math.sin(-w * k); } return [re, im]; }
    var n = ev(num), d = ev(den);
    var ph = Math.atan2(n[1], n[0]) - Math.atan2(d[1], d[0]);
    while (ph > 0) ph -= 2 * Math.PI;
    while (ph < -2 * Math.PI) ph += 2 * Math.PI;
    return -ph / w;
  }
  // Assign chord notes (low→high) to strings like a guitarist would
  function assignStrings(notes) {
    var res = [], s = 0;
    for (var i = 0; i < notes.length; i++) {
      var left = notes.length - i - 1, best = -1;
      for (var k = s; k <= 5 - left; k++) if (STR_OPEN[k] <= notes[i] && notes[i] - STR_OPEN[k] <= 15) best = k;
      if (best < 0) best = Math.min(5 - left, s);
      res.push(best); s = best + 1;
    }
    return res;
  }
  function bestString(m) { // single note: lowest-fret position, prefer frets 0-7
    var best = 0;
    for (var k = 0; k < 6; k++) if (STR_OPEN[k] <= m && m - STR_OPEN[k] <= 7) { best = k; break; }
    if (m - STR_OPEN[best] < 0) best = 0;
    if (m - STR_OPEN[best] > 7) for (k = 5; k >= 0; k--) if (STR_OPEN[k] <= m) { best = k; break; }
    return best;
  }
  // One polarisation of one string. Writes raw string signal into out (Float64Array).
  function stringVoice(out, start, f0, str, opt, rnd, detune, decayMul, shapeShift) {
    var wound = str < 3;
    var f = f0 * detune;
    var P = FS / f, w = 2 * Math.PI * f / FS;
    var hard = opt.hardness; // 0 soft .. 1 hard pick
    var b = (wound ? 0.16 : 0.09) * (1.15 - 0.3 * hard); // loop low-pass (HF loss)
    var T60 = (wound ? 7 : 6) * Math.pow(82 / f0, 0.15) * decayMul;
    var gl = Math.pow(10, -3 / (T60 * f));
    var c = wound ? -0.28 : -0.1, nAp = wound ? 2 : 1; // stiffness dispersion
    var pd = phaseDelay([1 - b], [1, -b], w) + nAp * phaseDelay([c, 1], [1, c], w);
    var Nf = P - pd, Ni = Math.floor(Nf), d = Nf - Ni;
    if (d < 0.5) { Ni--; d += 1; }
    var C = (1 - d) / (1 + d);
    var buf = new Float64Array(Ni), i;
    // pluck shape: triangle peaked at pick position, softened by pick width
    var beta = Math.min(0.3, Math.max(0.08, opt.pickPos + shapeShift));
    var pk = Math.max(1, Math.round(beta * Ni));
    for (i = 0; i < Ni; i++) buf[i] = i < pk ? i / pk : (Ni - i) / (Ni - pk);
    var a = 0.25 + 0.6 * hard, s1 = 0;
    for (i = 0; i < Ni; i++) { s1 += a * (buf[i] - s1); buf[i] = s1; }
    s1 = 0; for (i = Ni - 1; i >= 0; i--) { s1 += a * (buf[i] - s1); buf[i] = s1; }
    var mean = 0; for (i = 0; i < Ni; i++) mean += buf[i]; mean /= Ni;
    for (i = 0; i < Ni; i++) buf[i] = buf[i] - mean + 0.04 * (rnd() * 2 - 1);
    var idx = 0, lfp = 0, apx = [0, 0], apy = [0, 0], tx = 0, ty = 0;
    for (var n = start; n < out.length; n++) {
      var x = buf[idx];
      var v = gl * ((1 - b) * x + b * lfp); lfp = v;
      for (var k = 0; k < nAp; k++) { var y = c * v + apx[k] - c * apy[k]; apx[k] = v; apy[k] = y; v = y; }
      var yt = C * v + tx - C * ty; tx = v; ty = yt;
      buf[idx] = yt;
      out[n] += x;
      if (++idx === Ni) idx = 0;
    }
  }
  // pickup: comb (position) per coil on string signal, summed
  function pickupInto(dst, src, start, f0, fret, pu, amp) {
    var P = FS / f0, rel = Math.pow(2, fret / 12); // fretting shortens the string
    for (var c = 0; c < pu.coils.length; c++) {
      var D = Math.max(1, Math.round(Math.min(0.5, pu.coils[c] * rel) * P));
      var g = amp / pu.coils.length / Math.max(0.15, Math.min(1, pu.coils[c] * rel * 6));
      for (var n = start; n < dst.length; n++) dst[n] += g * (src[n] - (n - D >= 0 ? src[n - D] : 0));
    }
  }
  function biquadLP(x, f, q) {
    var w = 2 * Math.PI * f / FS, al = Math.sin(w) / (2 * q), cw = Math.cos(w);
    var b0 = (1 - cw) / 2, b1 = 1 - cw, b2 = b0, a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al;
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    var x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (var i = 0; i < x.length; i++) { var y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y; }
  }
  // notes: array of midi (1 = single note). Returns Float32Array normalised to peak `level`.
  function render(notes, opt) {
    var dur = opt.dur || 2.0, n = Math.round(FS * dur);
    var pu = PICKUPS[opt.pickup] || PICKUPS['bridge-hb'];
    var mix = new Float64Array(n), rnd = rng(opt.seed || 1);
    var strs = notes.length === 1 ? [bestString(notes[0])] : assignStrings(notes);
    var t = 0;
    for (var i = 0; i < notes.length; i++) {
      var m = notes[i], f0 = 440 * Math.pow(2, (m - 69) / 12), s = strs[i], fret = m - STR_OPEN[s];
      var start = Math.round(t * FS);
      var amp = notes.length === 1 ? 1 : 0.75 + 0.35 * rnd();
      var str = new Float64Array(n);
      stringVoice(str, start, f0, s, opt, rnd, 1, 1, 0);
      var str2 = new Float64Array(n);
      stringVoice(str2, start, f0, s, opt, rnd, 1.0009, 0.8, 0.03);
      for (var k = start; k < n; k++) str[k] = str[k] + 0.35 * str2[k];
      pickupInto(mix, str, start, f0, fret, pu, amp);
      t += 0.011 + 0.008 * rnd(); // strum spacing (down-stroke)
    }
    // pick attack click
    // pick attack click (a fingertip gives a soft thump instead)
    var ns = Math.round((opt.finger ? 0.008 : 0.004) * FS), prev = 0;
    for (k = 0; k < ns; k++) {
      var z = (rnd() * 2 - 1) * (1 - k / ns);
      if (opt.finger) { prev += 0.08 * (z - prev); mix[k] += 0.03 * opt.hardness * prev * Math.sin(Math.PI * k / ns); }
      else { mix[k] += 0.04 * opt.hardness * (z - prev); prev = z; }
    }
    biquadLP(mix, pu.f, pu.q);
    // finger vibrato: a gently swinging delay bends the pitch up and down, starting a moment after the note
    if (opt.vib && opt.vib.cents > 0) {
      var vr = opt.vib.rate || 5.5, A = (Math.pow(2, opt.vib.cents / 1200) - 1) * FS / (2 * Math.PI * vr);
      var on = Math.round((opt.vib.onset || 0.25) * FS), rp = Math.round(0.35 * FS), vy = new Float64Array(n);
      for (k = 0; k < n; k++) {
        if (k <= on) { vy[k] = mix[k]; continue; }
        var env = Math.min(1, (k - on) / rp), dd = A * env * (1 - Math.cos(2 * Math.PI * vr * (k - on) / FS));
        var pos = k - dd, i0 = Math.floor(pos), fr = pos - i0;
        vy[k] = i0 >= 0 ? mix[i0] * (1 - fr) + mix[Math.min(n - 1, i0 + 1)] * fr : 0;
      }
      mix = vy;
    }
    // DC block
    var x1 = 0, y1 = 0, R = 1 - 2 * Math.PI * 20 / FS, pk = 0;
    for (k = 0; k < n; k++) { var y = mix[k] - x1 + R * y1; x1 = mix[k]; y1 = y; mix[k] = y; if (Math.abs(y) > pk) pk = Math.abs(y); }
    var outF = new Float32Array(n), fade = Math.round(0.1 * FS);
    for (k = 0; k < n; k++) { var e = k > n - fade ? (n - k) / fade : 1; outF[k] = mix[k] / (pk || 1) * opt.level * e; }
    return outF;
  }
  return { render: render, PICKUPS: PICKUPS, FS: FS };
})();
if (typeof module !== 'undefined') module.exports = GTR;
