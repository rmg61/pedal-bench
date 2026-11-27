// Does every block control actually change the sound? And does changing it live (engine.update) match a fresh solve?
const T = require('./tsound.js'), NL = require('./netlist.js'), SIM = require('./sim.js'), B = require('./blocks_data.js');
const fs = 44100, x = renderRiff(RIFF_NAMES[0], { level: 0.2, hardness: 0.55, pickPos: 0.15, pickup: 'bridge-hb' }).slice(0, fs * 3.2);
function build(type) {
  let id = 1; const nid = () => id++; const c = { parts: [], wires: [], blocks: [] };
  const inp = B.blkInstantiate(c, 'input', 0, 0, nid), blk = B.blkInstantiate(c, type, 220, 0, nid), out = B.blkInstantiate(c, 'output', 500, 0, nid);
  Object.keys(B.BLOCKS[type].ports).filter(k => k !== 'out').forEach(k => B.blkLink(c, inp, blk, k, nid));
  B.blkLink(c, blk, out, 'in', nid); return { c, blk };
}
function setCtl(c, blk, ctl, v) { const p = c.parts.find(q => q.id === blk.map[ctl.ref]); if (ctl.sw) p.props.on = v; else p.props[ctl.prop || 'pos'] = v; }
function run(job, n, eng) { const e = eng || SIM.makeEngine(Object.assign({ fs }, job.job)); if (!eng) e.dcop(); const y = new Float64Array(n.length); for (let i = 0; i < n.length; i++) { e.step(n[i]); y[i] = e.V[job.outNet]; } return { e, y }; }
const db = v => (20 * Math.log10(v)).toFixed(1);
function rmsAC(y, s, e) { let m = 0; for (let i = s; i < e; i++) m += y[i]; m /= (e - s); let r = 0; for (let i = s; i < e; i++) r += (y[i] - m) ** 2; return Math.sqrt(r / (e - s)); }
function resid(a, b, s, e) { let ma = 0, mb = 0; for (let i = s; i < e; i++) { ma += a[i]; mb += b[i]; } ma /= e - s; mb /= e - s; let d = 0, n = 0; for (let i = s; i < e; i++) { d += ((a[i] - ma) - (b[i] - mb)) ** 2; n += (a[i] - ma) ** 2 + (b[i] - mb) ** 2; } return 10 * Math.log10(d / n * 2 + 1e-12); }
const only = process.argv[2];
for (const type in B.BLOCKS) {
  if (only && type !== only) continue;
  const D = B.BLOCKS[type]; const ctls = (D.knobs || []).map(k => ({ ref: k[0], label: k[1], prop: k[2] })).concat((D.switches || []).map(s => ({ ref: s[0], label: s[1], sw: true })));
  for (const ctl of ctls) {
    const lo = ctl.sw ? false : 0, hi = ctl.sw ? true : 10;
    const A = build(type); setCtl(A.c, A.blk, ctl, lo); const ja = NL.buildNetlist(A.c, 9);
    const Bq = build(type); setCtl(Bq.c, Bq.blk, ctl, hi); const jb = NL.buildNetlist(Bq.c, 9);
    if (ja.errors.length || jb.errors.length) { console.log(type, ctl.label, 'NETLIST ERROR', ja.errors, jb.errors); continue; }
    const ra = run(ja, x), rb = run(jb, x);
    const s = Math.round(fs * 0.4), e = x.length;
    const changeDb = resid(ra.y, rb.y, s, e);
    // live: start at lo, switch to hi in place half way, compare tail with the fresh hi run
    const eng = SIM.makeEngine(Object.assign({ fs }, ja.job)); eng.dcop(); const half = Math.round(x.length / 2);
    const y1 = run(ja, x.subarray(0, half), eng).y; const okUpd = eng.update(Object.assign({ fs }, jb.job));
    let e2 = eng; if (!okUpd) { e2 = SIM.makeEngine(Object.assign({ fs }, jb.job)); e2.dcop(); }
    const y2 = run(jb, x.subarray(half), e2).y;
    const tail0 = Math.round(fs * (type === 'revreverb' ? 0.75 : 0.35)); // allow time-based effects to settle
    const liveVsFresh = rmsAC(y2, tail0, y2.length) / rmsAC(rb.y, half + tail0, x.length);
    const flag = changeDb < -20 ? '  <-- barely changes the sound' : '';
    const lflag = Math.abs(20 * Math.log10(liveVsFresh)) > 1.5 ? '  <-- LIVE CHANGE MISMATCH' : '';
    console.log((type + ' · ' + ctl.label).padEnd(26), 'level', db(rmsAC(ra.y, s, e)).padStart(6), '→', db(rmsAC(rb.y, s, e)).padStart(6), 'dB   difference', changeDb.toFixed(1).padStart(6), 'dB   live', okUpd ? 'in place' : 'rebuild ', (20 * Math.log10(liveVsFresh)).toFixed(1).padStart(5), 'dB' + flag + lflag);
  }
}
