# Graph Report - VLM_Monitors  (2026-12-31)

> 本次索引對應 `a4f634f`，包含 [USB 熱插拔](../spec/RUNTIME.md#usb-相機加入和移除)、手機點擊與五段控制。[來源雜湊](coverage.json)可核對內容。報表 token 數為 0 時表示未計量。

## 本次索引範圍

[專案導覽](../spec/PROJECT_MAP.md) · [BDD](../spec/BDD.md) · [服務埠](../spec/RUNTIME.md#連線) · [CV 判斷](../spec/ANALYSIS.md#cv-多時間間隔絕對差分) · [異動保存](../spec/ACCOUNTS_ARCHIVE.md#cv-異動區間) · [Docker 啟動](../spec/SERVICE.md#docker-啟動檢查) · [驗收紀錄](../spec/ACCEPTANCE.md) · [規格關聯](spec-graph.html) · [全圖](graph.html) · [更新方法](../spec/GRAPHIFY.md)

248 份來源含 197 個程式與設定檔、34 份 Markdown、4 份 HTML、1 個 SVG 和 12 份額外來源。本次更新 20 個程式與設定檔、14 份文件與頁面。補充檢查涵蓋 13 份來源，其中 1 份與主索引重疊。翻譯資料檔只建立檔案節點。圖譜不包含私有錄影、帳號或模型。

### 從需求追到實作

| 要核對的行為 | 查詢與證據 |
| --- | --- |
| 如何處理兩台 USB 相機和手機同時加入 | [裝置探索](../src/services/usb_cameras.py) · [拔插測試](../tests/behavior/test_usb_cameras.py) · [三路合成](../tests/integration/usb_hotplug.py) |
| 如何驗證手機光效與慢速重試 | [手機互動](../static/js/client.js) · [光效](../tests/integration/layout.cjs) · [連線重試](../tests/integration/actions.cjs) |
| B61 金鑰可以操作哪些 API | [授權](../src/services/agent_api.py) · [OpenAPI](../spec/openapi-v1.json) · [權限測試](../tests/behavior/test_agent_api.py) |
| B62 如何從啟動推論追到下載影片 | [MCP](../scripts/monitor_agent.py) · [整合測試](../tests/integration/agent_flow.py) |
| B63 沒有分頁時如何保存 CV 異動 | [主機 CV](../src/services/host_motion.py) · [錄影](../src/services/archive.py) |
| B58 為何 CV 和 JEV 都是越往右越敏感 | [共用控制](../static/js/actions.js) · [JEV](../static/js/profiles.js) · [CV](../static/js/scene.js) |
| B59 如何區分連續 YES 通知與事件判定 | [通知控制](../static/js/app.js) · [推論](../src/services/analysis.py) · [字幕偏好](../tests/unit/test_continuous_analysis.py) |
| B60 如何從模型選單新增 Ollama 本機視覺模型 | [新增模型](../static/js/ollama-install.js) · [下載](../src/services/ollama_models.py) · [瀏覽器測試](../tests/integration/ollama.cjs) |
| B56 如何點選或儲存 YES / NO 提示詞卡片 | [提示卡](../static/js/prompt-cards.js) · [儲存](../src/services/prompts.py) · [瀏覽器驗證](../tests/integration/prompts.cjs) |
| B57 口述失敗時如何保留原文 | [本機語音](../static/js/dictation.js) · [語音測試](../spec/TESTING.md) |
| B54 如何先過分數門檻再統計五次命中 | [視窗判定](../src/services/triggers.py) · [模型設定](../static/js/profiles.js) · [邊界測試](../tests/unit/test_triggers.py) |
| B55 如何區分同分與未取樣 | [相機推論](../src/services/analysis.py) · [即時圖表](../static/js/decisions.js) · [用戶端測試](../tests/integration/scores.cjs) |
| P11 與 B51 如何切換分數與模型 | [分頁檢視](../static/js/camera-view.js) · [路由表](../src/services/camera_modes.py) · [整合測試](../tests/integration/cameras.cjs) |
| B52 如何同時保存兩路事件 | [錄影](../src/services/archive.py) · [錄影測試](../tests/behavior/test_dvr.py) |
| B53 如何驗證圖像送達模型並避免混淆雙路結果 | [合批](../scripts/smolvlm_model.py) · [CUDA 驗證](../tests/integration/smolvlm_pair.py) |
| P09 與 B40 如何決定一段異動的起訖 | `graphify explain "static/js/scene-worker.js::MotionDetector"` · [合成影格測試](../tests/ui/scene.cjs) |
| 怎麼確認異動只留在個人錄影 | `graphify query "archive_motion" --budget 400` · [錄影測試](../tests/behavior/test_dvr.py) |
| B41 如何避開已占用的 8888 | `graphify explain "scripts/check-ports.py::check_ports"` · [HLS 代理](../src/services/stream_gateway.py) |
| B42 如何處理 Snap Docker 啟動失敗 | `graphify explain "scripts/docker-access.sh::configure_monitor_privileges"` · [排錯](../spec/TROUBLESHOOTING.md#安裝與啟動) |
| B43 剛發生的短事件何時能播放 | `graphify explain "static/js/event-review.js::waitForClip"` · [回放範圍](../static/js/intervals.js) |
| B44 熱圖為何比異動區間更早清空 | `graphify explain "static/js/scene-worker.js::ChangeMap"` · [取樣原理](../spec/ANALYSIS.md#連續變化熱圖) |
| P10 與 B45 如何保存中英文選擇 | `graphify explain "static/js/i18n.js::setLanguage"` · [跨頁測試](../tests/integration/locale.cjs) |
| B46 本機分類器如何在背景安裝 | [管理員 API](../src/services/decision_install.py) · [主機安裝服務](../scripts/decision_installer.py) |
| B47 五級對應的參數 | [影像分析](../spec/ANALYSIS.md#分數與區間) · [合成影格測試](../tests/ui/scene.cjs) |
| B48 哪些區間顯示錄影亮邊 | [時間軸](../src/services/timeline.py) · [操作測試](../tests/integration/controls.cjs) |
| B49 容量調降會刪掉哪些影片 | [容量與復原](../spec/ACCOUNTS_ARCHIVE.md#容量與復原) · [錄影回歸測試](../tests/behavior/test_dvr.py) |
| B50 如何由未配對的用戶端回到監控 | [用戶端](../static/join.html) · [登入狀態](../static/js/account.js) |
| 如何確認 RTX 2080 Ti 實際推論裝置與主機 GPU 使用率 | [桌機設定](../spec/RUNTIME.md#linux-桌機-nvidia-gpu) · [NVML](../config/compose.nvidia.yml) · [SmolVLM](../scripts/smolvlm_model.py) |

### 圖譜診斷

3737 個節點、13514 筆原始關聯，所有端點均可解析。社群分析合併同端點的 667 筆關聯，JSON 保留明細。

## Corpus Check
- 236 files · ~136,621 words
- Verdict: corpus is large enough that graph structure adds value.
- 補充處理器另涵蓋 12 份來源，其餘為 3 份排除清單及展示用 preview.css。

## Summary
- 3737 nodes · 12847 edges · 144 communities (128 shown, 16 thin omitted)
- Extraction: 60% EXTRACTED · 40% INFERRED · 0% AMBIGUOUS · INFERRED: 5104 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a4f634f4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Web 設計原則、間距與互動驗收
- 遠端影格取樣、串流與行動裝置整合測試
- JEV 分數門檻與五次推論靈敏度
- 舊版 MediaMTX 路徑預設
- 舊版 MediaMTX 全域設定
- 多路推論、畫面解說與事件錄影
- 事件預覽與封存等待
- 平台操作驗收步驟
- Web 設計原則、間距與互動驗收
- 分析類別、模型與即時設定
- 共享狀態與主機回歸
- GStreamer 串流與影格取樣
- 事件時間軸、縮放與回放
- 影片回放與事件時間軸
- 行動裝置與服務整合測試
- HTTP 操作與事件契約
- 帳號及媒體契約測試
- 個人錄影與容量管理
- JEV 背景安裝與狀態回報
- 桌機 GPU 監測與主機分類器設定
- SmolVLM CUDA 裝置與原生精度
- Web 設計原則、間距與互動驗收
- 來源註冊與解除分享
- Laya 與 Qwen 分類服務
- 模型準備與視覺服務驗證
- 服務安裝與模型檢查
- 分頁焦點與最新推論結果
- 私人 HTTPS 與 Tailscale 路由檢查
- 來源註冊與解除分享
- SigLIP 2 本機情境評分
- Laya 與 Qwen 分類服務
- HLS 備用埠與同源代理
- 模型情境問題與自訂條件
- 串流分段與循環錄影
- HTTP 操作與事件契約
- 模型準備與視覺服務驗證
- Docker 相機裝置掛載
- USB 熱插拔、插孔識別與多路影像擷取
- Ollama 本機視覺能力與安裝
- 用戶端即時監控與多語介面
- VLM 單題條件與回覆判斷
- Web 設計原則、間距與互動驗收
- 共享狀態與主機回歸
- Ollama 本機視覺能力與安裝
- 介面語言、儲存與提示
- VLM 單題條件與回覆判斷
- JEV 分數門檻與五次推論靈敏度
- 模型準備與視覺服務驗證
- HLS 備用埠與同源代理
- 相機取樣與推論封裝
- MCP 工具與限時金鑰管理
- 登入、相機與服務端點
- 手機發布與前端互動驗證
- 行動裝置與服務整合測試
- SigLIP 2 本機情境評分
- 影片回放與事件時間軸
- Web 設計原則、間距與互動驗收
- 相機快照、工作階段與用戶端契約
- OpenCV 與相機測試替身
- VLM 單題提示詞與具名卡片
- Docker 啟動權限與 Snap 相容性
- 聚焦相機的連續變化熱圖
- 相機取樣與推論封裝
- 本機視覺情境與模型回歸測試
- Laya Vision 權重和影像批次
- 登入、相機與服務端點
- 本機 MediaMTX 設定
- 模型準備與視覺服務驗證
- 個人 CV 異動寫入及時間軸
- 服務安裝與模型檢查
- VLM 單題條件與回覆判斷
- Agent 存取範圍與憑證撤銷
- 行動裝置與服務整合測試
- Laya Vision 權重和影像批次
- 雙路 Agent 控制及錄影下載
- 模型情境問題與自訂條件
- Laya 運算裝置與效率測試
- GStreamer 串流與影格取樣
- Laya 與 Qwen 分類服務
- CV 異動與回放驗收
- 分頁 CV 取樣與熱圖
- 來源註冊與解除分享
- 黑箱測試站建立與清理
- 提示詞本機口述與語音測試
- Web 設計原則、間距與互動驗收
- Web 設計原則、間距與互動驗收
- CV 異動與回放驗收
- 無人值守的主機 CV
- 行動裝置與瀏覽器驗收
- 用戶端即時監控與多語介面
- Laya Vision 權重和影像批次
- Laya 與 Qwen 分類服務
- 影片回放與事件時間軸
- 影片回放與事件時間軸
- GStreamer 串流與影格取樣
- 個人錄影與容量管理
- 監控 Agent 權限、來源與錄影下載
- Web 設計原則、間距與互動驗收
- 隔離驗收站設定
- Web 設計原則、間距與互動驗收
- 模型準備與視覺服務驗證
- Agent 存取範圍與憑證撤銷
- CV 多時間差分與異動區間
- 回放權限與儲存測試
- HLS 備用埠與同源代理
- 服務、推論與控制日誌
- 私人 HTTPS 與 Tailscale 路由檢查
- 行動裝置與服務整合測試
- 登入、相機與服務端點
- Web 設計原則、間距與互動驗收
- 工具註冊
- 模型準備與視覺服務驗證
- 帳號及媒體契約測試
- Laya 運算裝置與效率測試
- JEV 分數門檻與五次推論靈敏度
- 來源註冊與解除分享
- Laya 與 Qwen 分類服務
- 多路架構與部署驗收
- 用戶端即時監控與多語介面
- 相機取樣與推論封裝
- Laya 運算裝置與效率測試
- 行動裝置與服務整合測試
- 事件預覽與封存等待
- Web 設計原則、間距與互動驗收
- 舊版 MediaMTX 使用者
- Laya 與 Qwen 分類服務
- HTTP 操作與事件契約
- vLLM 啟動腳本
- Jetson、NVML 與系統資源取樣
- 操作確認與前置條件
- 舊版 MediaMTX 發布路徑
- HTTP 操作與事件契約
- Docker 啟動權限與 Snap 相容性
- SigLIP、Laya 與 Jev 影像判斷
- 服務安裝與模型檢查
- 舊版驗證排除動作
- Web 設計原則、間距與互動驗收

## God Nodes (most connected - your core abstractions)
1. `平台驗收紀錄｜2026-12-28 Agent API、無人值守 CV 與平台回歸` - 199 edges
2. `index.html · Server 主機監控控制台` - 135 edges
3. `ANALYSIS.md · 影像分析與事件` - 132 edges
4. `design · VLM Monitor 介面設計與驗收規範` - 120 edges
5. `BDD 行為驗收矩陣｜B01 至 B63` - 107 edges
6. `API.md · HTTP 與事件契約` - 101 edges
7. `MODULES.md · 模組與修改入口` - 93 edges
8. `AppState` - 81 edges
9. `TESTING.md · 測試與循環驗證` - 74 edges
10. `pathDefaults` - 71 edges

## Surprising Connections (you probably didn't know these)
- `私人 HTTPS /join｜已核對網址才顯示 QR` --conceptually_related_to--> `test_qr_requires_active_share()`  [INFERRED]
  spec/CLIENT_NETWORK.md → tests/unit/test_workspace_settings.py
- `離線模型基準｜冷啟動 6971 ms，後 10 次中位數 421.5 ms` --conceptually_related_to--> `test_model_thread_budget_leaves_room_for_video()`  [INFERRED]
  spec/ACCEPTANCE.md → tests/behavior/test_camera_pipeline.py
- `容器透過 127.0.0.1:11434 呼叫主機 Ollama` --conceptually_related_to--> `OLLAMA_HOST`  [INFERRED]
  spec/SERVICE.md → scripts/bootstrap-local.sh
- `B38｜兩台相機獨立顯示確認事件、過期與暫停` --conceptually_related_to--> `test_reduced_motion_disables_nonessential_animation()`  [INFERRED]
  spec/BDD.md → tests/unit/test_mobile_webui.py
- `B30｜模型與文字快速切換，共用原直播並自動保存最後有效選擇` --conceptually_related_to--> `plan`  [INFERRED]
  spec/BDD.md → tests/ui/settings-autosave.cjs

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **所選串流的本機編碼、樣本保存與相似度圓圖** — spec_design_siglip2_vision_model, spec_design_onnx_runtime_web, spec_design_embedding_sampling, spec_design_embedding_retention, spec_design_embedding_projection, spec_design_cosine_distance, spec_design_embedding_density [EXTRACTED 1.00]
- **視覺、間距、互動三層優先級** — spec_design_priority, spec_design_apple_hig, spec_design_carbon, spec_design_ant_design [EXTRACTED 1.00]
- **手機同源登入、發現相機、收送影像及釋放連線** — spec_ios_client_join, spec_ios_client_camera_directory, spec_ios_client_whep, spec_ios_client_whip, spec_ios_client_disconnect [EXTRACTED 1.00]
- **兩種本機模型使用一次性恢復檔選擇保留推論間隔或立即續跑** — spec_runtime_resume_laya_once, spec_runtime_resume_smolvlm_once, spec_runtime_keep_timing, spec_runtime_resume_no_delay [EXTRACTED 1.00]
- **監控與設定共用單題卡片、儲存具名卡片及套用條件** — spec_analysis_prompt_cards, static_index_prompt_library, static_index_profile_library, static_js_prompt_cards_promptcards, spec_api_prompt_cards, spec_analysis_prompt_store, spec_api_prompt_history, spec_bdd_b56 [INFERRED 0.95]
- **雙路同輪配對、影像特徵分派、逐路結果與順序驗證** — spec_analysis_smolvlm_pair, src_services_analysis_analysisworker_round_pair, src_services_visual_decisions_evaluate_pair, scripts_smolvlm_model_classify_pair, spec_analysis_smolvlm_features, spec_api_source_results, spec_bdd_b53 [INFERRED 0.95]
- **個人循環錄影額度調整、覆寫確認、重查與片段輪替** — static_index_recording_limit, spec_user_manual_recording_limit, spec_api_archive_capacity, spec_api_capacity_confirmation, spec_accounts_archive_recording_limit, spec_accounts_archive_limit_confirmation, spec_testing_recording_limit [INFERRED 0.95]
- **可見分頁取樣、差分、分段、登入驗證及個人跨日回放** — spec_analysis_cv_sampling, spec_analysis_cv_absolute_difference, spec_analysis_cv_confirmation, spec_accounts_archive_cv_clock, spec_accounts_archive_cv_writes, spec_api_archive_motion, spec_accounts_archive_cv_validation, spec_accounts_archive_cv_storage, spec_accounts_archive_cv_replay [INFERRED 0.95]
- **HLS 選埠、Compose 環境、媒體發布、來源網址、登入代理和公開轉送檢查** — scripts_check_ports_check_ports, docker_compose_environment_monitor_hls_port, src_services_media_runtime_start_media, src_server_source_urls, src_services_stream_gateway_proxy_hls, scripts_docker_tailnet, spec_bdd_b41 [INFERRED 0.95]
- **同一批六情境 JPEG 的兩種模型與三種模擬來源負載** — spec_acceptance_multi_source_load, spec_acceptance_multi_source_scope, spec_acceptance_smolvlm_sources_1, spec_acceptance_smolvlm_sources_2, spec_acceptance_smolvlm_sources_3, spec_acceptance_vega_sources_1, spec_acceptance_vega_sources_2, spec_acceptance_vega_sources_3 [EXTRACTED 1.00]
- **每台相機最近五次推論、命中要求、警報確認、事件區間與畫面歷史** — spec_analysis_inference_window, spec_analysis_distinct_inferences, spec_analysis_qualifying_frame, spec_analysis_hit_threshold, spec_analysis_trigger_confirmation, spec_analysis_trigger_merge, spec_analysis_hit_history [EXTRACTED 1.00]
- **私人 HTTPS 路由、WebRTC 監聽更新、加入與收送影像** — spec_client_network_serve_route, spec_client_network_live_ice, spec_client_network_verified_join, spec_client_network_ice_gateway, spec_client_network_whip_publisher, spec_client_network_whep_reader [EXTRACTED 1.00]
- **歷史設計（2026-12-27） · 鏡頭轉向後的浮動基準校正** — spec_design_cv_changed_view, spec_design_cv_calibration_state, spec_design_cv_calibration, spec_design_cv_calibration_interruption [EXTRACTED 1.00]
- **圖譜重建依序涵蓋語意抽取、證據增補、匯出及核對** — spec_graphify_semantic_refresh, spec_graphify_supplemental_evidence, spec_graphify_shared_views, spec_graphify_graph_checks [EXTRACTED 1.00]
- **修改前主要發現** — spec_references_ui_baseline_browser_matrix, spec_references_ui_baseline_toast_blocker, spec_references_ui_baseline_small_targets, spec_references_ui_baseline_chart_scroll, spec_references_ui_baseline_hidden_metrics, spec_references_ui_baseline_palette_contrast [EXTRACTED 1.00]
- **選用模型從用途預覽、安裝確認、本機檢查到分類服務就緒** — spec_service_model_setup, spec_service_model_selection, spec_service_model_catalog, spec_service_model_check, spec_service_model_smolvlm [EXTRACTED 1.00]
- **從同來源事件保存到兩頁確認、等待封存及連續回放** — spec_accounts_archive_loop_recording, spec_accounts_archive_event_evidence, spec_accounts_archive_event_review, spec_api_event_review, spec_api_review_pending, spec_api_review_continuity, static_index_event_review, static_archive_event_review [INFERRED 0.95]
- **每路解說、主機與手機字幕及指定來源的通知狀態** — spec_analysis_source_descriptions, spec_api_source_description, spec_api_analysis_descriptions, spec_webui_experience_description_captions, spec_webui_experience_describe_controls, spec_user_manual_describe_recording, spec_bdd_b39 [INFERRED 0.95]
- **分頁聚焦、各路分析模式、個人多路錄影與事件查詢** — spec_situation_room_source_identity, spec_situation_room_local_view, spec_situation_room_global_ai, spec_situation_room_account_recording, spec_situation_room_offline_fallback, spec_situation_room_event_timeline [INFERRED 0.95]

## Communities (144 total, 16 thin omitted)

### Community 0 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.06
Nodes (59): 分析字幕預設開啟並保存於 temp/analysis-settings.json, VLM direct｜首次 YES 建立事件，連續 YES 決定通知, POST /api/analysis/config｜連續分析、每輪等待、字幕及 VLM 通知次數, B59｜預設分析字幕、關閉偏好保存及連續 YES 通知範圍, 通知前的連續 YES 次數與分析字幕偏好, 設定 → 分析模式｜VLM 與 JEV 共用連續分析和每輪等待, 啟用簡訊或 Webhook 的 VLM 條件監控才顯示連續 YES 次數, on_stream_chunk() (+51 more)

### Community 1 - "遠端影格取樣、串流與行動裝置整合測試"
Cohesion: 0.07
Nodes (12): test_camera_thread(), verify_gst_latency(), verify_latency(), prepare_capture(), scene_change(), scene_signature(), get_audio_devices(), fresh() (+4 more)

### Community 2 - "JEV 分數門檻與五次推論靈敏度"
Cohesion: 0.08
Nodes (46): applyProfile 範例｜SmolVLM 人物與煙霧 65%、五次命中三次, ANALYSIS.md · 影像分析與事件, 固定最近五次推論，每台相機、設定世代與情境獨立判斷, same_scores｜逐路比較全部啟用情境的連續同分筆數, score_threshold｜所有 JEV 相機及情境共用分數門檻, sequence｜逐路取得新推論才遞增, 確認事件時回溯視窗內最早命中, 後端負責計數，前端只呈現結果 (+38 more)

### Community 3 - "舊版 MediaMTX 路徑預設"
Cohesion: 0.03
Nodes (71): pathDefaults, fallback, maxReaders, overridePublisher, playback, record, recordDeleteAfter, recordFormat (+63 more)

### Community 4 - "舊版 MediaMTX 全域設定"
Cohesion: 0.03
Nodes (69): api, apiAddress, authHTTPAddress, authJWTJWKS, authMethod, encryption, hls, hlsAddress (+61 more)

### Community 5 - "多路推論、畫面解說與事件錄影"
Cohesion: 0.07
Nodes (29): describe｜VLM 畫面解說、獨立問題與逐路字幕, 單次分析只取主機指定來源, 各相機最新一次完整解說與字幕, GET／POST /api/settings/decisions｜模式、情境、問題與快速編輯, 解說問題 question｜省略沿用、空字串重設, source_results[source_id].description｜每台相機最多 4000 字, B39｜逐路解說不因 YES 或音量觸發，切回監控復原, VLM 解說模式僅顯示錄影 (+21 more)

### Community 6 - "事件預覽與封存等待"
Cohesion: 0.10
Nodes (48): B43｜封存前點選、取消等待、預約播放或僅看預覽, 兩次實機觸發各跨三段｜前後各 10 秒，解碼 600 幀, 重啟後 16.033 秒錄影缺口｜區間分開，查詢空檔無錯配, 本機自訂事件離線回放｜4 個樣本、1.30 秒，前後各 10 秒，跨三段解碼 639 幀, 16:04:44 自訂事件 31.66 秒、22 個達標樣本｜跨 6 段解碼 1,550 幀, 存好後自動播放｜預約、靜音預覽與尾段等待, 封存等待｜每秒重查，目標終點後留 15 秒，最多約 27 秒, 監控與個人事件共用 review｜trigger、start、end、clips 與 frame (+40 more)

### Community 7 - "平台操作驗收步驟"
Cohesion: 0.05
Nodes (60): auditProblems(), playbackSample(), accessible(), args, assert, attempts, base, button() (+52 more)

### Community 8 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.05
Nodes (53): 2026-12-27 合成畫面｜監控動效與 CV 疊圖示範, 離線規格搜尋、完整圖譜和合成示範, 明暗影片與狀態可及性驗收, P3 Ant Design 僅補充元件行為與回饋, Ant Design · Data display, Ant Design · Feedback, Ant Design · Layout, P1 Apple HIG 視覺與無障礙 (+45 more)

### Community 9 - "分析類別、模型與即時設定"
Cohesion: 0.10
Nodes (51): 本機條件切換確認｜711 ms，複測 707 ms, 直播中切換模型｜同一播放器與目前生效設定, 管理員 POST /api/settings/profile｜整組套用, B10｜分析忙碌或引擎不可用時保留原設定, B30｜模型與文字快速切換，共用原直播並自動保存最後有效選擇, 點模型名稱進入分析模式，保留直播與自動套用, 保留原直播與啟停控制，切換中標出目前生效組合, 管理員依 CV、VLM 或 JEV 分層設定並自動更新 (+43 more)

### Community 10 - "共享狀態與主機回歸"
Cohesion: 0.05
Nodes (40): 最新影格與共享解碼｜避免排隊及重複解碼, 查詢入口｜AnalysisWorker、SigLIP、WHEP 與 AppState, USB 擷取、遠端影格與編碼, AnalysisThread, build_status_payload(), emit_inference_stream_update(), get_frame_for_selected_source(), put_latest() (+32 more)

### Community 11 - "GStreamer 串流與影格取樣"
Cohesion: 0.05
Nodes (12): get_shared_state(), run(), __init__(), run(), get_cached_metrics(), show_stats(), sync_sound_thread(), SoundDetectionThread (+4 more)

### Community 12 - "事件時間軸、縮放與回放"
Cohesion: 0.11
Nodes (47): 區間亮邊｜先逐事件判斷已封存影片交集再聚合, API.md · HTTP 與事件契約, GET /api/monitor/timeline｜管理員按來源查詢至多七天的觸發區間, 所有相機｜逐路查詢 mode=all 並合併 AI 與個人 CV, GET /api/monitor/timeline/cameras｜歷史來源 ID, 監控時間軸 footage｜帳號與相機可回放的連續區間, GET /api/monitor/timeline｜主機區間 video 與分頁 footage, B48｜時間軸縮放錨點與區間錄影亮邊 (+39 more)

### Community 13 - "影片回放與事件時間軸"
Cohesion: 0.08
Nodes (45): 錄影與權限回歸｜隔離 ARM64 161 項及 Node.js 15 項通過, 兩頁隔離 Chromium 回放驗收｜Docker 179 項、Node 15 項通過, 先前 22 時 Chromium 回放驗收｜跨段、調速與按需開啟事件, 時間軸驗收｜Docker 176 項、Node 15 項及隔離 Chromium 操作, 同來源 AI 事件｜每批 50 筆摘要，選取才載入單筆明細與截圖, GET /api/archive/event/{event_id}｜選取後取得單筆證據與 review, B22｜跨段循環播放、停錄尾段解碼和帳號隔離, B23｜事件列、鍵盤或標記選取後才取單筆明細與截圖 (+37 more)

### Community 14 - "行動裝置與服務整合測試"
Cohesion: 0.09
Nodes (10): ACCOUNTS_ARCHIVE.md · 帳號、循環錄影與事件回放, ARCHITECTURE.md · 系統架構, 帳號、錄影容量、循環分段與回放模組, MODULES.md · 模組與修改入口, PROJECT_MAP.md · VLM Monitor 專案導覽, 系統 GPU 與 Laya 效率入口, 自訂提示、畫面解說、模型安裝與串流分流入口, 帳號、錄影、回放和匯出入口 (+2 more)

### Community 15 - "HTTP 操作與事件契約"
Cohesion: 0.09
Nodes (47): 先前 22 時錄影更新｜SQLite 與串流正常，當輪正式錄影關閉, 先前 22 時回放驗收｜實體 iPhone、長期滿碟及突發斷電復原待測, 同帳號逐路開啟錄影，可同時錄製多台相機, GET /api/archive 與 POST /api/archive/config｜帳號、來源和錄影模式, GET /api/archive/frame/{frame_id} 與 UTC 日非同步縮時匯出, GET /api/archive/recording｜依來源列出 recordings, 主機首屏監控與多路影像, 多路共用帳號容量，無聲循環影片須封存後才能播放 (+39 more)

### Community 16 - "帳號及媒體契約測試"
Cohesion: 0.10
Nodes (35): B05｜心跳不等於媒體就緒｜409 與 503, B06｜不合法的發布註冊應拒絕, B07｜模型發現一致且手機快照排除敏感資料, scrape_web_page(), active_image_provider(), admin(), anonymous(), check_contract() (+27 more)

### Community 17 - "個人錄影與容量管理"
Cohesion: 0.10
Nodes (12): 儲存用量單次掃描｜中位數 106.73 ms 降至 26.02 ms, 帳號與來源複合主鍵、獨立錄影寫入器與共用容量, 依 UTC 日期匯出取樣影格的 12 fps 縮時 MP4 與 JSON, MediaMTX → FFmpeg 串流複製 → 個人 Archive 封閉片段, B15｜容量限制、硬連結去重及來源隔離, Archive, StorageFull, Recorders (+4 more)

### Community 18 - "JEV 背景安裝與狀態回報"
Cohesion: 0.10
Nodes (30): Installer, WeightProgress, GET／POST /api/settings/decision-install｜管理員本機判斷模型安裝, 安裝狀態｜idle、running、failed、ready, B46｜本機 JEV 安裝進度、重試與明確選用, 分析分類上方的安裝工作區, 設定頁安裝本機判斷模型｜使用者級 systemd 服務, 安裝並啟動｜全主機同時一件背景工作 (+22 more)

### Community 19 - "桌機 GPU 監測與主機分類器設定"
Cohesion: 0.09
Nodes (27): NVIDIA_DRIVER_CAPABILITIES, NVIDIA_VISIBLE_DEVICES, environment, runtime, services, llm-monitor, 原監控容器 GPU 為 null｜Orin 的 nvidia-smi 使用率為 N/A, Jetson GPU 整機取樣｜24 對讀值的絕對差中位數 0.75 個百分點 (+19 more)

### Community 20 - "SmolVLM CUDA 裝置與原生精度"
Cohesion: 0.12
Nodes (31): classify(), classify_pair(), connect_image_features(), _image(), load(), _questions(), Laya Vision / SmolVLM 第六題｜暖機中位 0.396 秒，出現分數 70.16, 多來源推論負載｜1、2、3 路離線 JPEG 各 24 輪 (+23 more)

### Community 21 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.06
Nodes (33): 卡片邊界差最多 1 CSS px, Carbon 13 級間距 2–160 px, 命中與未命中共用色票及文字形狀, 操作區中心、邊緣與四個導覽入口檢查, 提示收起與對話框焦點復原, 每輪修改與驗收方法, Apple 文字角色與繁中字體, 介面修改前核對設計規範與驗收紀錄 (+25 more)

### Community 22 - "來源註冊與解除分享"
Cohesion: 0.10
Nodes (34): agx-local、camera 與遠端 ID 對應, _change_source(), disconnect_source(), emit_sources_update(), ensure_selected_source_thread(), ensure_valid_selected_source(), get_sources(), heartbeat_source() (+26 more)

### Community 23 - "Laya 與 Qwen 分類服務"
Cohesion: 0.15
Nodes (34): 平台驗收紀錄｜2026-12-28 Agent API、無人值守 CV 與平台回歸, 先前 57 段｜寶寶 60 × 2，無已確認哭鬧正例，誤報 1/55, 既有室內雜物情境｜45 × 3，保留 30 秒合併, 探索性人工檢視｜人 70 × 2，命中 12/14, 探索性人工檢視｜寵物 50 × 2，命中 2/6 升至 3/6, FIRESENSE 原始資料說明與 Kaggle 資料鏡像, FIRESENSE 與一般畫面｜57 段、837 張影格的 SmolVLM 六題評估, 火焰 70 × 2 改為 67 × 2｜調參組 6/7 升至 7/7，保留組維持 4/4 (+26 more)

### Community 24 - "模型準備與視覺服務驗證"
Cohesion: 0.10
Nodes (17): main(), main(), worker_stats(), main(), 離線模型基準｜冷啟動 6971 ms，後 10 次中位數 421.5 ms, 排程、影像模式與外部模型介面, benchmark_decisions 離線 SigLIP 2 基準, benchmark_laya.py --repeat 3｜隔離 Laya 工作程序與合成 JPEG (+9 more)

### Community 25 - "服務安裝與模型檢查"
Cohesion: 0.09
Nodes (30): README · VLM Monitor 快速入門, 首次啟動｜./run.sh 選 w 與 docker-first --dry-run, Docker 安裝、USB 相機與本機首次設定, 模型選擇｜./run.sh models、menu p 與 --dry-run, CV、直接讀圖、兩階段文字分類與畫面解說, 選用 Jev 圖像、Ollama、vLLM 與 Qwen 分類, 預設本機 SigLIP 2 情境比對, OLLAMA_HOST (+22 more)

### Community 26 - "分頁焦點與最新推論結果"
Cohesion: 0.12
Nodes (32): 分頁聚焦、逐路分析模式與個人多路錄影, camera-modes.json｜按來源保存模式，共用情境與排程, POST /api/settings/camera-mode｜來源、版本及模式, source_results｜每路取樣、完成時間、速度與推論結果, B51｜USB 與手機逐路切換、焦點結果、FPS 與毫秒數, B52｜同帳號雙路錄影、所有相機分列與獨立停錄, P11｜逐路模式、焦點結果與推論速度、所有相機事件分列, 管理員按相機設定 CV、VLM、JEV 或關閉 (+24 more)

### Community 27 - "私人 HTTPS 與 Tailscale 路由檢查"
Cohesion: 0.14
Nodes (28): activate_ice(), matches(), configure(), enable_serve(), 舊埠公開轉送風險｜改用 15050 與 18889, GET /api/share 及 /api/share/qr.svg, CLIENT_NETWORK · 手機連線與 WebRTC, 監控中更新 MediaMTX 的 WebRTC 監聽位址 (+20 more)

### Community 28 - "來源註冊與解除分享"
Cohesion: 0.06
Nodes (27): api(), assets(), demo_account(), page(), qr(), status(), route(), 隔離測試站與合成資料 (+19 more)

### Community 29 - "SigLIP 2 本機情境評分"
Cohesion: 0.12
Nodes (22): main(), AnalysisWorker、SigLIP 2 與 Jev 入口, Docker 預設 SigLIP 2，區分 parallel_decision 與 Jev, analyze_frame(), custom_definitions(), validate_results(), classify(), encoder() (+14 more)

### Community 30 - "Laya 與 Qwen 分類服務"
Cohesion: 0.11
Nodes (20): classify(), load(), Request, unload(), CameraPair, classify(), classify_text(), dispatch() (+12 more)

### Community 31 - "HLS 備用埠與同源代理"
Cohesion: 0.13
Nodes (25): configure_monitor_privileges(), docker-access.sh script, 調整限制時序後容器 healthy，USB、MediaMTX 與 SigLIP 2 就緒, 2026-12-28｜Docker 啟動與相機串流驗收, 主機 HLS 18888｜MediaMTX v1.21.1 與 Flask 代理回 200, docker-default｜UID 1000、NoNewPrivs=1 與零有效 capabilities, Snap Docker 29.10.0｜AppArmor 拒絕 docker-init，退出碼 255, B17｜媒體啟動、退避重啟與埠衝突 (+17 more)

### Community 32 - "模型情境問題與自訂條件"
Cohesion: 0.15
Nodes (28): 具名自訂情境｜穩定 ID、顯示名稱與可觀察條件, image_questions｜依本機影像模型選擇情境問句, JEV｜多情境判斷類別, 管理員核對所選模型實際使用的問題, POST /api/settings/profile 的 custom_scenarios 定義, GET /api/settings/decisions｜唯讀 image_questions, B33｜具名情境確認、重載、停用、改名與移除, B36｜核對 SmolVLM 和 Vega 實際問句與自訂條件 (+20 more)

### Community 33 - "串流分段與循環錄影"
Cohesion: 0.14
Nodes (23): 排程、決策、引擎與提示詞持久化, B25｜同輪先取各路新幀、授權撤回與焦點結果隔離, B27｜CUDA 批次、一次性恢復與五項連續量測, ANALYSIS_MODE、SIGLIP_THREADS 與設定優先權, RUNTIME.md · 執行環境與持久化, keep-timing｜一次性恢復本機監控時保留推論間隔, MONITOR_DATA_DIR 與 MONITOR_RUNTIME_DIR 掛載, resume-laya-once｜一次性恢復本機 Vega 持續監控 (+15 more)

### Community 34 - "HTTP 操作與事件契約"
Cohesion: 0.07
Nodes (34): capacity(), thumbnail(), rewrite_location(), decision_install(), proxy_webrtc(), GET /api/sources · listSources, POST /api/sources/register · legacyRegister, POST /api/sources/select · legacySelect (+26 more)

### Community 35 - "模型準備與視覺服務驗證"
Cohesion: 0.07
Nodes (10): init_archive(), frame(), test_gstreamer_only_sends_the_sample_branch_to_python(), test_host_snapshot_must_be_private_https(), serve(), generate(), pull(), seed_cameras() (+2 more)

### Community 36 - "Docker 相機裝置掛載"
Cohesion: 0.06
Nodes (34): ALLOW_JEV_IMAGES, ANALYSIS_MODE, ARCHIVE_MIN_FREE_MB, ARCHIVE_QUOTA_MB, ARCHIVE_RETENTION_DAYS, ARCHIVE_TOTAL_MB, AUTH_ALLOWED_EMAILS, AUTH_PUBLIC_URL (+26 more)

### Community 37 - "USB 熱插拔、插孔識別與多路影像擷取"
Cohesion: 0.10
Nodes (21): VIDEO_DEVICE, 多台 USB 與手機同時觀看｜首次主鏡頭偏好, Tailscale 掃碼、WHEP 觀看與 WHIP 分享, SERVICE_BIND, docker-service.sh script, POST /api/devices/switch｜切換既有擷取管線, GET /api/devices/video｜devices、current 與 sources, docker-setup、本機管理與私人手機入口 (+13 more)

### Community 38 - "Ollama 本機視覺能力與安裝"
Cohesion: 0.19
Nodes (29): 新增 Ollama 本機視覺模型｜目錄、模型名稱與明確切換, --actions-only｜安裝、切換、麥克風、通知、QR、相機與匯出恢復, 瀏覽器下載 Qwen3.5 0.8B 後手動切換, 操作恢復回歸｜258 項離線 Python 測試及 4 組前端測試, B60｜新增本機 Ollama 模型、查看進度與明確切換, Ollama 選單新增本機模型，下載與切換分開, 模型選單新增 Ollama 模型、顯示各層進度及重新查詢, Ollama 官方視覺模型目錄 (+21 more)

### Community 39 - "用戶端即時監控與多語介面"
Cohesion: 0.19
Nodes (32): GET /api/v1/cameras｜analysis.descriptions 依來源 ID 提供字幕, 切換分頁與縮圖訂閱管理, 手機操作回歸｜慢速重試、按下期間來源更新與光效邊界, 手機點縮圖或下方按鈕放大畫面, 觀看分頁只呈現主機聚焦鏡頭的狀態, 主機與手機按相機顯示畫面解說字幕, 多相機總覽、放大觀看與 HLS 相容模式, focused-view｜放大觀看與播放設定 (+24 more)

### Community 40 - "VLM 單題條件與回覆判斷"
Cohesion: 0.14
Nodes (29): 分數柱只顯示當次 present 分數乘以 100, 警報圓點與輔助文字皆採後端狀態, JEV 時間軸只列情境, JEV 當次分數、水平門檻虛線與警報標記, 時間軸事件種類與列名, 自訂情境的卡片、分數欄與時間軸列, 判讀當次柱高與紅點，不列歷史格, 快速勾選情境｜X 軸僅保留啟用項目 (+21 more)

### Community 41 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.15
Nodes (24): 歷史紀錄｜2026-12-27 的 CV 方法與顯示方式已取代, Chromium 單執行緒載入與影像編碼量測, 歷史紀錄｜2026-12-27 異動、回答與影像語意 · 原先的 CV, 異動、回答與影像語意 · 原先的 VLM, 異動、回答與影像語意 · 圓圖桌面版, 異動、回答與影像語意 · 圓圖手機版, 歷史紀錄｜2026-12-27 異動、回答與影像語意 · 異動區間, 2026-12-27 異動、回答與影像語意驗收 (+16 more)

### Community 42 - "共享狀態與主機回歸"
Cohesion: 0.09
Nodes (23): health(), SmolVLM 精度選擇測試｜保留 CUDA 裝置, tags(), version(), result(), test_bundled_ollama_only_accepts_local_systemone_service(), test_distribution_and_identity_validation(), test_mode_atomic_switch_and_busy() (+15 more)

### Community 43 - "Ollama 本機視覺能力與安裝"
Cohesion: 0.09
Nodes (20): 安裝界線｜Ollama 0.21.0 試用 Qwen3.5 0.8B 回覆 412, 本機情境模型、VLM 問題與安裝就緒確認, install｜本機 JEV 或 Ollama 安裝, GET／POST /api/settings/ollama/install｜Ollama 預設倉庫的本機模型, 模型下載狀態與目前分層的 percent, B20｜Laya、視覺模型加 Qwen 與本機安裝權限, 固定版 Laya 內部介面與 Ollama 小模型相容性, 待驗｜Llama 3.2 Vision 11B 和較小 Qwen 型號 (+12 more)

### Community 44 - "介面語言、儲存與提示"
Cohesion: 0.21
Nodes (29): B45｜繁中瀏覽器首次顯示英文，切換後重整及跨頁同步, B45｜初始英文、跨分頁翻譯、偏好保存與英文 Docker 引導, 版面、語系與文案｜共用樣式、i18n.js、locales.js, 工作台、手機端、設定與本地化, P10｜初始英文介面、繁中與英文偏好及主機啟動引導, ./run.sh up --dry-run｜英文啟動引導與唯讀預覽, vision-browser.cjs --locale-only｜語言、儲存及跨分頁更新, 切換語言｜初始英文、瀏覽器儲存與同源分頁同步 (+21 more)

### Community 45 - "VLM 單題條件與回覆判斷"
Cohesion: 0.17
Nodes (27): 隔離介面驗收｜共用直播、過時回應、更新重試與雙相機提示, 模型即時切換驗收｜兩次合成紅圓皆為 YES、NO、YES, 各相機偵測狀態｜綠框偵測、紅框確認事件, direct｜單題條件監控、custom 事件與通知, 焦點相機在記憶體保留最近七次推論, 警報只依後端 active，分數圖不顯示歷史方格, parse_verdict｜只採用完整回答開頭的 YES 或 NO, source_results｜逐路完成時間、模式、分數、耗時及觸發視窗 (+19 more)

### Community 46 - "JEV 分數門檻與五次推論靈敏度"
Cohesion: 0.19
Nodes (31): 主機狀態及行動端 analysis 的 decision_window, 管理員 POST smoothing｜one、quick、standard、steady、five, GET /api/settings/decisions｜smoothing_presets 與 smoothing_default, 管理員以 smoothing_default 取得預設 standard, smoothing_presets 回傳固定五次推論的五種命中選項, 主機狀態和行動端提供推論視窗與判定結果, decision_result.triggers 的歷史判定與命中分子, 舊 trigger_rules 載入時忽略，舊頁提交回 400 (+23 more)

### Community 47 - "模型準備與視覺服務驗證"
Cohesion: 0.15
Nodes (13): evidence(), add(), identifier(), main(), route_handlers(), save(), supplemental(), verify() (+5 more)

### Community 48 - "HLS 備用埠與同源代理"
Cohesion: 0.12
Nodes (18): MONITOR_HLS_PORT, check_port(), check_ports(), GET /proxy/hls/{path}/index.m3u8｜已登入工作階段, 同源 WHEP、WHIP 與 HLS 代理, MediaMTX HLS｜本機 TCP 8888 或 18888, 管理站 15050、媒體 loopback 與私人 ICE 8189, MediaMTX WebRTC 訊號｜TCP 18889 (+10 more)

### Community 49 - "相機取樣與推論封裝"
Cohesion: 0.13
Nodes (12): OllamaResponse, AlertState, InferenceEngine, InferenceResult, OllamaClientProtocol, DummyCamera, DummyClient, _jpeg_bytes() (+4 more)

### Community 50 - "MCP 工具與限時金鑰管理"
Cohesion: 0.09
Nodes (9): main(), manage(), origin(), 語音 Agent 與 HTTP 工具｜授權、日誌、MCP、整合測試, route_path(), Device, _identify(), test_bridge_rejects_unsafe_origin() (+1 more)

### Community 51 - "登入、相機與服務端點"
Cohesion: 0.11
Nodes (21): 回歸修正｜離線停錄、登出清理與重啟埠檢查, B01｜匿名健康狀態與首次設定碼失效, B02｜登入、CSRF 更新及登出撤銷, B03｜member 僅維護自己的發布來源, B13｜停止分享、失聯或登出使 AI 回到主機, B14｜個人錄影隔離與離線停錄, P03｜私人 QR、登入觀看與主動分享, test_preflight_distinguishes_live_listeners_and_a_recently_closed_service() (+13 more)

### Community 52 - "手機發布與前端互動驗證"
Cohesion: 0.09
Nodes (19): 2026-12-25 GPU 與 Laya 更新驗證｜Docker 171 項、Node 三組及隔離 Chromium 監控介面通過, 更新前離線回歸｜139 項後端測試與 15 項 Node.js 測試, 晚間模型與串流回歸｜ARM64 Docker 154 項與三組 Node.js 測試通過, P07｜原生用戶端透過 v1 發現相機與功能, v1 相機契約、各自播放器與按帳號錄影, 無網路測試容器、pytest-bdd 與 Node 測試, 待開發及驗證｜iOS 背景、音訊路由、身分更新與 VoiceOver, assert (+11 more)

### Community 53 - "行動裝置與服務整合測試"
Cohesion: 0.11
Nodes (21): project-spec-onboarding 專案文件導覽技能, 介面修改前核對設計規範與驗收紀錄, 文件索引｜依讀者與工作查找現行規格, 交接查閱順序｜行為、執行方式、結果與限制, 使用者、管理員、設計、開發與行動端的閱讀路徑, 平台變體與人工可及性判讀, KNOWN_ISSUES · 已知限制和驗證界線, 歷史實測｜2026-09-26 x86_64 與 RTX 2080 Ti (+13 more)

### Community 54 - "SigLIP 2 本機情境評分"
Cohesion: 0.15
Nodes (19): JetPack 6 隔離 Ollama 0.40.26｜Laya 421M 文字判斷, Qwen 兩階段合成紅圓｜單次冷啟 98.7 秒, qwen3.5:latest 讀圖逾時｜並行監控與錄影, ollama_laya｜視覺觀察與 Ollama Laya 文字判斷, 本機 /v1/systemone｜Ollama Laya 文字服務, parallel_decision｜視覺模型與獨立 Qwen2.5 文字分類器, B32｜SmolVLM 直接讀圖，Ollama Laya 只判斷文字, 歷史 RTX 2080 Ti 五項分類樣本｜1128 ms (+11 more)

### Community 55 - "影片回放與事件時間軸"
Cohesion: 0.21
Nodes (26): 錄影回放｜按日期交集顯示跨日異動, GET /api/archive/playback｜跨日異動起訖與事件明細, GET /api/archive/playback｜帳號及相機限定的實際時間範圍, /archive?source_id=...&at=...｜依本地日期定位帳號自己的錄影, 依本地日期拖曳時間軸、前後跳 10 秒、0.5 至 4 倍速及全螢幕, playback(), 事件時間軸、標記、事件計數與列表, 錄影頁｜replay.js 與 archive.js 的異動回放 (+18 more)

### Community 56 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.14
Nodes (26): AI 智能監控開關、監控流光與警報紅框, 每幀耗時、推論速率、整機 GPU 與 RAM, 原位開關高 48 px，啟停各一次僅送兩次請求, 監控保留即時判讀，設定顯示效能與上次結果, 每帳號至多八組模型模式摘要，排除影像與提示詞, 唯一啟停開關與已確認狀態, 更新後時間軸上緣變化至多 1 CSS px, 歷史紀錄｜2026-12-27 監控開關、時間軸與舊版靈敏度標示 (+18 more)

### Community 57 - "相機快照、工作階段與用戶端契約"
Cohesion: 0.09
Nodes (21): /api/v1/session 與 /api/v1/cameras 快照, 匿名 /healthz 服務探測, Socket.IO 狀態、來源、推論片段與指標, v1 相機快照與 MediaMTX ready 狀態, client_network(), get_service_info(), display_settings(), active_provider() (+13 more)

### Community 58 - "OpenCV 與相機測試替身"
Cohesion: 0.11
Nodes (7): CameraError, CameraSource, _encode_jpeg(), FrameCapture, MockCamera, OpenCVCamera, test_mock_camera_produces_frames()

### Community 59 - "VLM 單題提示詞與具名卡片"
Cohesion: 0.22
Nodes (20): VLM direct｜監控和設定共用單題提示詞卡片, PromptStore｜具名卡片、現用提示與最近 50 題分開保存, POST /api/prompt/cards｜管理員新增、編輯或移除具名卡片, 提示詞 API｜取得現用條件、歷史與管理員的具名卡片, B56｜YES / NO 內建、具名、近期卡片與跨頁條件同步, YES / NO 五張內建提示卡與下一輪套用, 新增卡片、儲存並套用及近期問題, 共用卡片｜選取提示、回到輸入欄與自動儲存 (+12 more)

### Community 60 - "Docker 啟動權限與 Snap 相容性"
Cohesion: 0.10
Nodes (26): context, target, CAMERA_DEV_ROOT, interval, retries, start_period, test, timeout (+18 more)

### Community 61 - "聚焦相機的連續變化熱圖"
Cohesion: 0.17
Nodes (24): B44｜九項影格測試與 1440、390 px 熱圖不覆蓋直播, 2026-12-28｜短事件、獨立熱圖與語言驗收, 264 項隔離 Python 測試、npm、Chromium 與 Docker 重建, ChangeMap｜聚焦相機的連續變化熱圖，最高每秒 12 張, 首張、換來源、時間不增或間隔超過 1.25 秒時清空熱圖, ChangeMap 色階｜1、2、3 倍敏感度門檻, Web Worker → 聚焦相機相鄰取樣 → 獨立變化熱圖, B44｜相鄰取樣熱圖與事件歷史分開，不覆蓋 WebRTC (+16 more)

### Community 62 - "相機取樣與推論封裝"
Cohesion: 0.16
Nodes (7): PromptHistory, PromptHistoryEntry, PromptStore, RiskPrompt, DummyPromptStore, test_load_creates_default(), test_update_increments_version()

### Community 63 - "本機視覺情境與模型回歸測試"
Cohesion: 0.17
Nodes (16): 離線 ONNX 合成圖回歸與 Jev 模擬邊界, Jev 只並行傳送已確認的相機，每輪最多四個請求, TypeSafe Jev 影像預覽與 jev_image_choice, TypeSafe System One 圖像 API 預覽, B08｜Jev 雙重授權、來源世代及撤回, VLM Monitor 產品需求｜P01 至 P11, P04｜本機免雲端金鑰與 Jev 雙重同意, 待驗｜Jev 官方圖像 API、版本、錯誤和成本 (+8 more)

### Community 64 - "Laya Vision 權重和影像批次"
Cohesion: 0.20
Nodes (20): classify(), load(), HF_HOME, start-decision.sh script, Jetson 自訂第六題｜紅色矩形合成影像與五項內建情境, Vega / Qwen3.5-0.8B 第六題｜暖機中位 1.319 秒，出現分數 85.89, 2026-12-25 Jetson AGX Orin 32 GB｜Laya 0.6.0、VegaML 0.20.8 本機基準, 2026-12-25 正式同版 CPU FP32 三執行緒｜冷啟五項 66.612 秒，暖機中位數 35.427 秒 (+12 more)

### Community 65 - "登入、相機與服務端點"
Cohesion: 0.09
Nodes (21): Google OpenID Connect 登入與同信箱連結, init_accounts(), callback(), google_login(), guard(), info(), login(), logout() (+13 more)

### Community 66 - "本機 MediaMTX 設定"
Cohesion: 0.08
Nodes (22): source, api, apiAddress, source, hlsAddress, hlsAlwaysRemux, hlsSegmentDuration, hlsVariant (+14 more)

### Community 67 - "模型準備與視覺服務驗證"
Cohesion: 0.14
Nodes (7): digest(), install(), digest(), fetch(), install(), classifier(), ensure_mediamtx()

### Community 68 - "個人 CV 異動寫入及時間軸"
Cohesion: 0.19
Nodes (20): CV 畫面變化｜人物進出、鏡頭移動與個人錄影, 隔離錄影資料庫｜身分、版本、重送與刪除, 分頁時間軸｜motion_session 與 Unix 秒校時, archive_events 與 archive_motion 的關聯和清理, Archive.save_motion｜錄影版本、身分與終點檢查, 異動確認、約每兩秒更新與結束補送, POST /api/archive/motion｜建立或延長錄影異動區間, 相同異動 ID 僅能延長區間 (+12 more)

### Community 69 - "服務安裝與模型檢查"
Cohesion: 0.20
Nodes (18): run.sh script, health(), install(), verified(), setup-decisions.sh script, install_library(), ready(), verify_library() (+10 more)

### Community 70 - "VLM 單題條件與回覆判斷"
Cohesion: 0.18
Nodes (23): 快速切換五項至三項｜時間軸垂直位移 0 px, 自訂情境第六欄｜隔離瀏覽器流程與 320 px 時間軸位移 0, 舊版手動套用驗收｜分層設定、還原、重試與重新載入, 1440 與 390 寬度驗證｜VLM 單題提示詞、解說和模型入口, 視窗版圖表驗收｜1440、390、320 px 時間軸位移均為 0 px, B19｜VLM 單題提示歷史與獨立畫面解說, B31｜情境重算時分布圖、明細與時間軸位置固定, 五項切成三項的圖表與時間軸位置回歸 (+15 more)

### Community 71 - "Agent 存取範圍與憑證撤銷"
Cohesion: 0.22
Nodes (21): tools_for(), 2026-12-28｜Agent API 五種權限共 44 個工具與主機 CV 驗收, Bearer 限制、管理員角色與金鑰期限, getCapabilities、cameras、getMetadata｜工具及狀態探索, create、list｜管理員互動登入與限時金鑰檔, Agent 操作權限｜必要 read 與七種額外授權, revoke KEY_ID｜撤銷後下一次請求回 401, devices｜相機、麥克風與聲音偵測 (+13 more)

### Community 72 - "行動裝置與服務整合測試"
Cohesion: 0.15
Nodes (11): SSH 僅轉送 HTTP，隔離機內 WHEP 實收 36 幀, WHEP 接收、工作階段釋放與 HLS 備援, v1 相機目錄與 ready 三態, IOS_CLIENT.md · iOS 用戶端 MVP 串接規格, 待驗收的 iPhone 權限、中斷與背景恢復, 私人 /join、同源 Cookie 與登入, WHEP recvonly 與 HLS 相容播放, WHIP sendonly 與來源續約 (+3 more)

### Community 73 - "Laya Vision 權重和影像批次"
Cohesion: 0.17
Nodes (19): 單一 FFmpeg 錄影程序｜100 次 RSS 取樣中位數 44.2 MiB、最高 47.6 MiB, 09:09:08 批次 GPU｜66.9 秒完成 99 輪，零失敗, 09:03:47 逐題 GPU｜完成間隔中位數 16.940 秒, 2026-12-26 開啟錄影前｜Jetson AGX Orin 32 GB，CUDA BF16 五項持續監控, 2026-12-25 正式 Laya｜五項情境與 5 秒等待，兩輪耗時 21.333 和 37.360 秒, 2026-12-25 正式 Laya｜40 筆 POST /laya 全部 HTTP 200，額外負載前回覆間隔中位數 26.897 秒, 09:54:23 更新後仍錄影｜93.2 秒 116 輪，中位 0.755 秒，P95 1.221 秒, 09:35:32 已開錄影｜93.2 秒 125 輪，中位 0.738 秒，P95 0.921 秒 (+11 more)

### Community 74 - "雙路 Agent 控制及錄影下載"
Cohesion: 0.18
Nodes (21): 720p30 H.264 實測｜兩段 10 秒正片與 0.27 秒停錄尾段, MCP 下載｜每次建立不同檔名並清除中斷檔案, UTC 每日縮時影片與時間清單下載, 從異動時間找出可下載的封存片段, 事件及錄影時間倒序、區間重疊與游標分頁, 同源影片下載｜download=1、HTTP Range 和 206, media｜個人媒體與匯出清單下載, GET /api/agent/events、recordings 與 recordings/{clip_id} (+13 more)

### Community 75 - "模型情境問題與自訂條件"
Cohesion: 0.13
Nodes (19): getSettings、setCameraMode 與 applyProfile｜核對來源及版本, control｜監控、模型、提示詞與主機 CV, setMonitoring 與 triggerInference｜以新完成時間或日誌驗證, GET /api/settings/decisions?source_id=…｜按來源查詢詳細設定, apply_profile(), decision_blocker(), decision_settings(), _preserve_trigger_settings() (+11 more)

### Community 76 - "Laya 運算裝置與效率測試"
Cohesion: 0.13
Nodes (5): OllamaClient, OllamaError, test_catalog_uses_declared_vision_capability(), test_qwen_has_a_bounded_context_and_visible_answer(), respond()

### Community 77 - "GStreamer 串流與影格取樣"
Cohesion: 0.13
Nodes (3): encode_audio(), encode_image(), GeminiHandler

### Community 78 - "Laya 與 Qwen 分類服務"
Cohesion: 0.19
Nodes (16): 安裝引導回歸｜入口、確認與取消、未知模型、指定安裝和預覽, 2026-12-27 發布檢查｜252 項 Python 測試與 4 組前端測試檔通過, checkout(), run(), test_check_missing_files_is_read_only(), test_confirm_only_the_selected_classifier(), test_first_ollama_download_precedes_activation_and_preserves_profile(), test_first_run_preview_and_headless_never_change_host() (+8 more)

### Community 79 - "CV 異動與回放驗收"
Cohesion: 0.20
Nodes (15): AbsoluteDifference｜RGB 平均絕對差與多間隔加權, 整體分數與近期分數共用面積分母, CV 五段敏感度｜RGB 門檻與最低加權面積占比, CV 敏感度高｜平均絕對差 27、面積占比 0.009, CV 敏感度低｜平均絕對差 45、面積占比 0.030, CV 敏感度中（預設）｜平均絕對差 36、面積占比 0.018, CV 敏感度極高｜平均絕對差 19、面積占比 0.004, CV 敏感度極低｜平均絕對差 55、面積占比 0.045 (+7 more)

### Community 80 - "分頁 CV 取樣與熱圖"
Cohesion: 0.23
Nodes (16): 瀏覽器 CV｜每路約每 250 ms 做一次事件判定，長邊最多 320 px, 可見分頁的 CV 與其他來源的主機 AI 並行, 每路約每秒判定四次，聚焦熱圖最多十二次，長邊上限 320 像素, 設定 → 分析模式 → CV｜只變更目前相機, attach(), changeLevel(), readout(), receive() (+8 more)

### Community 81 - "來源註冊與解除分享"
Cohesion: 0.17
Nodes (16): /api/analysis/trigger、auto、config 與引擎設定, 畫面解說的事件門檻、通知與啟用聲音偵測請求回 409, create_inference_client(), broadcast_status(), engine_settings(), _event_settings_unavailable(), get_vision_models(), _host_mode() (+8 more)

### Community 82 - "黑箱測試站建立與清理"
Cohesion: 0.12
Nodes (16): 驗收環境與模擬錄影範圍, COMPOSE_FILE, COMPOSE_PROJECT_NAME, MONITOR_DATA_DIR, MONITOR_RUNTIME_DIR, SERVICE_BIND, check-platform.sh script, VLM_CHECK_EMAIL (+8 more)

### Community 83 - "提示詞本機口述與語音測試"
Cohesion: 0.27
Nodes (15): B57｜本機口述取代反白或全文，失敗和過期結果保留輸入, vision-browser.cjs --prompts-only｜提示卡、語音模擬與四語版面, 本機口述｜替換反白文字或整段條件, SpeechRecognition.processLocally, SpeechRecognition.available(), dictation.js｜共用欄位內的本機口述, bindDictation(), cancel() (+7 more)

### Community 84 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.22
Nodes (14): 可見監控頁每 15 秒取樣所選串流, ONNX Runtime Web 1.23.2, capture(), choose(), index(), marker(), paint(), receive() (+6 more)

### Community 85 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.12
Nodes (12): 事件標記不重疊且不攔截拖曳, vision-browser.cjs --intervals-only 驗證七種寬度, 桌面與觸控共 84 組隔離渲染, 事件預覽與回放逐項選取, 桌面和手機對照與文字放大, 49 組視窗與 28 組觸控模擬, 回放全螢幕與短事件按鈕太小, 底部四入口與不攔截觸控的提示 (+4 more)

### Community 86 - "CV 異動與回放驗收"
Cohesion: 0.23
Nodes (18): 隔離 Chromium｜三段異動重整後可從錄影回放, 合成影像驗收的適用範圍, 2026-12-28｜CV 異動與個人錄影驗收, CV 異動區間｜僅保存本帳號已錄影來源, CV 多時間間隔絕對差分｜預設在瀏覽器偵測畫面變化, B40｜高敏感度下鏡頭移動、人物進入與離開各成一段, Node 20.19.1 單路 CPU 比對｜絕對差分平均約 0.75 ms, CV 異動驗收｜桌面鏡頭轉向 (+10 more)

### Community 87 - "無人值守的主機 CV"
Cohesion: 0.26
Nodes (10): setHostMotion｜已錄影 CV 相機委派主機異動偵測, 無人值守主機 CV｜錄影 RGB 影格、160 × 90 與約 150 ms 取樣, POST /api/agent/motion｜委派主機偵測已錄影 CV 來源, B63｜無分頁主機 CV、重複影格排除與停錄解除, host_motion(), Detector, MotionWatch, test_host_motion_uses_fresh_frames_and_retires_with_writer() (+2 more)

### Community 88 - "行動裝置與瀏覽器驗收"
Cohesion: 0.16
Nodes (12): reviewRuns(), 驗收修正｜每輪 14 項人工檢查降至 4 項, B12｜雙工作階段的 WHEP、WHIP 與 HLS 播放, B16｜無麥克風、隱藏焦點與多語系版面, B18｜丟幀、無障礙違規與驗收失敗重試, BDD 行為驗收矩陣｜B01 至 B63, P02｜辨識主機、手機、AI 來源及個人錄影, 驗證迴圈｜連勝、重複失敗和上限 (+4 more)

### Community 89 - "用戶端即時監控與多語介面"
Cohesion: 0.22
Nodes (18): 管理員、一般成員與共享即時影像, host-usb-｜主機 USB 來源保留前綴, v1 來源 register、heartbeat、select 與 disconnect, 來源命名、保留 ID 與相機操作權限, 推論序號、毫秒時間與連續同分提示, 手機觀看頁展開 AI 分析才接收即時 Socket.IO 狀態, 用戶端將觀看來源或分享手機交給主機 AI, 手機分享的相機名稱欄位 (+10 more)

### Community 90 - "Laya Vision 權重和影像批次"
Cohesion: 0.20
Nodes (10): batched_reader(), _features(), fuse_patch_projection(), forward(), __init__(), image_features(), _prompt(), 同圖批次與線性投影回歸｜兩幅合成圖最大分數差約 0.93 個百分點 (+2 more)

### Community 91 - "Laya 與 Qwen 分類服務"
Cohesion: 0.28
Nodes (12): catalog(), choose(), command(), first_model(), install_model(), main(), 主機既有模型檢查｜siglip2、smolvlm、laya、qwen、ollama-laya 五項通過, 首次選模、分類服務檢查與失敗恢復 (+4 more)

### Community 92 - "影片回放與事件時間軸"
Cohesion: 0.16
Nodes (10): DEMO_ASSETS · 合成場景與文件截圖, Playwright 中文介面截圖與獨立預覽, 虛構客廳人寵與廚房火煙畫面, {chromium}, fs, main(), {once}, path (+2 more)

### Community 93 - "影片回放與事件時間軸"
Cohesion: 0.14
Nodes (15): devDependencies, axe-core@4.14.1, playwright@1.62.1, engines, node, name, private, scripts (+7 more)

### Community 94 - "GStreamer 串流與影格取樣"
Cohesion: 0.28
Nodes (10): 720p30 串流比較｜legacy 185.9 MiB，tee 140.2 MiB, 本專案開發偏好｜2026-12-25 生效，P-01 至 P-04, GStreamer tee｜單次開啟 USB，分流直播和取樣, B21｜720p 合成來源、tee 取樣與 MediaMTX 重啟, CAMERA_PIPELINE=tee 與 CAMERA_SAMPLE_FPS=6, camera_stream.py｜隔離 legacy 與 tee 比較, main(), receive() (+2 more)

### Community 95 - "個人錄影與容量管理"
Cohesion: 0.39
Nodes (13): 循環錄影額度｜16 MB 起，最高取帳號與全站限制的較小者, GET／POST /api/archive/capacity｜個人循環錄影用量和額度, confirmation｜移除批次、時間與容量明細, B49｜錄影容量調低前預告、取消與清單重查, 調低容量前預告時間範圍與釋放空間, 循環錄影容量與減量確認, test_dvr.py｜額度保存、覆寫確認與帳號隔離, 循環錄影上限｜預告移除時間、段數及可釋放空間 (+5 more)

### Community 96 - "監控 Agent 權限、來源與錄影下載"
Cohesion: 0.15
Nodes (16): 依來源 ID 和 ready 查詢各路結果, read｜必要讀取權限, GET /api/agent/capabilities 及 /api/agent/metadata, init_agent_api(), capabilities(), keys(), logs(), metadata() (+8 more)

### Community 97 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.13
Nodes (15): 2026-12-27 修改前基準, 320 × 720 五情境免橫移, 歷史紀錄｜最小變化區 0.1%、0.25%、0.5%、1%、2%, 歷史紀錄｜Canny、拉普拉斯與亮度補償, 歷史紀錄｜合成光影、大小方形與紙箱的量測, 歷史紀錄｜1280 × 720 畫面的 0.5% 約為 68 × 68 像素, 歷史紀錄｜2026-12-27 CV 桌面與觸控預覽驗收, 歷史紀錄｜最近五次有效比較累計三次命中 (+7 more)

### Community 98 - "隔離驗收站設定"
Cohesion: 0.13
Nodes (14): ALLOW_JEV_IMAGES, ANALYSIS_MODE, ARCHIVE_QUOTA_MB, ARCHIVE_TOTAL_MB, AUTH_ALLOWED_EMAILS, AUTH_PUBLIC_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (+6 more)

### Community 99 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.14
Nodes (15): CV 時序比對｜ui-temporal-20261227/comparison.png, 歷史紀錄｜按區選取背景特徵與水平垂直平移補償, 歷史紀錄｜穩定輪廓區域的光照差異估計, 歷史紀錄｜熱區投影回當前影格, 歷史紀錄｜前一次與前三次取樣的局部對比差, 歷史紀錄｜13 組合成序列與 208 次比較, 歷史紀錄｜2026-12-27 固定鏡頭時序比對 · 同串流前後對照, 歷史紀錄｜2026-12-27 固定鏡頭時序比對 · 桌面 (+7 more)

### Community 100 - "模型準備與視覺服務驗證"
Cohesion: 0.21
Nodes (5): enable(), serve(), vlm-model-install.socket｜0600 使用者通訊端, exchange(), test_user_socket_no_container_control()

### Community 101 - "Agent 存取範圍與憑證撤銷"
Cohesion: 0.25
Nodes (15): download(), execute(), post(), serve(), call_tool(), list_tools(), verify(), AGENT_API.md · 用 AI Agent 操作監控 (+7 more)

### Community 102 - "CV 多時間差分與異動區間"
Cohesion: 0.31
Nodes (9): Node 合成影格｜8 項 CV 測試, MotionDetector｜每台相機的歷史取樣與中斷重設, 異動轉平穩｜整體低於 0.6 且距上次達標已滿 0.75 秒, 變化中轉趨緩中｜近期分數低於 0.6 至少 0.5 秒, MotionDetector｜相鄰取樣與一、兩秒前畫面, 直播旁或下方的獨立變化熱圖與異動起訖, scene-activity｜目前活動狀態, MotionDetector (+1 more)

### Community 103 - "回放權限與儲存測試"
Cohesion: 0.23
Nodes (11): 新增 9 與 10 個片段共 45.44 MiB｜當時碼率估約 48 分鐘, MediaMTX 與 FFmpeg 實測｜H.264／MP4、VP8／WebM 和停錄尾段可解碼, 真實 FFmpeg 分段器｜H.264 及 VP8 各兩段 4 秒與可解碼短尾段, FFmpeg 目標分段 4 秒｜下一個關鍵影格決定邊界, 循環錄影｜H.264 存 MP4，VP8、VP9、AV1 存 WebM, 關鍵影格等待與 VP8 相容性, loop_stream.py｜無外網的 H.264 與 VP8 分段、連續性及停錄驗證, 先聚焦手機並確認監控開關，再等遠端關鍵影格 (+3 more)

### Community 104 - "HLS 備用埠與同源代理"
Cohesion: 0.22
Nodes (8): MediaRuntime 管理 MediaMTX 就緒與重啟, invalidate_paths(), live_paths(), _media_client(), MediaRuntime, start_media(), main(), wait_for()

### Community 105 - "服務、推論與控制日誌"
Cohesion: 0.21
Nodes (6): readLogs｜推論、API 及服務警告的最近 2048 筆紀錄, logs｜全站操作及推論診斷, GET /api/agent/logs｜篩選與接續診斷日誌, DiagnosticHandler, Journal, test_journal_redacts_service_messages_and_reports_gaps()

### Community 106 - "私人 HTTPS 與 Tailscale 路由檢查"
Cohesion: 0.19
Nodes (8): route_script(), test_cannot_register_over_host_camera(), test_live_ice_patch_is_scoped_idempotent_and_rejects_unrelated_profiles(), open(), test_network_readiness_comes_from_media_not_heartbeat(), test_no_sudo_on_unrelated_errors_or_existing_public_routes(), test_private_serve_retries_only_the_exact_proxy_on_authorization_denial(), run()

### Community 107 - "行動裝置與服務整合測試"
Cohesion: 0.22
Nodes (7): install_unit(), local-service.sh script, wait_local(), MTX_MOQ, start-local.sh script, 單一 Gunicorn worker 與 initialize_backend, initialize_backend()

### Community 109 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.33
Nodes (5): B11｜斷線重連、權限晚到與取消分享, WHIP 相機發布、編碼與心跳, 手機「開始分享」、「停止分享」與 USB 回退, CameraPublisher, chooseVideoCodec()

### Community 111 - "模型準備與視覺服務驗證"
Cohesion: 0.15
Nodes (12): A signed-in member can share without controlling the host, A heartbeat alone does not prove playable video, A disconnected AI source falls back without transferring cloud consent, Invalid camera requests have no effect, Private QR contains an address only, Guests only see service readiness, Without a private address the QR stays unavailable, Consent must identify the current camera and generation (+4 more)

### Community 112 - "帳號及媒體契約測試"
Cohesion: 0.21
Nodes (10): writeReport(), 更新前 Jetson AGX Orin 與 Chromium｜兩輪各 28 步, 模擬私人 HTTPS 與實際 QR 解碼, 觸控 Chromium 模擬手機｜WHIP 分享與 MP4 匯出, B04｜私人 QR 只提供 /join，無合格網址回 409, P08｜隔離站重跑與修正後連續驗證, 待驗｜真實 iPhone、跨裝置私人 HTTPS 與 Tailscale ICE, decode() (+2 more)

### Community 113 - "Laya 運算裝置與效率測試"
Cohesion: 0.27
Nodes (7): /api/settings/engine 與 /api/models/vision, 本機 Ollama pull｜單一工作、分層進度與視覺能力核對, _model_capabilities(), get_cached_vision_models(), profile-engine｜Ollama 與 vLLM 視覺引擎, refreshModels(), test_ollama_refreshes_tags_and_only_reuses_unchanged_capabilities()

### Community 114 - "JEV 分數門檻與五次推論靈敏度"
Cohesion: 0.24
Nodes (9): 表單失敗與可修正輸入, 載入、空白與缺少資料, 操作中顯示進度、避免重複送出並允許失敗重試, ask(), busy(), dialog(), node(), read() (+1 more)

### Community 115 - "來源註冊與解除分享"
Cohesion: 0.18
Nodes (6): get_status(), handle_connect(), handle_disconnect(), handle_request_status(), public_status(), GET /api/status · getStatus

### Community 116 - "Laya 與 Qwen 分類服務"
Cohesion: 0.42
Nodes (10): confirm_host_change(), ollama_ready(), packages(), prepare_ollama(), prepare_uv(), model-prereqs.sh script, 首次引導完成｜主機 Ollama、Qwen3-VL 2B、MediaMTX 與管理員登入, 容器透過 127.0.0.1:11434 呼叫主機 Ollama (+2 more)

### Community 117 - "多路架構與部署驗收"
Cohesion: 0.25
Nodes (6): 模型與串流更新後本機 Compose｜720p WebRTC 正常播放, AnalysisWorker 依來源套用模型與主機共用情境, 可見分頁解碼影像 → Web Worker → 分頁時間軸, AnalysisWorker → 管理員事件時間軸的七天觸發區間, 觀看與 CV 按分頁、主機 AI 按來源、錄影按帳號及來源, 裝置播放與 WebRTC 媒體直連

### Community 118 - "用戶端即時監控與多語介面"
Cohesion: 0.33
Nodes (11): B50｜未配對手機也可由用戶端返回監控, 管理員從用戶端頂端返回監控, ai-event-monitor.png｜登入、主機、用戶端和錄影頁的共用雷達圖示, 開啟用戶端後由頁首回到監控, 錄影頁｜favicon 與 apple-touch-icon, 主機頁｜favicon 與 apple-touch-icon, host-link｜Back to monitor → /#monitor, 用戶端頁｜favicon 與 apple-touch-icon (+3 more)

### Community 119 - "相機取樣與推論封裝"
Cohesion: 0.27
Nodes (3): AnalysisThread, get_backend(), __init__()

### Community 120 - "Laya 運算裝置與效率測試"
Cohesion: 0.33
Nodes (5): CameraProtocol, check_camera(), check_ollama(), ComponentHealth, OllamaClientProtocol

### Community 121 - "行動裝置與服務整合測試"
Cohesion: 0.31
Nodes (4): ArchiveCapture 共享同源取幀, ArchiveCapture 共用遠端取樣與個人錄影, ArchiveCapture, needed()

### Community 123 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.25
Nodes (8): 歷史紀錄｜約 2 秒、至少 7 次不同時間的穩定取樣, 歷史紀錄｜校正取樣的連續性與中斷處理, 歷史紀錄｜淨空畫面、靜止物件與近距離遮擋限制, 歷史紀錄｜校正期間的狀態、空白讀值與暫停警報, 歷史紀錄｜6 × 4 分區的鏡頭轉向判定, 歷史紀錄｜CV 浮動基準與轉向校正驗收, 歷史紀錄｜Fn03 戶外與 Fn02 室內片段接續驗證, 歷史紀錄｜H.264 轉向後 24 次空景取樣對照

### Community 124 - "舊版 MediaMTX 使用者"
Cohesion: 0.29
Nodes (7): authInternalUsers, ips, pass, permissions, user, action, path

### Community 126 - "HTTP 操作與事件契約"
Cohesion: 0.29
Nodes (7): register_timeline(), detail(), history_cameras(), intervals(), GET /api/monitor/timeline · getTimeline, GET /api/monitor/timeline/cameras · listTimelineCameras, GET /api/monitor/timeline/{row_id} · getInterval

### Community 127 - "vLLM 啟動腳本"
Cohesion: 0.33
Nodes (5): HF_HOME, start-vllm.sh script, VLLM_ATTENTION_BACKEND, VLLM_NO_USAGE_STATS, VLLM_USE_V1

### Community 129 - "操作確認與前置條件"
Cohesion: 0.73
Nodes (6): mount(), offline(), online(), reset(), start(), status()

### Community 130 - "舊版 MediaMTX 發布路徑"
Cohesion: 0.40
Nodes (5): runOnReady, source, paths, all_others, camera

### Community 131 - "HTTP 操作與事件契約"
Cohesion: 0.60
Nodes (4): 透過 Agent 管理監控｜MCP、OpenAPI 3.1 和限時權限, record｜自己的逐路錄影設定與每日匯出, 關閉單路、全站暫停與停止錄影分開處理, getWriters 與 setRecording｜驗證逐路循環錄影寫入

### Community 134 - "服務安裝與模型檢查"
Cohesion: 0.50
Nodes (4): devices, group_add, services, llm-monitor

## Knowledge Gaps
- **92 isolated node(s):** `VLM Monitor 薄荷綠鏡頭與四角對焦框`, `固定值計數範圍與側欄避讓`, `CSS 與 JS 固定色碼合併去重 259 種`, `顏色盤點`, `實際渲染與修改前截圖` (+87 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 905 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `平台驗收紀錄｜2026-12-28 Agent API、無人值守 CV 與平台回歸` connect `Laya 與 Qwen 分類服務` to `遠端影格取樣、串流與行動裝置整合測試`, `JEV 分數門檻與五次推論靈敏度`, `事件預覽與封存等待`, `平台操作驗收步驟`, `Web 設計原則、間距與互動驗收`, `分析類別、模型與即時設定`, `共享狀態與主機回歸`, `事件時間軸、縮放與回放`, `影片回放與事件時間軸`, `行動裝置與服務整合測試`, `HTTP 操作與事件契約`, `個人錄影與容量管理`, `桌機 GPU 監測與主機分類器設定`, `SmolVLM CUDA 裝置與原生精度`, `Web 設計原則、間距與互動驗收`, `模型準備與視覺服務驗證`, `服務安裝與模型檢查`, `私人 HTTPS 與 Tailscale 路由檢查`, `HLS 備用埠與同源代理`, `模型情境問題與自訂條件`, `Ollama 本機視覺能力與安裝`, `Ollama 本機視覺能力與安裝`, `VLM 單題條件與回覆判斷`, `模型準備與視覺服務驗證`, `登入、相機與服務端點`, `手機發布與前端互動驗證`, `行動裝置與服務整合測試`, `SigLIP 2 本機情境評分`, `聚焦相機的連續變化熱圖`, `本機視覺情境與模型回歸測試`, `Laya Vision 權重和影像批次`, `服務安裝與模型檢查`, `VLM 單題條件與回覆判斷`, `Agent 存取範圍與憑證撤銷`, `行動裝置與服務整合測試`, `Laya Vision 權重和影像批次`, `雙路 Agent 控制及錄影下載`, `Laya 與 Qwen 分類服務`, `黑箱測試站建立與清理`, `CV 異動與回放驗收`, `行動裝置與瀏覽器驗收`, `Laya Vision 權重和影像批次`, `Laya 與 Qwen 分類服務`, `影片回放與事件時間軸`, `GStreamer 串流與影格取樣`, `回放權限與儲存測試`, `帳號及媒體契約測試`, `Laya 與 Qwen 分類服務`, `多路架構與部署驗收`?**
  _High betweenness centrality (0.106) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `index.html · Server 主機監控控制台` (e.g. with `深色玻璃僅用於導覽、控制和影像標籤` and `host-link｜Back to monitor → /#monitor`) actually correct?**
  _`index.html · Server 主機監控控制台` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `VLM Monitor 薄荷綠鏡頭與四角對焦框`, `固定值計數範圍與側欄避讓`, `CSS 與 JS 固定色碼合併去重 259 種` to the rest of the system?**
  _92 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Web 設計原則、間距與互動驗收` be split into smaller, more focused modules?**
  _Cohesion score 0.05708548479632817 - nodes in this community are weakly interconnected._
- **Why does `MODULES.md · 模組與修改入口` connect `行動裝置與服務整合測試` to `Web 設計原則、間距與互動驗收`, `遠端影格取樣、串流與行動裝置整合測試`, `Docker 啟動權限與 Snap 相容性`, `平台操作驗收步驟`, `共享狀態與主機回歸`, `事件時間軸、縮放與回放`, `HTTP 操作與事件契約`, `帳號及媒體契約測試`, `Web 設計原則、間距與互動驗收`, `來源註冊與解除分享`, `模型準備與視覺服務驗證`, `服務安裝與模型檢查`, `私人 HTTPS 與 Tailscale 路由檢查`, `來源註冊與解除分享`, `SigLIP 2 本機情境評分`, `Laya 與 Qwen 分類服務`, `HLS 備用埠與同源代理`, `HTTP 操作與事件契約`, `模型準備與視覺服務驗證`, `USB 熱插拔、插孔識別與多路影像擷取`, `用戶端即時監控與多語介面`, `VLM 單題條件與回覆判斷`, `Web 設計原則、間距與互動驗收`, `共享狀態與主機回歸`, `介面語言、儲存與提示`, `HLS 備用埠與同源代理`, `登入、相機與服務端點`, `手機發布與前端互動驗證`, `行動裝置與服務整合測試`, `影片回放與事件時間軸`, `VLM 單題提示詞與具名卡片`, `本機視覺情境與模型回歸測試`, `本機 MediaMTX 設定`, `模型準備與視覺服務驗證`, `服務安裝與模型檢查`, `行動裝置與服務整合測試`, `CV 異動與回放驗收`, `行動裝置與瀏覽器驗收`, `用戶端即時監控與多語介面`, `影片回放與事件時間軸`, `私人 HTTPS 與 Tailscale 路由檢查`, `行動裝置與服務整合測試`, `模型準備與視覺服務驗證`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **Should `遠端影格取樣、串流與行動裝置整合測試` be split into smaller, more focused modules?**
  _Cohesion score 0.06923361717882266 - nodes in this community are weakly interconnected._
- **Why does `ANALYSIS.md · 影像分析與事件` connect `JEV 分數門檻與五次推論靈敏度` to `Web 設計原則、間距與互動驗收`, `遠端影格取樣、串流與行動裝置整合測試`, `多路推論、畫面解說與事件錄影`, `事件預覽與封存等待`, `分析類別、模型與即時設定`, `共享狀態與主機回歸`, `事件時間軸、縮放與回放`, `行動裝置與服務整合測試`, `桌機 GPU 監測與主機分類器設定`, `SmolVLM CUDA 裝置與原生精度`, `來源註冊與解除分享`, `Laya 與 Qwen 分類服務`, `模型準備與視覺服務驗證`, `服務安裝與模型檢查`, `分頁焦點與最新推論結果`, `SigLIP 2 本機情境評分`, `Laya 與 Qwen 分類服務`, `模型情境問題與自訂條件`, `串流分段與循環錄影`, `模型準備與視覺服務驗證`, `VLM 單題條件與回覆判斷`, `共享狀態與主機回歸`, `VLM 單題條件與回覆判斷`, `JEV 分數門檻與五次推論靈敏度`, `行動裝置與服務整合測試`, `SigLIP 2 本機情境評分`, `VLM 單題提示詞與具名卡片`, `本機視覺情境與模型回歸測試`, `Laya Vision 權重和影像批次`, `模型準備與視覺服務驗證`, `服務安裝與模型檢查`, `Laya Vision 權重和影像批次`, `CV 異動與回放驗收`, `無人值守的主機 CV`, `行動裝置與瀏覽器驗收`, `Laya Vision 權重和影像批次`, `Laya 運算裝置與效率測試`?**
  _High betweenness centrality (0.090) - this node is a cross-community bridge._