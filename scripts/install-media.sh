#!/usr/bin/env bash
set -euo pipefail
destination="${1:-temp/mediamtx}"
version=1.21.1
if [[ -x "$destination" && "$("$destination" --version 2>/dev/null)" == "v$version" ]]; then exit 0; fi
case "$(uname -m)" in
    aarch64|arm64) arch=arm64; digest=6a3aa635fb60ea9b8d566ec306f0a42ff1b6b52a3942bc2baffbe55880d4c3dd ;;
    x86_64|amd64) arch=amd64; digest=653abc672a3e693f8d3b2717752492fdcfb8072291ec108d03d3dd857411b0ee ;;
    *) echo 'Unsupported MediaMTX architecture' >&2; exit 2 ;;
esac
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
curl -fsSL --retry 3 --max-time 300 "https://github.com/bluenviron/mediamtx/releases/download/v$version/mediamtx_v${version}_linux_$arch.tar.gz" -o "$work/media"
echo "$digest  $work/media" | sha256sum -c -
tar xzf "$work/media" -C "$work" mediamtx
install -D -m 755 "$work/mediamtx" "$destination"
