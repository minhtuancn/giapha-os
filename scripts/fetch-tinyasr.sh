#!/bin/sh
# Fetches TinyASR (https://github.com/dkaraush/tinyasr, Apache-2.0): speech recognition that runs in the
# browser, so a voice never leaves the device. Pinned to one commit, and every file is checked against its
# SHA-256: a file that differs stops the build. Without the network the build goes on, and the app offers
# only the browser's own recognition.
# Usage: sh scripts/fetch-tinyasr.sh [public folder]
set -eu
COMMIT=c2e03f26442ab2e4b9e14c3919a85eede2f86d84
VERSION=c2e03f2
OUT="${1:-public}/tinyasr/$VERSION"
BASE="https://raw.githubusercontent.com/dkaraush/tinyasr/$COMMIT"
mkdir -p "$OUT"
while read -r sum path; do
  name=$(basename "$path")
  if [ -f "$OUT/$name" ] && echo "$sum  $OUT/$name" | sha256sum -c - >/dev/null 2>&1; then continue; fi
  if ! curl -fsSL --retry 3 --max-time 600 -o "$OUT/$name.part" "$BASE/$path"; then
    echo "fetch-tinyasr: could not fetch $path; speech on the device will not be offered" >&2
    rm -rf "$OUT"
    exit 0
  fi
  if ! echo "$sum  $OUT/$name.part" | sha256sum -c - >/dev/null 2>&1; then
    echo "fetch-tinyasr: $path is not the file that was checked" >&2
    rm -rf "$OUT"
    exit 1
  fi
  mv "$OUT/$name.part" "$OUT/$name"
done <<'FILES'
feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7 web/tinyasr.wasm
02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d web/tinyasr-relaxed.wasm
4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13 models/silero_vad.onnx.gz
e8b35212b43fd673de7fd86ced813fe44a2b126132a52b1c394d227e04917f4c models/tinypar.tpar.gz
3181dd5e2382c447fb09e204b90dd43f5cf93d44dab32ee20bb2b162cee139bb models/vi.tzf.gz
FILES
curl -fsSL --retry 3 -o "$OUT/LICENSE" "$BASE/LICENSE" || true
echo "fetch-tinyasr: ready in $OUT"
