#!/usr/bin/env bash
# Validate the ARD catalog with the official conformance tool (vendored in
# scripts/vendor/ard-spec). Fails on any specification error, and if the
# strict schema check did not run (jsonschema missing).
set -euo pipefail
cd "$(dirname "$0")/.."
PY=${PYTHON:-python3}
TOOL=scripts/vendor/ard-spec/conformance/bin/conformance-test
for f in website/.well-known/ai-catalog.json website/.well-known/ard.json; do
  out=$("$PY" -I "$TOOL" manifest "$f" 2>&1 | sed 's/\x1b\[[0-9;]*m//g') || { echo "$out"; echo "check:ard: $f FAILS"; exit 1; }
  if ! grep -q "validate against ArdEntry" <<<"$out"; then
    echo "$out"; echo "check:ard: the strict schema check did not run for $f (install jsonschema)"; exit 1
  fi
  echo "check:ard OK — $f"
done
