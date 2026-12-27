#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -f .env ]]; then set -a; source .env; set +a; fi
export HF_HOME="${HF_HOME:-$PWD/temp/huggingface}"
PYTHON_BIN="${DECISION_PYTHON:-$PWD/.venv-decision/bin/python}"
if [[ "${LAYA_DEVICE:-cpu}" == cuda && -z "${DECISION_PYTHON:-}" && -x temp/laya-cuda-env/bin/python ]]; then
  PYTHON_BIN="$PWD/temp/laya-cuda-env/bin/python"
  export HF_HUB_OFFLINE=1 HF_HUB_DISABLE_PROGRESS_BARS=1 PYTHONDONTWRITEBYTECODE=1
  export OMP_NUM_THREADS="${DECISION_THREADS:-4}" OPENBLAS_NUM_THREADS=1
  export MODEL_IDLE_SECONDS="${DECISION_IDLE_SECONDS:-60}"
  export CUDA_CACHE_PATH="$PWD/temp/laya-cuda-cache" TORCH_HOME="$PWD/temp/laya-torch-cache"
  if [[ -d temp/laya-jetson-libs/cudnn ]]; then
    export LD_LIBRARY_PATH="$PWD/temp/laya-jetson-libs/cudnn:/usr/local/cuda/lib64${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  fi
elif [[ -z "${DECISION_PYTHON:-}" && -x temp/decision-env/bin/python ]]; then
  PYTHON_BIN="$PWD/temp/decision-env/bin/python"
  export HF_HUB_OFFLINE=1 HF_HUB_DISABLE_PROGRESS_BARS=1
  export DECISION_CPU_FP16="${DECISION_CPU_FP16:-1}"
  export OMP_NUM_THREADS="${DECISION_THREADS:-4}" OPENBLAS_NUM_THREADS=1
  export MODEL_IDLE_SECONDS="${DECISION_IDLE_SECONDS:-60}"
fi
if [[ ! -x "$PYTHON_BIN" && -x .venv-vllm/bin/python && -z "${DECISION_PYTHON:-}" ]]; then PYTHON_BIN="$PWD/.venv-vllm/bin/python"; fi
if [[ ! -x "$PYTHON_BIN" ]]; then
  echo "Install the decision environment; see spec/STRUCTURED_DECISIONS.md" >&2
  exit 1
fi
exec "$PYTHON_BIN" -m uvicorn scripts.decision_server:app --host 127.0.0.1 --port "${DECISION_PORT:-18051}"
