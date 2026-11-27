// ===== Circuit solver: Modified Nodal Analysis + Newton-Raphson, BDF2 integration =====
// job = { fs, nNets, fixed:[{net,v,isInput}], vcc, input:Float32Array, elements:[...], record:true }
var VT = 0.025852;
function pnjlim(vnew, vold, vt, vcrit) {
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * vt) {
    if (vold > 0) {
      var arg = 1 + (vnew - vold) / vt;
      vnew = arg > 0 ? vold + vt * Math.log(arg) : vcrit;
    } else {
      vnew = vt * Math.log(vnew / vt);
    }
  }
  return vnew;
}
function safeExp(x) { return x > 80 ? Math.exp(80) * (1 + x - 80) : Math.exp(x); }
function softplus(z, k) { var u = z / k; return u > 30 ? z : k * Math.log1p(Math.exp(u)); }
function sigm(z, k) { var u = z / k; if (u > 30) return 1; if (u < -30) return 0; return 1 / (1 + Math.exp(-u)); }

// ---- behavioural chips (delay, bit crusher, reverse reverb) ----
function dspInit(e, fs) {
  e.go = 1 / 100; e.wet = 0; e.dryG = 1;
  if (e.kind === 'delay') { if (e.ms) e.D = Math.max(1, Math.round(e.ms / 1000 * fs)); e.buf = new Float64Array(Math.max(1, e.D)); e.idx = 0; e.f = 0; e.al = 1 - Math.exp(-2 * Math.PI * 3200 / fs); }
  else if (e.kind === 'crush') { e.cnt = 0; e.held = 0; e.lp = 0; }
  else if (e.kind === 'revrev') {
    var sc = fs / 44100;
    // Freeverb-style tank: 8 damped combs + 4 all-passes, with a short pre-delay
    e.combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(function (d) { d = Math.round(d * sc); return { b: new Float64Array(d), i: 0, s: 0 }; });
    e.aps = [556, 441, 341, 225].map(function (d) { d = Math.round(d * sc); return { b: new Float64Array(d), i: 0 }; });
    e.pre = new Float64Array(Math.round(0.02 * fs)); e.pi = 0;
    if (e.ms) e.L = Math.round(e.ms / 1000 * fs);
    e.L = Math.max(256, e.L); e.R = 3 * e.L; e.ring = new Float64Array(e.R); e.n = 0;
    e.dryG = 0;
  }
}
function dspPre(e) {
  if (e.kind === 'delay') { e.f += e.al * (e.buf[e.idx] - e.f); e.wet = e.mix * e.f; e.dryG = 1; }
  else if (e.kind === 'crush') { e.dryG = 1 - e.mix; e.wet = e.mix * e.held; }
  else if (e.kind === 'revrev') {
    // two read heads run backwards through the recorded reverb, half a window apart,
    // each shaped by a sin^2 window so they crossfade into one continuous reversed stream
    var L = e.L, n = e.n, out = 0;
    for (var h = 0; h < 2; h++) {
      var loc = (n + h * (L >> 1)) % L, w = Math.sin(Math.PI * loc / L), idx = n - 1 - 2 * loc;
      if (idx >= 0) out += e.ring[idx % e.R] * w * w;
    }
    e.wet = e.mix * out; e.dryG = 0;
  }
}
function dspPush(e, x) {
  if (e.kind === 'delay') { var sv = x + e.fb * e.f; e.buf[e.idx] = 1.5 * Math.tanh(sv / 1.5); if (++e.idx >= e.D) e.idx = 0; }
  else if (e.kind === 'crush') {
    if (++e.cnt >= e.N) { e.cnt = 0; var q = Math.pow(2, e.bits - 1), xc = Math.max(-1, Math.min(1, x / 0.4)); e.held = 0.4 * Math.round(xc * q) / q; }
  }
  else if (e.kind === 'revrev') {
    var xin = e.pre[e.pi]; e.pre[e.pi] = x; if (++e.pi >= e.pre.length) e.pi = 0;
    var acc = 0, inp = xin * 0.03;
    for (var k = 0; k < e.combs.length; k++) { var c = e.combs[k], y = c.b[c.i]; c.s = y * (1 - e.damp) + c.s * e.damp; c.b[c.i] = inp + c.s * e.fb; if (++c.i >= c.b.length) c.i = 0; acc += y; }
    for (k = 0; k < e.aps.length; k++) { var a = e.aps[k], bv = a.b[a.i], yy = -acc + bv; a.b[a.i] = acc + bv * 0.5; if (++a.i >= a.b.length) a.i = 0; acc = yy; }
    e.ring[e.n % e.R] = acc * 4;
    e.n++;
  }
}

