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
if [[ "$command_name" == docker-setup ]]; then
    printf '%s\n' "VLM Monitor · Linux $(uname -m) · ${VIDEO_DEVICE:-/dev/video0}" \
      "1/5 檢查 Docker Compose、相機、連接埠及公開轉送設定" \
      "2/5 準備本機 SigLIP 2 ONNX（約 785 MB，SHA-256 校驗）" \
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
docker info >/dev/null || { echo '請啟動 Docker Engine 並確認目前帳號可以存取 Docker。' >&2; exit 1; }
case "$command_name" in
    docker-down|down|stop) exec docker compose down;;
    destroy) exec docker compose down --rmi local;;
    docker-logs|logs) exec docker compose logs --tail=100 -f llm-monitor;;
    docker-status|status)
        docker compose ps
        curl -fsS --max-time 3 "$base/healthz"
        docker compose exec -T llm-monitor python scripts/service-status.py
        exit;;
    docker-account) exec docker compose exec -T llm-monitor python scripts/account-setup.py;;
    docker-tailnet) share=private; build=0;;
    restart|down_up) force=true;;
    docker-setup|docker-up|up|rebuild) ;;
    *) echo "Unknown Docker action: $command_name" >&2; exit 2;;
esac
# Ask Compose to apply .env and shell precedence. Only read the required fields.
docker compose config --quiet
mapfile -t config < <(docker compose config --format json | python3 -c '
import json,sys
service=json.load(sys.stdin)["services"]["llm-monitor"]
print(next(dev["source"] for dev in service["devices"] if dev["target"]=="/dev/video0"))
for target in ["/app/data","/app/temp"]:
 print(next(vol["source"] for vol in service["volumes"] if vol["target"]==target))
print(service["environment"]["ANALYSIS_MODE"])')
[[ "${#config[@]}" == 4 ]] || { echo '無法解析 Compose 設定。請更新 Docker Compose plugin。' >&2; exit 1; }
device="${config[0]}"
data_dir="${config[1]}"
runtime="${config[2]}"
mode="${config[3]}"
[[ "$device" =~ ^/dev/video[0-9]+$ && -c "$device" ]] || { echo "找不到 $device。用 v4l2-ctl --list-devices 檢查，再以 VIDEO_DEVICE=/dev/videoN ./run.sh docker-setup 啟動。" >&2; exit 1; }
CAMERA_GID="$(stat -c %g "$device")"
export CAMERA_GID
mkdir -p "$runtime" "$data_dir" temp/models/siglip2
[[ -w "$runtime" && -w "$data_dir" ]] || { echo '請確認目前使用者可寫入資料目錄及執行目錄。' >&2; exit 1; }
running="$(docker compose ps --status running -q llm-monitor)"
if [[ -z "$running" ]]; then
    python3 scripts/check-ports.py
elif [[ "$command_name" == docker-tailnet ]]; then
    # The mounted snapshot also publishes the QR code. Do not recreate the
    # container or prepare models when a phone joins an existing monitor.
    mount="$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/app/temp"}}{{.Source}}{{end}}{{end}}' "$running")"
    if [[ ! "$mount" -ef "$runtime" ]] || ! curl -fsS --max-time 4 "$base/healthz" >/dev/null; then
        echo '無法確認目前監控服務。請先檢查 ./run.sh docker-status。' >&2
        exit 1
    fi
    exec python3 scripts/docker-tailnet.py "$runtime/tailnet.json" --enable --live
fi
if [[ "$mode" == siglip2 ]]; then python3 scripts/fetch-vision.py; fi
# Never expose a raw MediaMTX listener or a privileged socket.
args=()
if [[ "$share" == private ]]; then args+=(--enable); fi
before="$(cat "$runtime/tailnet.json" 2>/dev/null || true)"
python3 scripts/docker-tailnet.py "$runtime/tailnet.json" "${args[@]}"
if [[ "$before" != "$(cat "$runtime/tailnet.json")" ]]; then force=true; fi
if [[ "$build" == 1 ]]; then
    cache_flags=()
    if [[ "$command_name" == rebuild ]]; then cache_flags+=(--no-cache); fi
    docker compose build "${cache_flags[@]}" llm-monitor
fi
flags=()
if $force; then flags+=(--force-recreate); fi
docker compose up -d --no-build "${flags[@]}" --wait --wait-timeout 100 || {
    echo '啟動失敗。請用 ./run.sh docker-logs 檢查相機、連接埠與服務記錄。' >&2
    exit 1
}
docker compose exec -T llm-monitor python scripts/service-status.py --prepare
if [[ "${VLM_AUTOTEST:-}" == 1 ]]; then exit 0; fi
docker compose exec -T llm-monitor python scripts/account-setup.py
echo "主機 $base/ · 用戶端預覽 $base/join"
echo '手機掃碼需私人 HTTPS，請在主機執行 ./run.sh docker-tailnet。'
echo '管理指令 ./run.sh docker-status | docker-logs | docker-down'
if [[ "$command_name" == docker-setup && -t 0 && -t 1 ]]; then
    if read -r -p '開啟選用模型安裝引導？[y/N] ' answer && [[ "$answer" =~ ^[Yy]$ ]]; then
        ./run.sh models
    fi
fi
if [[ "$share" == ngrok ]]; then
    echo '此選項僅代理有登入保護的 WebUI。結束 ngrok 請按 Ctrl+C。私人 WebRTC 請使用 --tailscale。'
    exec ngrok http "$base"
fi
if $follow; then exec docker compose logs -f llm-monitor; fi
