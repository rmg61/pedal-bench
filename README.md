# Pedal Bench

Design guitar effect pedals in your browser.

**Try it:** https://rmg61.github.io/pedal-bench/

- **Blocks mode** — drag effect blocks (boost, overdrive, distortion, fuzz, treble booster, tone, EQ, wah, filters, phaser, delay, bit crusher, reverse reverb, Hi-Z buffer, wet tone, wet mixer, wet/dry blend, mixer…) onto the board and wire them together.
- **Schematic mode** — every block becomes its real circuit: resistors, capacitors, diodes, transistors, JFETs and op-amps you can edit part by part.
- **Real circuit solver** — the circuit is solved sample by sample (modified nodal analysis with Newton–Raphson), so bias, clipping and component choices behave like the real thing.
- **Hear it** — pick a note or chord (a modelled electric guitar with pickup and picking options) or load your own clean DI recording, then play the pedal and see input/output on the scope.
- **Save designs** in your browser, or copy them as text to keep elsewhere.

Delay, bit crusher and reverse reverb are modelled as single "chips" (like a PT2399), since those effects are digital in real pedals. Models are simplified (no noise or temperature drift), so treat results as a close sketch of the real pedal.

## Files

- `index.html` — the whole app in one self-contained file (this is what GitHub Pages serves).
- `src/` — the source pieces. `python3 src/build.py` (run inside `src/`) rebuilds `pedal-bench.html` from `template.html` and the `.js` files.
