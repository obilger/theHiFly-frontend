#!/usr/bin/env bash
set -euo pipefail

if [[ "$(yarn --version)" != "1.22.22" ]]; then
  echo "Yarn 1.22.22 is required." >&2
  exit 1
fi
yarn install --frozen-lockfile --non-interactive
