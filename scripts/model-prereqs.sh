#!/usr/bin/env bash
# Run on the Linux host. Keep the classifier tools and weights outside the web image.
set -euo pipefail
cd "$(dirname "$0")/.."

confirm_host_change() {
    if [[ ! -t 0 ]] || ! read -r -p "$1 [y/N] " answer || [[ ! "$answer" =~ ^[Yy]$ ]]; then
        echo '未更動主機。可在互動終端執行 ./run.sh models 繼續。' >&2
        exit 1
    fi
}
packages() {
    local missing=() elevate=() tool
    for tool in "$@"; do command -v "$tool" >/dev/null || missing+=("$tool"); done
    if (( ! ${#missing[@]} )); then return; fi
    command -v apt-get >/dev/null || { echo "請先在主機安裝 ${missing[*]}" >&2; exit 1; }
    confirm_host_change "透過 apt 安裝缺少的工具 ${missing[*]}？"
    if (( EUID )); then elevate=(sudo); fi
    "${elevate[@]}" apt-get update
    "${elevate[@]}" apt-get install -y --no-install-recommends "${missing[@]}"
}
prepare_uv() {
    if command -v uv >/dev/null || [[ -x temp/bootstrap/bin/uv ]]; then return; fi
    packages curl tar
    local arch file checksum
    arch="$(uname -m)"
    case "$arch" in
        aarch64) checksum=0804e9b164c64b6914182d5920c08551958a095986f10a3731056df701126436 ;;
        x86_64) checksum=23bf5552d220e0842b65c862097b2ebaeba0064b74eda5e565e77fd25969d8c8 ;;
        *) echo "請先安裝符合 $arch 的 uv。" >&2; exit 1 ;;
    esac
    file="uv-$arch-unknown-linux-gnu"
    echo '下載並驗證 uv 0.12.19，僅供這個專案使用。'
    mkdir -p temp/bootstrap/bin
    work="$(mktemp -d temp/bootstrap/install.XXXXXXXX)"
    trap 'rm -rf -- "$work"' EXIT
    curl -fSL --retry 3 --max-time 240 "https://github.com/astral-sh/uv/releases/download/0.12.19/$file.tar.gz" -o "$work/uv.tar.gz"
    echo "$checksum  $work/uv.tar.gz" | sha256sum -c -
    tar -xzf "$work/uv.tar.gz" -C "$work" "$file/uv"
    chmod 755 "$work/$file/uv"
    mv "$work/$file/uv" temp/bootstrap/bin/uv
}
ollama_ready() {
    curl --noproxy '*' -fsS --max-time 3 http://127.0.0.1:11434/api/version >/dev/null 2>&1
}
prepare_ollama() {
    local elevate=()
    if (( EUID )); then elevate=(sudo); fi
    packages curl
    if ! command -v ollama >/dev/null; then
        if ollama_ready; then
            echo '已找到 Ollama 服務，請在主機 PATH 提供相符的 ollama 指令，或直接用設定頁安裝。' >&2
            exit 1
        fi
        confirm_host_change '找不到 Ollama。使用官方 Linux 安裝程式在主機安裝並啟動服務？需管理員權限。'
        packages zstd
        mkdir -p temp
        work="$(mktemp -d temp/ollama-install.XXXXXXXX)"
        trap 'rm -rf -- "$work"' EXIT
        curl -fsSL --retry 3 https://ollama.com/install.sh -o "$work/install.sh"
        sh "$work/install.sh"
        hash -r
    elif ! ollama_ready; then
        confirm_host_change '主機 Ollama 尚未回應。透過 systemd 啟動現有服務？'
    fi
    if ! ollama_ready; then
        "${elevate[@]}" systemctl start ollama || { echo '請在主機另開終端執行 ollama serve。' >&2; exit 1; }
    fi
    for ((i=0; i<30; i++)); do
        if ollama_ready; then return; fi
        sleep 1
    done
    echo '主機 127.0.0.1:11434 尚未回應，請檢查 systemctl status ollama。' >&2
    exit 1
}
case "${1:-}" in
    uv) prepare_uv ;;
    ollama) prepare_ollama ;;
    jetpack|jetpack-check) [[ "$(uname -m)" == aarch64 ]] && grep -q 'R36 ' /etc/nv_tegra_release 2>/dev/null || {
        echo '此選項只支援 JetPack 6。其他平台請選主機 Ollama Laya。' >&2; exit 1; }
        if [[ "$1" == jetpack ]]; then packages curl tar zstd; fi ;;
    *) exit 2 ;;
esac
