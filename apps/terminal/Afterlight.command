#!/bin/zsh
set -eu
cd -- "${0:A:h}"
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$HOME/.local/share/mise/shims:/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ ! -x node_modules/.bin/electron ]]; then
  print "Install Afterlight dependencies in $PWD with bun install --frozen-lockfile."
  exit 1
fi
exec bun run start "$@"
