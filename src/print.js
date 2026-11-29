// ---------- printing: schematic sheet, block diagram sheet, parts list ----------
var DUAL_OPAMPS = { TL072: 1, JRC4558: 1, OPA2134: 1, OPA1642: 1 };
// behavioural chips are one part in the simulator; this says what a real build uses for them
var CHIP_REAL = {
  delay: 'Delay chip. A real build usually uses a PT2399 echo IC and its support parts.',
  predelay: 'Short delay. A real build uses a PT2399 or a DSP chip.',
  crusher: 'Bit crusher. A real build uses a DSP chip or a microcontroller.',
  revreverb: 'Reverse reverb. A real build uses a DSP chip (for example a Spin FV-1) with its program.',
  gate: 'Noise gate. A real build uses a VCA and an envelope-detector circuit.',
  lfo: 'LFO. A real build uses an op-amp triangle oscillator.',
  envf: 'Envelope follower. A real build uses an op-amp rectifier with RC smoothing.',
  vcr: 'Voltage-controlled resistor. A real build uses an OTA (for example CA3080 or LM13700), a JFET or an LDR.',
  chorus: 'Chorus. A real build uses a bucket-brigade delay (for example MN3207 with an MN3102 clock), as in a CE-2.',
  ringmod: 'Ring modulator. A real build uses an oscillator and a four-quadrant multiplier (or a diode ring with transformers).',
  comp: 'Compressor. A real build uses an OTA gain cell (for example CA3080) and a detector, as in a Dyna Comp.',
  geq: '7-band EQ. A real build uses seven gyrator band filters (op-amps and capacitors) with slide pots, as in a GE-7.',
  pitch: 'Pitch shifter. A real build uses a DSP chip (for example a Spin FV-1) with its program.',
  tape: 'Tape echo. A real build uses a tape mechanism, or a DSP / PT2399 tape emulation.'
};
function captureDrawing(m) {
  var keep = { mode: mode, sel: sel, probe: probe, view: Object.assign({}, view) };
  if (mode !== m) setMode(m);
  sel = null; probe = null; render();
  var world = $('world'), grid = $('gridRect'), gd = grid ? grid.style.display : '';
  if (grid) grid.style.display = 'none';
  var bb = world.getBBox();
  var clone = world.cloneNode(true); clone.removeAttribute('transform');
  [].slice.call(clone.querySelectorAll('#gridRect,#tempG,.bdel,.ldel,.bporthit,title')).forEach(function (n) { n.parentNode.removeChild(n); });
  if (grid) grid.style.display = gd;
  var pad = 20, vb = [bb.x - pad, bb.y - pad, bb.width + 2 * pad, bb.height + 2 * pad].map(function (v) { return Math.round(v); }).join(' ');
  var out = '<svg class="psvg" xmlns="http://www.w3.org/2000/svg" viewBox="' + vb + '" preserveAspectRatio="xMidYMid meet">' + clone.innerHTML + '</svg>';
  if (keep.mode !== mode) setMode(keep.mode);
  view.s = keep.view.s; view.tx = keep.view.tx; view.ty = keep.view.ty; sel = keep.sel; probe = keep.probe; render();
  return out;
}
function bomRows() {
  var G = {}, order = ['Resistors', 'Capacitors (film / ceramic)', 'Electrolytic capacitors', 'Potentiometers', 'Inductors', 'Diodes & LEDs', 'Transistors', 'Op-amps', 'Switches', 'Effect chips (simulated as single parts)', 'Jacks & power'];
  var ecapV = supply <= 9 ? 16 : supply <= 12 ? 25 : 35;
  function add(group, key, desc, p, note) {
    var g = G[group] || (G[group] = {}), r = g[key] || (g[key] = { desc: desc, refs: [], where: {}, note: note || '' });
    r.refs.push(p.ref);
    var b = p.blk && blockById(p.blk); r.where[b ? blkDef(b).name : 'Schematic'] = 1;
  }
  circuit.parts.forEach(function (p) {
    var pr = p.props || {}, t = p.type;
    if (t === 'resistor') add('Resistors', 'R' + parseValue(pr.value), fmtValue(parseValue(pr.value), 'Ω') + ' resistor', p);
    else if (t === 'cap') add('Capacitors (film / ceramic)', 'C' + parseValue(pr.value), fmtValue(parseValue(pr.value), 'F') + ' capacitor', p);
    else if (t === 'ecap') add('Electrolytic capacitors', 'E' + parseValue(pr.value), fmtValue(parseValue(pr.value), 'F') + ' electrolytic, rated ' + ecapV + ' V or more', p);
    else if (t === 'inductor') add('Inductors', 'L' + parseValue(pr.value), fmtValue(parseValue(pr.value), 'H') + ' inductor', p);
    else if (t === 'pot') add('Potentiometers', 'P' + parseValue(pr.value) + pr.taper + (pr.name || ''), fmtValue(parseValue(pr.value), 'Ω') + ' pot, ' + ({ A: 'A (log / audio)', B: 'B (linear)', C: 'C (reverse log)' }[pr.taper] || pr.taper) + ' taper' + (pr.name ? ' — “' + pr.name + '”' : ''), p, 'set to ' + (+(pr.pos == null ? 5 : pr.pos)).toFixed(1));
    else if (t === 'diode' || t === 'led') add('Diodes & LEDs', 'D' + pr.model, pr.model + (t === 'led' ? ' LED' : ' diode'), p);
    else if (t === 'npn' || t === 'pnp' || t === 'jfet') add('Transistors', 'Q' + pr.model, pr.model + ' ' + (t === 'jfet' ? 'N-channel JFET' : t.toUpperCase() + ' transistor'), p);
    else if (t === 'opamp') add('Op-amps', 'U' + pr.model, pr.model + ' op-amp', p);
    else if (t === 'switch') add('Switches', 'S', 'On/off switch (SPST)', p);
    else if (t === 'injack' || t === 'outjack') add('Jacks & power', 'J', '1/4" mono jack', p);
    else if (CHIP_REAL[t]) add('Effect chips (simulated as single parts)', 'X' + t, TYPE_NAME[t] || t, p, CHIP_REAL[t]);
  });
  // op-amps: dual packages hold two
  var ops = G['Op-amps'];
  if (ops) Object.keys(ops).forEach(function (k) {
    var r = ops[k], model = k.slice(1), n = r.refs.length;
    r.qtyText = DUAL_OPAMPS[model] ? Math.ceil(n / 2) + ' chip' + (Math.ceil(n / 2) > 1 ? 's' : '') : n + ' chip' + (n > 1 ? 's' : '');
    r.note = DUAL_OPAMPS[model] ? 'Dual op-amp (2 per package): ' + n + ' section' + (n > 1 ? 's' : '') + ' used' : 'Single op-amp';
  });
  var hasV = circuit.parts.some(function (p) { return p.type === 'vcc'; }) || (circuit.blocks || []).length;
  if (hasV) { G['Jacks & power'] = G['Jacks & power'] || {}; G['Jacks & power'].PWR = { desc: supply + ' V DC supply (power jack or battery, not drawn)', refs: [], where: {}, note: 'set by the Supply menu', qtyText: '1' }; }
  return order.filter(function (g) { return G[g]; }).map(function (g) {
    return { group: g, rows: Object.keys(G[g]).map(function (k) { return G[g][k]; }).sort(function (a, b) { return (parseFloat(a.desc) || 0) - (parseFloat(b.desc) || 0) || (a.desc < b.desc ? -1 : 1); }) };
  });
}
function bomHtml() {
  var groups = bomRows(), total = 0, h = '<table class="bom"><colgroup><col style="width:8%"><col style="width:30%"><col style="width:18%"><col style="width:20%"><col style="width:24%"></colgroup><thead><tr><th>Qty</th><th>Part</th><th>Designators</th><th>Used in</th><th>Notes</th></tr></thead>';
  groups.forEach(function (g) {
    h += '<tbody><tr class="bg"><td colspan="5">' + esc(g.group) + '</td></tr>';
    g.rows.forEach(function (r) {
      total += r.refs.length;
      h += '<tr><td class="q">' + esc(r.qtyText || String(r.refs.length)) + '</td><td>' + esc(r.desc) + '</td><td class="refs">' + esc(r.refs.join(', ')) + '</td><td>' + esc(Object.keys(r.where).join(', ')) + '</td><td class="note">' + esc(r.note || '') + '</td></tr>';
    });
    h += '</tbody>';
  });
  h += '</table>';
  return { html: h, total: total };
}
function buildPrintDoc(which) {
  var name = current.name || 'Untitled pedal', date = new Date().toLocaleDateString(), amp = AMP_MODELS[ampOf().model].name;
  function head(title, sub) { return '<div class="phead"><div><div class="pname">' + esc(name) + '</div><div class="psub">' + esc(title) + (sub ? ' · ' + esc(sub) : '') + '</div></div><div class="pmeta">Pedal Bench · ' + esc(date) + '<br>Supply ' + supply + ' V</div></div>'; }
  var h = '';
  if (which.sch) h += '<section class="psheet land">' + head('Schematic', circuit.parts.length + ' parts') + '<div class="pdraw">' + captureDrawing('schematic') + '</div></section>';
  if (which.blk) {
    var nb = (circuit.blocks || []).filter(function (b) { return !BLOCKS[b.type] || !BLOCKS[b.type].io; }).length;
    h += '<section class="psheet land">' + head('Block diagram', nb + ' blocks · amp: ' + amp) + '<div class="pdraw">' + captureDrawing('blocks') + '</div></section>';
  }
  if (which.bom) { var B = bomHtml(); h += '<section class="psheet">' + head('Parts list', B.total + ' parts') + B.html + '<p class="pfoot">Values as in the design. Ground and supply symbols are not listed. “Effect chips” are simulated as one part each; the note says what a real build uses instead. Pot settings are the current knob positions (0–10).</p></section>'; }
  return h;
}
function openPrintDlg() { $('printMsg').textContent = ''; $('printDlg').style.display = 'flex'; }
function printWhich() { return { sch: $('prSch').checked, blk: $('prBlk').checked, bom: $('prBom').checked }; }
$('printBtn').addEventListener('click', openPrintDlg);
$('printClose').addEventListener('click', function () { $('printDlg').style.display = 'none'; });
$('printGo').addEventListener('click', function () {
  var w = printWhich(); if (!w.sch && !w.blk && !w.bom) { $('printMsg').textContent = 'Pick at least one sheet.'; return; }
  $('printDoc').innerHTML = buildPrintDoc(w);
  $('printDlg').style.display = 'none';
  try { window.print(); } catch (e) { openPrintDlg(); $('printMsg').textContent = 'This view can’t open the print dialog. Use Download printable page, then print it from your browser.'; }
});
$('printDown').addEventListener('click', function () {
  var w = printWhich(); if (!w.sch && !w.blk && !w.bom) { $('printMsg').textContent = 'Pick at least one sheet.'; return; }
  var css = [].slice.call(document.querySelectorAll('style')).map(function (s) { return s.textContent; }).join('\n');
  var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(current.name || 'Pedal') + ' — print</title><style>' + css + '\nbody{background:#fff;overflow:auto;height:auto}#printDoc{display:block}</style></head><body><div id="printDoc">' + buildPrintDoc(w) + '</div><script>setTimeout(function(){window.print()},300)<\/script></body></html>';
  var fname = (current.name || 'pedal').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') + '-print.html';
  function viaLink() { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = fname; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); $('printMsg').textContent = 'Downloaded ' + fname + '. Open it and it prints.'; }
  if (lib.dl) lib.dl.save({ filename: fname, data: html, mimeType: 'text/html' }).then(function () { $('printMsg').textContent = 'Saved ' + fname + '. Open it and it prints.'; }, function () { viaLink(); });
  else viaLink();
});
