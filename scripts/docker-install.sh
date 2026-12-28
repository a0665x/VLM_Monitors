#!/usr/bin/env bash
# Native prerequisites only. No privileged container or modifications to an existing Docker daemon.
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in
    --dry-run) dry_run=1;;
    --prepare) dry_run=0;;
    "") dry_run=0;;
    *) echo 'Usage: ./run.sh docker-install [--dry-run]' >&2; exit 2;;
esac
echo 'VLM Monitor · Docker Engine / Compose / Buildx · Linux amd64 / arm64'
echo 'Required tools include ca-certificates, curl, python3 and v4l-utils. Existing Docker engines are reused.'
echo 'New Ubuntu and Debian hosts use the signed repository at download.docker.com.'
echo 'Docker uses SigLIP 2 by default. Preview optional models with ./run.sh models --dry-run.'
source scripts/docker-access.sh
finish_install() {
    if [[ "$1" != --prepare ]]; then
        require_docker_access
        echo 'Docker is ready. Continue with ./run.sh docker-first.'
    fi
}
if (( dry_run )); then exit 0; fi
if command -v docker >/dev/null && docker compose version >/dev/null 2>&1 && docker buildx version >/dev/null 2>&1 &&
   command -v curl >/dev/null && command -v python3 >/dev/null && command -v v4l2-ctl >/dev/null; then
    finish_install "${1:-}"
    exit 0
fi
[[ -r /etc/os-release ]] || { echo 'See https://docs.docker.com/engine/install/' >&2; exit 1; }
. /etc/os-release
case "$ID" in ubuntu|debian) ;; *) echo 'Follow https://docs.docker.com/engine/install/ to install Engine, Compose and Buildx.' >&2; exit 1;; esac
arch="$(dpkg --print-architecture)"
case "$arch" in arm64|amd64) ;; *) echo "Unsupported architecture $arch" >&2; exit 1;; esac
root=()
if (( EUID != 0 )); then root=(sudo); fi
echo "Installing host tools via apt requires administrator access."
"${root[@]}" apt-get update
"${root[@]}" apt-get install -y ca-certificates curl python3 v4l-utils
if ! command -v docker >/dev/null; then
    if (dpkg-query -W -f='${db:Status-Status}\n' docker.io podman-docker containerd runc 2>/dev/null || true) | grep -q '^installed$'; then
        echo "Another container runtime is installed. Keeping existing packages. Check compatibility at https://docs.docker.com/engine/install/$ID/" >&2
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
    echo 'Docker needs Compose and Buildx. Install the missing plugins from the same package source.' >&2
    echo 'For Docker CE run sudo apt-get install docker-compose-plugin docker-buildx-plugin' >&2
    exit 1
fi
docker compose version
finish_install "${1:-}"
