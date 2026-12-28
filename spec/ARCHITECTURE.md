# 系統架構

**觀看與 CV 按分頁、主機 AI 按來源、錄影按帳號及來源。** 手機與主機共用登入和來源識別碼。讀取影像只建立播放連線，不更動分析或錄影設定。

```mermaid
flowchart LR
    U["USB 相機"] --> G["GStreamer tee"]
    G -->|"RGB 取樣"| C["CameraThread"]
    G -->|"H.264 / RTSP"| M["MediaMTX"]
    P["手機或瀏覽器"] -->|"HTTPS /join 與 API"| F["Flask + Socket.IO"]
    F -->|"受保護的 WHEP / WHIP 訊號"| M
    M <-->|"WebRTC 媒體"| P
    M -->|"HLS 相容播放"| F
    P -->|"主機可見分頁的解碼畫面"| CV["Web Worker 多時間間隔絕對差分"]
    CV -->|"聚焦相機相鄰取樣"| MAP["獨立變化熱圖"]
    CV -->|"各相機多時間比對的異動區間"| TAB["分頁時間軸"]
    TAB -->|"錄影來源的區間資料"| F
    F -->|"核對帳號、來源與錄影版本"| B
    F --> K["帳號、角色、來源所有權"]
    C -->|"最新 RGB"| T["AppState 與影格快照"]
    M -->|"選定遠端的 RTSP"| T
    T -->|"各來源的模型與共用情境"| A["AnalysisWorker"]
    A --> L["本機 SigLIP 2"]
    A -->|"本機 JPEG"| Y["Laya 按需子程序"]
    A -->|"同意後才送圖"| J["TypeSafe Jev 預覽"]
    A --> V["Ollama 或 vLLM，選用 Qwen 分類"]
    A -->|"狀態與結果"| F
    A -->|"直接提示達門檻"| N["通知"]
    T -->|"共用最新畫面"| R["ArchiveCapture"]
    M -->|"其他相機取樣"| R
    R -->|"共用遠端最新影格"| A
    A -->|"七天觸發區間"| H["管理員事件時間軸"]
    M -->|"已開啟循環錄影的 RTSP 影像軌"| S["FFmpeg 串流複製"]
    S -->|"封閉的 MP4 或 WebM 片段"| B
    R --> B["每帳號 Archive"]
    A -->|"相同來源事件"| B
    B --> D["SQLite、JPEG、MP4、JSON"]
```

## 啟動順序

1. [run.sh](../run.sh) 選擇 [Docker](../scripts/docker-service.sh) 或 [原生](../scripts/start-local.sh)。兩者以單一 Gunicorn worker 載入 [WSGI](../src/wsgi.py)，呼叫 [initialize_backend](../src/server.py)。
2. [帳號](../src/services/accounts.py) 裝入請求守衛。[MediaRuntime](../src/services/media_runtime.py) 啟動本服務擁有的 MediaMTX，等控制 API 可回應才開始擷取。[私人路由](../src/services/tailnet.py) 決定哪些 ICE 位址可用。
3. 建立 [AppState](../src/shared/state.py)，依 [RUNTIME](RUNTIME.md) 還原設定。啟動 [CameraThread](../src/shared/camera.py)、提示詞、推論 adapter、[AnalysisWorker](../src/services/analysis.py) 與 [Archive](../src/services/archive.py)。[mobile.py](../src/services/mobile.py) 提供與 DOM 無關的快照。
4. `metrics_emitter` 約每 2 秒檢查工作階段撤銷、失聯來源、已退出的媒體子程序並推送系統資源。MediaMTX 異常重啟採退避。Docker 的 [GStreamer 管線](../src/shared/camera.py) 只開一次 USB，解碼後由 tee 分流。每路佇列最多一幀，滿時丟棄舊幀。直播走 x264enc 和 rtspclientsink，另一支以 videorate 取樣後才轉 RGB，供 AI 及錄影共用。管線退出時整組退避重試。原生預設保留分段重試的 legacy 管線。

## 資料所有權與併發

- [CV 偵測器](../static/js/scene-worker.js)在瀏覽器按相機保存短期歷史。[分頁時間軸](../static/js/timeline.js)只提交正在錄影來源的區間資料，不傳熱圖與像素。主機[個人錄影](ACCOUNTS_ARCHIVE.md#cv-異動區間)負責保存與回放。CV 不進入全站 AnalysisWorker、通知或模型事件表。
- [frames.py](../src/shared/frames.py) 的單格佇列替換未消費畫面。僅短暫鎖住最新影格及其時間、來源和世代，編碼、推論與 I/O 在鎖外進行。原圖唯讀，顯示用覆圖和錄影取樣不修改 AI 輸入。
- `source_lock` 保護切換。`frame_ready` 讓分析端等待首個可解碼遠端影格或世代變更。`analysis_lock` 序列化模型變更和推論。切換後不套用舊世代結果。詳見 [分析與同意](ANALYSIS.md)。
- [ArchiveCapture](../src/services/archive_capture.py) 重用本機與已選遠端影格。其他來源才開額外 RTSP 取樣器，同來源可共享。啟用 [循環錄影](../src/services/loop_recording.py) 的每組帳號與來源各有一個獨立的 RTSP 串流複製程序，關閉即結束，不啟用音訊或重編碼。帳號、工作階段、來源所有權、錄影設定及索引在 SQLite，錄影檔依帳號區隔。
- 瀏覽器由 [媒體代理](../src/services/stream_gateway.py) 取得同站訊號，WebRTC 直接傳送媒體。伺服器沒有經由 Socket.IO 逐幀轉發影片。用戶端無須知道內部 RTSP、引擎網址或模型金鑰。

[模組地圖](MODULES.md) · [驗收證據](ACCEPTANCE.md) · [圖譜](GRAPHIFY.md)。早期 [draw.io 圖](../docs/diagrams/architecture.drawio) 保留舊部署背景，現行流程以上方 Mermaid 和實作為準。
