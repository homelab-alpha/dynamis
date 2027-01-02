#!/usr/bin/env bash

# ==============================================================================
#  Indevolt Register Scanner
#
#  Usage:   bash indevolt_register_scanner.sh --host <address:port> [options]
#           bash indevolt_register_scanner.sh --host 192.168.1.100:8080 --end 100
#
#  Options:
#    -H, --host          Target host and port  (required, for example 192.168.1.100:8080)
#    -s, --start         Starting register key (default: 0)
#    -e, --end           Ending register key   (default: 65000)
#    -b, --batch         Keys per request      (default: 50, at most 60)
#    -i, --interval      Scan interval in sec  (default: 5)
#    -t, --timeout       Curl timeout in sec   (default: 3)
#    -o, --output        Output markdown file  (default: register_keys.md)
#    -h, --help          Show this help
#
#  Compatibility:
#    Requires: bash 3.2+ (the version of macOS), curl, jq.
# ==============================================================================

set -Eeuo pipefail

# ── Colors ────────────────────────────────────────────────────────────────────
if [[ -t 1 ]]; then
  RED=$'\033[0;31m'
  GREEN=$'\033[0;32m'
  YELLOW=$'\033[1;33m'
  CYAN=$'\033[0;36m'
  BOLD=$'\033[1m'
  RESET=$'\033[0m'
else
  RED='' GREEN='' YELLOW='' CYAN='' BOLD='' RESET=''
fi

info() { printf '%sℹ  %s%s\n' "$CYAN" "$*" "$RESET"; }
success() { printf '%s✅ %s%s\n' "$GREEN" "$*" "$RESET"; }
warn() { printf '%s⚠  %s%s\n' "$YELLOW" "$*" "$RESET"; }
die() {
  printf '%s❌ %s%s\n' "$RED" "$*" "$RESET" >&2
  exit 1
}

# ── Dependencies Check ────────────────────────────────────────────────────────
command -v curl > /dev/null 2>&1 || die "curl is required but not installed."
command -v jq > /dev/null 2>&1 || die "jq is required but not installed."

# ── Defaults ──────────────────────────────────────────────────────────────────
HOST=""
START=0
END=65000
BATCH=50
MAX_BATCH=60
SCAN_INTERVAL=5
TIMEOUT=3
OUTPUT_FILE="register_keys.md"

usage() {
  grep '^#  ' "$0" | sed 's/^#  //'
  exit 0
}

