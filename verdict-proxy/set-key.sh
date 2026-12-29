#!/usr/bin/env bash
# Sets MINDCASE_API_KEY on the Netlify site without ever printing it.
# Usage: ./set-key.sh [site-name-or-id]
set -euo pipefail
cd "$(dirname "$0")"

SITE="${1:-jejak-verdict}"
read -rs -p "MINDCASE_API_KEY: " KEY
echo
if [[ -z "${KEY}" ]]; then
  echo "empty key — aborted" >&2
  exit 1
fi

netlify env:set MINDCASE_API_KEY "${KEY}" --secret --context production --site "${SITE}"
unset KEY

# Redeploy prod with the already-built files so the key is picked up.
netlify deploy --prod --no-build --dir="$PWD/public" --functions="$PWD/functions" --site "${SITE}"
echo "key set and production redeployed (value never printed)"
