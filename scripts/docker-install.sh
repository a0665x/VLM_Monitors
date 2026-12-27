#!/usr/bin/env bash
# Native prerequisites only. No privileged container or modifications to an existing Docker daemon.
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in
    --dry-run) dry_run=1;;
    "") dry_run=0;;
    *) echo 'Usage: ./run.sh docker-install [--dry-run]' >&2; exit 2;;
esac
echo 'VLM Monitor · Docker Engine / Compose / Buildx · Linux amd64 / arm64'
echo '安裝工具：ca-certificates、curl、python3、v4l-utils。已安裝 Docker 時沿用現有引擎。'
echo '全新 Ubuntu / Debian 主機使用 download.docker.com 的簽署套件庫。'
echo 'Docker 預設使用 SigLIP 2。可執行 ./run.sh models --dry-run 預覽選用模型。'
echo '完成後執行 ./run.sh docker-setup，再到 http://127.0.0.1:15050/setup 建立管理員。'
if (( dry_run )); then exit 0; fi
if command -v docker >/dev/null && docker compose version >/dev/null 2>&1 && docker buildx version >/dev/null 2>&1 &&
   command -v curl >/dev/null && command -v python3 >/dev/null && command -v v4l2-ctl >/dev/null; then
    docker info >/dev/null || { echo '現有 Docker 無法存取。請檢查 daemon 與帳號權限。' >&2; exit 1; }
    echo 'Docker 已就緒。'
    exit 0
fi
[[ -r /etc/os-release ]] || { echo 'See https://docs.docker.com/engine/install/' >&2; exit 1; }
. /etc/os-release
case "$ID" in ubuntu|debian) ;; *) echo '請依 https://docs.docker.com/engine/install/ 安裝 Engine、Compose plugin 和 Buildx。' >&2; exit 1;; esac
arch="$(dpkg --print-architecture)"
case "$arch" in arm64|amd64) ;; *) echo "Unsupported architecture $arch" >&2; exit 1;; esac
root=()
if (( EUID != 0 )); then root=(sudo); fi
echo "將透過 apt 安裝主機工具。這個步驟需要系統管理權限。"
"${root[@]}" apt-get update
"${root[@]}" apt-get install -y ca-certificates curl python3 v4l-utils
if ! command -v docker >/dev/null; then
    if (dpkg-query -W -f='${db:Status-Status}\n' docker.io podman-docker containerd runc 2>/dev/null || true) | grep -q '^installed$'; then
        echo "已安裝其他容器執行環境。保留原有套件，請先依 https://docs.docker.com/engine/install/$ID/ 確認相容性。" >&2
        exit 1
    fi
    codename="${UBUNTU_CODENAME:-${VERSION_CODENAME:?Missing distribution codename}}"
    "${root[@]}" install -m 0755 -d /etc/apt/keyrings
    curl -fsSL "https://download.docker.com/linux/$ID/gpg" | "${root[@]}" tee /etc/apt/keyrings/docker.asc >/dev/null
    "${root[@]}" chmod a+r /etc/apt/keyrings/docker.asc
    echo "deb [arch=$arch signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$ID $codename stable" |
        "${root[@]}" tee /etc/apt/sources.list.d/vlm-docker.list >/dev/null
    "${root[@]}" apt-get update
    "${root[@]}" apt-get install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
    "${root[@]}" systemctl enable --now docker
elif ! docker compose version >/dev/null 2>&1 || ! docker buildx version >/dev/null 2>&1; then
    echo '現有 Docker 缺少 Compose 或 Buildx。請使用同一套件來源安裝對應 plugin。' >&2
    echo 'Docker CE 使用 sudo apt-get install docker-compose-plugin docker-buildx-plugin' >&2
    exit 1
fi
docker compose version
docker info >/dev/null || { echo '請確認目前帳號有權限存取 Docker daemon。請勿使用 chmod 666 開放 socket。' >&2; exit 1; }
echo '完成。執行 ./run.sh docker-setup'
