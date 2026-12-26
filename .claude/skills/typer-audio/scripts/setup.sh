#!/usr/bin/env bash
# setup.sh   Installs Stable Audio 3 Small SFX (https://github.com/Stability-AI/stable-audio-3) for a Mac (Apple Silicon): Stability AI's own MLX tools and three weight files, 1.7 GB.
# Everything goes into $STABLE_AUDIO_HOME, or ~/.cache/stable-audio-3, at fixed revisions and with checked checksums.
# Running it means accepting the Stability AI Community License and Google's Gemma terms, so ask the owner of the machine first. Safe to run again.
set -euo pipefail
home="${STABLE_AUDIO_HOME:-$HOME/.cache/stable-audio-3}"
code=4007b6f2987bcb760626c2b4ae3e3541753984e9
files=https://huggingface.co/stabilityai/stable-audio-3-optimized/resolve/30cb2644da54bfa63275d1bc7f1fa67fc718680f
mkdir -p "$home/weights"
cd "$home"

if [ ! -d repo/.git ]; then
	git init -q repo
	git -C repo remote add origin https://github.com/Stability-AI/stable-audio-3.git
	git -C repo fetch -q --depth 1 --filter=blob:limit=5m origin "$code"
	git -C repo checkout -q FETCH_HEAD
fi

mlx="$home/repo/optimized/mlx"
[ -x "$mlx/.venv/bin/python" ] || uv venv -q --python 3.11 "$mlx/.venv"
VIRTUAL_ENV="$mlx/.venv" uv pip install -q -r "$mlx/requirements.txt"

cd weights
for f in LICENSE.md LICENSE_GEMMA.md; do
	[ -s "$f" ] || curl -sSfL -o "$f" "$files/$f"
done
while read -r sum name; do
	if ! echo "$sum  $name" | shasum -a 256 -c - >/dev/null 2>&1; then
		curl -SfL -C - -o "$name" "$files/MLX/$name"
		echo "$sum  $name" | shasum -a 256 -c -
	fi
done <<'EOF'
7e702d2640699a57fe436ca975fda16832040ba568c1e092c2ae826987558118 dit_sm-sfx_f16.npz
909928a8e6937c1ebe6ac4b729f0462bd3773704a11ea18278e42671dc69bfe4 same_s_decoder_f32.npz
8deb20489f36d9aec539f26c9c67321f99bc5fe300d470435ed6e76be4f16bbd t5gemma_f16.npz
EOF
mkdir -p "$mlx/models/mlx"
ln -sf "$home"/weights/*.npz "$mlx/models/mlx/"
echo "ready in $home"
