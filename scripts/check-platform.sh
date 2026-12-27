#!/usr/bin/env bash
# Isolated fixture provisioning. The browser runner only gets a URL and test login.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
if [[ "${1:-}" == --dry-run ]]; then
    echo 'Docker setup → USB WebRTC → analysis → synthetic WHIP → synthetic recording → sign out → cleanup'
    exit 0
fi
command -v node >/dev/null && node -e "if (+process.versions.node.split('.')[0]<20) process.exit(1);require('playwright');require.resolve('axe-core/axe.min.js')" >/dev/null 2>&1 || {
    echo '請安裝 Node.js 20+ 並執行 npm ci。' >&2; exit 1;
}
if [[ -z "${VLM_CHECK_CHROMIUM:-}" ]]; then
    for browser in chromium chromium-browser google-chrome; do
        if command -v "$browser" >/dev/null; then
            VLM_CHECK_CHROMIUM="$(command -v "$browser")"
            export VLM_CHECK_CHROMIUM
            break
        fi
    done
fi
[[ -x "${VLM_CHECK_CHROMIUM:-}" ]] || { echo '請設定 VLM_CHECK_CHROMIUM 為支援 H.264 的 Chrome 或 Chromium 路徑。' >&2; exit 1; }
export SERVICE_BIND=127.0.0.1:15050
if python3 scripts/docker-tailnet.py --check >/dev/null; then
    echo '此位址已提供私人分享，請在沒有既有轉送的獨立主機上驗證。' >&2; exit 1
fi
mkdir -p temp/verification
test_root="$(mktemp -d "$PWD/temp/acceptance.XXXXXXXX")"
export COMPOSE_PROJECT_NAME="vlm-check-${BASHPID}"
export COMPOSE_FILE="$PWD/docker-compose.yml:$PWD/config/compose.acceptance.yml"
export MONITOR_DATA_DIR="$test_root/data" MONITOR_RUNTIME_DIR="$test_root/run"
export VLM_CHECK_URL="http://$SERVICE_BIND" VLM_CHECK_TEST_SERVER=1
export VLM_CHECK_EMAIL=acceptance@example.invalid
VLM_CHECK_PASSWORD="$(python3 -c 'import secrets;print(secrets.token_urlsafe(32))')"
export VLM_CHECK_PASSWORD
export VLM_CHECK_OUTPUT="$PWD/temp/verification"
unset TYPESAFE_API_KEY GOOGLE_CLIENT_SECRET
cleanup() {
    if docker compose down --timeout 12; then
        # Remove only this invocation's ephemeral test accounts and synthetic recording.
        if [[ "$test_root" == "$PWD"/temp/acceptance.???????? && ! -L "$test_root" ]]; then
            rm -rf -- "$test_root"
        fi
    fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM
# Do not print a setup code, including in CI logs.
VLM_AUTOTEST=1 bash scripts/docker-service.sh docker-setup --no-tunnel
VLM_CHECK_SETUP="$(cat "$MONITOR_DATA_DIR/private/setup-token")"
export VLM_CHECK_SETUP
node scripts/validate-platform.cjs
echo "Report: $VLM_CHECK_OUTPUT/acceptance.json"
