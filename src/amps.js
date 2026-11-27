// ---------- amplifiers (the "amp" the pedal plugs into) ----------
// Each model is an original voicing after a classic amp type: preamp (tube or solid-state), its own tone stack,
// power amp, cabinet, plus reverb / chorus where that amp type has them. Runs in Web Audio after the pedal.
var AMP_KNOBS = { gain: 'Gain', bass: 'Bass', mid: 'Mid', treble: 'Treble', reverb: 'Reverb', chorus: 'Chorus', master: 'Master' };
var AMP_MODELS = {
  speaker: { name: 'Speaker only', short: 'Speaker', desc: 'No amp tone: the pedal into a plain guitar speaker voicing (as before).', knobs: [] },
  none: { name: 'Direct (no amp, no speaker)', short: 'Direct', desc: 'The pedal output exactly as simulated, straight to your headphones.', knobs: [] },
  deluxe: {
    name: 'Clean American (Deluxe style)', short: 'Clean American', desc: 'Small American tube combo: warm, round cleans that break up gently when you dig in, scooped Fender-type tone stack, spring reverb, 1×12 open-back speaker.',
    knobs: ['gain', 'bass', 'mid', 'treble', 'reverb', 'master'], def: { gain: 4, bass: 5, mid: 5, treble: 6, reverb: 2, master: 5 },
    drive: [0.3, 5], tube: 0.22, hp: 70, bright: 2, stages: 1, stack: { bf: 110, mf: 480, mq: 0.7, scoop: -6, tf: 2600 }, pdrive: [0.4, 3.2],
    cab: [['highpass', 85, 0.7], ['peaking', 1900, 1.0, 2.5], ['lowpass', 5200, 0.75], ['lowpass', 7500, 0.6]], reverb: true, trim: 1.89
  },
  twin: {
    name: 'American Twin (Twin Reverb style)', short: 'Twin', desc: 'Big, loud American tube amp with lots of clean headroom: sparkly highs, deep lows, scooped mids, and the classic lush spring reverb. 2×12 open-back speakers.',
    knobs: ['gain', 'bass', 'mid', 'treble', 'reverb', 'master'], def: { gain: 4, bass: 5, mid: 4, treble: 6, reverb: 3, master: 5 },
    drive: [0.2, 3], tube: 0.15, hp: 60, bright: 4, stages: 1, stack: { bf: 100, mf: 500, mq: 0.65, scoop: -7, tf: 3000 }, pdrive: [0.25, 1.6],
    cab: [['highpass', 70, 0.7], ['peaking', 2800, 1.0, 3], ['lowpass', 6200, 0.7], ['lowpass', 8500, 0.6]], reverb: true, trim: 3.44
  },
  jc: {
    name: 'Jazz Chorus style (solid-state)', short: 'Jazz Chorus', desc: 'Solid-state clean amp: very clean and bright, no tube saturation (it clips hard only when pushed to the limit). Its chorus is stereo the way the original does it: one speaker plays the dry signal, the other the chorus. 2×12.',
    knobs: ['gain', 'bass', 'mid', 'treble', 'chorus', 'reverb'], def: { gain: 4, bass: 5, mid: 5, treble: 6, chorus: 5, reverb: 2 },
    drive: [0.4, 3], ss: true, hp: 60, bright: 3, stages: 1, stack: { bf: 100, mf: 1000, mq: 0.7, scoop: 0, tf: 3200 }, pdrive: null,
    cab: [['highpass', 70, 0.7], ['peaking', 3000, 1.0, 2], ['lowpass', 7000, 0.7]], reverb: true, chorus: true, trim: 1.04
  },
  chime: {
    name: 'British chime (AC30 style)', short: 'British chime', desc: 'British class-A tube combo: jangly, chimey upper mids, sparkling treble and early, touch-sensitive breakup. 2×12 Alnico-type speakers.',
    knobs: ['gain', 'bass', 'mid', 'treble', 'master'], def: { gain: 5, bass: 5, mid: 5, treble: 6, master: 6 },
    drive: [0.35, 9], tube: 0.3, hp: 90, bright: 5, stages: 1, stack: { bf: 120, mf: 1400, mq: 0.9, scoop: 2, tf: 3200 }, pdrive: [0.6, 6],
    cab: [['highpass', 95, 0.7], ['peaking', 2300, 1.1, 4], ['lowpass', 5000, 0.8], ['lowpass', 7000, 0.6]], trim: 0.52
  },
  crunch: {
    name: 'British crunch (Plexi/JCM style)', short: 'British crunch', desc: 'British tube head into a closed-back 4×12: midrange bark and crunch that gets thicker as you turn up Gain. Classic rock rhythm and lead.',
    knobs: ['gain', 'bass', 'mid', 'treble', 'master'], def: { gain: 6, bass: 5, mid: 6, treble: 6, master: 6 },
    drive: [0.25, 14], tube: 0.25, hp: 100, bright: 4, stages: 2, stage2: [1.6, 0.22, 160], stack: { bf: 110, mf: 650, mq: 0.8, scoop: 1, tf: 2800 }, pdrive: [0.6, 5],
    cab: [['highpass', 70, 0.7], ['peaking', 110, 1.3, 3], ['peaking', 900, 1.0, -2], ['peaking', 2500, 1.0, 3], ['lowpass', 4600, 0.8], ['lowpass', 6500, 0.6]], trim: 0.36
  },
  highgain: {
    name: 'Modern high-gain (Rectifier/5150 style)', short: 'Modern high-gain', desc: 'Modern high-gain tube head: three stages of saturation, tight low end (lows are filtered before the gain so they don’t get muddy), scooped mids. Use a noise gate. 4×12 closed-back.',
    knobs: ['gain', 'bass', 'mid', 'treble', 'master'], def: { gain: 6, bass: 6, mid: 4, treble: 6, master: 5 },
    drive: [0.5, 30], tube: 0.2, hp: 160, bright: 3, stages: 3, stage2: [1.8, 0.18, 220], stack: { bf: 100, mf: 750, mq: 0.7, scoop: -4, tf: 3000 }, pdrive: [0.5, 3],
    cab: [['highpass', 75, 0.7], ['peaking', 100, 1.3, 4], ['peaking', 420, 1.0, -2.5], ['peaking', 2800, 1.0, 4], ['lowpass', 4800, 0.8], ['lowpass', 6500, 0.6]], trim: 0.43
  }
};
var AMP_ORDER = ['speaker', 'deluxe', 'twin', 'jc', 'chime', 'crunch', 'highgain', 'none'];
function ampDefaults(model) { var M = AMP_MODELS[model] || AMP_MODELS.speaker; var o = { model: model }; (M.knobs || []).forEach(function (k) { o[k] = M.def[k]; }); return o; }
function ampOf(c) { c = c || circuit; if (!c.amp || !AMP_MODELS[c.amp.model]) c.amp = ampDefaults('speaker'); return c.amp; }
// pseudo-part so block-card knobs, the Knobs panel, typing, undo and reset all treat amp knobs like any other knob
var ampPartObj = { id: 'amp', type: 'amp', ref: 'Amp', props: null };
function ampPart() { ampPartObj.props = ampOf(); return ampPartObj; }

