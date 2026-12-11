#!/usr/bin/env bash
# One-page security status for the job summary: Aikido open issues,
# SonarQube Cloud quality gate and measures, latest workflow results on main.
# Env: AIKIDO_CLIENT_ID/SECRET, SONAR_TOKEN, GH_TOKEN, GITHUB_REPOSITORY,
#      AIKIDO_URL (default EU), GITHUB_STEP_SUMMARY.
set -uo pipefail
AIKIDO_URL="${AIKIDO_URL:-https://app.aikido.dev}"
REPO="${GITHUB_REPOSITORY:-poplamom/maehia.com}"
SONAR_KEY="poplamom_maehia.com"
out() { echo "$*" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"; }

out "## Security status, $(date -u +'%Y-%m-%d %H:%M UTC')"
out ""

out "### Aikido (SAST/SCA/secrets on the repo, DAST on domains)"
if [[ -n "${AIKIDO_CLIENT_ID:-}" && -n "${AIKIDO_CLIENT_SECRET:-}" ]]; then
  token=$(curl -sSf -X POST "$AIKIDO_URL/api/oauth/token" -u "$AIKIDO_CLIENT_ID:$AIKIDO_CLIENT_SECRET" \
    -H 'Content-Type: application/json' -d '{"grant_type":"client_credentials"}' | jq -r '.access_token // empty')
  issues=$(curl -sSf -H "Authorization: Bearer $token" \
    "$AIKIDO_URL/api/public/v1/issues/export?format=json&per_page=5000&filter_status=open" || echo '[]')
  out "| Severity | Open |"
  out "| --- | --- |"
  for s in critical high medium low; do
    out "| $s | $(jq --arg s "$s" '[.[] | select(.severity == $s)] | length' <<<"$issues") |"
  done
  if [[ "$(jq 'length' <<<"$issues")" -gt 0 ]]; then
    out ""
    out "| Severity | Rule | Where |"
    out "| --- | --- | --- |"
    jq -r '.[] | "| \(.severity) | \(.rule) | \(.domain_name // .code_repo_name // "-") |"' <<<"$issues" | head -30 | while IFS= read -r l; do out "$l"; done
  fi
else
  out "Skipped: Aikido secrets not set."
fi
out ""

out "### SonarQube Cloud (SAST)"
if [[ -n "${SONAR_TOKEN:-}" ]]; then
  gate=$(curl -sSf -H "Authorization: Bearer $SONAR_TOKEN" "https://sonarcloud.io/api/qualitygates/project_status?projectKey=$SONAR_KEY" | jq -r '.projectStatus.status // "unknown"')
  m=$(curl -sSf -H "Authorization: Bearer $SONAR_TOKEN" "https://sonarcloud.io/api/measures/component?component=$SONAR_KEY&metricKeys=vulnerabilities,security_hotspots,bugs,code_smells,coverage,duplicated_lines_density")
  out "Quality gate on main: **$gate**"
  out ""
  out "| Measure | Value |"
  out "| --- | --- |"
  jq -r '.component.measures[] | "| \(.metric) | \(.value) |"' <<<"$m" | while IFS= read -r l; do out "$l"; done
else
  out "Skipped: SONAR_TOKEN not set."
fi
out ""

out "### Latest run on main per workflow"
out "| Workflow | Result | When |"
out "| --- | --- | --- |"
for wf in ci.yml sonarqube.yml dast.yml supply-chain.yml; do
  gh api "repos/$REPO/actions/workflows/$wf/runs?branch=main&per_page=1" \
    --jq '.workflow_runs[0] | "| [\(.name)](\(.html_url)) | \(.conclusion // .status) | \(.updated_at) |"' 2>/dev/null \
    | while IFS= read -r l; do out "$l"; done
done
out ""
out "Dependabot alerts: https://github.com/$REPO/security/dependabot (not readable with the workflow token)."