function makeEngine(job) {
  var fs = job.fs, dt = 1 / fs;
  var els = [];
  var nNets = job.nNets;
  var limNodes = [];
  // expand op-amps into internal nodes
  var elStart = [];
  for (var i = 0; i < job.elements.length; i++) {
    var e = job.elements[i];
    elStart.push(els.length);
    if (e.t === 'U') {
      var x = nNets++; limNodes.push(x);
      var Cc = 1e-9;
      var gm = 2 * Math.PI * e.gbw * Cc;
      var Imax = e.slew * Cc;
      var G0 = gm / e.a0;
      var vmid = job.vcc / 2;
      els.push({ t: 'R', a: x, b: 0, g: G0 });
      els.push({ t: 'I', n: x, i: G0 * vmid });
      els.push({ t: 'C', a: x, b: 0, c: Cc });
      els.push({ t: 'Ux', p: e.p, n: e.n, x: x, gm: gm, imax: Imax, hi: job.vcc - e.head, lo: e.head, gcl: 1, k: 0.05 });
      els.push({ t: 'Uo', o: e.o, x: x, go: 1 / (e.rout || 75) });
    } else if (e.t === 'J') {
      els.push({ t: 'J', d: e.d, g: e.g, s: e.s, beta: e.beta, vto: e.vto, lambda: e.lambda, pol: e.pol || 1, vgs: 0, vds: 0 });
      // gate junction diodes (N-channel: anode gate)
      var gis = 1e-14;
      if ((e.pol || 1) > 0) {
        els.push({ t: 'D', a: e.g, k: e.s, is: gis, n: 1, vl: 0 });
        els.push({ t: 'D', a: e.g, k: e.d, is: gis, n: 1, vl: 0 });
      } else {
        els.push({ t: 'D', a: e.s, k: e.g, is: gis, n: 1, vl: 0 });
        els.push({ t: 'D', a: e.d, k: e.g, is: gis, n: 1, vl: 0 });
      }
    } else {
      var c = {}; for (var k in e) c[k] = e[k];
      if (c.t === 'D') c.vl = 0;
      if (c.t === 'Q') { c.vbe = 0; c.vbc = 0; }
      els.push(c);
    }
  }
  var N = nNets;
  var isFixed = new Uint8Array(N), V = new Float64Array(N);
  isFixed[0] = 1;
  var inputNet = -1;
  for (i = 0; i < job.fixed.length; i++) {
    var f = job.fixed[i];
    isFixed[f.net] = 1; V[f.net] = f.v || 0;
    if (f.isInput) inputNet = f.net;
  }
  var idx = new Int32Array(N), unk = [];
  for (i = 0; i < N; i++) { if (isFixed[i]) idx[i] = -1; else { idx[i] = unk.length; unk.push(i); } }
  var M = unk.length;
  var isLim = new Uint8Array(N); for (i = 0; i < limNodes.length; i++) isLim[limNodes[i]] = 1;
  var A = new Float64Array(M * M), b = new Float64Array(M), sol = new Float64Array(M), nzc = new Int32Array(M + 1);
  var gminNode = 1e-12;

  // per-element dynamic history
  var caps = [], inds = [], dlys = [], lfos = [];
  for (i = 0; i < els.length; i++) {
    if (els[i].t === 'C') { els[i].v1 = 0; els[i].v2 = 0; caps.push(els[i]); }
    if (els[i].t === 'L') { els[i].i1 = 0; els[i].i2 = 0; els[i].v = 0; inds.push(els[i]); }
    if (els[i].t === 'DSP') { dspInit(els[i], fs); dlys.push(els[i]); }
    if (els[i].t === 'LFO') { els[i].go = 1 / 1000; els[i].v = els[i].lo; lfos.push(els[i]); }
  }

  function addA(r, c, val) {
    var ri = idx[r]; if (ri < 0) return;
    var ci = idx[c];
    if (ci < 0) b[ri] -= val * V[c]; else A[ri * M + ci] += val;
  }
  function addB(r, val) { var ri = idx[r]; if (ri >= 0) b[ri] += val; }
  function stampG(a, bb, g) { addA(a, a, g); addA(bb, bb, g); addA(a, bb, -g); addA(bb, a, -g); }
  function stampIeq(a, bb, ieq) { addB(a, -ieq); addB(bb, ieq); }

  // mode: 0 = DC, 1 = BE, 2 = BDF2 ; h = step
  var noncon = false;
  var NL_TYPES = { D: 1, Q: 1, J: 1, Ux: 1, VCR: 1 };
  var linEls = els.filter(function (e) { return !NL_TYPES[e.t]; }), nlEls = els.filter(function (e) { return NL_TYPES[e.t]; });
  var Alin = new Float64Array(M * M), blin = new Float64Array(M);
  // full assembly (used for DC and sub-steps)
  function assemble(mode, h, srcScale) {
    A.fill(0); b.fill(0); noncon = false;
    for (var u = 0; u < M; u++) A[u * M + u] += gminNode;
    stampList(els, mode, h, srcScale);
  }
  // fast path: linear parts once per time step, then only the nonlinear parts each Newton iteration
  function assembleLin(mode, h) {
    A.fill(0); b.fill(0);
    for (var u = 0; u < M; u++) A[u * M + u] += gminNode;
    stampList(linEls, mode, h, 1);
    Alin.set(A); blin.set(b);
  }
  function assembleNL(mode, h) {
    A.set(Alin); b.set(blin); noncon = false;
    stampList(nlEls, mode, h, 1);
  }
  function stampList(list, mode, h, srcScale) {
    for (var q = 0; q < list.length; q++) {
      var e = list[q];
      switch (e.t) {
        case 'R': stampG(e.a, e.b, e.g); break;
        case 'I': addB(e.n, e.i * srcScale); break;
        case 'C': {
          if (mode === 0) break;
          var geq, ih;
          if (mode === 1) { geq = e.c / h; ih = geq * e.v1; }
          else { geq = 1.5 * e.c / h; ih = e.c * (4 * e.v1 - e.v2) / (2 * h); }
          stampG(e.a, e.b, geq); stampIeq(e.a, e.b, -ih);
          break;
        }
        case 'L': {
          var gl, il;
          if (mode === 0) { gl = 1e3; il = 0; }
          else if (mode === 1) { gl = h / e.l; il = e.i1; }
          else { gl = 2 * h / (3 * e.l); il = (4 * e.i1 - e.i2) / 3; }
          e.gl = gl; e.il = il;
          stampG(e.a, e.b, gl); stampIeq(e.a, e.b, il);
          break;
        }
        case 'D': {
          var nvt = e.n * VT;
          var vd = V[e.a] - V[e.k];
          var vcrit = nvt * Math.log(nvt / (Math.SQRT2 * e.is));
          var vdl = pnjlim(vd, e.vl, nvt, vcrit); if (vdl !== vd) noncon = true; vd = vdl; e.vl = vd;
          var ex = safeExp(vd / nvt);
          var id = e.is * (ex - 1) + 1e-12 * vd;
          var gd = e.is * ex / nvt + 1e-12;
          stampG(e.a, e.k, gd); stampIeq(e.a, e.k, id - gd * vd);
          break;
        }
        case 'Q': {
          var p = e.pol;
          var vbe = p * (V[e.b] - V[e.e]), vbc = p * (V[e.b] - V[e.c]);
          var vcq = VT * Math.log(VT / (Math.SQRT2 * e.is));
          var vbel = pnjlim(vbe, e.vbe, VT, vcq), vbcl = pnjlim(vbc, e.vbc, VT, vcq);
          if (vbel !== vbe || vbcl !== vbc) noncon = true;
          vbe = vbel; vbc = vbcl;
          e.vbe = vbe; e.vbc = vbc;
          var ef = safeExp(vbe / VT), er = safeExp(vbc / VT);
          var If = e.is * (ef - 1), Ir = e.is * (er - 1);
          var gf = e.is * ef / VT, gr = e.is * er / VT;
          var gmn = 1e-12;
          var kr = 1 + 1 / e.br;
          var Ic = If - Ir * kr - gmn * vbc, dIc_be = gf, dIc_bc = -gr * kr - gmn;
          var Ib = If / e.bf + Ir / e.br + gmn * (vbe + vbc), dIb_be = gf / e.bf + gmn, dIb_bc = gr / e.br + gmn;
          var Ie = -(Ic + Ib), dIe_be = -(dIc_be + dIb_be), dIe_bc = -(dIc_bc + dIb_bc);
          var vbeA = p * vbe, vbcA = p * vbc;
          // terminal rows: c, b, e
          stamp3(e.c, p * Ic, dIc_be, dIc_bc, vbeA, vbcA, e);
          stamp3(e.b, p * Ib, dIb_be, dIb_bc, vbeA, vbcA, e);
          stamp3(e.e, p * Ie, dIe_be, dIe_bc, vbeA, vbcA, e);
          break;
        }
        case 'J': {
          var pj = e.pol;
          var vd0 = V[e.d], vs0 = V[e.s], vg0 = V[e.g];
          var dn = e.d, sn = e.s, sw = false;
          if (pj * (vd0 - vs0) < 0) { dn = e.s; sn = e.d; sw = true; }
          var vgs = pj * (vg0 - V[sn]), vds = pj * (V[dn] - V[sn]);
          // mild limiting
          var dvg = vgs - e.vgs; if (dvg > 0.5) { vgs = e.vgs + 0.5; noncon = true; } else if (dvg < -0.5) { vgs = e.vgs - 0.5; noncon = true; }
          e.vgs = vgs;
          var vgst = vgs - e.vto, bt = e.beta, lam = e.lambda;
          var Id = 0, gmj = 0, gds = 0;
          if (vgst > 0) {
            if (vds < vgst) {
              Id = bt * (2 * vgst * vds - vds * vds) * (1 + lam * vds);
              gmj = 2 * bt * vds * (1 + lam * vds);
              gds = bt * (2 * vgst - 2 * vds) * (1 + lam * vds) + lam * bt * (2 * vgst * vds - vds * vds);
            } else {
              Id = bt * vgst * vgst * (1 + lam * vds);
              gmj = 2 * bt * vgst * (1 + lam * vds);
              gds = lam * bt * vgst * vgst;
            }
          }
          gds += 1e-9; Id += 1e-9 * vds;
          // current flows dn -> sn (for pol=1). Into-dn = pj*Id
          var Iin = pj * Id;
          var vgsA = pj * vgs, vdsA = pj * vds; // actual-polarity voltages (Vg-Vsn, Vdn-Vsn)
          var ieq = Iin - gmj * vgsA - gds * vdsA;
          // row dn
          addA(dn, e.g, gmj); addA(dn, dn, gds); addA(dn, sn, -gmj - gds); addB(dn, -ieq);
          addA(sn, e.g, -gmj); addA(sn, dn, -gds); addA(sn, sn, gmj + gds); addB(sn, ieq);
          break;
        }
        case 'Ux': {
          var vdi = V[e.p] - V[e.n];
          var imx = mode === 0 ? Math.max(e.imax, e.gm * 0.5) : e.imax;
          var uu = e.gm * vdi / imx;
          var th = Math.tanh(uu), s2 = 1 - th * th;
          var gx = e.gm * s2;
          // current leaving x = -imax*tanh
          addA(e.x, e.p, -gx); addA(e.x, e.n, gx);
          addB(e.x, -(-imx * th + gx * vdi));
          // clamp
          var vx = V[e.x];
          var ic = e.gcl * (softplus(vx - e.hi, e.k) - softplus(e.lo - vx, e.k));
          var gc = e.gcl * (sigm(vx - e.hi, e.k) + sigm(e.lo - vx, e.k)) + 1e-12;
          addA(e.x, e.x, gc); addB(e.x, -(ic - gc * vx));
          break;
        }
        case 'Uo': addA(e.o, e.o, e.go); addA(e.o, e.x, -e.go); break;
        case 'DSP': addA(e.o, e.o, e.go); addA(e.o, e.a, -e.go * (mode === 0 ? 1 : e.dryG)); addB(e.o, e.go * (mode === 0 ? 0 : e.wet)); break;
        case 'LFO': addA(e.o, e.o, e.go); addB(e.o, e.go * (mode === 0 ? e.lo : e.v)); break;
        case 'VCR': {
          var vc = V[e.c], uu2 = (vc - e.c0) / (e.c1 - e.c0), lr = Math.log(e.rmax / e.rmin), inr = uu2 > 0 && uu2 < 1;
          uu2 = uu2 < 0 ? 0 : uu2 > 1 ? 1 : uu2;
          var Gv = Math.exp(-uu2 * lr) / e.rmin, dG = inr ? -Gv * lr / (e.c1 - e.c0) : 0, vab = V[e.a] - V[e.b];
          // I(a->b) = G(vc)*vab
          addA(e.a, e.a, Gv); addA(e.a, e.b, -Gv); addA(e.a, e.c, dG * vab); addB(e.a, dG * vab * vc);
          addA(e.b, e.a, -Gv); addA(e.b, e.b, Gv); addA(e.b, e.c, -dG * vab); addB(e.b, -dG * vab * vc);
          break;
        }
      }
    }
  }
  function stamp3(row, I0, dbe, dbc, vbeA, vbcA, e) {
    // I = I0 + dbe*(dVbe) + dbc*(dVbc) ; Vbe = Vb-Ve, Vbc = Vb-Vc
    addA(row, e.b, dbe + dbc); addA(row, e.e, -dbe); addA(row, e.c, -dbc);
    addB(row, -(I0 - dbe * vbeA - dbc * vbcA));
  }
  function lusolve() {
    // Gaussian elimination with partial pivoting, in place on A,b -> sol
    for (var k = 0; k < M; k++) {
      var piv = k, mx = Math.abs(A[k * M + k]);
      for (var r = k + 1; r < M; r++) { var v = Math.abs(A[r * M + k]); if (v > mx) { mx = v; piv = r; } }
      if (mx < 1e-30) { A[k * M + k] = 1e-30; }
      if (piv !== k) {
        for (var c = k; c < M; c++) { var t = A[k * M + c]; A[k * M + c] = A[piv * M + c]; A[piv * M + c] = t; }
        var tb = b[k]; b[k] = b[piv]; b[piv] = tb;
      }
      var d = A[k * M + k], kM = k * M, nnz = 0;
      for (c = k + 1; c < M; c++) if (A[kM + c] !== 0) nzc[nnz++] = c;
      for (r = k + 1; r < M; r++) {
        var rM = r * M, fct = A[rM + k];
        if (fct === 0) continue;
        fct /= d;
        A[rM + k] = 0;
        for (var z = 0; z < nnz; z++) { var cc = nzc[z]; A[rM + cc] -= fct * A[kM + cc]; }
        b[r] -= fct * b[k];
      }
    }
    for (k = M - 1; k >= 0; k--) {
      var s = b[k];
      for (c = k + 1; c < M; c++) s -= A[k * M + c] * sol[c];
      sol[k] = s / A[k * M + k];
    }
  }
  function newton(mode, h, maxIt, srcScale, fast) {
    if (fast) assembleLin(mode, h);
    for (var it = 0; it < maxIt; it++) {
      if (fast) assembleNL(mode, h); else assemble(mode, h, srcScale);
      lusolve();
      var conv = true;
      for (var u = 0; u < M; u++) {
        var n = unk[u], vn = sol[u];
        if (!isFinite(vn)) return false;
        var dv = vn - V[n];
        if (Math.abs(dv) > 1e-6 + 1e-5 * Math.abs(vn)) conv = false;
        V[n] = vn;
      }
      if (conv && !noncon && it > 0) return true;
    }
    return false;
  }
  function setFixed(scale, vin) {
    for (var j = 0; j < job.fixed.length; j++) {
      var f = job.fixed[j];
      V[f.net] = f.isInput ? vin : (f.v || 0) * scale;
    }
  }

  // ---------- DC operating point ----------
  var warnings = [];
  function resetLimits() { for (var q = 0; q < els.length; q++) { var e = els[q]; if (e.t === 'D') e.vl = 0; if (e.t === 'Q') { e.vbe = 0; e.vbc = 0; } if (e.t === 'J') e.vgs = 0; } }
  function initGuess() { for (var u = 0; u < M; u++) V[unk[u]] = job.vcc / 2; resetLimits(); }
  function dcop() {
    setFixed(1, 0); initGuess();
    var ok = newton(0, dt, 200, 1), i;
    if (!ok) {
      // pseudo-transient continuation: ramp the supply and let capacitors settle
      for (var u0 = 0; u0 < M; u0++) V[unk[u0]] = 0; resetLimits();
      for (i = 0; i < caps.length; i++) caps[i].v1 = caps[i].v2 = 0;
      for (i = 0; i < inds.length; i++) inds[i].i1 = inds[i].i2 = 0;
      var h = 1e-6, tt = 0;
      for (var ps = 0; ps < 600 && tt < 3; ps++) {
        var sc = Math.min(1, tt / 0.01 + 0.001);
        setFixed(sc, 0);
        var saveV = V.slice();
        if (newton(1, h, 100, sc)) {
          for (i = 0; i < caps.length; i++) caps[i].v1 = V[caps[i].a] - V[caps[i].b];
          for (i = 0; i < inds.length; i++) { var Li = inds[i]; Li.i1 = Li.gl * (V[Li.a] - V[Li.b]) + Li.il; }
          tt += h; h = Math.min(h * 1.3, 0.05);
        } else { V.set(saveV); h /= 4; if (h < 1e-12) break; }
      }
      setFixed(1, 0);
      ok = newton(0, dt, 200, 1);
    }
    if (!ok) {
      V.fill(0); resetLimits(); ok = true;
      for (var st = 1; st <= 40; st++) { setFixed(st / 40, 0); if (!newton(0, dt, 200, st / 40)) { ok = false; break; } }
    }
    if (!ok) warnings.push('Could not find a stable DC bias point. Check for parts wired in a loop or missing ground paths.');
    for (i = 0; i < caps.length; i++) { caps[i].v1 = caps[i].v2 = V[caps[i].a] - V[caps[i].b]; }
    for (i = 0; i < inds.length; i++) { var Lx = inds[i]; Lx.i1 = Lx.i2 = 1e3 * (V[Lx.a] - V[Lx.b]); }
    nStep = 0; vinPrev = 0;
    return ok;
  }

  // ---------- one time step ----------
  var Vprev = new Float64Array(N), nStep = 0, vinPrev = 0, failSteps = 0;
  function commit() {
    for (var q = 0; q < caps.length; q++) { var c = caps[q]; c.v2 = c.v1; c.v1 = V[c.a] - V[c.b]; }
    for (q = 0; q < inds.length; q++) { var l = inds[q]; var inew = l.gl * (V[l.a] - V[l.b]) + l.il; l.i2 = l.i1; l.i1 = inew; }
  }
  function step(vin) {
    if (inputNet >= 0) V[inputNet] = vin;
    for (var di = 0; di < dlys.length; di++) dspPre(dlys[di]);
    for (di = 0; di < lfos.length; di++) { var lf = lfos[di]; lf.ph = ((lf.ph || 0) + lf.f * dt) % 1; var tri = lf.ph < 0.5 ? lf.ph * 2 : 2 - lf.ph * 2; lf.v = lf.lo + (lf.hi - lf.lo) * tri; }
    Vprev.set(V);
    var mode = nStep === 0 ? 1 : 2;
    if (!newton(mode, dt, 60, 1, true)) {
      // retry with substeps (backward Euler)
      V.set(Vprev);
      var K = 16, q;
      var c1 = caps.map(function (c) { return c.v1; }), l1 = inds.map(function (l) { return l.i1; });
      var allOk = true;
      for (var ss = 1; ss <= K; ss++) {
        if (inputNet >= 0) V[inputNet] = vinPrev + (vin - vinPrev) * ss / K;
        if (!newton(1, dt / K, 80, 1)) allOk = false;
        for (q = 0; q < caps.length; q++) caps[q].v1 = V[caps[q].a] - V[caps[q].b];
        for (q = 0; q < inds.length; q++) { var l = inds[q]; l.i1 = l.gl * (V[l.a] - V[l.b]) + l.il; }
      }
      if (!allOk) failSteps++;
      for (q = 0; q < caps.length; q++) caps[q].v2 = c1[q];
      for (q = 0; q < inds.length; q++) inds[q].i2 = l1[q];
      for (var u = 0; u < M; u++) if (!isFinite(V[unk[u]])) { V.set(Vprev); break; }
    } else commit();
    for (di = 0; di < dlys.length; di++) dspPush(dlys[di], V[dlys[di].a]);
    vinPrev = vin; nStep++;
  }

  // ---------- change knob/part values in place (keeps the circuit's state) ----------
  var NODE_KEYS = { R: ['a', 'b'], C: ['a', 'b'], L: ['a', 'b'], D: ['a', 'k'], Q: ['b', 'c', 'e', 'pol'], J: ['d', 'g', 's', 'pol'], U: ['p', 'n', 'o'], DSP: ['a', 'o'], LFO: ['o'], VCR: ['a', 'b', 'c'] };
  function sameShape(j2) {
    if (!j2 || j2.elements.length !== job.elements.length || j2.nNets !== job.nNets || j2.vcc !== job.vcc || j2.fixed.length !== job.fixed.length) return false;
    for (var i = 0; i < j2.elements.length; i++) {
      var a = job.elements[i], b = j2.elements[i];
      if (a.t !== b.t || a.kind !== b.kind) return false;
      var keys = NODE_KEYS[a.t] || [];
      for (var k = 0; k < keys.length; k++) if (a[keys[k]] !== b[keys[k]]) return false;
      if (a.t === 'U' && (a.gbw !== b.gbw || a.slew !== b.slew || a.a0 !== b.a0 || a.head !== b.head)) return false;
    }
    for (i = 0; i < j2.fixed.length; i++) if (j2.fixed[i].net !== job.fixed[i].net || !!j2.fixed[i].isInput !== !!job.fixed[i].isInput) return false;
    return true;
  }
  function update(j2) {
    if (!sameShape(j2)) return false;
    for (var i = 0; i < j2.elements.length; i++) {
      var s = j2.elements[i], e = els[elStart[i]];
      switch (s.t) {
        case 'R': e.g = s.g; break;
        case 'C': e.c = s.c; break;
        case 'L': e.l = s.l; break;
        case 'D': e.is = s.is; e.n = s.n; break;
        case 'Q': e.is = s.is; e.bf = s.bf; e.br = s.br; break;
        case 'J': e.beta = s.beta; e.vto = s.vto; e.lambda = s.lambda; break;
        case 'LFO': e.f = s.f; break;
        case 'VCR': e.rmin = s.rmin; e.rmax = s.rmax; break;
        case 'DSP':
          e.mix = s.mix; if (s.fb != null) e.fb = s.fb; if (s.damp != null) e.damp = s.damp; if (s.bits != null) e.bits = s.bits; if (s.N != null) e.N = s.N;
          if ((s.kind === 'delay' || s.kind === 'revrev') && s.ms !== e.ms) { e.ms = s.ms; dspInit(e, fs); }
          break;
      }
    }
    job = j2;
    return true;
  }
  return { dcop: dcop, step: step, update: update, V: V, warnings: warnings, M: M, nNets: job.nNets, inputNet: inputNet, fails: function () { return failSteps; } };
}

