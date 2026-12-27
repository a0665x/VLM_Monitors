# 執行環境與持久化

[部署流程](SERVICE.md) · [架構](ARCHITECTURE.md) · [環境檔範例](../config/docker.env.example)

## 執行單位

| 項目 | Docker | 原生 |
| --- | --- | --- |
| 入口 | [docker-service.sh](../scripts/docker-service.sh) → [Dockerfile](../Dockerfile) | [local-service.sh](../scripts/local-service.sh) → [start-local.sh](../scripts/start-local.sh) |
| Web | Gunicorn 1 worker、12 threads | Gunicorn 1 worker、8 threads |
| 模型起始值 | `siglip2`，CPU FP16 ONNX 權重 | `direct`，Ollama 視覺模型 |
| 執行檔與設定 | `/usr/local/bin/mediamtx`，容器 `/app/temp` | 專案 `temp/mediamtx` 和 `temp/` |
| 停止 | `docker-down` | `local-down` |

兩條路徑呼叫 [src/wsgi.py](../src/wsgi.py)。單一 worker 持有 AppState、分析鎖、相機、MediaMTX 和錄影工作。增加 workers 會重複占用裝置。Web 靜態資源由本機提供，包含 Socket.IO、hls.js 及 MediaMTX publisher。

## 連線

| 埠 | 用途與範圍 |
| --- | --- |
| TCP 15050 | Flask UI、API、Socket.IO 和受登入保護的訊號代理。預設 127.0.0.1。 |
| TCP 18889 / 8888 | MediaMTX WebRTC 訊號與 HLS，只在 loopback。手機使用 Web 站台相對路徑。 |
| TCP 8554 / 9997 | 本機 RTSP 和 MediaMTX 控制 API。不要轉送到外部。 |
| UDP 8189 | 本機模式的 ICE。私人分享時改綁 Tailscale IPv4 並加入 TCP 8189。 |
| HTTPS 15443 | 可選的 Tailscale Serve。現有可驗證路由可使用其他 HTTPS 埠。 |
| TCP 11434 / 8000 / 18051 | 選用 Ollama、vLLM 和本機 Laya／Qwen 分類器。Laya 固定連到 loopback 的 `DECISION_PORT`。 |

[實際 MediaMTX 設定](../config/mediamtx.local.yml) 關閉 RTMP、SRT，啟動子程序時另外設定 `MTX_MOQ=no`。根目錄舊 `mediamtx.yml` 不在這條啟動路徑。Docker 使用主機網路，無需特權模式、Docker socket 或 Tailscale socket。loopback 上的原始 MediaMTX 介面依賴主機信任邊界，其他本機程序仍能連線，請勿共用不可信主機。

## 設定優先順序

- [Compose](../docker-compose.yml) 的預設值可由 `.env` 及 shell 覆寫，shell 優先。腳本固定管理站位址，依主機帳號和裝置重新計算 UID、GID。`VIDEO_DEVICE` 指定主機裝置，容器中一律是 `/dev/video0`。寬高成對設定，預設自動協商，幀率預設 30。
- Docker 預設 `CAMERA_PIPELINE=tee`，直播維持相機幀率，AI 與取樣錄影共用 `CAMERA_SAMPLE_FPS=6` 的唯讀 RGB。警示由主機網頁顯示，RTSP 畫面不燒入紅框。需要原有覆圖或原生硬體編碼時用 `CAMERA_PIPELINE=legacy`。
- Docker 的 Ollama 預設 `VLM_CONTEXT_LENGTH=2048`、`VLM_MAX_TOKENS=192`、`VLM_TIMEOUT=120` 秒。使用隔離分類環境時，`DECISION_IDLE_SECONDS=60` 控制分類子程序。調低待機時間可更早釋放 RAM，下一輪需重新載入。
- `ANALYSIS_MODE` 是未儲存設定時的起始值。`SIGLIP_THREADS` 預設取可用核心的一半，預設上限 6，手動指定上限 8。`MODEL_IDLE_SECONDS` 預設 300，最短 5 秒。`VLM_FRAME_MAX_EDGE` 在 Docker 預設 768，只限制傳出 JPEG。已存的決策、引擎和排程設定優先，見 [ANALYSIS](ANALYSIS.md)。
- `VLM_BACKEND`、`VLM_MODEL`、`OLLAMA_BASE_URL`、`VLLM_BASE_URL` 和 `DECISION_URL` 供外接引擎使用。使用遠端網址會將影像或文字送到該服務。`ALLOW_JEV_IMAGES` 僅控制 Jev。
- `AUTH_PUBLIC_URL` 是 Google 回呼的 HTTPS origin，須含實際非標準埠。Google 授權和儲存上限見 [帳號與錄影](ACCOUNTS_ARCHIVE.md)。

