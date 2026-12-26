#!/usr/bin/env bash
# generate.sh <list.tsv> <out folder> [first seed] [takes]
# list: name <tab> seconds <tab> prompt. Writes <name>-<seed>.wav, 44.1 kHz stereo, one clip after the other, offline.
# Skips files that exist, so a stopped run can go on. Home of the model: $STABLE_AUDIO_HOME, or ~/.cache/stable-audio-3.
set -euo pipefail
home="${STABLE_AUDIO_HOME:-$HOME/.cache/stable-audio-3}"
mlx="$home/repo/optimized/mlx"
if [ $# -lt 2 ]; then
	sed -n '2,4p' "$0"
	exit 2
fi
if [ ! -x "$mlx/.venv/bin/python" ] || [ ! -e "$mlx/models/mlx/dit_sm-sfx_f16.npz" ]; then
	echo "not installed in $home: run $(dirname "$0")/setup.sh" >&2
	exit 1
fi
list="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
mkdir -p "$2"
out="$(cd "$2" && pwd)"
first="${3:-1}"
takes="${4:-1}"
failed=0
export HF_HUB_OFFLINE=1
cd "$mlx"
while IFS=$'\t' read -r name seconds prompt; do
	[ -z "$name" ] && continue
	for ((take = 0; take < takes; take++)); do
		file="$out/$name-$((first + take)).wav"
		[ -s "$file" ] && continue
		if .venv/bin/python scripts/sa3_mlx.py --dit sm-sfx --decoder same-s --prompt "$prompt" --seconds "$seconds" --seed "$((first + take))" --out "$file" </dev/null >"${file%.wav}.log" 2>&1; then
			echo "$file"
		else
			echo "failed, see ${file%.wav}.log" >&2
			failed=1
		fi
	done
done <"$list"
exit "$failed"