# ── Argument parsing ──────────────────────────────────────────────────────────
while [[ $# -gt 0 ]]; do
  case "$1" in
    -H | --host)
      [[ $# -ge 2 ]] || die "Missing value for $1"
      HOST="$2"
      shift 2
      ;;
    -s | --start)
      [[ $# -ge 2 ]] || die "Missing value for $1"
      START="$2"
      shift 2
      ;;
    -e | --end)
      [[ $# -ge 2 ]] || die "Missing value for $1"
      END="$2"
      shift 2
      ;;
    -b | --batch)
      [[ $# -ge 2 ]] || die "Missing value for $1"
      BATCH="$2"
      shift 2
      ;;
    -i | --interval)
      [[ $# -ge 2 ]] || die "Missing value for $1"
      SCAN_INTERVAL="$2"
      shift 2
      ;;
    -t | --timeout)
      [[ $# -ge 2 ]] || die "Missing value for $1"
      TIMEOUT="$2"
      shift 2
      ;;
    -o | --output)
      [[ $# -ge 2 ]] || die "Missing value for $1"
      OUTPUT_FILE="$2"
      shift 2
      ;;
    -h | --help) usage ;;
    *) die "Unknown option: $1 (try --help)" ;;
  esac
done

# ── Checks ────────────────────────────────────────────────────────────────────
[[ -n "$HOST" ]] || die "No host given. Use --host, for example --host 192.168.1.100:8080"
for value in "$START" "$END" "$BATCH"; do
  [[ "$value" =~ ^[0-9]+$ ]] || die "Not a whole number: $value"
done
((BATCH >= 1 && BATCH <= MAX_BATCH)) || die "The batch size must be 1 to ${MAX_BATCH}: the API accepts no more keys in one request"

# ── Banner ────────────────────────────────────────────────────────────────────
echo ""
printf '%s════════════════════════════════════════%s\n' "$BOLD" "$RESET"
printf '%s   ⚡ Indevolt Register Scanner%s\n' "$BOLD" "$RESET"
printf '%s════════════════════════════════════════%s\n' "$BOLD" "$RESET"
echo ""

# ── Configuration Preview ─────────────────────────────────────────────────────
printf '%s── Configuration ────────────────────────%s\n' "$BOLD" "$RESET"
printf '  Host         : %s%s%s\n' "$CYAN" "$HOST" "$RESET"
printf '  Range        : %s%s to %s%s\n' "$CYAN" "$START" "$END" "$RESET"
printf '  Batch size   : %s%s%s\n' "$CYAN" "$BATCH" "$RESET"
printf '  Interval     : %s%ss%s\n' "$CYAN" "$SCAN_INTERVAL" "$RESET"
printf '  Timeout      : %s%ss%s\n' "$CYAN" "$TIMEOUT" "$RESET"
printf '  Output file  : %s%s%s\n' "$CYAN" "$OUTPUT_FILE" "$RESET"
printf '%s─────────────────────────────────────────%s\n' "$BOLD" "$RESET"
echo ""

# ── Initialize Temporary File ─────────────────────────────────────────────────
TEMP_FILE=$(mktemp)
trap 'rm -f "$TEMP_FILE"' EXIT

# A full scan takes almost two hours, so Ctrl+C keeps the keys that were read.
stop_early() {
  echo ""
  mv "$TEMP_FILE" "$OUTPUT_FILE"
  warn "Stopped early. The keys that were read are in: ${OUTPUT_FILE}"
  exit 130
}
trap stop_early INT TERM

{
  echo "# Indevolt API Keys and Values"
  echo ""
  echo "| cJSON key | cJSON Value | cJSON Value Type | Unit | Point Description | Enum Definition |"
  echo "| --------: | ----------: | ---------------: | :--: | :---------------- | :-------------- |"
} > "$TEMP_FILE"

info "Scanning keys ${START} to ${END}..."
echo ""

# ── Scan Loop ─────────────────────────────────────────────────────────────────
for ((start = START; start <= END; start += BATCH)); do
  keys=()

  for ((i = start; i < start + BATCH && i <= END; i++)); do
    keys+=("$i")
  done

  # Join the keys with commas
  keylist=$(
    IFS=,
    echo "${keys[*]}"
  )

  info "Reading keys: ${keys[0]} to ${keys[${#keys[@]} - 1]}"

  url="http://${HOST}/rpc/Indevolt.GetData?config={\"t\":[${keylist}]}"

  # Send the request
  response=$(curl -s -g \
    --connect-timeout "$TIMEOUT" \
    --max-time "$TIMEOUT" \
    "$url" || echo "")

  if [[ -n "$response" ]]; then
    if echo "$response" | jq empty > /dev/null 2>&1; then
      # Valid JSON: add the values to the Markdown table
      echo "$response" | jq -r '
        to_entries[] |
        "| \(.key) | \(.value) | \(.value|type) | | | |"
      ' >> "$TEMP_FILE"
    else
      warn "Invalid JSON for keys: $keylist"
    fi
  else
    warn "No response or timeout for keys: $keylist"
  fi

  # Wait when another batch follows
  if ((start + BATCH <= END)); then
    sleep "$SCAN_INTERVAL"
  fi
done

# Move the results to their final place
mv "$TEMP_FILE" "$OUTPUT_FILE"

# ── Done ──────────────────────────────────────────────────────────────────────
echo ""
printf '%s════════════════════════════════════════%s\n' "$BOLD" "$RESET"
success "Scan finished."
printf '%s════════════════════════════════════════%s\n' "$BOLD" "$RESET"
echo ""
info "Results saved in: ${BOLD}${OUTPUT_FILE}${RESET}"
warn "The file has the serial numbers of your battery. Remove them before you share it."
echo ""
