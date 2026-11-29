// ===== Building blocks: sub-circuit templates + instantiation =====
// part: [type, ref, x, y, rot, flip, props]   wire: [ 'REF.pin', 'REF.pin', vfirst? ]
var BLK_K = 2.5; // block-view unit -> schematic px
function vrefParts(ox, oy) {
  return {
    parts: [
      ['vcc', 'VV', ox + 80, oy - 20, 0, 0, {}],
      ['resistor', 'VA', ox + 40, oy, 0, 0, { value: '10k' }],
      ['resistor', 'VB', ox, oy + 40, 1, 0, { value: '10k' }],
      ['gnd', 'VG1', ox, oy + 100, 0, 0, {}],
      ['ecap', 'VC', ox - 60, oy + 40, 1, 0, { value: '47u' }],
      ['gnd', 'VG2', ox - 60, oy + 100, 0, 0, {}]
    ],
    wires: [['VC.0', 'VA.0']]
  };
}
function withVref(t, ox, oy) { var v = vrefParts(ox, oy); t.parts = t.parts.concat(v.parts); t.wires = t.wires.concat(v.wires); return t; }

var BLOCKS = {
  input: { name: 'Input jack', cat: 'I/O', desc: 'Where the guitar plugs in.', io: true,
    parts: [['injack', 'J', 40, 100, 0, 0, {}]], wires: [], ports: { out: 'J.0' } },
  output: { name: 'Output jack', cat: 'I/O', desc: 'Goes to the amp. This is what you hear.', io: true,
    parts: [['outjack', 'J', 60, 100, 0, 0, {}]], wires: [], ports: { in: 'J.0' } },

  boost: { name: 'Clean boost', cat: 'Gain & clipping', desc: 'One transistor, about +20 dB. Clean until pushed hard.',
    parts: [
      ['cap', 'C1', 40, 140, 0, 0, { value: '100n' }], ['npn', 'Q1', 120, 140, 0, 0, { model: '2N5088' }],
      ['resistor', 'R1', 80, 60, 1, 0, { value: '430k' }], ['resistor', 'R3', 140, 60, 1, 0, { value: '10k' }], ['vcc', 'V1', 140, 0, 0, 0, {}],
      ['resistor', 'R2', 80, 220, 1, 0, { value: '43k' }], ['gnd', 'G1', 80, 280, 0, 0, {}],
      ['resistor', 'R4', 140, 220, 1, 0, { value: '390' }], ['gnd', 'G2', 140, 280, 0, 0, {}],
      ['cap', 'C2', 220, 100, 0, 0, { value: '100n' }],
      ['pot', 'VR1', 300, 140, 3, 0, { value: '100k', taper: 'A', pos: 6, name: 'Level' }], ['gnd', 'G3', 300, 200, 0, 0, {}]
    ],
    wires: [['R1.1', 'Q1.0'], ['R1.0', 'R3.0'], ['Q1.0', 'R2.0'], ['Q1.1', 'C2.0'], ['C2.1', 'VR1.2']],
    ports: { in: 'C1.0', out: 'VR1.1' }, knobs: [['VR1', 'Level']] },

  overdrive: withVref({ name: 'Overdrive', cat: 'Gain & clipping', desc: 'Op-amp with diodes in the feedback loop: smooth, amp-like soft clipping.',
    parts: [
      ['cap', 'C1', 40, 180, 0, 1, { value: '47n' }], ['opamp', 'U1', 160, 160, 0, 1, { model: 'JRC4558' }],
      ['resistor', 'R1', 80, 240, 1, 0, { value: '1M' }], ['resistor', 'R5', 120, 100, 1, 0, { value: '51k' }],
      ['pot', 'VR1', 160, 60, 0, 0, { value: '500k', taper: 'A', pos: 5, name: 'Drive' }],
      ['diode', 'D1', 160, 20, 0, 0, { model: '1N4148' }], ['diode', 'D2', 160, -40, 2, 1, { model: '1N4148' }],
      ['resistor', 'Rg', 80, 140, 0, 0, { value: '4.7k' }], ['cap', 'Cg', 0, 100, 1, 0, { value: '47n' }], ['gnd', 'Gg', 0, 40, 2, 0, {}],
      ['ecap', 'C2', 240, 160, 0, 0, { value: '1u' }],
      ['pot', 'VRL', 360, 260, 3, 0, { value: '100k', taper: 'A', pos: 6.6, name: 'Level' }], ['gnd', 'GL', 360, 320, 0, 0, {}]
    ],
    wires: [['C1.1', 'U1.0'], ['C1.1', 'R1.0'], ['Cg.1', 'Rg.0'], ['R1.1', 'VA.0'], ['VR1.1', 'VR1.2'], ['VR1.2', 'U1.2'], ['D1.0', 'VR1.0'], ['D1.1', 'VR1.2'], ['D2.1', 'D1.0'], ['D2.0', 'D1.1'], ['C2.1', 'VRL.2'], ['VRL.0', 'GL.0']],
    ports: { in: 'C1.0', out: 'VRL.1' }, knobs: [['VR1', 'Drive'], ['VRL', 'Level']], diodes: ['D1', 'D2'] }, 80, 320),

  distortion: withVref({ name: 'Distortion', cat: 'Gain & clipping', desc: 'High-gain op-amp stage, then diodes to ground: hard, buzzy clipping.',
    parts: [
      ['cap', 'C1', 40, 180, 0, 1, { value: '22n' }], ['opamp', 'U1', 160, 160, 0, 1, { model: 'TL072' }],
      ['resistor', 'R1', 80, 240, 1, 0, { value: '1M' }], ['resistor', 'R5', 120, 100, 1, 0, { value: '1k' }],
      ['pot', 'VR1', 160, 60, 0, 0, { value: '500k', taper: 'A', pos: 6, name: 'Drive' }],
      ['cap', 'Cf', 160, 10, 0, 0, { value: '100p' }],
      ['resistor', 'Rg', 80, 140, 0, 0, { value: '4.7k' }], ['ecap', 'Cg', 0, 100, 3, 0, { value: '2.2u' }], ['gnd', 'Gg', 0, 40, 2, 0, {}],
      ['ecap', 'C2', 240, 160, 0, 0, { value: '1u' }], ['resistor', 'R6', 320, 160, 0, 0, { value: '10k' }],
      ['diode', 'D3', 360, 200, 1, 0, { model: '1N4148' }], ['diode', 'D4', 440, 200, 3, 1, { model: '1N4148' }], ['gnd', 'Gd', 360, 260, 0, 0, {}],
      ['pot', 'VRL', 520, 260, 3, 0, { value: '100k', taper: 'A', pos: 6.2, name: 'Level' }], ['gnd', 'GL', 520, 320, 0, 0, {}]
    ],
    wires: [['C1.1', 'U1.0'], ['C1.1', 'R1.0'], ['Cg.0', 'Rg.0'], ['R1.1', 'VA.0'], ['VR1.1', 'VR1.2'], ['VR1.2', 'U1.2'], ['Cf.0', 'VR1.0'], ['Cf.1', 'VR1.2'], ['R6.1', 'D4.1'], ['D3.1', 'D4.0'], ['D4.1', 'VRL.2'], ['VRL.0', 'GL.0']],
    ports: { in: 'C1.0', out: 'VRL.1' }, knobs: [['VR1', 'Drive'], ['VRL', 'Level']], diodes: ['D3', 'D4'] }, 80, 320),

  fuzz: { name: 'Fuzz', cat: 'Gain & clipping', desc: 'Two-transistor fuzz with feedback: thick, sputtery square-ish wave.',
    parts: [
      ['ecap', 'C1', 160, 300, 2, 0, { value: '2.2u' }], ['npn', 'Q1', 240, 300, 0, 0, { model: 'BC109', hfe: '110' }], ['gnd', 'G1', 260, 360, 0, 0, {}],
      ['resistor', 'R1', 260, 200, 1, 0, { value: '33k' }], ['vcc', 'V1', 260, 140, 0, 0, {}],
      ['npn', 'Q2', 340, 260, 0, 0, { model: 'BC109', hfe: '200' }], ['resistor', 'R3', 360, 180, 1, 0, { value: '470' }],
      ['resistor', 'R2', 360, 100, 1, 0, { value: '4.7k' }], ['vcc', 'V2', 360, 40, 0, 0, {}],
      ['cap', 'C2', 440, 220, 0, 0, { value: '10n' }],
      ['pot', 'VR2', 520, 260, 3, 0, { value: '500k', taper: 'A', pos: 3, name: 'Level' }], ['gnd', 'G2', 520, 320, 0, 0, {}],
      ['pot', 'VR1', 360, 380, 1, 1, { value: '1k', taper: 'B', pos: 8, name: 'Fuzz' }], ['gnd', 'G3', 360, 440, 0, 0, {}],
      ['ecap', 'C3', 400, 420, 1, 0, { value: '22u' }], ['gnd', 'G4', 400, 480, 0, 0, {}],
      ['resistor', 'R4', 240, 440, 0, 0, { value: '100k' }]
    ],
    wires: [['R1.1', 'Q1.1'], ['Q1.1', 'Q2.0'], ['Q2.1', 'C2.0'], ['C2.1', 'VR2.2'], ['Q2.2', 'VR1.0'], ['R4.0', 'Q1.0'], ['R4.1', 'VR1.0', true]],
    ports: { in: 'C1.1', out: 'VR2.1' }, knobs: [['VR1', 'Fuzz'], ['VR2', 'Level']] },

  treble: { name: 'Treble booster', cat: 'Gain & clipping', desc: 'Tiny input capacitor so only the highs get boosted: cutting, bright lead tone.',
    parts: [
      ['cap', 'C1', 40, 140, 0, 0, { value: '4.7n' }], ['npn', 'Q1', 120, 140, 0, 0, { model: '2N3904' }],
      ['resistor', 'R1', 80, 60, 1, 0, { value: '470k' }], ['resistor', 'R3', 140, 60, 1, 0, { value: '10k' }], ['vcc', 'V1', 140, 0, 0, 0, {}],
      ['resistor', 'R2', 80, 220, 1, 0, { value: '68k' }], ['gnd', 'G1', 80, 280, 0, 0, {}],
      ['resistor', 'R4', 140, 220, 1, 0, { value: '3.9k' }], ['gnd', 'G2', 140, 280, 0, 0, {}],
      ['ecap', 'Ce', 200, 220, 1, 0, { value: '47u' }], ['gnd', 'G4', 200, 280, 0, 0, {}],
      ['cap', 'C2', 240, 100, 0, 0, { value: '10n' }],
      ['pot', 'VR1', 320, 140, 3, 0, { value: '100k', taper: 'A', pos: 6, name: 'Level' }], ['gnd', 'G3', 320, 200, 0, 0, {}]
    ],
    wires: [['R1.1', 'Q1.0'], ['R1.0', 'R3.0'], ['Q1.0', 'R2.0'], ['Q1.2', 'Ce.0'], ['Q1.1', 'C2.0'], ['C2.1', 'VR1.2']],
    ports: { in: 'C1.0', out: 'VR1.1' }, knobs: [['VR1', 'Level']] },

  tone: { name: 'Tone (mid scoop)', cat: 'Tone shaping', desc: 'Big-Muff-style passive tone: blends a bass path and a treble path, scooping the mids.',
    parts: [
      ['resistor', 'R1', 80, 40, 0, 0, { value: '22k' }], ['cap', 'C1', 120, 0, 1, 0, { value: '10n' }], ['gnd', 'G1', 120, -60, 2, 0, {}],
      ['cap', 'C3', 80, 160, 0, 0, { value: '3.9n' }], ['resistor', 'R3', 120, 200, 1, 0, { value: '22k' }], ['gnd', 'G2', 120, 260, 0, 0, {}],
      ['pot', 'VR1', 200, 100, 1, 1, { value: '100k', taper: 'B', pos: 5, name: 'Tone' }]
    ],
    wires: [['R1.0', 'C3.0'], ['R1.1', 'VR1.0'], ['C3.1', 'VR1.2']],
    ports: { in: 'R1.0', out: 'VR1.1' }, knobs: [['VR1', 'Tone']] },

  eq: { name: 'Bass & treble', cat: 'Tone shaping', desc: 'Two passive controls: Bass sets how much low end passes, Treble how much top end.',
    parts: [
      ['cap', 'C1', 40, 100, 0, 0, { value: '22n' }],
      ['pot', 'VR1', 80, 140, 1, 1, { value: '100k', taper: 'B', pos: 6, name: 'Bass' }],
      ['resistor', 'R0', 80, 220, 1, 0, { value: '2.2k' }], ['gnd', 'G1', 80, 280, 0, 0, {}],
      ['pot', 'VR2', 200, 100, 0, 0, { value: '100k', taper: 'C', pos: 7, name: 'Treble' }],
      ['resistor', 'R1', 280, 100, 0, 0, { value: '1k' }], ['cap', 'C3', 320, 140, 1, 0, { value: '4.7n' }], ['gnd', 'G2', 320, 200, 0, 0, {}]
    ],
    wires: [['VR1.1', 'VR1.2', true], ['C1.1', 'VR2.0'], ['VR2.1', 'VR2.0']],
    ports: { in: 'C1.0', out: 'R1.1' }, knobs: [['VR1', 'Bass'], ['VR2', 'Treble']] },

  wah: withVref({ name: 'Wah (fixed)', cat: 'Filters & wah', desc: 'Resonant band-pass filter, like a wah pedal parked at one spot. Position sweeps it.',
    parts: [
      ['cap', 'Cin', 40, 160, 0, 0, { value: '100n' }], ['resistor', 'R1', 120, 160, 0, 0, { value: '10k' }],
      ['cap', 'C1', 200, 160, 0, 0, { value: '12n' }], ['opamp', 'U1', 280, 180, 0, 1, { model: 'TL072' }],
      ['resistor', 'R3', 280, 100, 0, 0, { value: '150k' }], ['cap', 'C2', 240, 40, 0, 0, { value: '12n' }],
      ['resistor', 'R2', 160, 200, 1, 0, { value: '390' }],
      ['pot', 'VR1', 120, 240, 0, 0, { value: '25k', taper: 'C', pos: 5, name: 'Position' }], ['gnd', 'G1', 120, 300, 0, 0, {}],
      ['ecap', 'Cout', 360, 180, 0, 0, { value: '1u' }]
    ],
    wires: [['R3.0', 'U1.1'], ['R3.1', 'U1.2'], ['C2.0', 'R1.1'], ['C2.1', 'R3.1'], ['U1.0', 'VA.0'], ['VR1.0', 'VR1.1', true]],
    ports: { in: 'Cin.0', out: 'Cout.1' }, knobs: [['VR1', 'Position']] }, 240, 280),

  autowah: withVref({ name: 'Auto-wah', cat: 'Filters & wah', desc: 'The wah filter swept up and down by itself. An LFO drives a voltage-controlled resistor where the wah pedal’s Position pot would be. Rate sets how fast it rocks.',
    parts: [
      ['cap', 'Cin', 40, 160, 0, 0, { value: '100n' }], ['resistor', 'R1', 120, 160, 0, 0, { value: '10k' }],
      ['cap', 'C1', 200, 160, 0, 0, { value: '12n' }], ['opamp', 'U1', 280, 180, 0, 1, { model: 'TL072' }],
      ['resistor', 'R3', 280, 100, 0, 0, { value: '150k' }], ['cap', 'C2', 240, 40, 0, 0, { value: '12n' }],
      ['resistor', 'R2', 160, 200, 1, 0, { value: '390' }],
      ['vcr', 'Qw', 200, 320, 0, 0, { rmin: '100', rmax: '25k' }], ['gnd', 'Gw', 280, 380, 0, 0, {}],
      ['lfo', 'LFO', 120, 420, 0, 0, { rate: 5, name: 'Rate' }],
      ['ecap', 'Cout', 360, 180, 0, 0, { value: '1u' }]
    ],
    wires: [['R3.0', 'U1.1'], ['R3.1', 'U1.2'], ['C2.0', 'R1.1'], ['C2.1', 'R3.1'], ['U1.0', 'VA.0'], ['Qw.0', 'R2.1'], ['Qw.1', 'Gw.0'], ['Qw.2', 'LFO.0']],
    ports: { in: 'Cin.0', out: 'Cout.1' }, knobs: [['LFO', 'Rate', 'rate']] }, 240, 280),

  touchwah: withVref({ name: 'Touch wah', cat: 'Filters & wah', desc: 'Envelope filter (auto-wah that follows your picking, like a Mu-Tron or Q-Tron). An envelope follower turns how hard you pick into a control voltage that sweeps the wah filter: hit harder and it opens up, then it closes as the note fades.',
    parts: [
      ['cap', 'Cin', 40, 160, 0, 0, { value: '100n' }], ['resistor', 'R1', 120, 160, 0, 0, { value: '10k' }],
      ['cap', 'C1', 200, 160, 0, 0, { value: '12n' }], ['opamp', 'U1', 280, 180, 0, 1, { model: 'TL072' }],
      ['resistor', 'R3', 280, 100, 0, 0, { value: '150k' }], ['cap', 'C2', 240, 40, 0, 0, { value: '12n' }],
      ['resistor', 'R2', 160, 200, 1, 0, { value: '390' }],
      ['vcr', 'Qw', 200, 320, 0, 0, { rmin: '25k', rmax: '100' }], ['gnd', 'Gw', 280, 380, 0, 0, {}],
      ['envf', 'ENV', 80, 420, 0, 0, { sens: 5, decay: 5, name: 'Envelope' }],
      ['ecap', 'Cout', 360, 180, 0, 0, { value: '1u' }]
    ],
    wires: [['R3.0', 'U1.1'], ['R3.1', 'U1.2'], ['C2.0', 'R1.1'], ['C2.1', 'R3.1'], ['U1.0', 'VA.0'], ['Qw.0', 'R2.1'], ['Qw.1', 'Gw.0'], ['Qw.2', 'ENV.1'], ['ENV.0', 'Cin.0']],
    ports: { in: 'Cin.0', out: 'Cout.1' }, knobs: [['ENV', 'Sensitivity', 'sens'], ['ENV', 'Decay', 'decay']] }, 240, 280),

  lowpass: { name: 'Treble cut', cat: 'Filters & wah', desc: 'Low-pass filter. Turn Cutoff down to darken the sound.',
    parts: [
      ['pot', 'VR1', 40, 100, 0, 0, { value: '100k', taper: 'C', pos: 7, name: 'Cutoff' }],
      ['resistor', 'R1', 120, 100, 0, 0, { value: '1k' }], ['cap', 'C1', 160, 140, 1, 0, { value: '10n' }], ['gnd', 'G1', 160, 200, 0, 0, {}]
    ],
    wires: [['VR1.1', 'VR1.0']],
    ports: { in: 'VR1.0', out: 'R1.1' }, knobs: [['VR1', 'Cutoff']] },

  highpass: { name: 'Bass cut', cat: 'Filters & wah', desc: 'High-pass filter. Turn it up to thin out the low end (tightens fuzz and distortion).',
    parts: [
      ['cap', 'C1', 40, 100, 0, 0, { value: '22n' }],
      ['pot', 'VR1', 80, 140, 1, 1, { value: '100k', taper: 'B', pos: 3, name: 'Bass cut' }],
      ['resistor', 'R0', 80, 220, 1, 0, { value: '1k' }], ['gnd', 'G1', 80, 280, 0, 0, {}]
    ],
    wires: [['VR1.1', 'VR1.0', true]],
    ports: { in: 'C1.0', out: 'VR1.1' }, knobs: [['VR1', 'Bass cut']] },

  volume: { name: 'Volume', cat: 'Utility', desc: 'A volume knob (pot as a voltage divider).',
    parts: [['pot', 'VR1', 40, 140, 3, 0, { value: '100k', taper: 'A', pos: 7, name: 'Level' }], ['gnd', 'G1', 40, 200, 0, 0, {}]],
    wires: [], ports: { in: 'VR1.2', out: 'VR1.1' }, knobs: [['VR1', 'Level']] },

  buffer: withVref({ name: 'Buffer', cat: 'Utility', desc: 'Op-amp follower: high input impedance, low output impedance. Stops blocks loading each other.',
    parts: [
      ['cap', 'Cin', 40, 160, 0, 0, { value: '100n' }], ['opamp', 'U1', 160, 140, 0, 1, { model: 'TL072' }],
      ['resistor', 'Rf', 160, 80, 0, 0, { value: '1k' }], ['resistor', 'R1', 80, 220, 1, 0, { value: '1M' }],
      ['ecap', 'Cout', 240, 140, 0, 0, { value: '1u' }]
    ],
    wires: [['Cin.1', 'U1.0'], ['Cin.1', 'R1.0'], ['U1.1', 'Rf.0'], ['Rf.1', 'U1.2']],
    ports: { in: 'Cin.0', out: 'Cout.1' } }, 80, 260),

  inbuf: withVref({ name: 'Input buffer', cat: 'Utility', desc: 'JFET source follower: 1 MΩ input so the guitar’s tone isn’t loaded down, low-impedance output to drive the rest.',
    parts: [
      ['cap', 'Cin', 40, 160, 0, 0, { value: '100n' }], ['resistor', 'R1', 80, 220, 1, 0, { value: '1M' }],
      ['jfet', 'J1', 120, 160, 0, 0, { model: '2N5457' }], ['vcc', 'V1', 140, 100, 0, 0, {}],
      ['resistor', 'Rs', 200, 240, 1, 0, { value: '10k' }], ['gnd', 'G1', 200, 300, 0, 0, {}],
      ['ecap', 'Cout', 240, 200, 0, 0, { value: '1u' }]
    ],
    wires: [['Cin.1', 'R1.0'], ['R1.1', 'VA.0'], ['J1.2', 'Rs.0']],
    ports: { in: 'Cin.0', out: 'Cout.1' } }, 80, 300),

  outamp: withVref({ name: 'Output amplifier', cat: 'Utility', desc: 'Op-amp gain stage (×1 to ×11) with a low-impedance output to drive the amp and cable.',
    parts: [
      ['cap', 'Cin', 40, 180, 0, 1, { value: '100n' }], ['opamp', 'U1', 160, 160, 0, 1, { model: 'TL072' }],
      ['resistor', 'R1', 80, 240, 1, 0, { value: '1M' }], ['resistor', 'R5', 120, 100, 1, 0, { value: '1k' }],
      ['pot', 'VR1', 160, 60, 0, 0, { value: '100k', taper: 'A', pos: 5, name: 'Gain' }],
      ['resistor', 'Rg', 80, 140, 0, 0, { value: '10k' }], ['ecap', 'Cg', 0, 100, 3, 0, { value: '10u' }], ['gnd', 'Gg', 0, 40, 2, 0, {}],
      ['ecap', 'Cout', 240, 160, 0, 0, { value: '10u' }], ['resistor', 'Ro', 320, 160, 0, 0, { value: '100' }]
    ],
    wires: [['Cin.1', 'U1.0'], ['Cin.1', 'R1.0'], ['R1.1', 'VA.0'], ['Cg.0', 'Rg.0'], ['VR1.1', 'VR1.2'], ['VR1.2', 'U1.2']],
    ports: { in: 'Cin.0', out: 'Ro.1' }, knobs: [['VR1', 'Gain']] }, 80, 320),

  mixer: withVref({ name: 'Mixer', cat: 'Utility', desc: 'Five-input active summing mixer (op-amp summing amp). Each input has its own level knob; at full level every input passes at unity gain. Output is phase-inverted, like most mixers.',
    parts: [
      ['pot', 'VRA', 60, 100, 2, 0, { value: '100k', taper: 'A', pos: 8, name: 'Level A' }], ['gnd', 'GA', 120, 120, 0, 0, {}], ['cap', 'CA', 140, 60, 0, 0, { value: '220n' }], ['resistor', 'RA', 220, 60, 0, 0, { value: '100k' }],
      ['pot', 'VRB', 60, 220, 2, 0, { value: '100k', taper: 'A', pos: 8, name: 'Level B' }], ['gnd', 'GB', 120, 240, 0, 0, {}], ['cap', 'CB', 140, 180, 0, 0, { value: '220n' }], ['resistor', 'RB', 220, 180, 0, 0, { value: '100k' }],
      ['pot', 'VRC', 60, 340, 2, 0, { value: '100k', taper: 'A', pos: 8, name: 'Level C' }], ['gnd', 'GC', 120, 360, 0, 0, {}], ['cap', 'CC', 140, 300, 0, 0, { value: '220n' }], ['resistor', 'RC', 220, 300, 0, 0, { value: '100k' }],
      ['pot', 'VRD', 60, 460, 2, 0, { value: '100k', taper: 'A', pos: 8, name: 'Level D' }], ['gnd', 'GD', 120, 480, 0, 0, {}], ['cap', 'CD', 140, 420, 0, 0, { value: '220n' }], ['resistor', 'RD', 220, 420, 0, 0, { value: '100k' }],
      ['pot', 'VRE', 60, 580, 2, 0, { value: '100k', taper: 'A', pos: 8, name: 'Level E' }], ['gnd', 'GE', 120, 600, 0, 0, {}], ['cap', 'CE', 140, 540, 0, 0, { value: '220n' }], ['resistor', 'RE', 220, 540, 0, 0, { value: '100k' }],
      ['opamp', 'U1', 340, 320, 0, 1, { model: 'TL072' }], ['resistor', 'Rf', 340, 240, 0, 0, { value: '100k' }],
      ['ecap', 'Cout', 420, 320, 0, 0, { value: '1u' }]
    ],
    wires: [['VRA.1', 'CA.0'], ['VRA.0', 'GA.0'], ['VRB.1', 'CB.0'], ['VRB.0', 'GB.0'], ['VRC.1', 'CC.0'], ['VRC.0', 'GC.0'], ['VRD.1', 'CD.0'], ['VRD.0', 'GD.0'], ['VRE.1', 'CE.0'], ['VRE.0', 'GE.0'], ['RA.1', 'RB.1'], ['RB.1', 'RC.1'], ['RC.1', 'RD.1'], ['RD.1', 'RE.1'], ['RC.1', 'U1.1'], ['Rf.0', 'U1.1'], ['Rf.1', 'U1.2'], ['U1.0', 'VC.0'], ['VC.0', 'VA.0']],
    ports: { inA: 'VRA.2', inB: 'VRB.2', inC: 'VRC.2', inD: 'VRD.2', inE: 'VRE.2', out: 'Cout.1' }, portLabels: { inA: 'A', inB: 'B', inC: 'C', inD: 'D', inE: 'E' },
    knobs: [['VRA', 'A'], ['VRB', 'B'], ['VRC', 'C'], ['VRD', 'D'], ['VRE', 'E']] }, 360, 420),

  delay: { name: 'Delay', cat: 'Delay & digital', desc: 'Echo using a delay chip (modelled as a chip, like a PT2399 module): Time 30–800 ms, Repeats sets feedback, Mix sets echo level. Repeats get darker like an analog delay.',
    parts: [
      ['cap', 'Cin', 40, 100, 0, 0, { value: '100n' }], ['resistor', 'R1', 80, 140, 1, 0, { value: '1M' }], ['gnd', 'G1', 80, 200, 0, 0, {}],
      ['delay', 'DL', 120, 100, 0, 0, { time: 6, repeats: 4, mix: 5, name: 'Delay' }]
    ],
    wires: [],
    ports: { in: 'Cin.0', out: 'DL.1' }, knobs: [['DL', 'Time', 'time'], ['DL', 'Repeats', 'repeats'], ['DL', 'Mix', 'mix']] },

  predelay: { name: 'Pre-delay', cat: 'Delay & digital', desc: 'Holds the signal back by 0–250 ms before it goes on, with no repeats and no dry signal. Put it in a wet path ahead of a reverb so the reverb starts a moment after the note, keeping the attack clear and adding a sense of space.',
    parts: [
      ['cap', 'Cin', 40, 100, 0, 0, { value: '100n' }], ['resistor', 'R1', 80, 140, 1, 0, { value: '1M' }], ['gnd', 'G1', 80, 200, 0, 0, {}],
      ['predelay', 'PD', 120, 100, 0, 0, { time: 4, name: 'Pre-delay' }]
    ],
    wires: [],
    ports: { in: 'Cin.0', out: 'PD.1' }, knobs: [['PD', 'Time', 'time']] },

  phaser: withVref({ name: 'Phaser', cat: 'Modulation', desc: 'Four-stage phaser in the spirit of the EHX Small Stone: four all-pass stages whose resistance is swept by an LFO (the Small Stone does this with OTA chips, modelled here as voltage-controlled resistors). Color adds feedback for a more vocal, resonant swoosh.',
    parts: [
      ['cap', 'Cin', 40, 200, 0, 0, { 'value': '100n' }],
      ['resistor', 'Rin', 120, 200, 0, 0, { 'value': '100k' }],
      ['opamp', 'U0', 200, 220, 0, 1, { 'model': 'TL072' }],
      ['resistor', 'Rf0', 200, 140, 0, 0, { 'value': '100k' }],
      ['resistor', 'R11', 320, 200, 0, 0, { 'value': '10k' }],
      ['opamp', 'U1', 400, 220, 0, 1, { 'model': 'TL072' }],
      ['resistor', 'Rf1', 400, 140, 0, 0, { 'value': '10k' }],
      ['vcr', 'Q1', 320, 240, 0, 0, { 'rmin': '2.2k', 'rmax': '47k' }],
      ['cap', 'C1', 360, 280, 1, 0, { 'value': '22n' }],
      ['gnd', 'G1', 360, 340, 0, 0, {}],
      ['resistor', 'R12', 520, 200, 0, 0, { 'value': '10k' }],
      ['opamp', 'U2', 600, 220, 0, 1, { 'model': 'TL072' }],
      ['resistor', 'Rf2', 600, 140, 0, 0, { 'value': '10k' }],
      ['vcr', 'Q2', 520, 240, 0, 0, { 'rmin': '2.2k', 'rmax': '47k' }],
      ['cap', 'C2', 560, 280, 1, 0, { 'value': '22n' }],
      ['gnd', 'G2', 560, 340, 0, 0, {}],
      ['resistor', 'R13', 720, 200, 0, 0, { 'value': '10k' }],
      ['opamp', 'U3', 800, 220, 0, 1, { 'model': 'TL072' }],
      ['resistor', 'Rf3', 800, 140, 0, 0, { 'value': '10k' }],
      ['vcr', 'Q3', 720, 240, 0, 0, { 'rmin': '2.2k', 'rmax': '47k' }],
      ['cap', 'C3', 760, 280, 1, 0, { 'value': '22n' }],
      ['gnd', 'G3', 760, 340, 0, 0, {}],
      ['resistor', 'R14', 920, 200, 0, 0, { 'value': '10k' }],
      ['opamp', 'U4', 1000, 220, 0, 1, { 'model': 'TL072' }],
      ['resistor', 'Rf4', 1000, 140, 0, 0, { 'value': '10k' }],
      ['vcr', 'Q4', 920, 240, 0, 0, { 'rmin': '2.2k', 'rmax': '47k' }],
      ['cap', 'C4', 960, 280, 1, 0, { 'value': '22n' }],
      ['gnd', 'G4', 960, 340, 0, 0, {}],
      ['lfo', 'LFO', 40, 500, 0, 0, { 'rate': 4, 'name': 'Rate' }],
      ['resistor', 'Rr', 520, 60, 0, 0, { 'value': '220k' }], ['resistor', 'Rb', 120, 380, 0, 0, { 'value': '100k' }],
      ['switch', 'SWc', 720, 60, 0, 0, { 'on': false, 'name': 'Color' }],
      ['resistor', 'Rw', 1120, 220, 0, 0, { 'value': '10k' }],
      ['resistor', 'Rd', 1120, 560, 0, 0, { 'value': '10k' }],
      ['ecap', 'Cout', 1200, 220, 0, 0, { 'value': '1u' }],
      ['resistor', 'Rp', 1240, 260, 1, 0, { 'value': '100k' }],
      ['gnd', 'Gp', 1240, 320, 0, 0, {}]
    ],
    wires: [['Rf0.0', 'U0.1'], ['Rf0.1', 'U0.2'], ['U0.0', 'Rb.0'], ['Rb.1', 'VA.0'], ['U0.2', 'R11.0'], ['R11.0', 'Q1.0'], ['Rf1.0', 'U1.1'], ['Rf1.1', 'U1.2'], ['Q1.2', 'LFO.0', true], ['U1.2', 'R12.0'], ['R12.0', 'Q2.0'], ['Rf2.0', 'U2.1'], ['Rf2.1', 'U2.2'], ['Q2.2', 'LFO.0', true], ['U2.2', 'R13.0'], ['R13.0', 'Q3.0'], ['Rf3.0', 'U3.1'], ['Rf3.1', 'U3.2'], ['Q3.2', 'LFO.0', true], ['U3.2', 'R14.0'], ['R14.0', 'Q4.0'], ['Rf4.0', 'U4.1'], ['Rf4.1', 'U4.2'], ['Q4.2', 'LFO.0', true], ['U0.0', 'Rr.0', true], ['Rr.1', 'SWc.0'], ['SWc.1', 'U4.2'], ['U4.2', 'Rw.0'], ['Q1.0', 'Rd.0', true], ['Rw.1', 'Rd.1']],
    ports: { in: 'Cin.0', out: 'Cout.1' }, knobs: [['LFO', 'Rate', 'rate']], switches: [['SWc', 'Color']] }, 160, 320),

  crusher: { name: 'Bit crusher', cat: 'Delay & digital', desc: 'Digital lo-fi chip (modelled): cuts the bit depth (16 down to 2 bits) and the sample rate (44 kHz down to about 1 kHz) for gritty, aliased, video-game tones.',
    parts: [
      ['cap', 'Cin', 40, 100, 0, 0, { value: '100n' }], ['resistor', 'R1', 80, 140, 1, 0, { value: '1M' }], ['gnd', 'G1', 80, 200, 0, 0, {}],
      ['crusher', 'BC', 120, 100, 0, 0, { bits: 6, rate: 5, mix: 10, name: 'Crusher' }]
    ],
    wires: [], ports: { in: 'Cin.0', out: 'BC.1' }, knobs: [['BC', 'Bits', 'bits'], ['BC', 'Rate', 'rate'], ['BC', 'Mix', 'mix']] },

  revreverb: { name: 'Reverse reverb', cat: 'Delay & digital', desc: 'Digital reverse-reverb chip (modelled): a dense reverb is recorded and played back backwards in overlapping, crossfaded windows, so each note swells up out of nothing. Output is wet only: blend it with the dry signal using Wet/dry blend.',
    parts: [
      ['cap', 'Cin', 40, 100, 0, 0, { value: '100n' }], ['resistor', 'R1', 80, 140, 1, 0, { value: '1M' }], ['gnd', 'G1', 80, 200, 0, 0, {}],
      ['revreverb', 'RV', 120, 100, 0, 0, { time: 5, decay: 6, mix: 7, name: 'Reverse' }]
    ],
    wires: [], ports: { in: 'Cin.0', out: 'RV.1' }, knobs: [['RV', 'Length', 'time'], ['RV', 'Decay', 'decay'], ['RV', 'Level', 'mix']] },

  hizbuf: { name: 'Hi-Z input buffer', cat: 'Utility', desc: 'Bootstrapped JFET buffer: about 20 MΩ input impedance, so even long cables and passive pickups keep all their sparkle. Low-impedance output.',
    parts: [
      ['cap', 'Cin', 40, 160, 0, 0, { value: '22n' }],
      ['jfet', 'J1', 120, 160, 0, 0, { model: '2N5457' }],
      ['vcc', 'V1', 140, 100, 0, 0, {}],
      ['resistor', 'Rg', 80, 220, 1, 0, { value: '1M' }],
      ['resistor', 'Rt', 40, 260, 0, 0, { value: '2.2M' }],
      ['vcc', 'V2', 0, 240, 0, 0, {}],
      ['resistor', 'Rb', 80, 300, 1, 0, { value: '2.2M' }],
      ['gnd', 'G1', 80, 360, 0, 0, {}],
      ['ecap', 'Cb', 120, 260, 2, 0, { value: '1u' }],
      ['resistor', 'Rs', 200, 240, 1, 0, { value: '10k' }],
      ['gnd', 'G2', 200, 300, 0, 0, {}],
      ['ecap', 'Cout', 240, 200, 0, 0, { value: '1u' }]
    ],
    wires: [['Cin.1', 'Rg.0'], ['J1.2', 'Rs.0'], ['Cb.0', 'Rs.0', true]],
    ports: { in: 'Cin.0', out: 'Cout.1' } },
  wettone: withVref({ name: 'Wet tone', cat: 'Tone shaping', desc: 'Tone control for an effect (wet) signal: turn down to darken the reverb or delay, up to brighten it. Buffered so it doesn’t load the next block.',
    parts: [
      ['pot', 'VR1', 40, 100, 0, 0, { value: '100k', taper: 'C', pos: 6, name: 'Tone' }],
      ['resistor', 'R1', 120, 100, 0, 0, { value: '1k' }],
      ['cap', 'C1', 160, 140, 1, 0, { value: '10n' }],
      ['gnd', 'G1', 160, 200, 0, 0, {}],
      ['cap', 'Cc', 200, 100, 0, 0, { value: '100n' }],
      ['opamp', 'U1', 320, 120, 0, 1, { model: 'TL072' }],
      ['resistor', 'Rb', 240, 180, 1, 0, { value: '1M' }],
      ['resistor', 'Rf', 320, 40, 0, 0, { value: '1k' }],
      ['ecap', 'Cout', 400, 120, 0, 0, { value: '1u' }]
    ],
    wires: [['VR1.1', 'VR1.0'], ['Cc.1', 'Rb.0'], ['Cc.1', 'U1.0', true], ['U1.1', 'Rf.0'], ['Rf.1', 'U1.2'], ['Rb.1', 'VA.0']],
    ports: { in: 'VR1.0', out: 'Cout.1' }, knobs: [['VR1', 'Tone']] }, 240, 260),
  wetmix: withVref({ name: 'Wet mixer', cat: 'Utility', desc: 'Sums up to three wet effect signals (e.g. reverse reverb + delay + modulation), each with its own level, before they’re blended with the dry signal. Not phase-inverted, so it blends cleanly with dry.',
    parts: [
      ['pot', 'VRA', 60, 100, 2, 0, { value: '100k', taper: 'A', pos: 8, name: 'Wet 1' }],
      ['gnd', 'GA', 120, 120, 0, 0, {}],
      ['cap', 'CA', 140, 60, 0, 0, { value: '220n' }],
      ['resistor', 'RA', 220, 60, 0, 0, { value: '100k' }],
      ['pot', 'VRB', 60, 220, 2, 0, { value: '100k', taper: 'A', pos: 8, name: 'Wet 2' }],
      ['gnd', 'GB', 120, 240, 0, 0, {}],
      ['cap', 'CB', 140, 180, 0, 0, { value: '220n' }],
      ['resistor', 'RB', 220, 180, 0, 0, { value: '100k' }],
      ['pot', 'VRC', 60, 340, 2, 0, { value: '100k', taper: 'A', pos: 8, name: 'Wet 3' }],
      ['gnd', 'GC', 120, 360, 0, 0, {}],
      ['cap', 'CC', 140, 300, 0, 0, { value: '220n' }],
      ['resistor', 'RC', 220, 300, 0, 0, { value: '100k' }],
      ['opamp', 'U1', 340, 200, 0, 1, { model: 'TL072' }],
      ['resistor', 'Rf', 340, 120, 0, 0, { value: '30k' }],
      ['resistor', 'Rg', 300, 80, 1, 0, { value: '10k' }],
      ['ecap', 'Cg', 300, 0, 3, 0, { value: '10u' }],
      ['gnd', 'Gg', 300, -60, 2, 0, {}],
      ['resistor', 'Rbias', 260, 340, 1, 0, { value: '100k' }],
      ['ecap', 'Cout', 420, 200, 0, 0, { value: '1u' }]
    ],
    wires: [['VRA.1', 'CA.0'], ['VRA.0', 'GA.0'], ['VRB.1', 'CB.0'], ['VRB.0', 'GB.0'], ['VRC.1', 'CC.0'], ['VRC.0', 'GC.0'], ['RA.1', 'RB.1'], ['RB.1', 'RC.1'], ['RC.1', 'U1.0'], ['Rf.0', 'U1.1'], ['Rf.1', 'U1.2'], ['Rf.0', 'Rg.1']],
    ports: { inA: 'VRA.2', inB: 'VRB.2', inC: 'VRC.2', out: 'Cout.1' }, portLabels: { inA: 'W1', inB: 'W2', inC: 'W3' },
    knobs: [['VRA', 'Wet 1'], ['VRB', 'Wet 2'], ['VRC', 'Wet 3']] }, 260, 380),
  wetdry: { name: 'Wet/dry blend', cat: 'Utility', desc: 'Blends the effect (wet) with your untouched guitar (dry). Mix at 0 is all dry, 10 is all wet.',
    parts: [
      ['resistor', 'RA', 40, 60, 0, 0, { value: '10k' }], ['resistor', 'RB', 40, 140, 0, 0, { value: '10k' }],
      ['pot', 'VR1', 80, 100, 3, 0, { value: '100k', taper: 'B', pos: 5, name: 'Mix' }]
    ],
    wires: [], ports: { inA: 'RA.0', inB: 'RB.0', out: 'VR1.1' }, portLabels: { inA: 'Wet', inB: 'Dry' }, knobs: [['VR1', 'Mix']] },
  blend: { name: 'Clean blend', cat: 'Utility', desc: 'Mixes two signals. Wire the effect into A (wet) and the clean signal into B.',
    parts: [
      ['resistor', 'RA', 40, 60, 0, 0, { value: '10k' }], ['resistor', 'RB', 40, 140, 0, 0, { value: '10k' }],
      ['pot', 'VR1', 80, 100, 3, 0, { value: '100k', taper: 'B', pos: 5, name: 'Blend' }]
    ],
    wires: [], ports: { inA: 'RA.0', inB: 'RB.0', out: 'VR1.1' }, portLabels: { inA: 'A wet', inB: 'B clean' }, knobs: [['VR1', 'Blend']] },

  gate: { name: 'Noise gate', cat: 'Utility', desc: 'Mutes the signal when you stop playing, so hum and hiss (made much louder by fuzz and distortion) don’t fill the gaps — like a Boss NS-2 or ISP Decimator. Threshold sets how loud the signal must be to open it; Decay sets how quickly it fades shut after a note. Put it first, or right after a high-gain block. Turn on “Hum & hiss” in the Play panel to hear what it removes.',
    parts: [
      ['cap', 'Cin', 40, 100, 0, 0, { value: '100n' }], ['resistor', 'R1', 80, 140, 1, 0, { value: '1M' }], ['gnd', 'G1', 80, 200, 0, 0, {}],
      ['gate', 'NG', 120, 100, 0, 0, { thr: 6, decay: 4, name: 'Gate' }]
    ],
    wires: [],
    ports: { in: 'Cin.0', out: 'NG.1' }, knobs: [['NG', 'Threshold', 'thr'], ['NG', 'Decay', 'decay']] },

  clipper: { name: 'Diode clipper', cat: 'Utility', desc: 'A pair of diodes to ground with an on/off switch. Pick the diode type. Diodes only clip signals bigger than their turn-on voltage (about 0.6 V silicon, 0.3 V germanium, 1.6 V LED), so put it after a boost or gain stage — straight from the guitar it barely does anything.',
    parts: [
      ['resistor', 'R1', 40, 100, 0, 0, { value: '4.7k' }], ['switch', 'SW', 80, 140, 1, 0, { on: true, name: 'Clip' }],
      ['diode', 'D1', 80, 220, 1, 0, { model: '1N4148' }], ['diode', 'D2', 160, 220, 3, 1, { model: '1N4148' }], ['gnd', 'G1', 80, 280, 0, 0, {}]
    ],
    wires: [['SW.1', 'D2.1'], ['D1.1', 'D2.0']],
    ports: { in: 'R1.0', out: 'R1.1' }, switches: [['SW', 'Clip']], diodes: ['D1', 'D2'] }
};
function CTLP() { return typeof ctlProps === 'function' ? ctlProps() : require('./netlist.js').ctlProps(); }
// Reconstructions of classic circuits from published parts lists (see each description for sources and caveats)
BLOCKS.tonebender = { name: 'Tone Bender Mk II style', cat: 'Gain & clipping',
  desc: 'Three-transistor fuzz in the style of the 1966 Tone Bender Mk II Professional — a boost stage (Q1) into a Fuzz-Face-style feedback pair (Q2, Q3). This is the silicon NPN version (as in General Guitar Gadgets’ kit: 2N4401/2N5089-type transistors; here 2N3904 and 2N5088), because the original germanium transistors relied on leakage for their bias, which this simulator doesn’t model. Values follow GGG’s parts list where the part’s job is clear; the wiring is reconstructed from the circuit’s well-known layout, not traced from an original, so treat it as a close relative rather than an exact clone. Attack = gain (1k pot bypassing Q3’s emitter), Level = output.',
  parts: [
    ['ecap', 'C1', 60, 200, 0, 0, { value: '4.7u' }],
    ['npn', 'Q1', 200, 200, 0, 0, { model: '2N3904' }], ['gnd', 'GQ1', 220, 300, 0, 0, {}],
    ['resistor', 'R1', 140, 300, 1, 0, { value: '100k' }], ['gnd', 'GR1', 140, 380, 0, 0, {}],
    ['resistor', 'R10', 200, 100, 0, 0, { value: '470k' }],
    ['resistor', 'R2', 300, 100, 1, 0, { value: '10k' }], ['vcc', 'V1', 300, 20, 0, 0, {}],
    ['cap', 'C2', 360, 200, 0, 0, { value: '100n' }],
    ['npn', 'Q2', 480, 220, 0, 0, { model: '2N3904' }], ['gnd', 'GQ2', 500, 320, 0, 0, {}],
    ['resistor', 'R3', 560, 80, 1, 0, { value: '47k' }], ['vcc', 'V2', 560, 0, 0, 0, {}],
    ['npn', 'Q3', 660, 160, 0, 0, { model: '2N5088' }],
    ['resistor', 'R4', 560, 340, 0, 0, { value: '100k' }],
    ['resistor', 'R12', 740, 280, 1, 0, { value: '100' }],
    ['pot', 'VR1', 740, 400, 1, 0, { value: '1k', taper: 'C', pos: 8, name: 'Attack' }], ['gnd', 'GVR1', 800, 460, 0, 0, {}],
    ['ecap', 'C5', 640, 460, 1, 0, { value: '47u' }], ['gnd', 'GC5', 640, 540, 0, 0, {}],
    ['resistor', 'R5', 760, 60, 0, 0, { value: '1k' }],
    ['resistor', 'R6', 860, 0, 1, 0, { value: '5.6k' }], ['vcc', 'V3', 860, -80, 0, 0, {}],
    ['cap', 'C6', 940, 60, 0, 0, { value: '10n' }],
    ['pot', 'VR2', 1060, 120, 0, 0, { value: '100k', taper: 'A', pos: 6, name: 'Level' }], ['gnd', 'GVR2', 1000, 200, 0, 0, {}]
  ],
  wires: [['C1.1', 'Q1.0'], ['Q1.2', 'GQ1.0'], ['R1.0', 'Q1.0'], ['R1.1', 'GR1.0'], ['R10.0', 'Q1.0'], ['R10.1', 'Q1.1'], ['R2.1', 'Q1.1'], ['R2.0', 'V1.0'],
    ['Q1.1', 'C2.0'], ['C2.1', 'Q2.0'], ['Q2.2', 'GQ2.0'], ['R3.0', 'V2.0'], ['R3.1', 'Q2.1'], ['Q2.1', 'Q3.0'], ['R4.0', 'Q2.0'], ['R4.1', 'Q3.2'],
    ['Q3.2', 'R12.0'], ['R12.1', 'VR1.2'], ['VR1.0', 'GVR1.0'], ['VR1.1', 'C5.0'], ['C5.1', 'GC5.0'],
    ['Q3.1', 'R5.0'], ['R5.1', 'R6.1'], ['R6.0', 'V3.0'], ['R5.1', 'C6.0'], ['C6.1', 'VR2.2'], ['VR2.0', 'GVR2.0']],
  ports: { in: 'C1.0', out: 'VR2.1' }, knobs: [['VR1', 'Attack'], ['VR2', 'Level']] };

