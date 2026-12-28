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
  ./run.sh models [--model ID] [--dry-run|--check]  Select, preview or check local models
  ./run.sh verify [--dry-run]              Test USB and WebRTC on an isolated host
  ./run.sh docker-first [--dry-run]         Choose a model and start monitoring
  ./run.sh docker-install [--dry-run]       Docker Engine Install Docker Engine and Compose
  ./run.sh docker-setup [--dry-run]         Check hardware, prepare models, build and start
  ./run.sh docker-up [--no-build] [--follow] [--tailscale|--no-tunnel|--ngrok]
  ./run.sh docker-account                   Show the setup code on the host only
  ./run.sh docker-tailnet                   Enable private HTTPS and QR pairing via WebRTC
  ./run.sh docker-status|docker-logs|docker-down
  ./run.sh up|restart|down_up|rebuild|status|logs|stop|down|destroy
  ./run.sh setup --arch x86_64|aarch64 [--dry-run] [--vllm]
  ./run.sh account-setup
  ./run.sh local-up|local-restart|local-down|local-status|local-logs|local-tailnet
  ./run.sh vllm-up|vllm-down|vllm-status|vllm-logs
  ./run.sh decision-setup [--model laya|qwen|smolvlm|ollama-laya|all]   Install local classifiers. The all option includes laya and qwen only.
  ./run.sh decision-up|decision-down|decision-status|decision-logs

The default address is http://127.0.0.1:15050. Run one deployment at a time, native or Docker.
docker-down keeps accounts and recordings. destroy also removes this project’s Compose images.
HELP
    ;;
  *) echo 'Unknown command. See ./run.sh help' >&2; exit 2 ;;
esac
