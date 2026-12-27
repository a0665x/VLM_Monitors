#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command_name="${1:-docker-setup}"
shift || true
MONITOR_UID="$(id -u)"
MONITOR_GID="$(id -g)"
export MONITOR_UID MONITOR_GID
export SERVICE_BIND=127.0.0.1:15050
base="http://$SERVICE_BIND"
build=1
follow=false
share=auto
dry_run=false
force=false
for flag in "$@"; do
    case "$flag" in
        --dry-run) dry_run=true;;
        --no-build) build=0;;
        --no-tunnel|--no-ngrok) share=none;;
        --tailscale) share=private;;
        --ngrok) share=ngrok;;
        --follow|-f) follow=true;;
        *) echo "Unknown Docker option: $flag" >&2; exit 2;;
    esac
done
guided=false
if [[ "$command_name" == docker-first ]]; then
    guided=true
    command_name=docker-setup
    echo '首次安裝 · 檢查 Docker → 選擇模型 → 建置與啟動 → 建立管理員'
    if $dry_run; then
        bash scripts/docker-install.sh --dry-run
        echo '預覽可選項目 ./run.sh models --dry-run'
        exit 0
    fi
    [[ -t 0 ]] || { echo '首次安裝需要互動終端。自動化請用 docker-setup。' >&2; exit 2; }
    bash scripts/docker-install.sh --prepare
elif [[ "$command_name" == docker-setup ]]; then
    printf '%s\n' "VLM Monitor · Linux $(uname -m) · ${VIDEO_DEVICE:-/dev/video0}" \
      "1/5 檢查 Docker Compose、相機、連接埠及公開轉送設定" \
      "2/5 依既有設定準備模型，預設 SigLIP 2 ONNX（約 785 MB，SHA-256 校驗）" \
      "3/5 建置串流、模型與 Web 服務。影像預設在本機處理" \
      "4/5 首次設定 $base/setup，管理員選擇 AI 來源" \
      "5/5 手機由私人 HTTPS /join 觀看或分享，使用 WebRTC" \
      "選用模型可用 ./run.sh models 逐步安裝。預覽用 ./run.sh models --dry-run"
fi
if $dry_run; then exit 0; fi
for tool in docker python3 curl; do
    command -v "$tool" >/dev/null || { echo "缺少 $tool，請先執行 ./run.sh docker-install" >&2; exit 1; }
done
docker compose version >/dev/null || { echo '請先執行 ./run.sh docker-install 安裝 Docker Compose plugin。' >&2; exit 1; }
source scripts/docker-access.sh
require_docker_access
case "$command_name" in
    docker-down|down|stop) exec "${docker_cli[@]}" compose down;;
    destroy) exec "${docker_cli[@]}" compose down --rmi local;;
    docker-logs|logs) exec "${docker_cli[@]}" compose logs --tail=100 -f llm-monitor;;
    docker-status|status)
        "${docker_cli[@]}" compose ps
        curl -fsS --max-time 3 "$base/healthz"
        "${docker_cli[@]}" compose exec -T llm-monitor python scripts/service-status.py
        exit;;
    docker-account) exec "${docker_cli[@]}" compose exec -T llm-monitor python scripts/account-setup.py;;
    docker-tailnet) share=private; build=0;;
    restart|down_up) force=true;;
    docker-setup|docker-up|up|rebuild) ;;
    *) echo "Unknown Docker action: $command_name" >&2; exit 2;;