## Jetson 資源讀值與 Laya

[系統監控](../src/services/system_monitor.py) 優先讀取 Jetson 的 `/sys/class/devfreq/*.gpu/device/load`，確認驅動為 gk20a 或 nvgpu，再將千分比除以 10。缺值時依序嘗試有逾時限制的 tegrastats 與 NVML。只有時脈時不推估負載。已能讀到計數器的主機無需新增 Docker GPU 裝置或特權。

[分類工作程序](../scripts/laya_model.py) 的 `LAYA_DEVICE` 預設為 `cpu`，使用 FP32 及 3 個 Torch 執行緒。`cuda` 需要與主機相容的 PyTorch，支援時使用 BF16，否則使用 FP16。指定 CUDA 卻無法使用會回報錯誤。部分 Jetson 的 cuDNN 無法執行視覺 Conv3d，使用 `LAYA_CUDNN=0` 可單獨停用該程序的 cuDNN 路徑，運算仍在 CUDA 上。正式安裝環境和試驗環境分開，替換前先依[效能測試](TESTING.md)驗證。

### Jetson 本機部署

目前主機的專案 `.env` 指定 `LAYA_DEVICE=cuda`、`LAYA_CUDNN=0` 和 `LAYA_BATCH=1`。[啟動器](../scripts/start-decision.sh) 選用專案內 `temp/laya-cuda-env` 與 `temp/laya-jetson-libs/cudnn`，既有的 `DECISION_PYTHON` 可覆寫選擇。這台機器已驗證 Python 3.10、PyTorch 2.8.0、torchvision 0.23.0、CUDA 12.6、cuDNN 9.3、transformers 5.20.2、vegaml 0.20.8 與 Laya 0.6.0。保留這些未追蹤的目錄。通用 CPU 安裝不會自動建立這套 Jetson 環境。

更新後預設暫停。若主機操作員明確要求恢復本機影像分析，重啟前將 300 秒內到期的 Unix 秒數寫入與已選模型相符的單一檔案。Vega 使用 `temp/resume-laya-once`，Laya Vision SmolVLM 使用 `temp/resume-smolvlm-once`。容器的 `temp/` 預設對應主機 `temp/docker/`。服務讀取後刪除，只有選定模型相符、服務就緒且期限有效時，才對本次執行開啟自動監控。只寫入到期秒數時，推論之間不額外等待。若要保留既有推論間隔，在到期秒數後加上空格與 `keep-timing`，沿用已儲存的計時設定或預設值。這項操作不會啟用錄影或雲端傳輸。見[恢復條件測試](../tests/unit/test_monitor_round.py)。

## 掛載和備份

| Docker 主機位置 | 容器位置 | 內容 |
| --- | --- | --- |
| `MONITOR_DATA_DIR`，預設 `./data` | `/app/data` | `private/` 的 SQLite、工作階段密鑰、設定碼，`archive/` 的回放和匯出，以及提示詞。 |
| `MONITOR_RUNTIME_DIR`，預設 `./temp/docker` | `/app/temp` | 持久化 UI 設定、固定情境向量快取、私人分享快照與動態 MediaMTX 設定。 |
| `./temp/models/siglip2` | `/models` 唯讀 | [固定版本與雜湊](../scripts/fetch-vision.py) 的公開模型。 |
| `./temp/decision-env`、`./temp/models/decisions` | 僅在主機使用 | [分類環境](../scripts/setup-decisions.sh) 和 [版本固定的權重](../scripts/fetch-decisions.py)。 |
| `./temp/verification` | 驗收工具在主機寫入 | 最新 JSON 和 Markdown 測試報告。 |

停機後備份整個資料目錄、執行目錄的設定 JSON 與受保護的環境檔。搬機後重新驗證路由和裝置，勿直接沿用其他主機的分享快照。預設 `data/prompt_history.json` 和 `data/risk_prompt.json` 受 Git 追蹤，提交前檢查是否含私密內容。帳號與錄影不應提交。