BLOCKS.opmuff = withVref({ name: 'Op-amp Big Muff style', cat: 'Gain & clipping',
  desc: 'Fuzz/distortion in the style of the late-’70s op-amp (V4) Big Muff Pi: two 4558 clipping stages, the Muff’s scooped tone stack, then a 741 recovery stage. Values come from GuitarPCB’s op-amp Big Muff parts list (Sustain 100k lin, Tone 50k lin, Volume 100k log, 1N914 diodes, 330k / 47k / 33k / 10n / 4n7 / 150p …) placed where each part’s job is clear; the wiring is reconstructed from the circuit’s published structure, not traced from an original, so treat it as a close relative rather than an exact clone.',
  parts: [
    ['cap', 'C1', 60, 220, 0, 0, { value: '100n' }], ['resistor', 'R1', 20, 300, 1, 0, { value: '1M' }], ['gnd', 'GR1', 20, 380, 0, 0, {}],
    ['resistor', 'R4', 160, 220, 0, 0, { value: '10k' }],
    ['pot', 'VR1', 220, 320, 0, 0, { value: '100k', taper: 'B', pos: 7, name: 'Sustain' }],
    ['opamp', 'U1', 340, 220, 0, 0, { model: 'JRC4558' }],
    ['resistor', 'R3', 340, 140, 0, 0, { value: '330k' }], ['cap', 'C6', 340, 80, 0, 0, { value: '150p' }],
    ['diode', 'D1', 340, 20, 0, 0, { model: '1N914' }], ['diode', 'D2', 340, -40, 0, 0, { model: '1N914' }],
    ['cap', 'C5', 460, 240, 0, 0, { value: '470n' }], ['resistor', 'R5', 540, 300, 0, 0, { value: '47k' }],
    ['opamp', 'U2', 660, 220, 0, 0, { model: 'JRC4558' }],
    ['resistor', 'R6', 660, 140, 0, 0, { value: '330k' }],
    ['diode', 'D3', 620, 60, 0, 0, { model: '1N914' }], ['diode', 'D5', 720, 60, 0, 0, { model: '1N914' }],
    ['diode', 'D4', 620, 0, 0, 0, { model: '1N914' }], ['diode', 'D6', 720, 0, 0, 0, { model: '1N914' }],
    ['resistor', 'R7', 780, 260, 0, 0, { value: '33k' }], ['cap', 'C2', 860, 340, 1, 0, { value: '10n' }], ['gnd', 'GC2', 860, 420, 0, 0, {}],
    ['cap', 'C3', 780, 160, 0, 0, { value: '4.7n' }], ['resistor', 'R9', 900, 220, 1, 0, { value: '5.6k' }], ['gnd', 'GR9', 900, 300, 0, 0, {}],
    ['pot', 'VR2', 980, 220, 1, 0, { value: '50k', taper: 'B', pos: 5, name: 'Tone' }],
    ['cap', 'C7', 1040, 320, 0, 0, { value: '470n' }], ['resistor', 'R11', 1140, 360, 0, 0, { value: '10k' }],
    ['opamp', 'U3', 1260, 240, 0, 0, { model: 'LM741' }],
    ['resistor', 'R10', 1260, 160, 0, 0, { value: '330k' }],
    ['cap', 'C8', 1380, 240, 0, 0, { value: '220n' }],
    ['pot', 'VR3', 1500, 300, 0, 0, { value: '100k', taper: 'A', pos: 6, name: 'Volume' }], ['gnd', 'GVR3', 1440, 380, 0, 0, {}]
  ],
  wires: [['C1.0', 'R1.0'], ['R1.1', 'GR1.0'], ['C1.1', 'R4.0'], ['R4.1', 'VR1.2'], ['VR1.0', 'VR1.1'], ['VR1.1', 'U1.1'], ['U1.0', 'VA.0'],
    ['R3.0', 'U1.1'], ['R3.1', 'U1.2'], ['C6.0', 'U1.1'], ['C6.1', 'U1.2'], ['D1.0', 'U1.2'], ['D1.1', 'U1.1'], ['D2.0', 'U1.1'], ['D2.1', 'U1.2'],
    ['U1.2', 'C5.0'], ['C5.1', 'R5.0'], ['R5.1', 'U2.1'], ['U2.0', 'VA.0'], ['R6.0', 'U2.1'], ['R6.1', 'U2.2'],
    ['D3.0', 'U2.2'], ['D3.1', 'D5.0'], ['D5.1', 'U2.1'], ['D4.0', 'U2.1'], ['D4.1', 'D6.0'], ['D6.1', 'U2.2'],
    ['U2.2', 'R7.0'], ['R7.1', 'C2.0'], ['C2.1', 'GC2.0'], ['U2.2', 'C3.0'], ['C3.1', 'R9.0'], ['R9.1', 'GR9.0'],
    ['VR2.0', 'R7.1'], ['VR2.2', 'C3.1'], ['VR2.1', 'C7.0'], ['C7.1', 'R11.0'], ['R11.1', 'U3.1'], ['U3.0', 'VA.0'],
    ['R10.0', 'U3.1'], ['R10.1', 'U3.2'], ['U3.2', 'C8.0'], ['C8.1', 'VR3.2'], ['VR3.0', 'GVR3.0']],
  ports: { in: 'C1.0', out: 'VR3.1' }, knobs: [['VR1', 'Sustain'], ['VR2', 'Tone'], ['VR3', 'Volume']] }, 520, 520);

