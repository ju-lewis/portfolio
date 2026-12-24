#!/bin/sh
# Paints the ship and puts it on the page: ship.webp and ship-small.webp (for phones) in imgs/scene.
#
#   tools/paint-ship.sh        (needs node, ffmpeg and cwebp)
set -eu
cd "$(dirname "$0")/.."

for tool in node ffmpeg cwebp; do
	command -v "$tool" >/dev/null && continue
	[ "$tool" = cwebp ] && package=webp || package=$tool
	echo "$tool isn't installed. Try: brew install $package" >&2
	exit 1
done

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

size=$(node tools/paint-ship.js "$tmp" | awk '$1 == "ship" { print $2 }') # e.g. 2407x804
width=${size%x*} height=${size#*x}
[ "$width" -gt 0 ] && [ "$height" -gt 0 ]

cwebp -quiet -q 80 "$tmp/ship.png" -o "$tmp/ship.webp"
cwebp -quiet -q 76 -resize $((width / 2)) 0 "$tmp/ship.png" -o "$tmp/ship-small.webp"
mv "$tmp/ship.webp" "$tmp/ship-small.webp" imgs/scene/

# The image is trimmed to the drawing, so its shape changes with the ship. Keep the page in step.
sed "/^\.ship {/,/^}/s#aspect-ratio: [0-9]* / [0-9]*#aspect-ratio: $width / $height#" css/home.css > "$tmp/home.css"
cmp -s "$tmp/home.css" css/home.css || cat "$tmp/home.css" > css/home.css

echo "Painted the ship ($size). Reload the page to see it."
