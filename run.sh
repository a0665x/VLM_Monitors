#!/usr/bin/env bash
# One entry point. Only the selected deployment owns the USB device and port 15050.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
if [[ $# == 0 && -t 0 ]]; then set -- menu; fi
case "${1:-help}" in
  menu) exec bash scripts/setup-menu.sh ;;
  models) shift; exec python3 scripts/model_setup.py "$@" ;;
  decision-setup) shift; exec bash scripts/setup-decisions.sh "$@" ;;
  setup) shift; exec bash scripts/bootstrap-local.sh "$@" ;;
  verify) shift; exec bash scripts/check-platform.sh "$@" ;;
  docker-install) shift; exec bash scripts/docker-install.sh "$@" ;;
  docker-*|up|restart|down_up|rebuild|status|logs|stop|down|destroy)
    exec bash scripts/docker-service.sh "$@" ;;
  account-setup)
    if command -v docker >/dev/null && docker compose ps --status running -q llm-monitor 2>/dev/null | grep -q .; then
      exec bash scripts/docker-service.sh docker-account
    fi
    [[ -x .venv/bin/python ]] || { echo 'Start the host with ./run.sh docker-setup first.' >&2; exit 1; }
    if [[ -f .env ]]; then set -a; source .env; set +a; fi
    exec .venv/bin/python scripts/account-setup.py ;;
  local-up|local-restart|local-down|local-status|local-logs|local-tailnet|vllm-up|vllm-down|vllm-status|vllm-logs|decision-up|decision-down|decision-status|decision-logs)
    exec bash scripts/local-service.sh "$1" ;;
  help|-h|--help)
    cat <<'HELP'
VLM Monitor — Linux ARM64 / x86_64
  ./run.sh menu
  ./run.sh models [--model ID] [--dry-run|--check]  逐步選擇、預覽或檢查本機模型
  ./run.sh verify [--dry-run]              以獨立測試站循環驗證 USB 與 WebRTC 操作
  ./run.sh docker-first [--dry-run]         首次安裝，選擇模型並啟動監控
  ./run.sh docker-install [--dry-run]       Docker Engine 與 Compose 安裝引導
  ./run.sh docker-setup [--dry-run]         檢查裝置、下載模型、建置、啟動及首次登入
  ./run.sh docker-up [--no-build] [--follow] [--tailscale|--no-tunnel|--ngrok]
  ./run.sh docker-account                   僅在主機顯示首次設定碼
  ./run.sh docker-tailnet                   啟用私人 HTTPS 和 WebRTC 手機掃碼
  ./run.sh docker-status|docker-logs|docker-down
  ./run.sh up|restart|down_up|rebuild|status|logs|stop|down|destroy
  ./run.sh setup --arch x86_64|aarch64 [--dry-run] [--vllm]
  ./run.sh account-setup
  ./run.sh local-up|local-restart|local-down|local-status|local-logs|local-tailnet
  ./run.sh vllm-up|vllm-down|vllm-status|vllm-logs
  ./run.sh decision-setup [--model laya|qwen|smolvlm|ollama-laya|all]   安裝本機分類器與權重，all 只含 laya 與 qwen
  ./run.sh decision-up|decision-down|decision-status|decision-logs

預設只在 http://127.0.0.1:15050 服務。原生服務與 Docker 請擇一啟動。
docker-down 保留帳號與錄影。destroy 另外移除本專案的 Compose 映像。
HELP
    ;;
  *) echo 'Unknown command. See ./run.sh help' >&2; exit 2 ;;
esac
