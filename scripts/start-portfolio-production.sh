#!/bin/sh
set -eu

# Resolve the installation root from this script, not from ISPmanager's current directory.
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
APP_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
cd "$APP_ROOT"

# Keep the existing process environment: ISPmanager variables take precedence over the file.
exec node --env-file="$APP_ROOT/.env.portfolio.production" "$APP_ROOT/.output/server/index.mjs"
