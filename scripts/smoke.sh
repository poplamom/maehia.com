#!/usr/bin/env bash
# Smoke test against a running Worker (default: wrangler dev on :8787).
# Usage: scripts/smoke.sh [base-url]
set -euo pipefail
BASE="${1:-http://localhost:8787}"
fail=0

check() { # path expected-status [header-regex...]
  local path="$1" want="$2"; shift 2
  local out; out="$(curl -s --suppress-connect-headers --max-time 20 -o /dev/null -D - -H "Accept-Language: en" "$BASE$path" | tr -d "\r")"
  local got; got="$(printf '%s' "$out" | head -1 | awk '{print $2}')"
  if [[ "$got" != "$want" ]]; then echo "FAIL $path: status $got, want $want"; fail=1; return; fi
  for h in "$@"; do
    if ! printf '%s' "$out" | grep -qiE "^$h"; then echo "FAIL $path: missing header /$h/"; fail=1; fi
  done
  echo "ok   $path $got"
}

SEC=("x-content-type-options: nosniff" "referrer-policy: strict-origin-when-cross-origin"
     "strict-transport-security: max-age=31536000" "content-security-policy: default-src 'self'"
     "x-frame-options: DENY" "permissions-policy: " "cross-origin-opener-policy: same-origin")

check /            200 "${SEC[@]}"   # Thai homepage for everyone, no language redirect
check "/?lang=th"  301 "location: .*/$" "${SEC[@]}"
check /en/         200 "${SEC[@]}"
check /map/        200 "${SEC[@]}"
check /th/map/     301 "location: .*/map/" "${SEC[@]}"
check /zh/         200 "${SEC[@]}"
check /ja/         200 "${SEC[@]}"
check /ru/         200 "${SEC[@]}"
check /en          307 "location: /en/"
check /sitemap.xml 200
check /robots.txt  200
check /assets/site.css 200 "${SEC[@]}" "cache-control: public, max-age=86400$"
check /assets/fonts/fonts.css 200 "${SEC[@]}"
check /en/map/     200 "${SEC[@]}" "cache-control: public, max-age=600$"
check /no-such-page/ 404

exit $fail