BLOCKS.feedback = withVref({ name: 'Feedback loop', cat: 'Utility', desc: 'Lets you feed a signal back into the chain. Connect your guitar (or the previous block) to In, and connect the output of any block further along back into Return. The Feedback knob sets how much comes back and which way round: 5 (the centre click) is none, above 5 adds it in phase (resonance, swells and — with gain in the loop — runaway squeals and drones), below 5 adds it inverted (taming, hollow and filtered tones). Every pass round the loop goes through all the blocks in between, so with gain blocks (overdrive, fuzz) in the loop a little goes a long way: just above 6 can already start to drone.',
  parts: [
    ['cap', 'Cin', 40, 100, 0, 0, { value: '100n' }], ['resistor', 'Rin', 160, 100, 0, 0, { value: '10k' }],
    ['opamp', 'U1', 300, 120, 0, 0, { model: 'TL072' }], ['resistor', 'Rf1', 300, 40, 0, 0, { value: '10k' }],
    ['ecap', 'Cout', 420, 120, 0, 0, { value: '1u' }],
    ['cap', 'Cfb', 40, 280, 0, 0, { value: '1u' }], ['resistor', 'Rb', 160, 360, 0, 0, { value: '100k' }],
    ['resistor', 'R2in', 160, 280, 0, 0, { value: '10k' }], ['opamp', 'U2', 300, 300, 0, 0, { model: 'TL072' }], ['resistor', 'R2f', 300, 220, 0, 0, { value: '10k' }],
    ['pot', 'VR1', 460, 300, 0, 0, { value: '10k', taper: 'B', pos: 7, name: 'Feedback' }], ['resistor', 'Rfb', 460, 200, 0, 0, { value: '12k' }]
  ],
  wires: [['Cin.1', 'Rin.0'], ['Rin.1', 'U1.1'], ['U1.0', 'VA.0'], ['Rf1.0', 'U1.1'], ['Rf1.1', 'U1.2'], ['U1.2', 'Cout.0'],
    ['Cfb.1', 'Rb.0'], ['Rb.1', 'VA.0'], ['Cfb.1', 'R2in.0'], ['R2in.1', 'U2.1'], ['U2.0', 'VA.0'], ['R2f.0', 'U2.1'], ['R2f.1', 'U2.2'],
    ['VR1.0', 'Cfb.1'], ['VR1.2', 'U2.2'], ['VR1.1', 'Rfb.0'], ['Rfb.1', 'U1.1']],
  ports: { in: 'Cin.0', fb: 'Cfb.0', out: 'Cout.1' }, portLabels: { in: 'In', fb: 'Return' }, knobs: [['VR1', 'Feedback']] }, 640, 460);

