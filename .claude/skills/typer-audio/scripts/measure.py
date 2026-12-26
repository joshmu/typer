#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy"]
# ///
"""measure.py <files...>   One line a file: length, loudness (LUFS), range (LU), true peak (dBTP), level of the last 50 ms, and the share of energy per band."""
import re
import subprocess
import sys

import numpy as np

BANDS = [("<120", 0, 120), ("120-500", 120, 500), ("500-2k", 500, 2000), ("2-6k", 2000, 6000), (">6k", 6000, 24000)]
if len(sys.argv) < 2:
    sys.exit(__doc__)
print("file | s | LUFS | LU | dBTP | end dB | " + " | ".join(f"{b[0]} Hz %" for b in BANDS))
for name in sys.argv[1:]:
    log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", name, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    summary = log[log.rfind("Summary:"):]
    find = lambda key: (re.search(rf"{key}:\s+(-?[\d.]+|-inf|nan)", summary) or [None, "?"])[1]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", name, "-vn", "-ac", "1", "-ar", "48000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    sound = np.frombuffer(raw, np.float32)
    if not len(sound):
        print(f"{name} | no audio")
        continue
    size = 8192
    padded = np.pad(sound, (0, -len(sound) % size)).reshape(-1, size)
    power = (np.abs(np.fft.rfft(padded * np.hanning(size))) ** 2).sum(0)
    hz = np.fft.rfftfreq(size, 1 / 48000)
    total = power.sum() or 1
    shares = [100 * power[(hz >= low) & (hz < high)].sum() / total for _, low, high in BANDS]
    end = np.sqrt((sound[-2400:] ** 2).mean())
    print(f"{name.split('/')[-1]} | {len(sound) / 48000:.2f} | {find('I')} | {find('LRA')} | {find('Peak')} | {20 * np.log10(end + 1e-9):.0f} | " + " | ".join(f"{s:.0f}" for s in shares))
