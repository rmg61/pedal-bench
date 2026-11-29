// ---------- player styles: playing feel + a rig in the player's general style + an original riff in their feel ----------
// Gear facts are from published interviews and rig write-ups (see the summary shown for each player).
// Rigs use this app's own blocks, so they are stand-ins for the real pedals, not copies of them.
var PLAYERS = {
  buckingham: {
    name: 'Lindsey Buckingham',
    feel: { pickup: 'bridge-hb', hardness: 0.7, pickPos: 0.16, finger: true, vib: { cents: 10, rate: 5.5, onset: 0.35 } },
    about: 'Fingerpicks with bare fingers (no pick), a banjo-style snappy attack. Main guitar: Rick Turner Model 1. Live electric rig reported as a Boss SD-1 overdrive and Boss DD-3 delay into Mesa/Boogie Dual Rectifiers.',
    rigs: [{ name: 'Light overdrive + delay', amp: { model: 'highgain', gain: 2, bass: 5, mid: 6, treble: 6, presence: 5, master: 4 },
      note: 'SD-1 → our Overdrive block, DD-3 → our Delay block, Dual Rectifier → our Modern high-gain amp with the gain kept low.',
      blocks: [['input', 0, 60], ['overdrive', 170, 30, { VR1: 3, VRL: 6 }], ['delay', 380, 30, { 'DL.time': 7.2, 'DL.repeats': 3, 'DL.mix': 3.5 }], ['output', 590, 60]], links: [[0, 1], [1, 2], [2, 3]] }],
    riff: { name: 'Buckingham feel · fingerpicked roll in A (116 bpm)', bpm: 116, bars: 2, swing: 0, notes: [
      [1, 0, 0, 4], [3, 2, 1, 1], [4, 2, 2, 1], [5, 0, 3, 1], [1, 0, 4, 4], [3, 2, 5, 1], [4, 2, 6, 1], [5, 0, 7, 1],
      [1, 0, 8, 4], [3, 2, 9, 1], [4, 2, 10, 1], [5, 0, 11, 1], [1, 0, 12, 4], [3, 2, 13, 1], [4, 2, 14, 1], [5, 0, 15, 1],
      [2, 0, 16, 4], [3, 2, 17, 1], [4, 3, 18, 1], [5, 2, 19, 1], [2, 0, 20, 4], [3, 2, 21, 1], [4, 3, 22, 1], [5, 2, 23, 1],
      [2, 0, 24, 4], [3, 2, 25, 1], [4, 3, 26, 1], [5, 2, 27, 1], [1, 0, 28, 4], [3, 2, 29, 1], [4, 2, 30, 1], [5, 0, 31, 1]] }
  },
  knopfler: {
    name: 'Mark Knopfler',
    feel: { pickup: 'bm-sc', hardness: 0.55, pickPos: 0.14, finger: true, vib: { cents: 14, rate: 5.5, onset: 0.3 } },
    about: 'Plays fingerstyle without a pick. Early Dire Straits: a ’61 Stratocaster (switch wedged between bridge and middle) into an almost clean Fender Vibrolux or Twin. “Money for Nothing”: a Les Paul through a wah left half-down (“half-cocked”) into an overdriven amp.',
    rigs: [
      { name: '“Sultans of Swing” solo', amp: { model: 'twin', gain: 4, bass: 5, mid: 6, treble: 6, reverb: 2, master: 5 }, pickup: 'bm-sc',
        note: 'No pedals: Knopfler said the solo was just a Fender Twin and his ’61 Strat with the 3-way switch jammed between bridge and middle. So: the guitar straight into our American Twin, pickup set to Bridge + middle, played with the fingers. The amp is clean; dig in with Hard picking for a little edge.',
        blocks: [['input', 0, 60], ['output', 260, 60]], links: [[0, 1]] },
      { name: 'Early Straits clean', amp: { model: 'deluxe', gain: 5, bass: 5, mid: 6, treble: 6, reverb: 2, master: 5 },
        note: 'Light compression into our Clean American amp (the closest model here to a Vibrolux). Pickup set to Bridge single-coil; the Strat’s in-between positions aren’t modelled.',
        blocks: [['input', 0, 60], ['comp', 170, 30, { 'X.sus': 3, 'X.lvl': 3.8 }], ['output', 380, 60]], links: [[0, 1], [1, 2]] },
      { name: '“Money for Nothing” half-cocked wah', amp: { model: 'crunch', gain: 7, bass: 5, mid: 7, treble: 6, presence: 5, master: 5 }, pickup: 'bridge-hb',
        note: 'Our Wah block parked part-way, into an Overdrive, into the British crunch amp. Sources differ on the amp (a Marshall JTM45 and a Laney are both reported).',
        blocks: [['input', 0, 60], ['wah', 170, 30, { VR1: 5.5 }], ['overdrive', 380, 30, { VR1: 6, VRL: 5 }], ['output', 590, 60]], links: [[0, 1], [1, 2], [2, 3]] }],
    riff: { name: 'Knopfler feel · fingerstyle licks in A minor (112 bpm)', bpm: 112, bars: 2, swing: 0, notes: [
      [4, 8, 0, 1, 0, 1], [4, 5, 1, 1], [3, 7, 2, 1], [3, 5, 3, 2], [5, 5, 6, 2, 0, 1], [4, 5, 6, 2, 0, 1], [3, 7, 8, 1], [3, 5, 9, 1], [2, 7, 10, 2],
      [2, 5, 12, 1], [1, 7, 13, 1], [2, 7, 14, 2],
      [3, 5, 16, 2, 0, 1], [4, 5, 16, 2, 0, 1], [3, 7, 18, 1], [4, 8, 19, 1], [4, 5, 20, 2], [3, 5, 22, 2], [2, 7, 24, 3], [2, 5, 27, 1], [1, 7, 28, 4]] }
  },
  gilmour: {
    name: 'David Gilmour',
    feel: { pickup: 'bridge-sc', hardness: 0.75, pickPos: 0.13, finger: false, vib: { cents: 28, rate: 4.8, onset: 0.28 } },
    about: 'Black Stratocaster (often the bridge pickup) played with a pick; known for slow, wide vibrato and long sustain. Classic board: MXR Dyna Comp, Big Muff, Electric Mistress and delay into Hiwatt DR103 amps.',
    rigs: [{ name: 'Compressor → Muff → modulation → delay', amp: { model: 'twin', gain: 5, bass: 5, mid: 6, treble: 6, reverb: 2, master: 5 },
      note: 'Dyna Comp → our Compressor; Big Muff → our Op-amp Big Muff (his was the earlier transistor “Ram’s Head”, a different circuit); Electric Mistress → our Chorus (a stand-in: the Mistress is a flanger); delay ≈ 450 ms with a few repeats; Hiwatt → our American Twin (big clean headroom; there’s no Hiwatt model).',
      blocks: [['input', 0, 60], ['comp', 170, 30, { 'X.sus': 4, 'X.lvl': 5 }], ['opmuff', 380, 30, { VR1: 7, VR2: 3.5, VR3: 2.6 }], ['chorus', 620, 30, { 'X.rate': 2, 'X.depth': 4, 'X.mix': 4 }], ['delay', 830, 30, { 'DL.time': 8.25, 'DL.repeats': 3.5, 'DL.mix': 3.5 }], ['output', 1040, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] }],
    riff: { name: 'Gilmour feel · slow sustained phrase in D minor (70 bpm)', bpm: 70, bars: 2, swing: 0, notes: [
      [4, 10, 0, 8, 0, 1], [5, 10, 8, 4], [4, 13, 12, 2], [4, 10, 14, 2], [3, 12, 16, 6, 0, 1], [3, 10, 22, 2], [2, 12, 24, 8]] }
  },
  page: {
    name: 'Jimmy Page',
    feel: { pickup: 'bridge-sc', hardness: 0.85, pickPos: 0.12, finger: false, vib: { cents: 18, rate: 6, onset: 0.25 } },
    about: 'Led Zeppelin I was built around a 1959 Telecaster into a small modified Supro combo, with a Sola Sound Tone Bender Mk II fuzz and a Vox wah; later the Les Paul and Marshall stacks, and a Maestro Echoplex for echo.',
    rigs: [{ name: 'Tone Bender → tape echo (Zeppelin I era)', amp: { model: 'deluxe', gain: 7, bass: 5, mid: 7, treble: 6, reverb: 1, master: 5 },
      note: 'Our Tone Bender Mk II–style block, our Space Echo–style tape echo as a stand-in for the Echoplex, and our Clean American amp turned up (there’s no Supro model; both are small American tube combos).',
      blocks: [['input', 0, 60], ['tonebender', 170, 30, { VR1: 6, VR2: 2.2 }], ['tape', 410, 30, { 'X.time': 6, 'X.inten': 2.5, 'X.echo': 3 }], ['output', 680, 60]], links: [[0, 1], [1, 2], [2, 3]] }],
    riff: { name: 'Page feel · blues-rock riff in E (96 bpm)', bpm: 96, bars: 2, swing: 0, notes: [
      [0, 0, 0, 2, 0, 1], [1, 2, 2, 1], [1, 0, 3, 1], [0, 3, 4, 2], [0, 0, 6, 1], [1, 2, 7, 1], [2, 2, 8, 2, 0, 1], [2, 0, 10, 1], [1, 2, 11, 1], [1, 0, 12, 2], [0, 3, 14, 2],
      [0, 0, 16, 4, 0, 1], [1, 2, 16, 4, 0, 1], [1, 5, 20, 2], [2, 5, 20, 2], [1, 7, 22, 2], [2, 7, 22, 2], [1, 5, 24, 2], [2, 5, 24, 2], [0, 0, 26, 2, 1], [0, 0, 28, 2, 1], [0, 0, 30, 2, 1]] }
  },
  hendrix: {
    name: 'Jimi Hendrix',
    feel: { pickup: 'neck-sc', hardness: 0.8, pickPos: 0.17, finger: false, vib: { cents: 30, rate: 6.5, onset: 0.22 } },
    about: 'Stratocaster into 100-watt Marshall Super Lead stacks, with a Vox wah, Dallas Arbiter Fuzz Face, Uni-Vibe and an Octavia; known for a wide, fast vibrato.',
    rigs: [{ name: 'Wah → Fuzz Face → Uni-Vibe → Marshall', amp: { model: 'crunch', gain: 6, bass: 5, mid: 7, treble: 6, presence: 6, master: 6 },
      note: 'Our Wah block (parked), our two-transistor Fuzz (the same feedback-pair idea as a Fuzz Face), our Phaser as a stand-in for the Uni-Vibe (both use phase-shift stages, but a Uni-Vibe sounds different), and our British crunch amp for the Marshall. No Octavia block yet.',
      blocks: [['input', 0, 60], ['wah', 170, 30, { VR1: 6 }], ['fuzz', 380, 30, { VR1: 8, VR2: 2.6 }], ['phaser', 590, 30], ['output', 800, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 4]] }],
    riff: { name: 'Hendrix feel · R&B chord fills in E (84 bpm)', bpm: 84, bars: 2, swing: 30, notes: [
      [2, 2, 0, 4, 0, 1], [3, 1, 0, 4, 0, 1], [4, 0, 0, 4, 0, 1], [4, 2, 4, 1], [3, 2, 5, 1], [3, 1, 6, 2], [5, 0, 8, 2], [4, 0, 8, 2], [4, 3, 10, 1], [4, 2, 11, 1], [3, 2, 12, 2], [2, 2, 14, 2],
      [2, 2, 16, 4, 0, 1], [3, 2, 16, 4, 0, 1], [4, 2, 16, 4, 0, 1], [4, 3, 20, 1], [4, 5, 21, 3], [3, 4, 24, 1], [3, 2, 25, 3], [1, 2, 28, 2], [0, 0, 30, 2]] }
  },
  prince: {
    name: 'Prince',
    feel: { pickup: 'bridge-sc', hardness: 0.8, pickPos: 0.13, finger: false, vib: { cents: 26, rate: 5.5, onset: 0.25 } },
    about: 'Main guitar of the Purple Rain era: a Hohner “Mad Cat” Telecaster copy. Lead parts went through a Mesa/Boogie set clean, with the drive from a Boss DS-1 distortion pedal (the album also has flanger, octave and chorus pedals in places). Pickup choice here is ours: the Tele’s bridge single-coil.',
    rigs: [{ name: '“Purple Rain” solo', amp: { model: 'twin', gain: 4, bass: 5, mid: 6, treble: 6, reverb: 2, master: 5 },
      note: 'DS-1 → our Distortion block (same idea: hard clipping diodes to ground), Mesa/Boogie on its clean sound → our American Twin (there’s no Mesa clean model here).',
      blocks: [['input', 0, 60], ['distortion', 170, 30, { VR1: 5, VRL: 6.5 }], ['output', 380, 60]], links: [[0, 1], [1, 2]] }],
    riff: { name: 'Prince feel · slow singing lead in B♭ (66 bpm)', bpm: 66, bars: 2, swing: 0, notes: [
      [5, 6, 0, 4, 0, 1], [4, 8, 4, 2], [4, 6, 6, 2], [3, 7, 8, 6], [3, 5, 14, 2], [4, 6, 16, 4, 0, 1], [5, 8, 20, 4], [5, 6, 24, 8]] }
  },
  srv: {
    name: 'Stevie Ray Vaughan',
    feel: { pickup: 'neck-sc', hardness: 0.95, pickPos: 0.16, finger: false, vib: { cents: 32, rate: 6, onset: 0.2 } },
    about: 'Texas Flood was cut in three days with his “Number One” Strat, heavy strings tuned down a half step, two ’64 Fender Vibroverbs and Jackson Browne’s Dumble amp; the only pedal was an Ibanez Tube Screamer, usually set as a boost (drive low, level high). Pickup choice here is ours (neck); the app plays in standard tuning.',
    rigs: [{ name: '“Texas Flood” (Tube Screamer as a boost)', amp: { model: 'twin', gain: 6, bass: 5, mid: 6, treble: 6, reverb: 2, master: 5 },
      note: 'Tube Screamer → our Overdrive block (same soft-clipping op-amp idea) with Drive low and Level up, into our American Twin turned up as the stand-in for the Vibroverbs and the Dumble (neither is modelled).',
      blocks: [['input', 0, 60], ['overdrive', 170, 30, { VR1: 1.5, VRL: 7 }], ['output', 380, 60]], links: [[0, 1], [1, 2]] }],
    riff: { name: 'SRV feel · slow blues lick in E (62 bpm, shuffle)', bpm: 62, bars: 2, swing: 60, notes: [
      [5, 12, 0, 2, 0, 1], [5, 15, 2, 1], [5, 12, 3, 1], [4, 15, 4, 2], [4, 12, 6, 2], [3, 14, 8, 2], [3, 12, 10, 2], [2, 14, 12, 4],
      [3, 12, 16, 2, 0, 1], [4, 12, 16, 2, 0, 1], [3, 14, 18, 1], [3, 12, 19, 1], [2, 14, 20, 4, 0, 1], [0, 0, 24, 2, 1], [0, 0, 26, 2, 1], [0, 0, 28, 2, 1], [0, 0, 30, 2, 1]] }
  },
  clapton: {
    name: 'Eric Clapton',
    feel: { pickup: 'bridge-sc', hardness: 0.85, pickPos: 0.13, finger: false, vib: { cents: 24, rate: 5.5, onset: 0.25 } },
    about: 'On the Layla album he played “Brownie”, a 1956 Stratocaster, mostly through a small 5-watt tweed Fender Champ; the engineer says all the solos went through the Champ with no effects. (Duane Allman’s slide parts were a Les Paul.) Pickup choice here is ours.',
    rigs: [{ name: '“Layla” (Strat into a cranked Champ)', amp: { model: 'deluxe', gain: 8, bass: 5, mid: 6, treble: 6, reverb: 0, master: 5 },
      note: 'No pedals. Our Clean American amp turned up near the top as the stand-in for the little tweed Champ (there’s no Champ model; both are small American tube amps, and the Champ was played cranked).',
      blocks: [['input', 0, 60], ['output', 260, 60]], links: [[0, 1]] }],
    riff: { name: 'Clapton feel · pentatonic run in A minor (116 bpm)', bpm: 116, bars: 2, swing: 0, notes: [
      [5, 5, 0, 1], [5, 8, 1, 1], [4, 8, 2, 1], [4, 5, 3, 1], [3, 7, 4, 2, 0, 1], [3, 5, 6, 1], [2, 7, 7, 1], [2, 5, 8, 4],
      [3, 5, 16, 2], [3, 7, 18, 2], [4, 5, 20, 2], [4, 8, 22, 2], [5, 5, 24, 8, 0, 1]] }
  }
};
var PLAYER_SOURCES = 'Sources: Guitar World, Premier Guitar, MusicRadar, Reverb, Gilmourish.com, Ground Guitar, Guitar Player and others (rig run-downs and interviews).';
// riff notes are written compactly as [string, fret, step, length, palmMute, accent]
function playerRiff(P) {
  var r = P.riff;
  return { name: r.name, bpm: r.bpm, bars: r.bars, swing: r.swing, notes: r.notes.map(function (n) { return { s: n[0], f: n[1], at: n[2], len: n[3], pm: !!n[4], acc: !!n[5] }; }) };
}
Object.keys(PLAYERS).forEach(function (k) { var r = playerRiff(PLAYERS[k]); RIFFS[r.name] = { grid: true, data: r }; });
RIFF_NAMES = Object.keys(RIFFS);
function playerFeel() { var P = PLAYERS[input.player]; return P ? P.feel : null; }
// picking options for the virtual guitar: the player's feel if one is chosen, scaled by Soft / Medium / Hard
function pickOpts() {
  var pr = PICK[input.pick] || PICK.med, F = playerFeel();
  if (!F) return { hardness: pr.hardness, pickPos: pr.pickPos };
  var sc = { soft: 0.6, med: 1, hard: 1.3 }[input.pick] || 1;
  return { hardness: Math.min(1, F.hardness * sc), pickPos: F.pickPos, finger: F.finger, vib: F.vib };
}
function renderPlayerInfo() {
  var P = PLAYERS[input.player], el = $('playerInfo');
  if (!P) { el.style.display = 'none'; el.innerHTML = ''; return; }
  var h = '<div class="pinfo">' + esc(P.about) + '</div><div class="prow">';
  P.rigs.forEach(function (r, i) { h += '<button class="mini" data-rig="' + i + '" title="' + esc(r.note) + '">Load rig: ' + esc(r.name) + '</button>'; });
  h += '<button class="mini" data-priff="1">Play their-style riff</button></div><div class="pnote">Feel: ' + (P.feel.finger ? 'fingers, no pick' : 'pick') + ', ' + (GTR.PICKUPS[P.feel.pickup] || {}).name + ', vibrato. Riffs are original, written in the player’s feel. ' + PLAYER_SOURCES + '</div>';
  el.innerHTML = h; el.style.display = 'block';
}
function loadPlayerRig(i) {
  var P = PLAYERS[input.player], R = P && P.rigs[i]; if (!R) return;
  pushUndo();
  if (mode === 'schematic') setMode('blocks');
  loadCircuit(buildPreset({ name: R.name, blocks: R.blocks, links: R.links }), true);
  var a = ampDefaults(R.amp.model); Object.keys(R.amp).forEach(function (k) { if (k !== 'model') a[k] = R.amp[k]; });
  circuit.amp = a; ampChanged(); syncAmpSel();
  if (R.pickup) { input.pickup = R.pickup; $('pickupSel').value = R.pickup; inputChanged(); }
  render(); renderKnobs(); fitView();
  current.id = null; current.name = P.name + ' style · ' + R.name; current.dirty = false; showDocName(); persist();
  toast('<b>' + esc(current.name) + '</b><br>' + esc(R.note) + '<br>Undo brings back what you had.');
}
$('playerSel').addEventListener('change', function () {
  input.player = this.value || '';
  var F = playerFeel();
  if (F) { input.pickup = F.pickup; $('pickupSel').value = F.pickup; }
  renderPlayerInfo(); inputChanged();
  try { localStorage.setItem('pb-player', input.player); } catch (e) { }
  if (PLAYERS[input.player]) loadPlayerRig(0);   // switching player also switches to their pedal chain (Undo brings yours back)
});
$('playerInfo').addEventListener('click', function (ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.rig != null) loadPlayerRig(+b.dataset.rig);
  else if (b.dataset.priff) {
    input.riff = PLAYERS[input.player].riff.name;
    if (input.mode !== 'riff') document.querySelector('#modeSeg button[data-m=riff]').click(); else { buildNoteSel(); inputChanged(); }
    if (typeof syncRiffEditBtn === 'function') syncRiffEditBtn();
    play('fx');
  }
});
(function () {
  var h = '<option value="">None (plain picking)</option>';
  Object.keys(PLAYERS).forEach(function (k) { h += '<option value="' + k + '">' + esc(PLAYERS[k].name) + '</option>'; });
  $('playerSel').innerHTML = h;
  var saved = ''; try { saved = localStorage.getItem('pb-player') || ''; } catch (e) { }
  if (PLAYERS[saved]) { input.player = saved; $('playerSel').value = saved; renderPlayerInfo(); }
})();
