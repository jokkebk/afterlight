#!/bin/sh
set -eu

case "${1-}" in
  '') target=package:mac ;;
  --install) target=install:mac ;;
  *) printf 'Usage: %s [--install]\n' "$0" >&2; exit 2 ;;
esac
if [ "$#" -gt 1 ]; then
  printf 'Usage: %s [--install]\n' "$0" >&2
  exit 2
fi
if [ "$(uname -s)" != Darwin ]; then
  printf 'Build Afterlight Terminal on macOS. The CRT library and browser apps are available separately.\n' >&2
  exit 1
fi

cd "$(dirname "$0")/apps/terminal"
bun install --frozen-lockfile
exec bun run "$target"
