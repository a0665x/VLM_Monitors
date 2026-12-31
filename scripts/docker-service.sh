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
    echo 'First setup · Check Docker → Choose a model → Build and start → Create an administrator'
    if $dry_run; then
        bash scripts/docker-install.sh --dry-run
        echo 'Preview the options with ./run.sh models --dry-run'
        exit 0
    fi
    [[ -t 0 ]] || { echo 'First setup requires an interactive terminal. Use docker-setup for automation.' >&2; exit 2; }
    bash scripts/docker-install.sh --prepare
elif [[ "$command_name" == docker-setup ]]; then
    printf '%s\n' "VLM Monitor · Linux $(uname -m) · ${VIDEO_DEVICE:-/dev/video0}" \
      "1/5 Check Docker Compose, camera, ports and public forwarding" \
      "2/5 Prepare the configured model. Default SigLIP 2 is about 785 MB, verified with SHA-256." \
      "3/5 Build streaming, inference and web services. Images stay local by default." \
      "4/5 Open $base/setup to create an administrator and select the AI source" \
      "5/5 Use /join over private HTTPS to watch or share a camera with WebRTC" \
      "Run ./run.sh models to install optional models or add --dry-run to preview."
fi
if $dry_run; then
    if [[ "$command_name" == up || "$command_name" == docker-up ]]; then
        echo "Check Docker, optional camera ${VIDEO_DEVICE:-/dev/video0} and ports. HLS uses 18888 if 8888 is busy."
        echo "Start VLM Monitor at $base/ and open $base/setup on first use."
    fi
    exit 0
fi
for tool in docker python3 curl; do
    command -v "$tool" >/dev/null || { echo "Missing $tool. Run ./run.sh docker-install first." >&2; exit 1; }
done
docker compose version >/dev/null || { echo 'Run ./run.sh docker-install to install the Docker Compose plugin.' >&2; exit 1; }
source scripts/docker-access.sh
require_docker_access
# Compose exec bypasses the image entrypoint.
monitor_exec=("${docker_cli[@]}" compose exec -T llm-monitor /usr/bin/setpriv --no-new-privs -- python)
case "$command_name" in
    docker-down|down|stop) exec "${docker_cli[@]}" compose down;;
    destroy) exec "${docker_cli[@]}" compose down --rmi local;;
    docker-logs|logs) exec "${docker_cli[@]}" compose logs --tail=100 -f llm-monitor;;
    docker-status|status)
        "${docker_cli[@]}" compose ps
        curl -fsS --max-time 3 "$base/healthz"
        "${monitor_exec[@]}" scripts/service-status.py
        exit;;
    docker-account) exec "${monitor_exec[@]}" scripts/account-setup.py;;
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
print(service["environment"]["VIDEO_DEVICE"])
for target in ["/app/data","/app/temp"]:
 print(next(vol["source"] for vol in service["volumes"] if vol["target"]==target))
print(service["environment"]["ANALYSIS_MODE"])
print(service["environment"]["DECISION_PORT"])
print(service["image"])')
[[ "${#config[@]}" == 6 ]] || { echo 'Cannot read the Compose configuration. Update the Docker Compose plugin.' >&2; exit 1; }
device="${config[0]}"
data_dir="${config[1]}"
runtime="${config[2]}"
mode="${config[3]}"
[[ "$device" =~ ^/dev/video[0-9]+$ ]] || { echo "Invalid VIDEO_DEVICE. Expected /dev/videoN." >&2; exit 1; }
if [[ -c "$device" ]]; then
    CAMERA_GID="$(stat -c %g "$device")"
else
    echo "Camera $device is absent. Starting with any available cameras. USB discovery and phone sharing stay active." >&2
    CAMERA_GID="$(getent group video | cut -d: -f3 || true)"
    CAMERA_GID="${CAMERA_GID:-44}"
