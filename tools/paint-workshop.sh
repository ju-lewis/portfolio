#!/bin/sh
# Paints the workshop and puts it on the page: workshop.webp and workshop-small.webp (for phones) in imgs/scene.
#
#   tools/paint-workshop.sh        (needs node, ffmpeg and cwebp)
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

size=$(node tools/paint-workshop.js "$tmp" | awk '$1 == "workshop" { print $2 }') # e.g. 2100x1100
width=${size%x*} height=${size#*x}
[ "$width" -gt 0 ] && [ "$height" -gt 0 ]

cwebp -quiet -q 80 "$tmp/workshop.png" -o "$tmp/workshop.webp"
cwebp -quiet -q 76 -resize $((width / 2)) 0 "$tmp/workshop.png" -o "$tmp/workshop-small.webp"
mv "$tmp/workshop.webp" "$tmp/workshop-small.webp" imgs/scene/

# The image is trimmed to the drawing, so its shape changes with the workshop. Keep the page in step.
sed "/^\.workshop {/,/^}/s#aspect-ratio: [0-9]* / [0-9]*#aspect-ratio: $width / $height#" css/home.css > "$tmp/home.css"
cmp -s "$tmp/home.css" css/home.css || cat "$tmp/home.css" > css/home.css

echo "Painted the workshop ($size). Reload the page to see it."
