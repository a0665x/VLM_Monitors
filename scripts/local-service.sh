#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
install_unit() {
  local unit="$1" launcher="$2"
  python3 - "$unit" "$launcher" <<'UNITPY'
import os,sys
from pathlib import Path
unit,launcher=sys.argv[1:]
root=Path.cwd()
target=Path(os.environ.get("XDG_CONFIG_HOME", str(Path.home()/".config")))/"systemd/user"/(unit+".service")
target.parent.mkdir(parents=True,exist_ok=True)
def quote(value): return '"'+str(value).replace('\\','\\\\').replace('"','\\"').replace('%','%%')+'"'
target.write_text("[Unit]\nDescription=VLM Monitors "+unit+"\nAfter=network-online.target\n\n[Service]\nType=simple\nWorkingDirectory="+str(root).replace("%", "%%")+"\nExecStart=/bin/bash "+quote(root/launcher)+"\nRestart=on-failure\nRestartSec=5\nTimeoutStopSec=20\nKillMode=control-group\nEnvironment=PYTHONUNBUFFERED=1\n\n[Install]\nWantedBy=default.target\n")
print(target)
UNITPY
  systemctl --user daemon-reload
}
if [[ -f .env ]]; then set -a; source .env; set +a; fi
base="http://${SERVICE_BIND:-127.0.0.1:15050}"
wait_local() {
  for ((attempt=0; attempt<30; attempt++)); do
    if curl -fsS --max-time 1 "$base/healthz" >/dev/null 2>&1; then
      echo "主機已就緒：$base/"
      echo "執行 ./run.sh account-setup 取得首次設定碼，完成登入後到「手機連線」查看 QR code。"
      return 0
    fi
    sleep 1
  done
  echo "Service did not become ready; run ./run.sh local-logs" >&2
  return 1
}
case "${1:-local-status}" in
  local-up)
    mkdir -p temp
    python3 scripts/decision_installer.py --enable temp --port "${DECISION_PORT:-18051}" ||
        echo 'Local model installer unavailable. Use ./run.sh models.' >&2
    install_unit vlm-monitor scripts/start-local.sh
    systemctl --user enable --now vlm-monitor.service
    wait_local
    ;;
  local-restart) systemctl --user restart vlm-monitor.service; wait_local ;;
  local-down) systemctl --user disable --now vlm-monitor.service ;;
  local-status) systemctl --user status vlm-monitor.service --no-pager ;;
  local-logs) journalctl --user -u vlm-monitor.service -n 80 --no-pager ;;
  local-tailnet)
    python3 scripts/docker-tailnet.py --enable
    if systemctl --user is-active --quiet vlm-monitor.service; then
      systemctl --user restart vlm-monitor.service
      wait_local
    fi
    ;;
  decision-up)
    install_unit vlm-decision scripts/start-decision.sh
    systemctl --user enable --now vlm-decision.service
    ;;
  decision-down) systemctl --user disable --now vlm-decision.service ;;
  decision-status) systemctl --user status vlm-decision.service --no-pager ;;
  decision-logs) journalctl --user -u vlm-decision.service -n 60 --no-pager ;;
  vllm-up)
    install_unit vlm-vllm scripts/start-vllm.sh
    systemctl --user start vlm-vllm.service
    ;;
  vllm-down) systemctl --user stop vlm-vllm.service ;;
  vllm-status) systemctl --user status vlm-vllm.service --no-pager ;;
  vllm-logs) journalctl --user -u vlm-vllm.service -n 80 --no-pager ;;
  *) echo "Unsupported command: $1" >&2; exit 2 ;;
esac
