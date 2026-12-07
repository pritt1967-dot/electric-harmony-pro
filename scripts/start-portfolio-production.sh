#!/bin/sh
set -eu
# Run from the production installation root. Keep existing global environment.
exec node --env-file=.env.portfolio.production .output/server/index.mjs