// blocks for the registry chips: input coupling + bias, then the chip
(function () {
  var CD = typeof CHIPDEF !== 'undefined' ? CHIPDEF : require('./netlist.js').CHIPDEF;
  var META = {
    chorus: { name: 'Chorus', cat: 'Modulation', desc: 'Chorus in the style of a Boss CE-2: a slightly delayed copy of your signal, swept gently in and out of tune and mixed back in — shimmer and width.' },
    ringmod: { name: 'Ring modulator', cat: 'Modulation', desc: 'Ring modulator: multiplies your guitar by a sine-wave carrier. Notes turn into clangorous, bell-like or robotic tones that don’t follow the key. Low Frequency settings give a choppy tremolo.' },
    comp: { name: 'Compressor', cat: 'Dynamics', desc: 'Compressor in the style of an MXR Dyna Comp / Ross: evens out your picking and makes notes sustain. Sustain = how hard it squeezes, Attack = how fast it clamps down (slower lets the pick attack through), Level = output.' },
    geq: { name: '7-band EQ', cat: 'Tone shaping', desc: 'Graphic equaliser in the style of a Boss GE-7: seven sliders (100 Hz to 6.4 kHz), ±15 dB each, and a Level slider. 5 is flat.', maxKnobs: 8, w: 380 },
    pitch: { name: 'Pitch shifter (Whammy style)', cat: 'Delay & digital', desc: 'Whammy-style pitch shifter. Interval sets the shift at full treadle (±whole step, 4th, 5th, octave, 2 octaves); Position is the treadle — sweep it while you play for dive bombs and octave jumps; Mix blends in the dry signal for harmonies. Like the original, it tracks single notes most cleanly; chords get a warbly edge.' },
    tape: { name: 'Tape echo (Space Echo style)', cat: 'Delay & digital', desc: 'Tape echo in the style of a Roland Space Echo: three playback heads, darker and grittier repeats, and a little wow and flutter. Mode picks which heads play; Intensity is the feedback — above about 8 it starts to self-oscillate.', maxKnobs: 4 }
  };
  Object.keys(META).forEach(function (k) {
    var C = CD[k], M = META[k], pr = { name: M.name };
    C.knobs.forEach(function (kn) { pr[kn[0]] = kn[2]; });
    BLOCKS[k] = { name: M.name, cat: M.cat, desc: M.desc, maxKnobs: M.maxKnobs, w: M.w,
      parts: [['cap', 'Cin', 40, 100, 0, 0, { value: '100n' }], ['resistor', 'R1', 80, 140, 1, 0, { value: '1M' }], ['gnd', 'G1', 80, 200, 0, 0, {}], [k, 'X', 120, 100, 0, 0, pr]],
      wires: [], ports: { in: 'Cin.0', out: 'X.1' }, knobs: C.knobs.map(function (kn) { return ['X', kn[1], kn[0]]; }) };
  });
  BLOCKS.gate.cat = 'Dynamics';
})();
var BLOCK_CATS = ['I/O', 'Gain & clipping', 'Dynamics', 'Tone shaping', 'Filters & wah', 'Modulation', 'Delay & digital', 'Utility'];
var DIODE_CHOICES = [['1N4148', 'Silicon'], ['1N34A', 'Germanium'], ['LED red', 'LED'], ['1N5817', 'Schottky']];