esac
# Ask Compose to apply .env and shell precedence. Only read the required fields.
"${docker_cli[@]}" compose config --quiet
mapfile -t config < <("${docker_cli[@]}" compose config --format json | python3 -c '
import json,sys
service=json.load(sys.stdin)["services"]["llm-monitor"]
print(next(dev["source"] for dev in service["devices"] if dev["target"]=="/dev/video0"))
for target in ["/app/data","/app/temp"]:
 print(next(vol["source"] for vol in service["volumes"] if vol["target"]==target))
print(service["environment"]["ANALYSIS_MODE"])
print(service["environment"]["DECISION_PORT"])')
[[ "${#config[@]}" == 5 ]] || { echo '無法解析 Compose 設定。請更新 Docker Compose plugin。' >&2; exit 1; }
device="${config[0]}"
data_dir="${config[1]}"
runtime="${config[2]}"
mode="${config[3]}"
[[ "$device" =~ ^/dev/video[0-9]+$ && -c "$device" ]] || { echo "找不到 $device。用 v4l2-ctl --list-devices 檢查，再以 VIDEO_DEVICE=/dev/videoN ./run.sh docker-setup 啟動。" >&2; exit 1; }
CAMERA_GID="$(stat -c %g "$device")"
export CAMERA_GID
mkdir -p "$runtime" "$data_dir" temp/models/siglip2
[[ -w "$runtime" && -w "$data_dir" ]] || { echo '請確認目前使用者可寫入資料目錄及執行目錄。' >&2; exit 1; }
running="$("${docker_cli[@]}" compose ps --status running -q llm-monitor)"
if [[ -z "$running" ]]; then
    python3 scripts/check-ports.py
elif [[ "$command_name" == docker-tailnet ]]; then
    # The mounted snapshot also publishes the QR code. Do not recreate the
    # container or prepare models when a phone joins an existing monitor.
    mount="$("${docker_cli[@]}" inspect --format '{{range .Mounts}}{{if eq .Destination "/app/temp"}}{{.Source}}{{end}}{{end}}' "$running")"
    if [[ ! "$mount" -ef "$runtime" ]] || ! curl -fsS --max-time 4 "$base/healthz" >/dev/null; then
        echo '無法確認目前監控服務。請先檢查 ./run.sh docker-status。' >&2
        exit 1
    fi
    exec python3 scripts/docker-tailnet.py "$runtime/tailnet.json" --enable --live
fi
if $guided; then
    if [[ -n "$running" ]]; then
        echo "監控已在執行。請開啟 $base/，加裝模型請用 ./run.sh models。"
        exit 0
    fi
    if [[ ! -e "$runtime/decision-settings.json" && ! -e "$runtime/engine-settings.json" && "$mode" == siglip2 ]]; then
        DECISION_PORT="${config[4]}" python3 scripts/model_setup.py --onboard "$runtime"
    else
        echo '保留現有模型設定。加裝模型請用 ./run.sh models。'
    fi
fi
if [[ "$mode" == siglip2 ]]; then
    selected="$(python3 - "$runtime" <<'PYMODE'
import json, sys
from pathlib import Path
try:
    print(json.loads((Path(sys.argv[1])/'decision-settings.json').read_text()).get('mode', 'siglip2'))
except (ValueError, OSError, AttributeError):
    print('siglip2')
PYMODE
)"
    if [[ "$selected" == siglip2 ]]; then python3 scripts/fetch-vision.py; fi
fi
# Never expose a raw MediaMTX listener or a privileged socket.
args=()
if [[ "$share" == private ]]; then args+=(--enable); fi
before="$(cat "$runtime/tailnet.json" 2>/dev/null || true)"
python3 scripts/docker-tailnet.py "$runtime/tailnet.json" "${args[@]}"
if [[ "$before" != "$(cat "$runtime/tailnet.json")" ]]; then force=true; fi
if [[ "$build" == 1 ]]; then
    cache_flags=()
    if [[ "$command_name" == rebuild ]]; then cache_flags+=(--no-cache); fi
    "${docker_cli[@]}" compose build "${cache_flags[@]}" llm-monitor
fi
flags=()
if $force; then flags+=(--force-recreate); fi
"${docker_cli[@]}" compose up -d --no-build "${flags[@]}" --wait --wait-timeout 100 || {
    echo '啟動失敗。請用 ./run.sh docker-logs 檢查相機、連接埠與服務記錄。' >&2
    exit 1
}
"${docker_cli[@]}" compose exec -T llm-monitor python scripts/service-status.py --prepare
if [[ "${VLM_AUTOTEST:-}" == 1 ]]; then exit 0; fi
"${docker_cli[@]}" compose exec -T llm-monitor python scripts/account-setup.py
echo "主機 $base/ · 用戶端預覽 $base/join"
echo '手機掃碼需私人 HTTPS，請在主機執行 ./run.sh docker-tailnet。'
echo '管理指令 ./run.sh docker-status | docker-logs | docker-down'
if $guided; then
    echo "開啟 $base/setup，建立管理員後，在監控頁打開「AI 智能監控」。"
elif [[ "$command_name" == docker-setup && -t 0 && -t 1 ]]; then
    if read -r -p '開啟選用模型安裝引導？[y/N] ' answer && [[ "$answer" =~ ^[Yy]$ ]]; then
        ./run.sh models
    fi
fi
if [[ "$share" == ngrok ]]; then
    echo '此選項僅代理有登入保護的 WebUI。結束 ngrok 請按 Ctrl+C。私人 WebRTC 請使用 --tailscale。'
    exec ngrok http "$base"
fi
if $follow; then exec "${docker_cli[@]}" compose logs -f llm-monitor; fi
