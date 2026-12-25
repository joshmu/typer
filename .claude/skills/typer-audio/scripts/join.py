#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "soundfile"]
# ///
"""join.py <out.wav> <gap seconds> <files...>   Joins sounds into one listening file, in the order given, each brought to the same peak, with silence after each."""
import sys

import numpy as np
import soundfile as sf

if len(sys.argv) < 4:
    sys.exit(__doc__)
out, gap, files = sys.argv[1], float(sys.argv[2]), sys.argv[3:]
rate = sf.info(files[0]).samplerate
parts = []
for name in files:
    sound, r = sf.read(name, always_2d=True)
    if r != rate:
        sys.exit(f"{name} has {r} Hz, the first file {rate}")
    if sound.shape[1] == 1:
        sound = np.repeat(sound, 2, axis=1)
    peak = np.abs(sound).max()
    parts += [sound * (0.8 / peak if peak else 1), np.zeros((int(gap * rate), 2))]
whole = np.concatenate(parts)
sf.write(out, whole, rate)
print(f"{out}: {len(files)} sounds, {len(whole) / rate:.1f} s")