fi
export CAMERA_GID
mkdir -p "$runtime" "$data_dir" temp/models/siglip2
[[ -w "$runtime" && -w "$data_dir" ]] || { echo 'Check write access to the data and runtime directories.' >&2; exit 1; }
running="$("${docker_cli[@]}" compose ps --status running -q llm-monitor)"
if [[ -z "$running" ]]; then
    MONITOR_HLS_PORT="$(python3 scripts/check-ports.py)"
else
    # A live relay owns its port. Reuse it on repeated up, restart and live sharing.
    MONITOR_HLS_PORT="$("${docker_cli[@]}" inspect --format '{{range .Config.Env}}{{if eq (index (split . "=") 0) "MONITOR_HLS_PORT"}}{{index (split . "=") 1}}{{end}}{{end}}' "$running")"
    MONITOR_HLS_PORT="${MONITOR_HLS_PORT:-8888}" # Containers built before port selection.
fi
export MONITOR_HLS_PORT
if [[ -n "$running" && "$command_name" == docker-tailnet ]]; then
    # The mounted snapshot also publishes the QR code. Do not recreate the
    # container or prepare models when a phone joins an existing monitor.
    mount="$("${docker_cli[@]}" inspect --format '{{range .Mounts}}{{if eq .Destination "/app/temp"}}{{.Source}}{{end}}{{end}}' "$running")"
    if [[ ! "$mount" -ef "$runtime" ]] || ! curl -fsS --max-time 4 "$base/healthz" >/dev/null; then
        echo 'Cannot reach the running monitor. Check ./run.sh docker-status first.' >&2
        exit 1
    fi
    exec python3 scripts/docker-tailnet.py "$runtime/tailnet.json" --enable --live
fi
if $guided; then
    if [[ -n "$running" ]]; then
        echo "Monitor is already running. Open $base/ or run ./run.sh models to add models."
        exit 0
    fi
    if [[ ! -e "$runtime/decision-settings.json" && ! -e "$runtime/engine-settings.json" && "$mode" == siglip2 ]]; then
        DECISION_PORT="${config[4]}" python3 scripts/model_setup.py --onboard "$runtime"
    else
        echo 'Keeping existing model settings. Run ./run.sh models to add models.'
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
configure_monitor_privileges "${config[5]}"
flags=()
if $force; then flags+=(--force-recreate); fi
"${docker_cli[@]}" compose up -d --no-build "${flags[@]}" --wait --wait-timeout 100 || {
    echo 'Startup failed. Run ./run.sh docker-logs to check the camera, ports and service logs.' >&2
    exit 1
}
"${monitor_exec[@]}" scripts/service-status.py --prepare
if [[ "${VLM_AUTOTEST:-}" != 1 || "${VLM_ENABLE_INSTALLER:-}" == 1 ]]; then
    python3 scripts/decision_installer.py --enable "$runtime" --port "${config[4]}" ||
        echo 'Local model installer unavailable. Check systemctl --user or use ./run.sh models.' >&2
fi
if [[ "${VLM_AUTOTEST:-}" == 1 ]]; then exit 0; fi
"${monitor_exec[@]}" scripts/account-setup.py
echo "Host $base/ · Camera client $base/join"
echo 'Phone QR codes require private HTTPS. Run ./run.sh docker-tailnet on the host.'
echo 'Manage the service with ./run.sh docker-status, docker-logs or docker-down.'
if $guided; then
    echo "Open $base/setup to create an administrator, then enable AI monitoring on the monitor page."
elif [[ "$command_name" == docker-setup && -t 0 && -t 1 ]]; then
    if read -r -p 'Open the optional model installer? [y/N] ' answer && [[ "$answer" =~ ^[Yy]$ ]]; then
        ./run.sh models
    fi
fi
if [[ "$share" == ngrok ]]; then
    echo 'Only the sign-in protected web interface is shared. Press Ctrl+C to stop ngrok. Use --tailscale for private WebRTC.'
    exec ngrok http "$base"
fi
if $follow; then exec "${docker_cli[@]}" compose logs -f llm-monitor; fi