// --- curves ---
var curveCache = {};
function tubeCurve(bias) {
  var key = 't' + bias; if (curveCache[key]) return curveCache[key];
  var N = 4096, R = 6, c = new Float32Array(N), t0 = Math.tanh(bias), mx = 0, i;
  for (i = 0; i < N; i++) { var x = (i / (N - 1) * 2 - 1) * R; c[i] = Math.tanh(x + bias) - t0; mx = Math.max(mx, Math.abs(c[i])); }
  for (i = 0; i < N; i++) c[i] /= mx;   // peak 1; small-signal slope ~ (1-t0^2)*R/mx
  return (curveCache[key] = c);
}
function ssCurve() {
  if (curveCache.ss) return curveCache.ss;
  var N = 4096, R = 2, c = new Float32Array(N);
  for (var i = 0; i < N; i++) { var x = (i / (N - 1) * 2 - 1) * R, a = Math.abs(x), y = a < 0.85 ? a : 0.85 + 0.15 * Math.tanh((a - 0.85) / 0.15); c[i] = (x < 0 ? -y : y); }
  return (curveCache.ss = c);
}
function springIR(a) {
  var sr = a.sampleRate, n = Math.round(2.6 * sr), buf = a.createBuffer(2, n, sr);
  for (var ch = 0; ch < 2; ch++) {
    var d = buf.getChannelData(ch), seed = 777 + ch * 101, lp = 0, hp = 0, prev = 0;
    var alL = 1 - Math.exp(-2 * Math.PI * 4200 / sr), alH = Math.exp(-2 * Math.PI * 250 / sr);
    for (var i = 0; i < n; i++) {
      seed = (seed * 16807) % 2147483647; var wn = seed / 2147483647 - 0.5, t = i / sr;
      // spring tank: decaying diffuse noise with the "boing" of a ~33 ms round trip
      var boing = 1 + 0.7 * Math.pow(Math.cos(Math.PI * t / (0.033 + ch * 0.004)), 8);
      var v = wn * Math.exp(-t * 2.6) * boing;
      lp += alL * (v - lp); hp = alH * (hp + lp - prev); prev = lp; d[i] = hp;
    }
  }
  return buf;
}
// --- build one amp: returns { input, output, update(params) } ---
function buildAmp(a, amp) {
  var M = AMP_MODELS[amp.model] || AMP_MODELS.speaker, nodes = {};
  function bq(type, f, q, g) { var b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; if (g != null) b.gain.value = g; return b; }
  var input = a.createGain(), cur = input;
  function chain(n) { cur.connect(n); cur = n; return n; }
  if (amp.model === 'none') return { input: input, output: input, update: function () { } };
  if (amp.model === 'speaker') {
    chain(bq('highpass', 85, 0.7)); chain(bq('peaking', 1800, 0.9, 3)); chain(bq('lowpass', 4200, 0.8)); chain(bq('lowpass', 6000, 0.6));
    return { input: input, output: cur, update: function () { } };
  }
  var R = M.ss ? 2 : 6;
  chain(bq('highpass', M.hp, 0.7));
  chain(bq('highshelf', 1800, null, M.bright));
  nodes.pre = chain(a.createGain());
  var sh = a.createWaveShaper(); sh.curve = M.ss ? ssCurve() : tubeCurve(M.tube); sh.oversample = '4x'; chain(sh);
  for (var s = 1; s < (M.stages || 1); s++) {           // extra gain stages (crunch / high-gain)
    chain(bq('highpass', M.stage2[2], 0.7)); chain(bq('lowpass', 6500, 0.7));
    var g2 = chain(a.createGain()); g2.gain.value = M.stage2[0] / R;
    var sh2 = a.createWaveShaper(); sh2.curve = tubeCurve(M.stage2[1]); sh2.oversample = '4x'; chain(sh2);
  }
  chain(bq('lowpass', M.ss ? 12000 : 8000, 0.6));
  nodes.bass = chain(bq('lowshelf', M.stack.bf, null, 0));
  nodes.mid = chain(bq('peaking', M.stack.mf, M.stack.mq, 0));
  nodes.treb = chain(bq('highshelf', M.stack.tf, null, 0));
  var pre = cur;
  if (M.reverb) {                                        // spring reverb: send/return before the power amp, like a Fender
    var sum = a.createGain(), send = a.createGain(), conv = a.createConvolver();
    conv.buffer = springIR(a); conv.normalize = true;
    pre.connect(sum); pre.connect(send); send.connect(conv); conv.connect(sum);
    nodes.rev = send; cur = sum;
  }
  if (M.pdrive) {                                        // power amp: master drives the output tubes
    nodes.master = chain(a.createGain());
    var ps = a.createWaveShaper(); ps.curve = tubeCurve(0.08); ps.oversample = '2x'; chain(ps);
    nodes.post = chain(a.createGain());
  } else { nodes.master = chain(a.createGain()); }
  M.cab.forEach(function (c) { chain(bq(c[0], c[1], c[2], c[3])); });
  var trim = chain(a.createGain()); trim.gain.value = M.trim || 1;
  if (M.chorus) {                                        // JC-style stereo: left speaker dry, right speaker chorus
    var merger = a.createChannelMerger(2), dl = a.createDelay(0.05), lfo = a.createOscillator(), depth = a.createGain(), wetG = a.createGain(), dryR = a.createGain();
    dl.delayTime.value = 0.007; lfo.frequency.value = 0.75; lfo.connect(depth); depth.connect(dl.delayTime); lfo.start();
    cur.connect(merger, 0, 0); cur.connect(dl); dl.connect(wetG); wetG.connect(merger, 0, 1); cur.connect(dryR); dryR.connect(merger, 0, 1);
    nodes.chDepth = depth; nodes.chWet = wetG; nodes.chDry = dryR; nodes.lfo = lfo;
    cur = merger;
  }
  var out = cur;
  function k(p, n) { return p[n] == null ? (M.def[n] == null ? 5 : M.def[n]) : +p[n]; }
  function setP(param, v) { param.setTargetAtTime(v, a.currentTime, 0.015); }
  function update(p) {
    var gk = k(p, 'gain') / 10, drv = M.drive[0] * Math.pow(M.drive[1] / M.drive[0], gk);
    setP(nodes.pre.gain, drv / R);
    setP(nodes.bass.gain, (k(p, 'bass') - 5) * 2.4);
    setP(nodes.mid.gain, M.stack.scoop + (k(p, 'mid') - 5) * 2.2);
    setP(nodes.treb.gain, (k(p, 'treble') - 5) * 2.4);
    if (nodes.rev) setP(nodes.rev.gain, Math.pow(k(p, 'reverb') / 10, 1.5) * 1.6);
    // power amp: the shaper's input range is +-6, so gain pd/6 drives it pd times; the post gain undoes the
    // small-signal gain so turning Master up adds power-tube compression and grit, plus some volume
    if (M.pdrive) {
      var mk = (p.master == null ? 5 : +p.master) / 10, pd = M.pdrive[0] * Math.pow(M.pdrive[1] / M.pdrive[0], mk);
      setP(nodes.master.gain, pd / 6);
      setP(nodes.post.gain, 0.92 / Math.tanh(pd) * (0.45 + 0.55 * mk));
    } else setP(nodes.master.gain, 1);
    if (nodes.chDepth) { var ch = k(p, 'chorus') / 10; setP(nodes.chDepth.gain, 0.0035 * ch); setP(nodes.chWet.gain, ch > 0 ? 1 : 0); setP(nodes.chDry.gain, ch > 0 ? 0 : 1); }
  }
  update(amp);
  return { input: input, output: out, update: update, stop: function () { if (nodes.lfo) try { nodes.lfo.stop(); } catch (e) { } } };
}
