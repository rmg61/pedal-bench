// ---------- real-time player ----------
// Streams the circuit through the engine in a worker so knob changes are heard immediately.
// Falls back to a pre-rendered loop (re-solved after each change) when this device is too slow.
var RT = { on: false, kind: null, live: false, bypass: false, worker: null, node: null, chain: null, mic: null, micSrc: null, snap: null, load: 0, notifyT: 0, src: null, t0: 0, dur: 0, cleanBuf: null, fxBuf: null, slowFor: '' };
var WORKLET_SRC = "class PB extends AudioWorkletProcessor{constructor(o){super();var p=(o&&o.processorOptions)||{};this.N=1<<16;this.ring=new Float32Array(this.N);this.w=0;this.r=0;this.pre=p.prefill||2048;this.live=!!p.live;this.run=false;this.ib=new Float32Array(256);this.ii=0;this.c=0;this.u=0;this.wp=null;var me=this;this.port.onmessage=function(e){if(e.data&&e.data.port){me.wp=e.data.port;me.wp.onmessage=function(ev){var a=ev.data,M=me.N-1;for(var i=0;i<a.length;i++){me.ring[me.w&M]=a[i];me.w++;}};}};}" +
  "process(ins,outs){var o=outs[0],ch=o[0],n=ch.length,M=this.N-1,i;if(this.live&&this.wp){var x=ins[0]&&ins[0][0];for(i=0;i<n;i++){this.ib[this.ii++]=x?x[i]:0;if(this.ii===256){var b=this.ib;this.ib=new Float32Array(256);this.ii=0;this.wp.postMessage({inp:b},[b.buffer]);}}}" +
  "var av=this.w-this.r;if(!this.run&&av>=this.pre)this.run=true;if(this.run&&av>=n){for(i=0;i<n;i++){ch[i]=this.ring[this.r&M];this.r++;}this.c+=n;}else{ch.fill(0);if(this.run){this.u++;this.run=false;}}" +
  "for(var k=1;k<o.length;k++)o[k].set(ch);if(this.wp&&(this.c>=1024||this.u)){this.wp.postMessage({c:this.c,u:this.u});this.c=0;this.u=0;}return true;}}registerProcessor('pb-rt',PB);";
