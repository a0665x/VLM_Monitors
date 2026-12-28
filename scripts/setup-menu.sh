#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
printf '\nVLM Monitor · Setup and services\nDetected architecture %s\n\n' "$(uname -m)"
printf 'w) First setup (Docker → model selection → start monitor)\ni) Check and install Docker Engine and Compose\nc) Install or update Docker services and start with local SigLIP 2\np) Model installer (JEV, VLM and CV guide)\nm) Enable private Tailscale sharing for Docker\nv) Check Docker services\nx) Stop Docker services\na) Native setup and phone connection\n1) Install or update x86_64 (Intel / AMD)\n2) Install or update aarch64 (ARM64 / Jetson)\n3) Start monitor\n4) Restart monitor\n5) Check service status\n6) Install vLLM (x86 CUDA 12.6)\n7) Start vLLM\n8) Stop vLLM\n9) Enable private Tailscale sharing\nd) Start classifier (Laya / SmolVLM / Qwen)\ns) Stop classifier and free GPU memory\n0) Exit\n'
default_choice=c
if ! command -v docker >/dev/null || [[ ! -d temp/docker ]] ||
    [[ ! -e temp/docker/decision-settings.json && ! -e temp/docker/engine-settings.json &&
       ! -e data/private/accounts.sqlite3 && ! -f temp/models/siglip2/onnx/vision_model_fp16.onnx ]]; then
    default_choice=w
fi
read -r -p "Choose an option [$default_choice] " choice
case "${choice:-$default_choice}" in
  w|W) exec bash scripts/docker-service.sh docker-first;;
  i|I) exec bash scripts/docker-install.sh;;
  p|P) exec ./run.sh models;;
  m|M) exec bash scripts/docker-service.sh docker-tailnet;;
  v|V) exec bash scripts/docker-service.sh docker-status;;
  x|X) exec bash scripts/docker-service.sh docker-down;;
  c|C) exec bash scripts/docker-service.sh docker-setup;;
  a|A) exec bash scripts/first-run.sh;;
  1|2)
    arch=x86_64; [[ "$choice" == 2 ]] && arch=aarch64
    bash scripts/bootstrap-local.sh --arch "$arch"
    read -r -p 'Installation complete. Start monitoring now? [Y/n] ' start
    [[ "${start:-Y}" =~ ^[Yy]$ ]] && exec bash scripts/local-service.sh local-up
    ;;
  3) exec bash scripts/local-service.sh local-up;;
  4) exec bash scripts/local-service.sh local-restart;;
  5) exec bash scripts/local-service.sh local-status;;
  6) exec bash scripts/bootstrap-local.sh --vllm;;
  7) exec bash scripts/local-service.sh vllm-up;;
  8) exec bash scripts/local-service.sh vllm-down;;
  9)
    read -r -p 'Allow authorized devices on your tailnet to keep accessing the camera and monitor status? [y/N] ' share
    [[ "${share:-N}" =~ ^[Yy]$ ]] && exec bash scripts/local-service.sh local-tailnet
    ;;
  d|D) exec bash scripts/local-service.sh decision-up;;
  s|S) exec bash scripts/local-service.sh decision-down;;
  0) exit 0;;
  *) printf 'Invalid option\n' >&2; exit 2;;
esac
exit 0