function simulate(job, progress) {
  var eng = makeEngine(job);
  eng.dcop();
  var V = eng.V, rec = job.nNets, input = job.input, steps = input.length;
  var dcV = new Float64Array(rec); for (var i = 0; i < rec; i++) dcV[i] = V[i];
  var out = new Float32Array(steps * rec);
  for (var n = 0; n < steps; n++) {
    eng.step(input[n]);
    var base = n * rec;
    for (i = 0; i < rec; i++) out[base + i] = V[i];
    if (progress && (n & 2047) === 0) progress(n / steps);
  }
  var w = eng.warnings.slice();
  if (eng.fails() > 0) w.push('Solver struggled on ' + eng.fails() + ' of ' + steps + ' samples; output may contain glitches.');
  return { rec: rec, steps: steps, data: out, dcV: dcV, warnings: w, unknowns: eng.M };
}

if (typeof self !== 'undefined' && typeof window === 'undefined' && typeof module === 'undefined') {
  self.onmessage = function (ev) {
    var job = ev.data;
    try {
      var t0 = Date.now();
      var r = simulate(job, function (p) { self.postMessage({ type: 'progress', id: job.id, p: p }); });
      self.postMessage({ type: 'done', id: job.id, rec: r.rec, steps: r.steps, data: r.data, dcV: r.dcV, warnings: r.warnings, ms: Date.now() - t0 }, [r.data.buffer]);
    } catch (err) {
      self.postMessage({ type: 'error', id: job.id, message: String(err && err.message || err) });
    }
  };
}
if (typeof module !== 'undefined') module.exports = { simulate: simulate, makeEngine: makeEngine };