(function () { // precompute template bounding boxes
  Object.keys(BLOCKS).forEach(function (k) {
    var T = BLOCKS[k], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    T.parts.forEach(function (p) {
      var part = { type: p[0], x: p[2], y: p[3], rot: p[4], flip: !!p[5] };
      pinPositions(part).concat([[p[2], p[3]]]).forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
    });
    T.bb = [x0, y0, x1, y1];
  });
})();

function blkNextRef(circuit, type) {
  var pre = { resistor: 'R', cap: 'C', ecap: 'C', pot: 'VR', inductor: 'L', diode: 'D', led: 'D', npn: 'Q', pnp: 'Q', jfet: 'Q', opamp: 'U', injack: 'J', outjack: 'J', gnd: 'G', vcc: 'V', switch: 'SW', delay: 'DL', gate: 'NG', predelay: 'PD', chorus: 'CH', ringmod: 'RM', comp: 'CP', geq: 'EQ', pitch: 'PS', tape: 'TE', crusher: 'IC', revreverb: 'IC', lfo: 'LFO', envf: 'ENV', vcr: 'OTA' }[type], mx = 0;
  circuit.parts.forEach(function (p) { if (p.ref && p.ref.indexOf(pre) === 0) { var n = parseInt(p.ref.slice(pre.length), 10); if (n > mx) mx = n; } });
  return pre + (mx + 1);
}
// Create block parts in circuit. ids: function returning next numeric id.
function blkInstantiate(circuit, type, bx, by, newId, bid) {
  var T = BLOCKS[type];
  var ox = Math.round(bx * BLK_K / 20) * 20 - Math.round(T.bb[0] / 20) * 20;
  var oy = Math.round(by * BLK_K / 20) * 20 - Math.round(T.bb[1] / 20) * 20;
  bid = bid || ('b' + newId());
  var map = {};
  T.parts.forEach(function (p) {
    var id = 'p' + newId();
    var props = JSON.parse(JSON.stringify(p[6]));
    var def = {}; CTLP().forEach(function (k) { if (props[k] != null) def[k] = props[k]; });
    circuit.parts.push({ id: id, type: p[0], ref: blkNextRef(circuit, p[0]), x: p[2] + ox, y: p[3] + oy, rot: p[4], flip: !!p[5], props: props, blk: bid, def: def });
    map[p[1]] = id;
  });
  T.wires.forEach(function (w) {
    var a = w[0].split('.'), b = w[1].split('.');
    circuit.wires.push({ id: 'w' + newId(), a: map[a[0]] + ':' + a[1], b: map[b[0]] + ':' + b[1], v: !!w[2], blk: bid });
  });
  var ports = {};
  Object.keys(T.ports).forEach(function (k) { var s = T.ports[k].split('.'); ports[k] = map[s[0]] + ':' + s[1]; });
  var blk = { id: bid, type: type, x: bx, y: by, map: map, ports: ports, opts: {}, ox: ox, oy: oy };
  circuit.blocks = circuit.blocks || [];
  circuit.blocks.push(blk);
  blk.sig = blkSig(circuit, blk);
  return blk;
}
function blkSig(circuit, blk) {
  var inv = {}, out = [];
  Object.keys(blk.map || {}).forEach(function (r) { inv[blk.map[r]] = r; });
  var byId = {}; circuit.parts.forEach(function (p) { byId[p.id] = p; });
  Object.keys(blk.map || {}).sort().forEach(function (r) {
    var p = byId[blk.map[r]];
    if (!p || p.blk !== blk.id) { out.push(r + ':gone'); return; }
    var pr = {}; Object.keys(p.props || {}).forEach(function (k) { if (['name'].concat(CTLP()).indexOf(k) < 0) pr[k] = p.props[k]; });
    out.push(r + ':' + p.type + JSON.stringify(pr));
  });
  circuit.parts.forEach(function (p) { if (p.blk === blk.id && !inv[p.id]) out.push('extra:' + p.type); });
  var ws = [];
  circuit.wires.forEach(function (w) {
    if (w.blk !== blk.id) return;
    var a = w.a.split(':'), b = w.b.split(':');
    var s1 = (inv[a[0]] || '?') + '.' + a[1], s2 = (inv[b[0]] || '?') + '.' + b[1];
    ws.push(s1 < s2 ? s1 + '-' + s2 : s2 + '-' + s1);
  });
  ws.sort();
  return out.join('|') + '#' + ws.join(',');
}
// Link two blocks: from.out -> to.port
function blkLink(circuit, fromBlk, toBlk, port, newId) {
  var a = fromBlk.ports.out, b = toBlk.ports[port];
  if (!a || !b) return null;
  // one link per input
  circuit.wires = circuit.wires.filter(function (w) { return !(w.link && w.lt === toBlk.id && w.lp === port); });
  var w = { id: 'w' + newId(), a: a, b: b, v: false, link: true, lf: fromBlk.id, lt: toBlk.id, lp: port };
  circuit.wires.push(w);
  return w;
}
if (typeof module !== 'undefined') module.exports = { BLOCKS: BLOCKS, blkInstantiate: blkInstantiate, blkLink: blkLink, blkSig: blkSig, BLK_K: BLK_K };