var workletURL = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'text/javascript' }));
var workletPromise = null;
function ensureWorklet(a) {
  if (!a.audioWorklet || typeof AudioWorkletNode === 'undefined') return Promise.reject(new Error('no worklet'));
  if (!workletPromise) workletPromise = a.audioWorklet.addModule(workletURL).catch(function (e) { workletPromise = null; throw e; });
  return workletPromise;
}
// Same ring-buffer player on the main thread, for browsers without AudioWorklet
function scriptPlayer(a, live, prefill) {
  var N = 1 << 16, ring = new Float32Array(N), w = 0, r = 0, run = false, wp = null, c = 0, u = 0;
  var sp = a.createScriptProcessor(1024, 1, 1);
  sp.onaudioprocess = function (e) {
    var ch = e.outputBuffer.getChannelData(0), n = ch.length, i;
    if (live && wp) { var x = new Float32Array(e.inputBuffer.getChannelData(0)); wp.postMessage({ inp: x }, [x.buffer]); }
    var av = w - r; if (!run && av >= prefill) run = true;
    if (run && av >= n) { for (i = 0; i < n; i++) { ch[i] = ring[r & (N - 1)]; r++; } c += n; } else { ch.fill(0); if (run) { u++; run = false; } }
    if (wp && (c >= 1024 || u)) { wp.postMessage({ c: c, u: u }); c = 0; u = 0; }
  };
  sp.attachPort = function (p) { wp = p; p.onmessage = function (ev) { var d = ev.data; for (var i = 0; i < d.length; i++) { ring[w & (N - 1)] = d[i]; w++; } }; };
  return sp;
}
// every sound goes through one master output, so Stop can always silence everything at once
var masterBus = null, liveWorkers = [];
function masterOut(a) { if (!masterBus) { masterBus = a.createGain(); masterBus.connect(a.destination); } return masterBus; }
function silenceAll() {
  if (masterBus) { try { masterBus.disconnect(); } catch (e) { } masterBus = null; }
  liveWorkers.forEach(function (w) { try { w.terminate(); } catch (e) { } }); liveWorkers = [];
}
function outChain(a) {
  var first = a.createGain(), amp = buildAmp(a, ampOf());
  first.connect(amp.input);
  // final soft limiter: transparent below 0.7, rounds off anything hotter instead of hard digital clipping
  var lim = a.createWaveShaper(), lg = a.createGain(); lg.gain.value = 0.25; lim.curve = limiterCurve(); lim.oversample = '2x';
  var gn = a.createGain(); gn.gain.value = +$('volSl').value; amp.output.connect(lg); lg.connect(lim); lim.connect(gn); gn.connect(masterOut(a));
  var ch = { input: first, vol: gn, amp: amp, model: ampOf().model };
  liveChains.push(ch); if (liveChains.length > 6) liveChains.shift();
  return ch;
}
var liveChains = [], limCurve = null;
function limiterCurve() {
  if (limCurve) return limCurve;
  var N = 4096; limCurve = new Float32Array(N);
  for (var i = 0; i < N; i++) { var x = (i / (N - 1) * 2 - 1) * 4, a = Math.abs(x), y = a < 0.7 ? a : 0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3); limCurve[i] = x < 0 ? -y : y; }
  return limCurve;
}
// amp knob turned: update the running amps in place; amp model changed: swap the chain under the playing sound
function ampChanged() {
  var A = ampOf();
  liveChains.forEach(function (ch) { if (ch.model === A.model) ch.amp.update(A); });
  if (RT.chain && RT.chain.model !== A.model) {
    var old = RT.chain; RT.chain = outChain(actx);
    if (RT.node) { RT.node.disconnect(); RT.node.connect(RT.chain.input); }
    if (RT.src) { RT.src.g.disconnect(); RT.src.g.connect(RT.chain.input); }
    try { old.vol.disconnect(); } catch (e) { } if (old.amp.stop) old.amp.stop();
  }
}
function syncAmpSel() { var s = $('ampSel'); if (s) s.value = ampOf().model; }
function resampleTo(x, from, to) {
  if (from === to) return new Float32Array(x);
  var n = Math.floor(x.length * to / from), y = new Float32Array(n), k = from / to;
  for (var i = 0; i < n; i++) { var p = i * k, j = Math.floor(p), f = p - j; y[i] = x[j] * (1 - f) + (x[j + 1 >= x.length ? 0 : j + 1] || 0) * f; }
  return y;
}
function rtCleanGain(sig) { return OUT_GAIN; }
function liveCleanGain() { return OUT_GAIN; }
function rtStatus() {
  var t;
  if (RT.kind === 'stream') t = (RT.live ? 'Live guitar' : 'Looping') + ' · real time' + (RT.load ? ' · CPU ' + Math.round(RT.load * 100) + '%' : '') + (RT.bypass ? ' · BYPASSED (clean)' : '');
  else t = 'Looping a pre-rendered take (this design is too heavy to run live here); changes re-render in a moment' + (RT.bypass ? ' · BYPASSED (clean)' : '');
  setStatus(t);
}
function rtButtons() {
  var fxOn = RT.on && !RT.bypass, clOn = RT.on && RT.bypass;
  $('playFx').textContent = fxOn ? '■ Stop' : '▶ Play pedal'; $('mFx').textContent = fxOn ? '■ Stop' : '▶ Pedal';
  $('playClean').textContent = clOn ? '■ Stop' : '▶ Clean guitar'; $('mClean').textContent = clOn ? '■ Stop' : 'Clean';
  $('stopBtn').style.display = RT.on || curSrc ? '' : 'none';
  $('mStop').style.display = RT.on || curSrc ? '' : 'none';
  $('playFx').classList.toggle('on', RT.on && !RT.bypass); $('mFx').classList.toggle('on', RT.on && !RT.bypass);
  $('playClean').classList.toggle('on', RT.on && RT.bypass); $('mClean').classList.toggle('on', RT.on && RT.bypass);
}
function rtStart(which) {
  var a = getAudio(); if (!a) return;
  rtStop(true);
  var live = input.mode === 'live';
  var nl = buildNetlist(circuit, supply);
  if (nl.errors.length) { flashMsg(); audioProblem('The circuit has a problem (see Circuit check), so there’s nothing to play yet.'); sim.nl = nl; renderSide(); return; }
  if (curSrc) { try { curSrc.stop(); } catch (e) { } curSrc = null; }
  RT.on = true; RT.live = live; RT.bypass = which === 'clean'; RT.snap = null; RT.load = 0; RT.kind = 'starting';
  var token = RT.token = (RT.token || 0) + 1;
  rtButtons();
  if (!live && RT.slowFor === circuitKey()) { rtPrerender(); return; }
  setStatus(live ? 'Starting live input…' : 'Starting real-time loop…');
  var loop = null, cg;
  if (!live) { var sig = makeInput(); loop = resampleTo(sig, FS, a.sampleRate); cg = rtCleanGain(sig); } else cg = liveCleanGain();
  var micP = live ? getMic() : Promise.resolve(null);
  var nodeP = ensureWorklet(a).then(function () {
    return new AudioWorkletNode(a, 'pb-rt', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { live: live, prefill: live ? 1536 : 4096 } });
  }, function () { return scriptPlayer(a, live, live ? 2048 : 4096); });
  Promise.all([nodeP, micP]).then(function (res) {
    var node = res[0], stream = res[1];
    if (!RT.on || token !== RT.token) {   // stopped (or restarted) while we were starting: throw this one away
      try { node.disconnect(); } catch (e) { } if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      return;
    }
    var ch = new MessageChannel();
    if (node.attachPort) node.attachPort(ch.port2); else node.port.postMessage({ port: ch.port2 }, [ch.port2]);
    var w = new Worker(workerURL); liveWorkers.push(w);
    RT.worker = w; RT.node = node; RT.kind = 'stream';
    RT.chain = outChain(a); node.connect(RT.chain.input);
    if (stream) { RT.mic = stream; RT.micSrc = a.createMediaStreamSource(stream); RT.micSrc.connect(node); }
    else if (node.attachPort) { var z = a.createConstantSource ? a.createConstantSource() : null; if (z) { z.offset.value = 0; z.connect(node); z.start(); RT.zero = z; } }
    w.onmessage = function (ev) {
      var m = ev.data;
      if (m.type === 'rt-snap') { RT.snap = m; RT.snapPos = m.pos; requestScope(); }
      else if (m.type === 'rt-stats') { RT.load = m.load; rtStatus(); }
      else if (m.type === 'rt-slow') rtTooSlow();
      else if (m.type === 'rt-error') { rtStop(); audioProblem('Real-time engine error: ' + m.message); }
      else if (m.type === 'rt-ready') rtStatus();
    };
    var tr = [ch.port1]; if (loop) tr.push(loop.buffer);
    w.postMessage({ type: 'rt-start', job: nl.job, outNet: nl.outNet, fs: a.sampleRate, port: ch.port1, loop: loop, live: live, bypass: RT.bypass, match: $('matchChk').checked, cleanGain: cg, inScale: input.level * 5 }, tr);
    RT.sentSig = JSON.stringify(nl.job);
    rtButtons(); rtStatus();
  }).catch(function (e) {
    if (token !== RT.token) return;
    RT.on = false; RT.kind = null; rtButtons();
    if (live) audioProblem(micMessage(e)); else audioProblem('Couldn’t start real-time playback: ' + (e && e.message || e));
  });
}
function circuitKey() { var nl = buildNetlist(circuit, supply); var t = {}; nl.job.elements.forEach(function (e) { t[e.t] = (t[e.t] || 0) + 1; }); return nl.job.nNets + ':' + JSON.stringify(t); }
function rtTooSlow() {
  var wasLive = RT.live;
  RT.slowFor = circuitKey();
  rtStop(true);
  if (wasLive) { RT.on = false; rtButtons(); audioProblem('This design is too heavy to run with live input on this device. Use a Riff or Chord with Loop instead; it will pre-render.'); return; }
  RT.on = true; RT.live = false;
  rtPrerender();
}
// ----- pre-rendered loop fallback -----
function rtPrerender() {
  RT.kind = 'prerender'; rtButtons();
  if (!sim.result || sim.stale || worker) { setStatus('Rendering the loop (this design is too heavy for real time here)…'); pendingLoop = true; if (!worker) scheduleSim(0); return; }
  rtSwapLoop();
}
var pendingLoop = false;
function rtSwapLoop() {
  if (!RT.on || RT.kind !== 'prerender' || !sim.result) return;
  var a = getAudio(); if (!a) return;
  RT.fxBuf = prepBuffer(sim.result.out, true); RT.cleanBuf = prepBuffer(makeInput(), false);
  if (!RT.chain) RT.chain = outChain(a);
  var buf = RT.bypass ? RT.cleanBuf : RT.fxBuf;
  var s = a.createBufferSource(); s.buffer = buf; s.loop = true;
  var g = a.createGain(); s.connect(g); g.connect(RT.chain.input);
  var now = a.currentTime, off = 0;
  if (RT.src) { off = ((now - RT.t0) % RT.dur + RT.dur) % RT.dur; var old = RT.src; old.g.gain.setTargetAtTime(0, now, 0.01); setTimeout(function () { try { old.stop(); } catch (e) { } }, 120); g.gain.value = 0; g.gain.setTargetAtTime(1, now, 0.01); }
  RT.dur = buf.duration; RT.t0 = now - off;
  s.start(now, off % buf.duration); s.g = g; RT.src = s;
  rtStatus();
}
// ----- mic -----
function getMic() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('nomic'));
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
}
function micMessage(e) {
  var n = e && (e.name || e.message) || '';
  if (/nomic/.test(n)) return 'This browser can’t use a microphone or audio interface here. Open the GitHub version (rmg61.github.io/pedal-bench) in Chrome, Safari or Firefox.';
  if (/NotAllowed|Permission|Security/i.test(n)) return 'The microphone was blocked. Allow it for this page; inside the Claude app it may not be allowed at all, so use the GitHub version (rmg61.github.io/pedal-bench).';
  if (/NotFound/i.test(n)) return 'No audio input was found. Plug in your guitar interface (or allow the mic) and try again.';
  return 'Couldn’t open the audio input: ' + n;
}
// ----- stop / bypass / updates -----
function rtStop(keepState) {
  if (RT.worker) { try { RT.worker.postMessage({ type: 'rt-stop' }); } catch (e) { } RT.worker.terminate(); RT.worker = null; }
  if (RT.node) { try { RT.node.disconnect(); } catch (e) { } if (RT.node.onaudioprocess) RT.node.onaudioprocess = null; RT.node = null; }
  if (RT.zero) { try { RT.zero.stop(); } catch (e) { } RT.zero = null; }
  if (RT.micSrc) { try { RT.micSrc.disconnect(); } catch (e) { } RT.micSrc = null; }
  if (RT.mic) { RT.mic.getTracks().forEach(function (t) { t.stop(); }); RT.mic = null; }
  if (RT.src) { try { RT.src.stop(); } catch (e) { } RT.src = null; }
  if (RT.chain) { try { RT.chain.vol.disconnect(); } catch (e) { } RT.chain = null; }
  var wasStream = RT.kind === 'stream';
  RT.kind = null; pendingLoop = false;
  if (!keepState) { RT.on = false; RT.snap = null; rtButtons(); setStatus('Stopped'); if (wasStream && sim.stale) scheduleSim(0); drawScope(); }
}
function rtSetBypass(b) {
  RT.bypass = b;
  if (RT.kind === 'stream' && RT.worker) RT.worker.postMessage({ type: 'rt-set', bypass: b });
  else if (RT.kind === 'prerender') rtSwapLoop();
  rtButtons(); rtStatus();
}
// called whenever the circuit or knobs change
function rtNotify() {
  if (!RT.on || RT.kind !== 'stream' || !RT.worker) return;
  clearTimeout(RT.notifyT);
  RT.notifyT = setTimeout(function () {
    if (!RT.worker) return;
    var nl = buildNetlist(circuit, supply);
    sim.nl = nl;
    if (nl.errors.length) { renderSide(); return; }
    var sg = JSON.stringify(nl.job); if (sg === RT.sentSig) return; RT.sentSig = sg;
    RT.worker.postMessage({ type: 'rt-update', job: nl.job, outNet: nl.outNet });
  }, 30);
}
function rtInputChanged() {
  if (!RT.on) return;
  if (RT.kind === 'stream' && !RT.live && RT.worker) { var sig = makeInput(), a = getAudio(); RT.worker.postMessage({ type: 'rt-set', loop: resampleTo(sig, FS, a.sampleRate), cleanGain: rtCleanGain(sig) }); }
  else if (RT.kind === 'stream' && RT.live && RT.worker) RT.worker.postMessage({ type: 'rt-set', inScale: input.level * 5, cleanGain: liveCleanGain() });
}
var scopeRAF = 0;
function requestScope() { if (scopeRAF) return; scopeRAF = requestAnimationFrame(function () { scopeRAF = 0; drawScope(); }); }
function stopAll() {
  pendingPlay = null; pendingLoop = false;
  if (RT.on || RT.kind) { RT.token = (RT.token || 0) + 1; rtStop(); }
  if (curSrc) { try { curSrc.stop(); } catch (e) { } curSrc = null; }
  silenceAll(); playMark = null;
  RT.on = false; RT.kind = null; rtButtons(); setStatus('Stopped'); drawScope();
}
$('stopBtn').addEventListener('click', stopAll);
// Space bar: play / stop the pedal
window.addEventListener('keydown', function (ev) {
  if (ev.code !== 'Space' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  var t = ev.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON' || t.isContentEditable)) return;
  ev.preventDefault();
  if (RT.on || curSrc) stopAll(); else play('fx');
});
$('volSl').addEventListener('input', function () { if (RT.chain) RT.chain.vol.gain.setTargetAtTime(+this.value, actx.currentTime, 0.02); });
$('matchChk').addEventListener('change', function () { if (RT.on) { if (RT.kind === 'stream' && RT.worker) RT.worker.postMessage({ type: 'rt-set', match: this.checked, cleanGain: RT.live ? liveCleanGain() : rtCleanGain(makeInput()) }); else rtSwapLoop(); } });
(function () {
  var s = $('ampSel'); s.innerHTML = AMP_ORDER.map(function (k) { return '<option value="' + k + '">' + esc(AMP_MODELS[k].name) + '</option>'; }).join('');
  syncAmpSel();
  s.addEventListener('change', function () {
    pushUndo(); circuit.amp = ampDefaults(this.value); ampChanged(); render(); renderKnobs(); renderInspectorSoft(); persist();
    // the amp card is wider than a plain output jack: keep it on screen
    var ob = mode === 'blocks' && (circuit.blocks || []).filter(function (b) { return b.type === 'output'; })[0];
    if (ob && (ob.x + blkSize(ob)[0]) * view.s + view.tx > $('boardWrap').clientWidth - 10) fitView();
    toast(esc(AMP_MODELS[this.value].name) + ': ' + esc(AMP_MODELS[this.value].desc));
  });
})();
$('noiseChk').addEventListener('change', function () { inputChanged(); });
