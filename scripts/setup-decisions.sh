#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for arg in "$@"; do
  case "$arg" in
    --check|-h|--help) exec python3 scripts/fetch-decisions.py "$@" ;;
  esac
done
for arg in "$@"; do
  if [[ "$arg" == ollama-laya || "$arg" == --model=ollama-laya ]]; then bash scripts/model-prereqs.sh jetpack; fi
done
bash scripts/model-prereqs.sh uv
uv_bin=uv
if ! command -v uv >/dev/null; then uv_bin=temp/bootstrap/bin/uv; fi
envdir=temp/decision-env
if [[ ! -x "$envdir/bin/python" ]]; then "$uv_bin" venv --python 3.11 "$envdir"; fi
"$uv_bin" pip install --python "$envdir/bin/python" -r requirements-laya.txt
python3 scripts/fetch-decisions.py "$@"
echo '本機分類器已安裝。執行 ./run.sh decision-up 啟動服務。'
