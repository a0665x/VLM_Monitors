# VLM Monitor 專案導覽

主機讓多個裝置同時觀看 USB 和手機影像。**觀看按分頁選擇，AI 全站一次使用一個模式，持續監控同輪取用各路影像，個人錄影按帳號另選一台。** 查「看得到，卻沒分析或錄影」時先辨認這三種狀態。

| 工作 | 先讀 | 實作起點 |
| --- | --- | --- |
| 安裝與第一次使用 | [README](../README.md) · [部署](SERVICE.md) · [執行環境](RUNTIME.md) | [run.sh](../run.sh) → [Docker 流程](../scripts/docker-service.sh) → [WSGI](../src/wsgi.py) |
| 了解產品與分工 | [需求](PRD.md) · [架構](ARCHITECTURE.md) · [模組地圖](MODULES.md) | [server.py](../src/server.py) · [AppState](../src/shared/state.py) |
| UI 版面與按鈕 | 先讀[設計規範](design.md)與[修改前量測](references/ui-baseline.md)，再核對[互動契約](WEBUI_EXPERIENCE.md) | [共用樣式](../static/css/operations.css) |
| 主機與手機操作 | [手冊](USER_MANUAL.md) · [工作台](SITUATION_ROOM.md) · [WebUI](WEBUI_EXPERIENCE.md) | [主機](../static/index.html) · [用戶端](../static/join.html) |
| QR、WebRTC 與 iOS | [私人網路](CLIENT_NETWORK.md) · [接入順序](IOS_CLIENT.md) · [OpenAPI](openapi-v1.json) | [mobile.py](../src/services/mobile.py) · [媒體代理](../src/services/stream_gateway.py) · [發布模組](../static/js/publisher.js) |
| AI、效能和雲端授權 | [分析](ANALYSIS.md) · [舊 Qwen 實驗](STRUCTURED_DECISIONS.md) | [AnalysisWorker](../src/services/analysis.py) · [SigLIP 2 與 Jev](../src/services/visual_decisions.py) |
| 自訂提示、畫面解說與模型安裝 | [手冊](USER_MANUAL.md) · [服務](SERVICE.md) · [驗收](ACCEPTANCE.md) | [提示詞](../src/services/prompts.py) · [Ollama](../src/services/ollama_models.py) · [Laya 與 Qwen](../scripts/decision_server.py) · [串流分流](../src/shared/camera.py) |
| 全站監控與事件時間軸 | [操作](USER_MANUAL.md) · [契約](API.md) | [多路取樣](../src/services/analysis.py) · [區間](../src/services/timeline.py) · [前端](../static/js/timeline.js) |
| 系統 GPU 與 Laya 效率 | [裝置與讀值](RUNTIME.md) · [實測](ACCEPTANCE.md) | [GPU 取樣](../src/services/system_monitor.py) · [Laya 基準](../scripts/benchmark_laya.py) |
| 登入、錄影、回放與匯出 | [帳號與錄影](ACCOUNTS_ARCHIVE.md) · [API](API.md) | [accounts.py](../src/services/accounts.py) · [archive.py](../src/services/archive.py) · [循環錄影](../src/services/loop_recording.py) · [時間軸](../static/js/replay.js) |
| 驗證與交接 | [偏好](ai-dev-experience-preferences.md) · [BDD](BDD.md) · [測試](TESTING.md) · [驗收結果](ACCEPTANCE.md) | [Gherkin](../tests/behavior/platform.feature) · [黑箱流程](../scripts/validate-platform.cjs) |
| 排錯及後續 | [排錯](TROUBLESHOOTING.md) · [限制](KNOWN_ISSUES.md) · [待辦](TODO.md) | [服務診斷](../scripts/service-status.py) |

首次部署用 `./run.sh docker-setup`。預設主機 `127.0.0.1:15050`，手機經私人 HTTPS `/join` 登入，WebRTC 優先。Docker 和原生共用相機與埠。預設本機 SigLIP 2，官方 Jev 影像預覽需另行啟用及確認傳輸。

查 [Graphify 維護](GRAPHIFY.md) 核對內容雜湊後，從 `graphify-out/spec-graph.html` 或 `graphify explain "src/services/analysis.py::AnalysisWorker"` 開始。圖譜未涵蓋的細節直接核對來源、行為測試與操作實測。專案未建立 `.codegraph/` 時跳過 CodeGraph。舊版差異見 [技術演進](PROJECT_OVERVIEW.md)，所有文件見 [索引](DOCUMENTATION_INDEX.md)。
