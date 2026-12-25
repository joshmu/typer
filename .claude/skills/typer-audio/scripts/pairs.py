#!/usr/bin/env python3
"""pairs.py <version one> <version two> <out.wav> <start,seconds> [<start,seconds> ...]   Cuts the same moments out of two versions and lays them as pairs: one, 1 s of silence, two, 2.5 s of silence. Run it again with the versions swapped for the other order. Both files need the same sample rate."""
import subprocess
import sys

if len(sys.argv) < 5:
    sys.exit(__doc__)
one, two, out, *cuts = sys.argv[1:]
filters, labels, n = "", "", 0
for cut in cuts:
    start, seconds = map(float, cut.split(","))
    for source, gap in ((0, 1), (1, 2.5)):
        filters += f"[{source}:a]atrim={start}:{start + seconds},asetpts=N/SR/TB,afade=t=out:st={seconds - 0.3}:d=0.3,apad=pad_dur={gap}[x{n}];"
        labels += f"[x{n}]"
        n += 1
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", one, "-i", two, "-filter_complex", f"{filters}{labels}concat=n={n}:v=0:a=1", out], check=True)
