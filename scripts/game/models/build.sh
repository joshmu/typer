#!/bin/sh
# Builds bodies of the cast from their Python source, three at a time:
#
#   scripts/game/models/build.sh wolf whale
#
#   blender/wolf.py  ->  build/wolf.glb             Blender makes the model
#                    ->  public/game/cast/wolf.body bake.mjs turns it into what the game loads
#                    ->  files.ts                   list.mjs notes its new mark and size
#
# Set BLENDER to use another Blender than the one in /Applications.
set -eu
cd "$(dirname "$0")"
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
export BLENDER PYTHONDONTWRITEBYTECODE=1

# One body. What Blender has to say goes to a log, and only the lines worth reading are shown.
if [ "${1:-}" = "--one" ]; then
	log="build/$2.log"
	if ! "$BLENDER" --background --factory-startup --python-exit-code 1 --python "blender/$2.py" >"$log" 2>&1; then
		tail -n 20 "$log" >&2
		echo "$2: Blender failed. All of it is in scripts/game/models/$log" >&2
		exit 1
	fi
	grep -E '^(CHECK|PLATES|DONE|no ice)' "$log" | sed "s/^/$2: /" || true
	exec node bake.mjs "$2"
fi

if [ $# -eq 0 ]; then
	echo "which bodies? For example: scripts/game/models/build.sh wolf whale" >&2
	exit 1
fi
if [ ! -x "$BLENDER" ]; then
	echo "there is no Blender at $BLENDER. Set BLENDER to where it is." >&2
	exit 1
fi
for name in "$@"; do
	if [ ! -f "blender/$name.py" ] || [ ! -f "blender/${name}_acts.py" ]; then
		echo "blender/$name.py and blender/${name}_acts.py have to be there" >&2
		exit 1
	fi
done

mkdir -p build
printf '%s\n' "$@" | xargs -P 3 -n 1 ./build.sh --one
node list.mjs
echo "If a body changed its shape, measure it for the road too: bun scripts/game/models/feet.ts"
