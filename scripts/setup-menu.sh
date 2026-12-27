#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
printf '\nVLM Monitor · 安裝與服務管理\n偵測架構：%s\n\n' "$(uname -m)"
printf 'w) 首次安裝（Docker → 選模型 → 啟動監控）\ni) 檢查與安裝 Docker Engine / Compose\nc) Docker 安裝／更新與啟動（本機 SigLIP 2）\np) 模型安裝引導（JEV、VLM 與 CV 說明）\nm) Docker 啟用 Tailscale 私人分享\nv) Docker 服務狀態\nx) 停止 Docker 服務\na) 原生安裝與手機連線（首次使用）\n1) 安裝 / 更新 x86_64（Intel / AMD）\n2) 安裝 / 更新 aarch64（一般 ARM64 / Jetson）\n3) 啟動監控服務\n4) 重新啟動服務\n5) 查看服務狀態\n6) 安裝 vLLM（本專案 x86 CUDA 12.6 設定）\n7) 啟動 vLLM\n8) 停止 vLLM\n9) 啟用 Tailscale 私人分享\nd) 啟動分類服務（Laya / SmolVLM / Qwen）\ns) 停止平行分類服務／釋放 GPU\n0) 離開\n'
default_choice=c
if ! command -v docker >/dev/null || [[ ! -d temp/docker ]] ||
    [[ ! -e temp/docker/decision-settings.json && ! -e temp/docker/engine-settings.json &&
       ! -e data/private/accounts.sqlite3 && ! -f temp/models/siglip2/onnx/vision_model_fp16.onnx ]]; then
    default_choice=w
fi
read -r -p "請選擇 [$default_choice]：" choice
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
    read -r -p '安裝完成，現在啟動監控服務？[Y/n] ' start
    [[ "${start:-Y}" =~ ^[Yy]$ ]] && exec bash scripts/local-service.sh local-up
    ;;
  3) exec bash scripts/local-service.sh local-up;;
  4) exec bash scripts/local-service.sh local-restart;;
  5) exec bash scripts/local-service.sh local-status;;
  6) exec bash scripts/bootstrap-local.sh --vllm;;
  7) exec bash scripts/local-service.sh vllm-up;;
  8) exec bash scripts/local-service.sh vllm-down;;
  9)
    read -r -p '將持續開放相機與監控狀態給 Tailnet 中有權限的裝置。啟用？[y/N] ' share
    [[ "${share:-N}" =~ ^[Yy]$ ]] && exec bash scripts/local-service.sh local-tailnet
    ;;
  d|D) exec bash scripts/local-service.sh decision-up;;
  s|S) exec bash scripts/local-service.sh decision-down;;
  0) exit 0;;
  *) printf '無效選項\n' >&2; exit 2;;
esac
exit 0
