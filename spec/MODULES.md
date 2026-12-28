# 模組與修改入口

從可觀察的行為選擇修改處。若變更跨越前後端，先定位對應 [BDD](BDD.md) 和 [API 契約](API.md)。

| 工作 | 實作入口 | 驗證入口 |
| --- | --- | --- |
| Docker 啟動權限與 HLS 備用埠 | [權限檢查](../scripts/docker-access.sh)、[映像入口](../Dockerfile)、[Compose](../docker-compose.yml)、[選埠](../scripts/check-ports.py)、[媒體程序](../src/services/media_runtime.py)、[HLS 代理](../src/services/stream_gateway.py) | [啟動分支](../tests/behavior/test_operations.py)、[媒體重啟](../tests/behavior/test_media_runtime.py)、[代理](../tests/unit/test_inference_backends.py)、[轉送檢查](../tests/unit/test_client_network.py) |
| CV 畫面變化、區間保存與回放 | [敏感度與取樣](../static/js/scene.js)、[差分與回穩](../static/js/scene-worker.js)、[區間合併](../static/js/intervals.js)、[寫入](../static/js/timeline.js)、[個人事件](../src/services/archive.py)、[查詢](../src/services/timeline.py)、[回放](../static/js/replay.js) | [影格](../tests/ui/scene.cjs)、[分頁操作](../tests/integration/scene-preview.cjs)、[錄影隔離](../tests/behavior/test_dvr.py) |
| 安裝、模型、服務啟停 | [run.sh](../run.sh)、[安裝](../scripts/docker-install.sh)、[Compose 流程](../scripts/docker-service.sh)、[埠檢查](../scripts/check-ports.py)、[模型下載](../scripts/fetch-vision.py)、[檢查狀態](../scripts/service-status.py) | [部署測試](../tests/behavior/test_operations.py) |
| 媒體進程與設定 | [MediaRuntime](../src/services/media_runtime.py)、[安裝 MediaMTX](../scripts/install-media.sh)、[設定](../config/mediamtx.local.yml) | [啟動與重試](../tests/behavior/test_media_runtime.py) |
| 啟動與協調 | [WSGI](../src/wsgi.py)、[server.py](../src/server.py)、[AppState](../src/shared/state.py) | [來源狀態](../tests/unit/test_server_status.py) |
| USB、遠端影格、編碼 | [CameraThread](../src/shared/camera.py)、[frames.py](../src/shared/frames.py)、[FrameCapture](../src/pipelines/camera.py) | [新鮮度與資源](../tests/behavior/test_camera_pipeline.py) |
| 本機或 Jev 判斷 | [AnalysisWorker](../src/services/analysis.py)、[visual_decisions.py](../src/services/visual_decisions.py)、[型別驗證](../src/services/decisions.py) | [影像模式](../tests/behavior/test_visual_decisions.py)、[排程](../tests/unit/test_continuous_analysis.py) |
| 提示、外接引擎及舊分類器 | [prompts.py](../src/services/prompts.py)、[inference.py](../src/pipelines/inference.py)、[引擎 adapter](../src/adapters/inference_client.py)、[文字分類服務](../scripts/decision_server.py) | [引擎](../tests/unit/test_inference_backends.py)、[舊決策](../tests/unit/test_decisions.py) |
| 帳號與授權 | [accounts.py](../src/services/accounts.py)、[一次性設定](../scripts/account-setup.py)、[login.js](../static/js/login.js)、[account.js](../static/js/account.js) | [帳號測試](../tests/unit/test_accounts_archive.py) |
| 用戶端契約 | [mobile.py](../src/services/mobile.py)、[camera-service.js](../static/js/camera-service.js)、[OpenAPI](openapi-v1.json) | [Gherkin](../tests/behavior/platform.feature)、[schema 及角色](../tests/behavior/test_platform.py) |
| 網路、QR 和訊號 | [docker-tailnet.py](../scripts/docker-tailnet.py)、[tailnet.py](../src/services/tailnet.py)、[client_network.py](../src/services/client_network.py)、[stream_gateway.py](../src/services/stream_gateway.py) | [私人媒體](../tests/behavior/test_private_media.py)、[網路](../tests/unit/test_client_network.py) |
| WebRTC 播放與推流 | [whep.js](../static/js/whep.js)、[media-player.js](../static/js/media-player.js)、[publisher.js](../static/js/publisher.js) | [權限與生命週期](../tests/ui/publisher.cjs)、[瀏覽器驗收](../scripts/validate-platform.cjs) |
| 主機與手機頁面 | [主機](../static/index.html)、[導航](../static/js/shell.js)、[狀態](../static/js/app.js)、[設定](../static/js/workspace.js)、[決策結果](../static/js/decisions.js)、[手機](../static/join.html)、[用戶端](../static/js/client.js)、[掃碼](../static/js/connect.js) | [自存與還原](../tests/ui/settings-autosave.cjs)、[整合](../tests/integration/test_ui_states.py) |
| 版面和語言 | [共用樣式](../static/css/operations.css)、[語系](../static/js/i18n.js)、[文案](../static/js/locales.js) | [語言與儲存](../tests/integration/locale.cjs)、[版面回歸](../tests/unit/test_mobile_webui.py)、[操作驗證](../scripts/validate-platform.cjs) |
| 錄影、空間與回放 | [ArchiveCapture](../src/services/archive_capture.py)、[Archive](../src/services/archive.py)、[循環分段](../src/services/loop_recording.py)、[時間軸與揭露](../static/js/replay.js)、[用量計算](../src/services/storage.py)、[回放頁](../static/archive.html)、[回放操作](../static/js/archive.js) | [錄影測試](../tests/unit/test_accounts_archive.py)、[操作驗證](../scripts/validate-platform.cjs) |
| 聲音、指標與通知 | [聲音](../src/services/sound_detection.py)、[系統](../src/services/system_monitor.py)、[通知](../src/services/notifier.py) | [硬體邊界](../tests/behavior/test_camera_pipeline.py)、[測試目錄](../tests/) |

`src/app.py` 與 `src/modes/` 是較早的 Streamlit 路徑。調整現行 Web 版請從 `src/wsgi.py` 與 `static/` 開始。[演示站](../scripts/docs_preview.py) 只供 [教學截圖](../scripts/capture-demo.cjs)，不會載入攝影機和正式帳號。
