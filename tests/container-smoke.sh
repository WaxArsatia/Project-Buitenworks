#!/usr/bin/env bash
set -euo pipefail

bind_address="${BUITENWORKS_BIND_ADDRESS:-127.0.0.1}"
port="${BUITENWORKS_PORT:-8080}"
base_url="http://${bind_address}:${port}"
compose_project="${COMPOSE_PROJECT_NAME:-buitenworks_plan004}"

fail() {
  printf 'container smoke failed: %s\n' "$*" >&2
  exit 1
}

status() {
  curl --silent --show-error --output /dev/null --write-out '%{http_code}' "$base_url$1"
}

header_value() {
  curl --fail --silent --show-error --dump-header - --output /dev/null "$base_url$1" |
    tr -d '\r' |
    awk -F ': ' -v name="$2" 'tolower($1) == tolower(name) { print $2; exit }'
}

assert_status() {
  local path="$1"
  local expected="$2"
  local actual
  actual="$(status "$path")"
  [[ "$actual" == "$expected" ]] || fail "$path returned $actual, expected $expected"
}

assert_mime() {
  local path="$1"
  local expected="$2"
  local actual
  actual="$(header_value "$path" 'Content-Type')"
  [[ "$actual" == "$expected"* ]] || fail "$path MIME is ${actual:-missing}, expected $expected"
}

assert_header() {
  local name="$1"
  local expected="$2"
  local actual
  actual="$(header_value / "$name")"
  [[ "$actual" == "$expected" ]] || fail "$name is ${actual:-missing}, expected $expected"
}

wait_for_health() {
  local health
  local attempt

  for attempt in $(seq 1 60); do
    health="$(curl --fail --silent --show-error "$base_url/healthz" 2>/dev/null || true)"
    [[ "$health" == 'healthy' ]] && return 0
    sleep 0.5
  done

  fail 'health endpoint did not become healthy within 30 seconds'
}

wait_for_health

for page in /index.html /catalog.html /community.html /archives.html /about.html /login.html /account.html; do
  assert_status "$page" 200
done
assert_status /styles.css 200
assert_status /scripts.js 200
assert_status /assets/buitenworks-logo.jpg 200
assert_status /assets/prod1.png 200
assert_status /not-found 404

assert_mime /index.html 'text/html'
assert_mime /styles.css 'text/css'
assert_mime /scripts.js 'application/javascript'
assert_mime /assets/buitenworks-logo.jpg 'image/jpeg'
assert_mime /assets/prod1.png 'image/png'

assert_header 'X-Content-Type-Options' 'nosniff'
assert_header 'X-Frame-Options' 'DENY'
assert_header 'Referrer-Policy' 'strict-origin-when-cross-origin'
assert_header 'Permissions-Policy' 'camera=(), geolocation=(), microphone=(), payment=()'
csp="$(header_value / 'Content-Security-Policy')"
[[ "$csp" == *"default-src 'self'"* && "$csp" == *"object-src 'none'"* && "$csp" == *"base-uri 'self'"* && "$csp" == *"frame-ancestors 'none'"* ]] || fail 'Content-Security-Policy is missing required directives'
[[ "$csp" != *'unsafe-inline'* && "$csp" != *'unsafe-eval'* ]] || fail 'Content-Security-Policy permits unsafe script or style execution'
[[ "$csp" != *'navigate-to'* ]] || fail 'Content-Security-Policy contains unsupported navigate-to'

container_id="$(docker compose -p "$compose_project" ps -q web)"
[[ -n "$container_id" ]] || fail "web container not found for compose project $compose_project"
container_user="$(docker inspect --format '{{.Config.User}}' "$container_id")"
[[ -n "$container_user" && "$container_user" != '0' && "$container_user" != 'root' ]] || fail "container user is ${container_user:-missing}"
[[ "$(docker inspect --format '{{.HostConfig.ReadonlyRootfs}}' "$container_id")" == true ]] || fail 'container root filesystem is writable'
docker inspect --format '{{json .HostConfig.CapDrop}}' "$container_id" | grep -Fq 'ALL' || fail 'container does not drop all capabilities'
docker inspect --format '{{json .HostConfig.SecurityOpt}}' "$container_id" | grep -Fq 'no-new-privileges:true' || fail 'container does not set no-new-privileges'

printf 'container smoke passed: health, 7 HTML pages, static assets, 404, MIME, headers, and isolation\n'
