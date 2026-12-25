#!/usr/bin/env bash
# Start an Aikido DAST scan of one domain, wait for it to finish, and fail
# if open issues at the given severities remain on that domain.
# Env: AIKIDO_CLIENT_ID, AIKIDO_CLIENT_SECRET (secrets), AIKIDO_DOMAIN_ID,
#      AIKIDO_URL (default EU app), SEVERITIES (default critical,high),
#      TIMEOUT_SECONDS (default 3000), GITHUB_STEP_SUMMARY (optional).
set -euo pipefail

: "${AIKIDO_CLIENT_ID:?}" "${AIKIDO_CLIENT_SECRET:?}" "${AIKIDO_DOMAIN_ID:?}"
AIKIDO_URL="${AIKIDO_URL:-https://app.aikido.dev}"
API="$AIKIDO_URL/api/public/v1"
SEVERITIES="${SEVERITIES:-critical,high}"
TIMEOUT_SECONDS="${TIMEOUT_SECONDS:-3000}"
SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"

token=""; token_at=0
get_token() {
  local now; now=$(date +%s)
  if [[ -z "$token" ]] || [[ $((now - token_at)) -gt 3000 ]]; then
    token=$(curl -sSf -X POST "$AIKIDO_URL/api/oauth/token" \
      -u "$AIKIDO_CLIENT_ID:$AIKIDO_CLIENT_SECRET" \
      -H 'Content-Type: application/json' \
      -d '{"grant_type":"client_credentials"}' | jq -r '.access_token')
    [[ -n "$token" ]] && [[ "$token" != null ]] || { echo "::error::Aikido token request failed"; exit 2; }
    token_at=$now
  fi
}
api() { get_token; curl -sSf -H "Authorization: Bearer $token" -H 'Accept: application/json' "$@"; }

last_scanned() {
  local page=0 out
  while :; do
    out=$(api "$API/domains?page=$page&per_page=100")
    [[ "$(jq 'length' <<<"$out")" -gt 0 ]] || { echo 0; return; }
    local v; v=$(jq -r --argjson id "$AIKIDO_DOMAIN_ID" '.[] | select(.id == $id) | (.last_scanned_at // 0)' <<<"$out")
    [[ -n "$v" ]] && { echo "$v"; return; }
    page=$((page + 1))
  done
}

get_token # cache the token in this shell; $(api ...) subshells reuse it
start=$(date +%s)
echo "Starting Aikido scan of domain $AIKIDO_DOMAIN_ID"
# Not api(): read the status ourselves so a plan limit doesn't kill the run.
resp=$(mktemp)
code=$(curl -sS -o "$resp" -w '%{http_code}' -X POST "$API/domains/scan" \
  -H "Authorization: Bearer $token" -H 'Accept: application/json' -H 'Content-Type: application/json' \
  -d "{\"domain_id\": $AIKIDO_DOMAIN_ID}")
on_demand=1
case "$code" in
  2??) ;;
  402)
    # Aikido answers 402 Payment Required when the plan has no on-demand scans
    # (Free plan: weekly automatic scans only). Keep gating on the open issues
    # from Aikido's own latest scan instead of failing the whole check.
    echo "::warning::Aikido refused an on-demand scan (402, plan limit): $(head -c 300 "$resp"). Checking issues from the last automatic scan."
    echo "### Aikido DAST: on-demand scan not available on this plan (HTTP 402); checked issues from the last automatic scan" >>"$SUMMARY"
    on_demand=0 ;;
  *) echo "::error::Aikido scan request failed: HTTP $code $(head -c 300 "$resp")"; exit 2 ;;
esac
rm -f "$resp"

while (( on_demand )); do
  get_token
  ts=$(last_scanned)
  if [[ "${ts%.*}" =~ ^[0-9]+$ ]] && (( ${ts%.*} >= start )); then echo "Scan finished at $ts"; break; fi
  if [[ $(( $(date +%s) - start )) -ge "$TIMEOUT_SECONDS" ]]; then
    echo "::error::Aikido scan did not finish within ${TIMEOUT_SECONDS}s"
    echo "### Aikido DAST: timed out after ${TIMEOUT_SECONDS}s" >>"$SUMMARY"; exit 2
  fi
  sleep 30
done

get_token
resp=$(mktemp)
code=$(curl -sS -o "$resp" -w '%{http_code}' -H "Authorization: Bearer $token" -H 'Accept: application/json' \
  "$API/issues/export?format=json&per_page=5000&filter_status=open&filter_domain_id=$AIKIDO_DOMAIN_ID&filter_severities=$SEVERITIES")
if [[ "$code" == 402 ]]; then
  # The Free plan also refuses the issues API, so CI cannot read results.
  # Aikido still scans weekly and shows findings in its dashboard and alerts.
  echo "::warning::Aikido issues API refused on this plan (402): $(head -c 300 "$resp"). No CI gate; review findings in the Aikido dashboard."
  echo "### Aikido DAST: skipped, the Aikido plan does not allow API scans or issue export (HTTP 402). Aikido's weekly automatic scan still runs; see its dashboard." >>"$SUMMARY"
  rm -f "$resp"; exit 0
fi
[[ "$code" == 2?? ]] || { echo "::error::Aikido issues request failed: HTTP $code $(head -c 300 "$resp")"; exit 2; }
issues=$(cat "$resp"); rm -f "$resp"
count=$(jq 'length' <<<"$issues")
{
  echo "### Aikido DAST ($SEVERITIES)"
  if [[ "$count" -eq 0 ]]; then
    echo "No open issues at these severities."
  else
    echo "| Severity | Rule | Domain |"; echo "| --- | --- | --- |"
    jq -r '.[] | "| \(.severity) | \(.rule) | \(.domain_name) |"' <<<"$issues"
  fi
} | tee -a "$SUMMARY"
[[ "$count" -eq 0 ]] || { echo "::error::Aikido found $count open $SEVERITIES issue(s)"; exit 1; }
