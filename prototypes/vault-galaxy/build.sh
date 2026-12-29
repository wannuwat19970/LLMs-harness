#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"
ESBUILD="$ROOT/node_modules/.bin/esbuild"

if [ ! -x "$ESBUILD" ]; then
  echo "Error: esbuild not found at $ESBUILD" >&2
  exit 1
fi

mkdir -p "$DIR/dist"
"$ESBUILD" "$DIR/src/main.js" \
  --bundle \
  --format=iife \
  --platform=browser \
  --target=es2020 \
  --minify \
  --outfile="$DIR/dist/galaxy.bundle.js"

echo "Built $DIR/dist/galaxy.bundle.js"
