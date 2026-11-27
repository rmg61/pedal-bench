// ===== Example circuits =====
// part: [type, ref, x, y, rot, flip, props]   wire: ['REF.pin', 'REF.pin', vfirst?]
var EXAMPLES = {
  overdrive: {
    name: 'Diode-clipper overdrive (starter)',
    note: 'Op-amp gain stage (Drive sets gain up to ~100x), then two silicon diodes to ground clip the signal at about ±0.6 V.',
    parts: [
      ['injack', 'J1', 60, 360, 0, 0, {}],
      ['cap', 'C1', 180, 360, 0, 0, { value: '22n' }],
      ['opamp', 'U1', 340, 340, 0, 1, { model: 'JRC4558' }],
      ['resistor', 'R1', 220, 420, 1, 0, { value: '1M' }],
      ['vcc', 'V1', 100, 440, 0, 0, {}],
      ['resistor', 'R2', 140, 460, 0, 0, { value: '10k' }],
      ['resistor', 'R3', 220, 500, 1, 0, { value: '10k' }],
      ['gnd', 'G1', 220, 560, 0, 0, {}],
      ['ecap', 'C2', 300, 500, 1, 0, { value: '47u' }],
      ['gnd', 'G5', 300, 560, 0, 0, {}],
      ['pot', 'VR1', 340, 200, 0, 0, { value: '500k', taper: 'A', pos: 6, name: 'Drive' }],
      ['cap', 'C3', 340, 140, 0, 0, { value: '100p' }],
      ['resistor', 'R4', 240, 200, 0, 0, { value: '4.7k' }],
      ['ecap', 'C4', 200, 240, 1, 0, { value: '1u' }],
      ['gnd', 'G2', 200, 300, 0, 0, {}],
      ['ecap', 'C5', 460, 340, 0, 0, { value: '1u' }],
      ['resistor', 'R5', 580, 340, 0, 0, { value: '10k' }],
      ['diode', 'D1', 620, 380, 1, 1, { model: '1N4148' }],
      ['diode', 'D2', 700, 380, 3, 1, { model: '1N4148' }],
      ['gnd', 'G3', 620, 440, 0, 0, {}],
      ['pot', 'VR2', 880, 380, 3, 0, { value: '100k', taper: 'A', pos: 7, name: 'Volume' }],
      ['gnd', 'G4', 880, 440, 0, 0, {}],
      ['outjack', 'J2', 1000, 380, 0, 0, {}]
    ],
    wires: [
      ['J1.0', 'C1.0'], ['C1.1', 'U1.0'], ['C1.1', 'R1.0'], ['R2.1', 'R1.1'], ['R1.1', 'C2.0'],
      ['U1.1', 'VR1.0'], ['VR1.1', 'VR1.2'], ['VR1.2', 'U1.2'], ['VR1.0', 'C3.0'], ['C3.1', 'VR1.2'], ['R4.1', 'VR1.0'],
      ['U1.2', 'C5.0'], ['C5.1', 'R5.0'], ['R5.1', 'D2.1'], ['D1.1', 'D2.0'], ['D2.1', 'VR2.2'], ['VR2.1', 'J2.0']
    ]
  },
  fuzz: {
    name: 'Two-transistor fuzz',
    note: 'Two high-gain silicon transistors with feedback. The Fuzz knob bypasses the emitter resistor for more gain.',
    parts: [
      ['injack', 'J1', 60, 300, 0, 0, {}],
      ['ecap', 'C1', 160, 300, 2, 0, { value: '2.2u' }],
      ['npn', 'Q1', 240, 300, 0, 0, { model: 'BC109', hfe: '110' }],
      ['gnd', 'G1', 260, 360, 0, 0, {}],
      ['resistor', 'R1', 260, 200, 1, 0, { value: '33k' }],
      ['vcc', 'V1', 260, 140, 0, 0, {}],
      ['npn', 'Q2', 340, 260, 0, 0, { model: 'BC109', hfe: '200' }],
      ['resistor', 'R3', 360, 180, 1, 0, { value: '470' }],
      ['resistor', 'R2', 360, 100, 1, 0, { value: '4.7k' }],
      ['vcc', 'V2', 360, 40, 0, 0, {}],
      ['cap', 'C2', 440, 220, 0, 0, { value: '10n' }],
      ['pot', 'VR2', 520, 260, 3, 0, { value: '500k', taper: 'A', pos: 3, name: 'Volume' }],
      ['gnd', 'G2', 520, 320, 0, 0, {}],
      ['outjack', 'J2', 640, 260, 0, 0, {}],
      ['pot', 'VR1', 360, 380, 1, 1, { value: '1k', taper: 'B', pos: 8, name: 'Fuzz' }],
      ['gnd', 'G3', 360, 440, 0, 0, {}],
      ['ecap', 'C3', 400, 420, 1, 0, { value: '22u' }],
      ['gnd', 'G4', 400, 480, 0, 0, {}],
      ['resistor', 'R4', 240, 440, 0, 0, { value: '100k' }]
    ],
    wires: [
      ['J1.0', 'C1.1'], ['R1.1', 'Q1.1'], ['Q1.1', 'Q2.0'], ['Q2.1', 'C2.0'], ['C2.1', 'VR2.2'], ['VR2.1', 'J2.0'],
      ['Q2.2', 'VR1.0'], ['R4.0', 'Q1.0'], ['R4.1', 'VR1.0', true]
    ]
  },
  booster: {
    name: 'One-transistor booster',
    note: 'A single transistor gain stage, about +20 dB. Clean until you hit it hard.',
    parts: [
      ['injack', 'J1', 60, 300, 0, 0, {}],
      ['cap', 'C1', 160, 300, 0, 0, { value: '100n' }],
      ['npn', 'Q1', 240, 300, 0, 0, { model: '2N5088' }],
      ['resistor', 'R1', 200, 200, 1, 0, { value: '430k' }],
      ['resistor', 'R3', 260, 200, 1, 0, { value: '10k' }],
      ['vcc', 'V1', 260, 140, 0, 0, {}],
      ['resistor', 'R2', 200, 380, 1, 0, { value: '43k' }],
      ['gnd', 'G1', 200, 440, 0, 0, {}],
      ['resistor', 'R4', 260, 380, 1, 0, { value: '390' }],
      ['gnd', 'G2', 260, 440, 0, 0, {}],
      ['cap', 'C2', 340, 260, 0, 0, { value: '100n' }],
      ['pot', 'VR1', 420, 300, 3, 0, { value: '100k', taper: 'A', pos: 7, name: 'Volume' }],
      ['gnd', 'G3', 420, 360, 0, 0, {}],
      ['outjack', 'J2', 540, 300, 0, 0, {}]
    ],
    wires: [
      ['J1.0', 'C1.0'], ['R1.0', 'R3.0'], ['R1.1', 'Q1.0'], ['R3.1', 'Q1.1'], ['Q1.0', 'R2.0'], ['Q1.1', 'C2.0'],
      ['C2.1', 'VR1.2'], ['VR1.1', 'J2.0']
    ]
  },
  blank: { name: 'Blank board', note: 'Start from scratch.', parts: [['injack', 'J1', 60, 300, 0, 0, {}], ['outjack', 'J2', 900, 300, 0, 0, {}], ['gnd', 'G1', 480, 520, 0, 0, {}], ['vcc', 'V1', 480, 100, 0, 0, {}]], wires: [] }
};
function expandExample(ex) {
  var map = {}, parts = [], wires = [];
  ex.parts.forEach(function (p, i) {
    var id = 'p' + (i + 1);
    map[p[1]] = id;
    var props = JSON.parse(JSON.stringify(p[6])), def = {};
    ['pos', 'on', 'time', 'repeats', 'mix', 'bits', 'rate', 'decay'].forEach(function (k) { if (props[k] != null) def[k] = props[k]; });
    parts.push({ id: id, type: p[0], ref: p[1], x: p[2], y: p[3], rot: p[4], flip: !!p[5], props: props, def: def });
  });
  ex.wires.forEach(function (w, i) {
    var a = w[0].split('.'), b = w[1].split('.');
    wires.push({ id: 'w' + (i + 1), a: map[a[0]] + ':' + a[1], b: map[b[0]] + ':' + b[1], v: !!w[2] });
  });
  return { parts: parts, wires: wires };
}
if (typeof module !== 'undefined') module.exports = { EXAMPLES: EXAMPLES, expandExample: expandExample };
