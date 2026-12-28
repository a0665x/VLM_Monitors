# Graph Report - VLM_Monitors  (2026-12-28)

> 本次索引對應 `ac322d2`，包括 [Agent 操作](../spec/AGENT_API.md)、OpenAPI 契約、限時金鑰、主機 CV、推論日誌和錄影下載。請用 [coverage.json](coverage.json) 核對實際來源。未取得語意擷取的 token 用量，報表的 0 表示未計量。

## 本次索引範圍

[專案導覽](../spec/PROJECT_MAP.md) · [BDD](../spec/BDD.md) · [服務埠](../spec/RUNTIME.md#連線) · [CV 判斷](../spec/ANALYSIS.md#cv-多時間間隔絕對差分) · [異動保存](../spec/ACCOUNTS_ARCHIVE.md#cv-異動區間) · [Docker 啟動](../spec/SERVICE.md#docker-啟動檢查) · [驗收紀錄](../spec/ACCEPTANCE.md) · [規格關聯](spec-graph.html) · [全圖](graph.html) · [更新方法](../spec/GRAPHIFY.md)

245 份來源含 194 個程式與設定檔、34 份 Markdown、4 份 HTML、1 個 SVG 和 12 份額外來源。本次更新 11 個程式與設定檔、8 份 Markdown，並重新驗證 13 份補充來源（其中 1 份與主索引重疊）。翻譯資料檔只建立檔案節點。圖譜不包含私有錄影、帳號或模型。

### 從需求追到實作

| 要核對的行為 | 查詢與證據 |
| --- | --- |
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

3672 個節點、13260 筆原始關聯，所有端點均可解析。社群分析合併同端點的 662 筆額外關聯。[完整診斷](diagnostics.json)列出重複與自我連結。

## Corpus Check
- 233 files · ~134,951 words
- Verdict: corpus is large enough that graph structure adds value.
- 補充處理器另涵蓋 12 份來源，其餘為 3 份排除清單及展示用 preview.css。

## Summary
- 3672 nodes · 12598 edges · 152 communities (124 shown, 28 thin omitted)
- Extraction: 60% EXTRACTED · 40% INFERRED · 0% AMBIGUOUS · INFERRED: 4988 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- 請依 [Graphify 維護](../spec/GRAPHIFY.md) 核對來源雜湊與補充證據，並檢查待更新的語意文件。本次提交對應的程式版本見文首。

## Community Hubs (Navigation)
- JEV 分數門檻與五次推論靈敏度
- Ollama 本機視覺能力與安裝
- 模型準備與視覺服務驗證
- 行動裝置與服務整合測試
- Web 設計原則、間距與互動驗收
- 共享狀態與主機回歸
- 舊版 MediaMTX 路徑預設
- 舊版 MediaMTX 全域設定
- 平台操作驗收步驟
- Web 設計原則、間距與互動驗收
- 模型情境問題與自訂條件
- 事件時間軸、縮放與回放
- 分析類別、模型與即時設定
- HTTP 操作與事件契約
- 事件預覽與封存等待
- 模型準備與視覺服務驗證
- VLM 單題條件與回覆判斷
- 桌機 GPU 監測與主機分類器設定
- Web 設計原則、間距與互動驗收
- Laya 與 Qwen 分類服務
- Agent 存取範圍與憑證撤銷
- 來源註冊與解除分享
- HLS 備用埠與同源代理
- 回放權限與儲存測試
- 影片回放與事件時間軸
- HTTP 操作與事件契約
- Docker 相機裝置掛載
- 私人 HTTPS 與 Tailscale 路由檢查
- Web 設計原則、間距與互動驗收
- SigLIP 2 本機情境評分
- 行動裝置與服務整合測試
- JEV 背景安裝與狀態回報
- SigLIP 2 本機情境評分
- MCP 工具與限時金鑰管理
- 模型情境問題與自訂條件
- 用戶端即時監控與多語介面
- 服務安裝與模型檢查
- 帳號及媒體契約測試
- 來源註冊與解除分享
- VLM 單題提示詞與具名卡片
- 登入、相機與服務端點
- 影片回放與事件時間軸
- 介面語言、儲存與提示
- Laya Vision 權重和影像批次
- Laya 與 Qwen 分類服務
- 個人錄影與容量管理
- Laya 運算裝置與效率測試
- SmolVLM CUDA 裝置與原生精度
- 影片回放與事件時間軸
- 影片回放與事件時間軸
- 行動裝置與服務整合測試
- VLM 單題條件與回覆判斷
- 登入、相機與服務端點
- 串流分段與循環錄影
- GStreamer 串流與影格取樣
- 模型準備與視覺服務驗證
- 相機取樣與推論封裝
- CV 異動與回放驗收
- 來源註冊與解除分享
- 平台操作與瀏覽器驗收
- Laya Vision 權重和影像批次
- JEV 分數門檻與五次推論靈敏度
- Docker 啟動權限與 Snap 相容性
- 雙路 Agent 控制及錄影下載
- CV 異動與回放驗收
- 服務安裝與模型檢查
- 來源註冊與解除分享
- GStreamer 串流與影格取樣
- 本機 MediaMTX 設定
- Laya 與 Qwen 分類服務
- 來源註冊與解除分享
- HLS 備用埠與同源代理
- Web 設計原則、間距與互動驗收
- 帳號及媒體契約測試
- 相機取樣與推論封裝
- Docker 啟動權限與 Snap 相容性
- 登入、相機與服務端點
- 分頁 CV 取樣與熱圖
- 提示詞本機口述與語音測試
- Laya 與 Qwen 分類服務
- Web 設計原則、間距與互動驗收
- 聚焦相機的連續變化熱圖
- 個人 CV 異動寫入及時間軸
- 無人值守的主機 CV
- Web 設計原則、間距與互動驗收
- 串流分段與循環錄影
- GStreamer 串流與影格取樣
- GStreamer 串流與影格取樣
- 用戶端即時監控與多語介面
- 個人錄影與容量管理
- JEV 分數門檻與五次推論靈敏度
- 相機取樣與推論封裝
- 服務安裝與模型檢查
- 服務、推論與控制日誌
- 分頁焦點與最新推論結果
- Laya Vision 權重和影像批次
- 回放權限與儲存測試
- VLM 單題提示詞與具名卡片
- 用戶端即時監控與多語介面
- Laya 運算裝置與效率測試
- 隔離驗收站設定
- 同步多來源回歸測試
- CV 多時間差分與異動區間
- SmolVLM 雙路推論及特徵傳遞
- 黑箱測試站建立與清理
- 每路分析模式、主機路由與相機設定
- Web 設計原則、間距與互動驗收
- 工具註冊
- 私人 HTTPS 與 Tailscale 路由檢查
- 模型準備與視覺服務驗證
- CV 畫面變化與敏感度
- 串流分段與循環錄影
- OpenCV 與相機測試替身
- OpenCV 與相機測試替身
- Laya 與 Qwen 分類服務
- 用戶端即時監控與多語介面
- HTTP 操作與事件契約
- 存取控制與回應遮蔽
- Jetson、NVML 與系統資源取樣
- Laya 運算裝置與效率測試
- Laya 與 Qwen 分類服務
- Laya 與 Qwen 分類服務
- 相機取樣與推論封裝
- 來源註冊與解除分享
- Jev 雲端同意與多相機授權
- Web 設計原則、間距與互動驗收
- 情境分數圖與即時推論序號
- 舊版 MediaMTX 使用者
- Laya 與 Qwen 分類服務
- HLS 備用埠與同源代理
- vLLM 啟動腳本
- 操作確認與前置條件
- HLS 備用埠與同源代理
- 用戶端即時監控與多語介面
- 舊版 MediaMTX 發布路徑
- 模型準備與視覺服務驗證
- SigLIP、Laya 與 Jev 影像判斷
- 同步多來源回歸測試
- 舊版驗證排除動作
- Web 設計原則、間距與互動驗收

## God Nodes (most connected - your core abstractions)
1. `平台驗收紀錄｜2026-12-28 Agent API、無人值守 CV 與平台回歸` - 199 edges
2. `index.html · Server 主機監控控制台` - 135 edges
3. `ANALYSIS.md · 影像分析與事件` - 132 edges
4. `design · VLM Monitor 介面設計與驗收規範` - 119 edges
5. `BDD 行為驗收矩陣｜B01 至 B63` - 107 edges
6. `API.md · HTTP 與事件契約` - 98 edges
7. `MODULES.md · 模組與修改入口` - 93 edges
8. `AppState` - 77 edges
9. `pathDefaults` - 71 edges
10. `TESTING.md · 測試與循環驗證` - 70 edges

## Surprising Connections (you probably didn't know these)
- `B16｜無麥克風、隱藏焦點與多語系版面` --conceptually_related_to--> `test_mobile_controls_have_keyboard_and_touch_feedback()`  [INFERRED]
  spec/BDD.md → tests/unit/test_mobile_webui.py
- `B38｜兩台相機獨立顯示確認事件、過期與暫停` --conceptually_related_to--> `test_reduced_motion_disables_nonessential_animation()`  [INFERRED]
  spec/BDD.md → tests/unit/test_mobile_webui.py
- `私人 HTTPS /join｜已核對網址才顯示 QR` --conceptually_related_to--> `test_qr_requires_active_share()`  [INFERRED]
  spec/CLIENT_NETWORK.md → tests/unit/test_workspace_settings.py
- `B17｜媒體啟動、退避重啟與埠衝突` --conceptually_related_to--> `test_exited_relay_restarts_with_backoff_and_stops_only_its_own_process()`  [INFERRED]
  spec/BDD.md → tests/behavior/test_media_runtime.py
- `啟動前檢查 V4L2 字元裝置` --conceptually_related_to--> `devices`  [INFERRED]
  spec/SERVICE.md → docker-compose.yml

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **所選串流的本機編碼、樣本保存與相似度圓圖** — spec_design_siglip2_vision_model, spec_design_onnx_runtime_web, spec_design_embedding_sampling, spec_design_embedding_retention, spec_design_embedding_projection, spec_design_cosine_distance, spec_design_embedding_density [EXTRACTED 1.00]
- **視覺、間距、互動三層優先級** — spec_design_priority, spec_design_apple_hig, spec_design_carbon, spec_design_ant_design [EXTRACTED 1.00]
- **手機同源登入、發現相機、收送影像及釋放連線** — spec_ios_client_join, spec_ios_client_camera_directory, spec_ios_client_whep, spec_ios_client_whip, spec_ios_client_disconnect [EXTRACTED 1.00]
- **兩種本機模型使用一次性恢復檔選擇保留推論間隔或立即續跑** — spec_runtime_resume_laya_once, spec_runtime_resume_smolvlm_once, spec_runtime_keep_timing, spec_runtime_resume_no_delay [EXTRACTED 1.00]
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
- **監控與設定共用單題卡片、儲存具名卡片及套用條件** — spec_analysis_prompt_cards, static_index_prompt_library, static_index_profile_library, static_js_prompt_cards_promptcards, spec_api_prompt_cards, spec_analysis_prompt_store, spec_api_prompt_history, spec_bdd_b56 [INFERRED 0.95]
- **雙路同輪配對、影像特徵分派、逐路結果與順序驗證** — spec_analysis_smolvlm_pair, src_services_analysis_analysisworker_round_pair, src_services_visual_decisions_evaluate_pair, scripts_smolvlm_model_classify_pair, spec_analysis_smolvlm_features, spec_api_source_results, spec_bdd_b53 [INFERRED 0.95]
- **個人循環錄影額度調整、覆寫確認、重查與片段輪替** — static_index_recording_limit, spec_user_manual_recording_limit, spec_api_archive_capacity, spec_api_capacity_confirmation, spec_accounts_archive_recording_limit, spec_accounts_archive_limit_confirmation, spec_testing_recording_limit [INFERRED 0.95]

## Communities (152 total, 28 thin omitted)

### Community 0 - "JEV 分數門檻與五次推論靈敏度"
Cohesion: 0.07
Nodes (53): ANALYSIS.md · 影像分析與事件, 焦點相機在記憶體保留最近七次推論, 警報只依後端 active，分數圖不顯示歷史方格, 固定最近五次推論，每台相機、設定世代與情境獨立判斷, same_scores｜逐路比較全部啟用情境的連續同分筆數, score_threshold｜所有 JEV 相機及情境共用分數門檻, sequence｜逐路取得新推論才遞增, source_results｜逐路完成時間、模式、分數、耗時及觸發視窗 (+45 more)

### Community 1 - "Ollama 本機視覺能力與安裝"
Cohesion: 0.05
Nodes (61): 新增 Ollama 本機視覺模型｜目錄、模型名稱與明確切換, health(), --actions-only｜安裝、切換、麥克風、通知、QR、相機與匯出恢復, 安裝界線｜Ollama 0.21.0 試用 Qwen3.5 0.8B 回覆 412, 瀏覽器下載 Qwen3.5 0.8B 後手動切換, 操作恢復回歸｜258 項離線 Python 測試及 4 組前端測試, install｜本機 JEV 或 Ollama 安裝, GET／POST /api/settings/ollama/install｜Ollama 預設倉庫的本機模型 (+53 more)

### Community 2 - "模型準備與視覺服務驗證"
Cohesion: 0.06
Nodes (26): enable(), serve(), digest(), fetch(), install(), test_camera_thread(), verify_gst_latency(), verify_latency() (+18 more)

### Community 3 - "行動裝置與服務整合測試"
Cohesion: 0.05
Nodes (29): SERVICE_BIND, docker-service.sh script, install-media.sh script, MTX_MOQ, start-local.sh script, ArchiveCapture 共享同源取幀, ACCOUNTS_ARCHIVE.md · 帳號、循環錄影與事件回放, ArchiveCapture 共用遠端取樣與個人錄影 (+21 more)

### Community 4 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.05
Nodes (62): CV 時序比對｜ui-temporal-20261227/comparison.png, 歷史紀錄｜按區選取背景特徵與水平垂直平移補償, 歷史紀錄｜約 2 秒、至少 7 次不同時間的穩定取樣, 歷史紀錄｜校正取樣的連續性與中斷處理, 歷史紀錄｜淨空畫面、靜止物件與近距離遮擋限制, 歷史紀錄｜校正期間的狀態、空白讀值與暫停警報, 歷史紀錄｜6 × 4 分區的鏡頭轉向判定, 歷史紀錄｜CV 浮動基準與轉向校正驗收 (+54 more)

### Community 5 - "共享狀態與主機回歸"
Cohesion: 0.05
Nodes (47): 最新影格與共享解碼｜避免排隊及重複解碼, B07｜模型發現一致且手機快照排除敏感資料, 查詢入口｜AnalysisWorker、SigLIP、WHEP 與 AppState, USB 擷取、遠端影格與編碼, AnalysisThread, emit_inference_stream_update(), get_frame_for_selected_source(), public_status() (+39 more)

### Community 6 - "舊版 MediaMTX 路徑預設"
Cohesion: 0.03
Nodes (71): pathDefaults, fallback, maxReaders, overridePublisher, playback, record, recordDeleteAfter, recordFormat (+63 more)

### Community 7 - "舊版 MediaMTX 全域設定"
Cohesion: 0.03
Nodes (69): api, apiAddress, authHTTPAddress, authJWTJWKS, authMethod, encryption, hls, hlsAddress (+61 more)

### Community 8 - "平台操作驗收步驟"
Cohesion: 0.05
Nodes (67): playbackSample(), accessible(), args, assert, attempts, base, button(), capture() (+59 more)

### Community 9 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.05
Nodes (57): 明暗影片與狀態可及性驗收, P3 Ant Design 僅補充元件行為與回饋, Ant Design · Data display, Ant Design · Feedback, Ant Design · Layout, P1 Apple HIG 視覺與無障礙, Apple Hig · Accessibility, Apple Hig · Color (+49 more)

### Community 10 - "模型情境問題與自訂條件"
Cohesion: 0.08
Nodes (49): AI 智能監控開關、監控流光與警報紅框, getSettings、setCameraMode 與 applyProfile｜核對來源及版本, control｜監控、模型、提示詞與主機 CV, applyProfile 範例｜SmolVLM 人物與煙霧 65%、五次命中三次, setMonitoring 與 triggerInference｜以新完成時間或日誌驗證, describe｜VLM 畫面解說、獨立問題與逐路字幕, TypeSafe Jev 影像預覽與 jev_image_choice, 排程、決策、引擎與提示詞持久化 (+41 more)

### Community 11 - "事件時間軸、縮放與回放"
Cohesion: 0.11
Nodes (55): 區間亮邊｜先逐事件判斷已封存影片交集再聚合, API.md · HTTP 與事件契約, GET /api/monitor/timeline｜管理員按來源查詢至多七天的觸發區間, 所有相機｜逐路查詢 mode=all 並合併 AI 與個人 CV, GET /api/monitor/timeline/cameras｜歷史來源 ID, GET /api/monitor/timeline/<id>｜單筆明細、下一筆 ID 與 review, 監控時間軸 footage｜帳號與相機可回放的連續區間, /archive?source_id=...&at=...｜依本地日期定位帳號自己的錄影 (+47 more)

### Community 12 - "分析類別、模型與即時設定"
Cohesion: 0.12
Nodes (44): 本機情境模型、VLM 問題與安裝就緒確認, 直播中切換模型｜同一播放器與目前生效設定, /api/settings/engine 與 /api/models/vision, 管理員 POST /api/settings/profile｜整組套用, B30｜模型與文字快速切換，共用原直播並自動保存最後有效選擇, 停用計分、編輯或移除自訂情境, 點模型名稱進入分析模式，保留直播與自動套用, 保留原直播與啟停控制，切換中標出目前生效組合 (+36 more)

### Community 13 - "HTTP 操作與事件契約"
Cohesion: 0.05
Nodes (50): keys(), capacity(), download(), motion(), recording(), status(), thumbnail(), rewrite_location() (+42 more)

### Community 14 - "事件預覽與封存等待"
Cohesion: 0.11
Nodes (33): B43｜封存前點選、取消等待、預約播放或僅看預覽, 存好後自動播放｜預約、靜音預覽與尾段等待, 封存等待｜每秒重查，目標終點後留 15 秒，最多約 27 秒, GET /api/archive/playback｜loop_recording 與 server_time, B43｜短事件封存中可關閉或選擇存好後播放, intervals.js｜分頁內按相機保留最多 4096 段, node tests/ui/intervals.cjs｜短事件封存與等待, 存好後自動播放｜Play when ready (+25 more)

### Community 15 - "模型準備與視覺服務驗證"
Cohesion: 0.09
Nodes (15): main(), digest(), install(), 排程、影像模式與外部模型介面, backend_name(), create_inference_client(), default_model(), VLLMClient (+7 more)

### Community 16 - "VLM 單題條件與回覆判斷"
Cohesion: 0.13
Nodes (43): 快速切換五項至三項｜時間軸垂直位移 0 px, 自訂情境第六欄｜隔離瀏覽器流程與 320 px 時間軸位移 0, 舊版手動套用驗收｜分層設定、還原、重試與重新載入, 1440 與 390 寬度驗證｜VLM 單題提示詞、解說和模型入口, 視窗版圖表驗收｜1440、390、320 px 時間軸位移均為 0 px, 分數柱只顯示當次 present 分數乘以 100, B31｜情境重算時分布圖、明細與時間軸位置固定, B33｜具名情境確認、重載、停用、改名與移除 (+35 more)

### Community 17 - "桌機 GPU 監測與主機分類器設定"
Cohesion: 0.09
Nodes (29): NVIDIA_DRIVER_CAPABILITIES, NVIDIA_VISIBLE_DEVICES, environment, runtime, services, llm-monitor, 2026-12-25 GPU 與 Laya 更新驗證｜Docker 171 項、Node 三組及隔離 Chromium 監控介面通過, 原監控容器 GPU 為 null｜Orin 的 nvidia-smi 使用率為 N/A (+21 more)

### Community 18 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.06
Nodes (33): 卡片邊界差最多 1 CSS px, Carbon 13 級間距 2–160 px, 命中與未命中共用色票及文字形狀, 操作區中心、邊緣與四個導覽入口檢查, 提示收起與對話框焦點復原, 每輪修改與驗收方法, Apple 文字角色與繁中字體, 介面修改前核對設計規範與驗收紀錄 (+25 more)

### Community 19 - "Laya 與 Qwen 分類服務"
Cohesion: 0.12
Nodes (37): 平台驗收紀錄｜2026-12-28 Agent API、無人值守 CV 與平台回歸, 先前 57 段｜寶寶 60 × 2，無已確認哭鬧正例，誤報 1/55, 既有室內雜物情境｜45 × 3，保留 30 秒合併, 探索性人工檢視｜人 70 × 2，命中 12/14, 探索性人工檢視｜寵物 50 × 2，命中 2/6 升至 3/6, FIRESENSE 原始資料說明與 Kaggle 資料鏡像, FIRESENSE 與一般畫面｜57 段、837 張影格的 SmolVLM 六題評估, 火焰 70 × 2 改為 67 × 2｜調參組 6/7 升至 7/7，保留組維持 4/4 (+29 more)

### Community 20 - "Agent 存取範圍與憑證撤銷"
Cohesion: 0.13
Nodes (39): download(), execute(), post(), serve(), call_tool(), list_tools(), tools_for(), verify() (+31 more)

### Community 21 - "來源註冊與解除分享"
Cohesion: 0.08
Nodes (27): 失聯約 30 秒後離線與 AI 退回主機, agx-local、camera 與遠端 ID 對應, client_network(), ensure_selected_source_thread(), ensure_valid_selected_source(), get_sources(), handle_connect(), handle_disconnect() (+19 more)

### Community 22 - "HLS 備用埠與同源代理"
Cohesion: 0.11
Nodes (28): MONITOR_HLS_PORT, check_port(), check_ports(), 主機 HLS 18888｜MediaMTX v1.21.1 與 Flask 代理回 200, GET /proxy/hls/{path}/index.m3u8｜已登入工作階段, 同源 WHEP、WHIP 與 HLS 代理, B41｜HLS 從 8888 改用 18888、沿用與衝突處理, Docker 啟動權限與 HLS 備用埠｜實作及測試 (+20 more)

### Community 23 - "回放權限與儲存測試"
Cohesion: 0.10
Nodes (30): 720p30 H.264 實測｜兩段 10 秒正片與 0.27 秒停錄尾段, 新增 9 與 10 個片段共 45.44 MiB｜當時碼率估約 48 分鐘, MediaMTX 與 FFmpeg 實測｜H.264／MP4、VP8／WebM 和停錄尾段可解碼, 真實 FFmpeg 分段器｜H.264 及 VP8 各兩段 4 秒與可解碼短尾段, 先前 22 時回放驗收｜實體 iPhone、長期滿碟及突發斷電復原待測, FFmpeg 目標分段 4 秒｜下一個關鍵影格決定邊界, 循環錄影｜H.264 存 MP4，VP8、VP9、AV1 存 WebM, 帳號與來源複合主鍵、獨立錄影寫入器與共用容量 (+22 more)

### Community 24 - "影片回放與事件時間軸"
Cohesion: 0.12
Nodes (29): 兩次實機觸發各跨三段｜前後各 10 秒，解碼 600 幀, 兩頁隔離 Chromium 回放驗收｜Docker 179 項、Node 15 項通過, 先前 22 時 Chromium 回放驗收｜跨段、調速與按需開啟事件, 本機自訂事件離線回放｜4 個樣本、1.30 秒，前後各 10 秒，跨三段解碼 639 幀, 16:04:44 自訂事件 31.66 秒、22 個達標樣本｜跨 6 段解碼 1,550 幀, 同來源 AI 事件｜每批 50 筆摘要，選取才載入單筆明細與截圖, GET /api/archive/event/{event_id}｜選取後取得單筆證據與 review, 監控與個人事件共用 review｜trigger、start、end、clips 與 frame (+21 more)

### Community 25 - "HTTP 操作與事件契約"
Cohesion: 0.13
Nodes (34): 先前 22 時錄影更新｜SQLite 與串流正常，當輪正式錄影關閉, 同帳號逐路開啟錄影，可同時錄製多台相機, record｜自己的逐路錄影設定與每日匯出, 關閉單路、全站暫停與停止錄影分開處理, getWriters 與 setRecording｜驗證逐路循環錄影寫入, GET /api/archive/recording｜依來源列出 recordings, B29｜錄影與分析切換、跨分頁 409 和失敗復原, 主機首屏監控與多路影像 (+26 more)

### Community 26 - "Docker 相機裝置掛載"
Cohesion: 0.05
Nodes (37): ALLOW_JEV_IMAGES, ANALYSIS_MODE, ARCHIVE_MIN_FREE_MB, ARCHIVE_QUOTA_MB, ARCHIVE_RETENTION_DAYS, ARCHIVE_TOTAL_MB, AUTH_ALLOWED_EMAILS, AUTH_PUBLIC_URL (+29 more)

### Community 27 - "私人 HTTPS 與 Tailscale 路由檢查"
Cohesion: 0.15
Nodes (26): activate_ice(), matches(), configure(), enable_serve(), 舊埠公開轉送風險｜改用 15050 與 18889, GET /api/share 及 /api/share/qr.svg, CLIENT_NETWORK · 手機連線與 WebRTC, 監控中更新 MediaMTX 的 WebRTC 監聽位址 (+18 more)

### Community 28 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.13
Nodes (33): microphone-help｜音訊裝置選擇與狀態回饋, 儲存 Twilio、Webhook 與通知冷卻設定, 主機相機與音訊裝置選擇, analysisOptions(), applyPromptText(), dbToPercent(), debounce(), deviceChecks (+25 more)

### Community 29 - "SigLIP 2 本機情境評分"
Cohesion: 0.13
Nodes (22): main(), Docker 預設 SigLIP 2，區分 parallel_decision 與 Jev, bundled_status(), classify(), classify_bundled(), local_url(), status(), encoder() (+14 more)

### Community 31 - "JEV 背景安裝與狀態回報"
Cohesion: 0.13
Nodes (25): Installer, GET／POST /api/settings/decision-install｜管理員本機判斷模型安裝, 安裝狀態｜idle、running、failed、ready, B46｜本機 JEV 安裝進度、重試與明確選用, 分析分類上方的安裝工作區, 設定頁安裝本機判斷模型｜使用者級 systemd 服務, 安裝並啟動｜全主機同時一件背景工作, 本機判斷模型與外部服務的前置條件 (+17 more)

### Community 32 - "SigLIP 2 本機情境評分"
Cohesion: 0.12
Nodes (24): JEV｜多情境判斷類別, ollama_laya｜視覺觀察與 Ollama Laya 文字判斷, parallel_decision｜視覺模型與獨立 Qwen2.5 文字分類器, SigLIP 2 B/16 本機 siglip2 與 image_text_ensemble, AnalysisWorker 依來源套用模型與主機共用情境, AnalysisWorker、SigLIP 2 與 Jev 入口, 自訂提示、畫面解說、模型安裝與串流分流入口, 管理員新增本機 Ollama 視覺模型，明確選取才切換 (+16 more)

### Community 33 - "MCP 工具與限時金鑰管理"
Cohesion: 0.11
Nodes (12): classifier(), main(), manage(), origin(), share_status(), authenticate_agent(), route_path(), model_name() (+4 more)

### Community 34 - "模型情境問題與自訂條件"
Cohesion: 0.15
Nodes (25): 具名自訂情境｜穩定 ID、顯示名稱與可觀察條件, image_questions｜依本機影像模型選擇情境問句, 管理員核對所選模型實際使用的問題, POST /api/settings/profile 的 custom_scenarios 定義, GET /api/settings/decisions｜唯讀 image_questions, B36｜核對 SmolVLM 和 Vega 實際問句與自訂條件, 情境問題單元測試｜模型專用問法與自訂原文, Chromium 分層設定測試｜模型切換與實際問句 (+17 more)

### Community 35 - "用戶端即時監控與多語介面"
Cohesion: 0.17
Nodes (31): SITUATION_ROOM · 多相機工作台, 分頁獨立播放與放大, 切換分頁與縮圖訂閱管理, 觀看分頁只呈現主機聚焦鏡頭的狀態, 主機與手機按相機顯示畫面解說字幕, 多相機總覽、放大觀看與 HLS 相容模式, focused-view｜放大觀看與播放設定, playback() (+23 more)

### Community 36 - "服務安裝與模型檢查"
Cohesion: 0.12
Nodes (24): README · VLM Monitor 快速入門, 首次啟動｜./run.sh 選 w 與 docker-first --dry-run, Docker 安裝、USB 相機與本機首次設定, 模型選擇｜./run.sh models、menu p 與 --dry-run, CV、直接讀圖、兩階段文字分類與畫面解說, 選用 Jev 圖像、Ollama、vLLM 與 Qwen 分類, Tailscale 掃碼、WHEP 觀看與 WHIP 分享, run.sh script (+16 more)

### Community 37 - "帳號及媒體契約測試"
Cohesion: 0.11
Nodes (23): 模擬私人 HTTPS 與實際 QR 解碼, B04｜私人 QR 只提供 /join，無合格網址回 409, B05｜心跳不等於媒體就緒｜409 與 503, active_image_provider(), anonymous(), consistent_provider(), decode(), fallback() (+15 more)

### Community 38 - "來源註冊與解除分享"
Cohesion: 0.07
Nodes (21): connect_image_features(), route(), client_join(), get_audio_devices_list(), get_current_prompt(), get_metrics(), get_prompt_history(), get_public_urls() (+13 more)

### Community 39 - "VLM 單題提示詞與具名卡片"
Cohesion: 0.18
Nodes (25): VLM direct｜監控和設定共用單題提示詞卡片, PromptStore｜具名卡片、現用提示與最近 50 題分開保存, POST /api/prompt/cards｜管理員新增、編輯或移除具名卡片, 提示詞 API｜取得現用條件、歷史與管理員的具名卡片, B56｜YES / NO 內建、具名、近期卡片與跨頁條件同步, VLM 自訂提示與歷史內容, JEV 新增並啟用情境，VLM 則新增單題卡片, YES / NO 五張內建提示卡與下一輪套用 (+17 more)

### Community 40 - "登入、相機與服務端點"
Cohesion: 0.07
Nodes (22): init_accounts(), headers(), info(), login(), logout(), setup(), register_client_api(), site() (+14 more)

### Community 41 - "影片回放與事件時間軸"
Cohesion: 0.11
Nodes (17): DEMO_ASSETS · 合成場景與文件截圖, Playwright 中文介面截圖與獨立預覽, 虛構客廳人寵與廚房火煙畫面, main(), main(), worker_stats(), api(), assets() (+9 more)

### Community 42 - "介面語言、儲存與提示"
Cohesion: 0.21
Nodes (27): B45｜繁中瀏覽器首次顯示英文，切換後重整及跨頁同步, B45｜初始英文、跨分頁翻譯、偏好保存與英文 Docker 引導, 版面、語系與文案｜共用樣式、i18n.js、locales.js, P10｜初始英文介面、繁中與英文偏好及主機啟動引導, ./run.sh up --dry-run｜英文啟動引導與唯讀預覽, vision-browser.cjs --locale-only｜語言、儲存及跨分頁更新, 切換語言｜初始英文、瀏覽器儲存與同源分頁同步, 四語同步、鍵盤操作與可及性人工檢查 (+19 more)

### Community 43 - "Laya Vision 權重和影像批次"
Cohesion: 0.15
Nodes (20): batched_reader(), fuse_patch_projection(), forward(), __init__(), load(), 同圖批次與線性投影回歸｜兩幅合成圖最大分數差約 0.93 個百分點, 合成圖獨立程序｜冷啟 21.565 秒，暖機五項 1.075 秒、單項 0.472 秒, Jetson 自訂第六題｜紅色矩形合成影像與五項內建情境 (+12 more)

### Community 44 - "Laya 與 Qwen 分類服務"
Cohesion: 0.16
Nodes (20): classify(), Request, CameraPair, classify(), classify_text(), dispatch(), ImageRequest, laya() (+12 more)

### Community 45 - "個人錄影與容量管理"
Cohesion: 0.16
Nodes (7): 儲存用量單次掃描｜中位數 106.73 ms 降至 26.02 ms, B15｜容量限制、硬連結去重及來源隔離, Archive, StorageFull, archive_usage(), test_archive_quota_includes_export_links_and_ignores_symlinks(), test_low_disk_blocks_regular_trigger_and_export()

### Community 46 - "Laya 運算裝置與效率測試"
Cohesion: 0.10
Nodes (10): OllamaClient, get_shared_state(), run(), __init__(), get_backend(), run(), get_cached_vision_models(), show_stats() (+2 more)

### Community 47 - "SmolVLM CUDA 裝置與原生精度"
Cohesion: 0.13
Nodes (20): classify(), classify_pair(), _image(), load(), _questions(), HF_HOME, start-decision.sh script, Laya Vision / SmolVLM 第六題｜暖機中位 0.396 秒，出現分數 70.16 (+12 more)

### Community 48 - "影片回放與事件時間軸"
Cohesion: 0.22
Nodes (25): 錄影回放｜按日期交集顯示跨日異動, GET /api/archive/playback｜跨日異動起訖與事件明細, GET /api/archive/playback｜帳號及相機限定的實際時間範圍, 依本地日期拖曳時間軸、前後跳 10 秒、0.5 至 4 倍速及全螢幕, playback(), 事件時間軸、標記、事件計數與列表, 錄影頁｜replay.js 與 archive.js 的異動回放, 播放、前後跳 10 秒、0.5× 至 4× 與全螢幕 (+17 more)

### Community 49 - "影片回放與事件時間軸"
Cohesion: 0.08
Nodes (19): devDependencies, axe-core@4.14.1, playwright@1.62.1, engines, node, name, private, scripts (+11 more)

### Community 50 - "行動裝置與服務整合測試"
Cohesion: 0.13
Nodes (19): project-spec-onboarding 專案文件導覽技能, 介面修改前核對設計規範與驗收紀錄, 文件索引｜依讀者與工作查找現行規格, 交接查閱順序｜行為、執行方式、結果與限制, 使用者、管理員、設計、開發與行動端的閱讀路徑, 平台變體與人工可及性判讀, KNOWN_ISSUES · 已知限制和驗證界線, 歷史實測｜2026-09-26 x86_64 與 RTX 2080 Ti (+11 more)

### Community 51 - "VLM 單題條件與回覆判斷"
Cohesion: 0.20
Nodes (21): 本機條件切換確認｜711 ms，複測 707 ms, 隔離介面驗收｜共用直播、過時回應、更新重試與雙相機提示, 模型即時切換驗收｜兩次合成紅圓皆為 YES、NO、YES, 各相機偵測狀態｜綠框偵測、紅框確認事件, direct｜單題條件監控、custom 事件與通知, parse_verdict｜只採用完整回答開頭的 YES 或 NO, source_results[source_id].verdict｜yes、no、unknown, B37｜VLM 持續比對、雙入口同步與開頭判定 (+13 more)

### Community 52 - "登入、相機與服務端點"
Cohesion: 0.14
Nodes (23): 回歸修正｜離線停錄、登出清理與重啟埠檢查, B01｜匿名健康狀態與首次設定碼失效, B02｜登入、CSRF 更新及登出撤銷, B03｜member 僅維護自己的發布來源, B13｜停止分享、失聯或登出使 AI 回到主機, B14｜個人錄影隔離與離線停錄, B17｜媒體啟動、退避重啟與埠衝突, BDD 行為驗收矩陣｜B01 至 B63 (+15 more)

### Community 53 - "串流分段與循環錄影"
Cohesion: 0.13
Nodes (17): 時間軸驗收｜Docker 176 項、Node 15 項及隔離 Chromium 操作, B25｜同輪先取各路新幀、授權撤回與焦點結果隔離, site(), test_camera_assignment_persists_with_revision_and_never_inherits_cloud(), switch(), test_custom_result_is_scored_and_archived_under_capture_name(), evaluate(), test_failing_primary_does_not_pause_other_source() (+9 more)

### Community 54 - "GStreamer 串流與影格取樣"
Cohesion: 0.13
Nodes (4): GStreamer tee｜單次開啟 USB，分流直播和取樣, CAMERA_PIPELINE=tee 與 CAMERA_SAMPLE_FPS=6, CameraThread, test_camera_explicit_device_overrides_environment()

### Community 55 - "模型準備與視覺服務驗證"
Cohesion: 0.16
Nodes (13): evidence(), add(), identifier(), main(), route_handlers(), save(), supplemental(), verify() (+5 more)

### Community 56 - "相機取樣與推論封裝"
Cohesion: 0.16
Nodes (13): OllamaResponse, OllamaClientProtocol, RiskPrompt, test_local_mode_can_be_selected_without_a_cloud_key(), test_unreadable_scene_does_not_become_a_negative_detection(), DummyCamera, DummyClient, DummyPromptStore (+5 more)

### Community 57 - "CV 異動與回放驗收"
Cohesion: 0.17
Nodes (19): AbsoluteDifference｜RGB 平均絕對差與多間隔加權, 整體分數與近期分數共用面積分母, CV 五段敏感度｜RGB 門檻與最低加權面積占比, CV 敏感度高｜平均絕對差 27、面積占比 0.009, CV 敏感度低｜平均絕對差 45、面積占比 0.030, CV 敏感度中（預設）｜平均絕對差 36、面積占比 0.018, CV 敏感度極高｜平均絕對差 19、面積占比 0.004, CV 敏感度極低｜平均絕對差 55、面積占比 0.045 (+11 more)

### Community 58 - "來源註冊與解除分享"
Cohesion: 0.11
Nodes (19): _change_source(), _event_settings_unavailable(), _host_mode(), reset_detection_state(), save_twilio_config(), _set_decision_mode(), switch_device(), _sync_sound() (+11 more)

### Community 59 - "平台操作與瀏覽器驗收"
Cohesion: 0.14
Nodes (13): auditProblems(), reviewRuns(), 驗收修正｜每輪 14 項人工檢查降至 4 項, 更新前離線回歸｜139 項後端測試與 15 項 Node.js 測試, 晚間模型與串流回歸｜ARM64 Docker 154 項與三組 Node.js 測試通過, B18｜丟幀、無障礙違規與驗收失敗重試, 多語版面與 axe-core 可及性檢查, TESTING.md · 測試與循環驗證 (+5 more)

### Community 60 - "Laya Vision 權重和影像批次"
Cohesion: 0.16
Nodes (17): _features(), image_features(), _prompt(), 單一 FFmpeg 錄影程序｜100 次 RSS 取樣中位數 44.2 MiB、最高 47.6 MiB, 09:09:08 批次 GPU｜66.9 秒完成 99 輪，零失敗, 09:03:47 逐題 GPU｜完成間隔中位數 16.940 秒, 2026-12-26 開啟錄影前｜Jetson AGX Orin 32 GB，CUDA BF16 五項持續監控, 2026-12-25 正式 Laya｜40 筆 POST /laya 全部 HTTP 200，額外負載前回覆間隔中位數 26.897 秒 (+9 more)

### Community 61 - "JEV 分數門檻與五次推論靈敏度"
Cohesion: 0.21
Nodes (21): B58｜CV 與 JEV 共用五段漸層方向與鍵盤操作, CV 與 JEV 共用由低敏到敏感的五段漸層, 偵測敏感度｜左側低敏、右側敏感的五段控制, 設定 → 分析模式 → JEV｜分數門檻與圖表虛線, 設定 → 分析模式 → JEV → 靈敏度｜從低敏到敏感, 分析模式整合連續分析、每輪等待和兩項 JEV 警報設定, 分析模式分別設定 JEV 分數門檻和所需命中次數, 五段漸層控制｜共用低敏到敏感方向、勾號與鍵盤操作 (+13 more)

### Community 62 - "Docker 啟動權限與 Snap 相容性"
Cohesion: 0.10
Nodes (23): context, target, interval, retries, start_period, test, timeout, build (+15 more)

### Community 63 - "雙路 Agent 控制及錄影下載"
Cohesion: 0.15
Nodes (22): 透過 Agent 管理監控｜MCP、OpenAPI 3.1 和限時權限, MCP 下載｜每次建立不同檔名並清除中斷檔案, UTC 每日縮時影片與時間清單下載, 從異動時間找出可下載的封存片段, 事件及錄影時間倒序、區間重疊與游標分頁, media｜個人媒體與匯出清單下載, GET /api/agent/events、recordings 與 recordings/{clip_id}, B62｜隔離雙路 MCP 推論、錄影、日誌及影片下載 (+14 more)

### Community 64 - "CV 異動與回放驗收"
Cohesion: 0.18
Nodes (19): 隔離 Chromium｜三段異動重整後可從錄影回放, 合成影像驗收的適用範圍, 2026-12-28｜CV 異動與個人錄影驗收, CV 異動區間｜僅保存本帳號已錄影來源, CV 多時間間隔絕對差分｜預設在瀏覽器偵測畫面變化, 可見分頁解碼影像 → Web Worker → 分頁時間軸, B40｜高敏感度下鏡頭移動、人物進入與離開各成一段, Node 20.19.1 單路 CPU 比對｜絕對差分平均約 0.75 ms (+11 more)

### Community 65 - "服務安裝與模型檢查"
Cohesion: 0.22
Nodes (17): health(), install(), verified(), setup-decisions.sh script, install_library(), ready(), verify_library(), 自動準備 uv 與 SmolVLM｜健康檢查 ready (+9 more)

### Community 66 - "來源註冊與解除分享"
Cohesion: 0.13
Nodes (21): v1 來源 register、heartbeat、select 與 disconnect, 來源命名、保留 ID 與相機操作權限, B06｜不合法的發布註冊應拒絕, disconnect_source(), emit_sources_update(), heartbeat_source(), normalize_source_id(), register_source() (+13 more)

### Community 68 - "本機 MediaMTX 設定"
Cohesion: 0.10
Nodes (20): source, api, apiAddress, source, hlsAddress, hlsAlwaysRemux, hlsSegmentDuration, hlsVariant (+12 more)

### Community 69 - "Laya 與 Qwen 分類服務"
Cohesion: 0.19
Nodes (16): 安裝引導回歸｜入口、確認與取消、未知模型、指定安裝和預覽, 2026-12-27 發布檢查｜252 項 Python 測試與 4 組前端測試檔通過, checkout(), run(), test_check_missing_files_is_read_only(), test_confirm_only_the_selected_classifier(), test_first_ollama_download_precedes_activation_and_preserves_profile(), test_first_run_preview_and_headless_never_change_host() (+8 more)

### Community 70 - "來源註冊與解除分享"
Cohesion: 0.18
Nodes (15): 畫面解說的事件門檻、通知與啟用聲音偵測請求回 409, B39｜逐路解說不因 YES 或音量觸發，切回監控復原, 解說保留循環錄影，歷史事件仍可回放, 解說保留監控與錄影，收起事件時間軸, 畫面解說範本僅提供問題與狀態, 通知設定內的 SMS 與 Webhook 開關, Twilio、Webhook 與通知冷卻時間設定, 聲音音量偵測與門檻 (+7 more)

### Community 71 - "HLS 備用埠與同源代理"
Cohesion: 0.16
Nodes (7): MediaRuntime 管理 MediaMTX 就緒與重啟, invalidate_paths(), live_paths(), _media_client(), prepare_media_config(), MediaRuntime, start_media()

### Community 72 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.12
Nodes (19): 2026-12-27 合成畫面｜監控動效與 CV 疊圖示範, 離線規格搜尋、完整圖譜和合成示範, 2026-12-27 修改前基準, 320 × 720 五情境免橫移, 歷史紀錄｜最小變化區 0.1%、0.25%、0.5%、1%、2%, 歷史紀錄｜Canny、拉普拉斯與亮度補償, 歷史紀錄｜合成光影、大小方形與紙箱的量測, 歷史紀錄｜1280 × 720 畫面的 0.5% 約為 68 × 68 像素 (+11 more)

### Community 73 - "帳號及媒體契約測試"
Cohesion: 0.16
Nodes (17): keepalive(), P07｜原生用戶端透過 v1 發現相機與功能, v1 相機契約、各自播放器與按帳號錄影, 待開發及驗證｜iOS 背景、音訊路由、身分更新與 VoiceOver, scrape_web_page(), admin(), check_contract(), cloud() (+9 more)

### Community 74 - "相機取樣與推論封裝"
Cohesion: 0.17
Nodes (5): PromptHistory, PromptHistoryEntry, PromptStore, test_load_creates_default(), test_update_increments_version()

### Community 75 - "Docker 啟動權限與 Snap 相容性"
Cohesion: 0.20
Nodes (13): configure_monitor_privileges(), docker-access.sh script, 調整限制時序後容器 healthy，USB、MediaMTX 與 SigLIP 2 就緒, 2026-12-28｜Docker 啟動與相機串流驗收, docker-default｜UID 1000、NoNewPrivs=1 與零有效 capabilities, Snap Docker 29.10.0｜AppArmor 拒絕 docker-init，退出碼 255, B42｜Snap Docker 的 AppArmor 切換與 NoNewPrivs, Ollama pull API 文件 (+5 more)

### Community 76 - "登入、相機與服務端點"
Cohesion: 0.18
Nodes (9): 管理員、一般成員與共享即時影像, docker-account 與 account-setup 首次設定, Google OpenID Connect 登入與同信箱連結, 瀏覽器 /auth/status、Cookie、CSRF 與角色檢查, Accounts, callback(), google_login(), safe_destination() (+1 more)

### Community 77 - "分頁 CV 取樣與熱圖"
Cohesion: 0.24
Nodes (16): 瀏覽器 CV｜每路約每 250 ms 做一次事件判定，長邊最多 320 px, 可見分頁的 CV 與其他來源的主機 AI 並行, 每路約每秒判定四次，聚焦熱圖最多十二次，長邊上限 320 像素, attach(), changeLevel(), mapView(), readout(), receive() (+8 more)

### Community 78 - "提示詞本機口述與語音測試"
Cohesion: 0.27
Nodes (15): B57｜本機口述取代反白或全文，失敗和過期結果保留輸入, vision-browser.cjs --prompts-only｜提示卡、語音模擬與四語版面, 本機口述｜替換反白文字或整段條件, SpeechRecognition.processLocally, SpeechRecognition.available(), dictation.js｜共用欄位內的本機口述, bindDictation(), cancel() (+7 more)

### Community 79 - "Laya 與 Qwen 分類服務"
Cohesion: 0.25
Nodes (14): catalog(), choose(), command(), first_model(), install_model(), main(), 首次引導完成｜主機 Ollama、Qwen3-VL 2B、MediaMTX 與管理員登入, 主機既有模型檢查｜siglip2、smolvlm、laya、qwen、ollama-laya 五項通過 (+6 more)

### Community 80 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.13
Nodes (15): vision-browser.cjs --intervals-only 驗證七種寬度, 原位開關高 48 px，啟停各一次僅送兩次請求, 桌面與觸控共 84 組隔離渲染, 唯一啟停開關與已確認狀態, 桌面和手機對照與文字放大, 更新後時間軸上緣變化至多 1 CSS px, 歷史紀錄｜2026-12-27 監控開關、時間軸與舊版靈敏度標示, 49 組視窗與 28 組觸控模擬 (+7 more)

### Community 81 - "聚焦相機的連續變化熱圖"
Cohesion: 0.25
Nodes (16): B44｜九項影格測試與 1440、390 px 熱圖不覆蓋直播, 2026-12-28｜短事件、獨立熱圖與語言驗收, 264 項隔離 Python 測試、npm、Chromium 與 Docker 重建, ChangeMap｜聚焦相機的連續變化熱圖，最高每秒 12 張, 首張、換來源、時間不增或間隔超過 1.25 秒時清空熱圖, ChangeMap 色階｜1、2、3 倍敏感度門檻, Web Worker → 聚焦相機相鄰取樣 → 獨立變化熱圖, B44｜相鄰取樣熱圖與事件歷史分開，不覆蓋 WebRTC (+8 more)

### Community 82 - "個人 CV 異動寫入及時間軸"
Cohesion: 0.27
Nodes (15): 隔離錄影資料庫｜身分、版本、重送與刪除, 分頁時間軸｜motion_session 與 Unix 秒校時, archive_events 與 archive_motion 的關聯和清理, Archive.save_motion｜錄影版本、身分與終點檢查, 異動確認、約每兩秒更新與結束補送, POST /api/archive/motion｜建立或延長錄影異動區間, 相同異動 ID 僅能延長區間, 相同 CV ID 的起點、帳號、來源與敏感度固定 (+7 more)

### Community 83 - "無人值守的主機 CV"
Cohesion: 0.29
Nodes (9): setHostMotion｜已錄影 CV 相機委派主機異動偵測, 無人值守主機 CV｜錄影 RGB 影格、160 × 90 與約 150 ms 取樣, POST /api/agent/motion｜委派主機偵測已錄影 CV 來源, B63｜無分頁主機 CV、重複影格排除與停錄解除, host_motion(), Detector, MotionWatch, test_host_motion_uses_fresh_frames_and_retires_with_writer() (+1 more)

### Community 84 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.23
Nodes (17): 每幀耗時、推論速率、整機 GPU 與 RAM, 監控保留即時判讀，設定顯示效能與上次結果, 每帳號至多八組模型模式摘要，排除影像與提示詞, 系統統計資料可比較，窄版保留讀值, 多來源首屏主動作與系統統計缺失, 各模型近期效能與上次結果全文, 最近模型表現與唯讀上次結果, 唯讀的上次結果 (+9 more)

### Community 86 - "GStreamer 串流與影格取樣"
Cohesion: 0.15
Nodes (3): encode_audio(), encode_image(), GeminiHandler

### Community 87 - "GStreamer 串流與影格取樣"
Cohesion: 0.23
Nodes (9): 720p30 串流比較｜legacy 185.9 MiB，tee 140.2 MiB, 本專案開發偏好｜2026-12-25 生效，P-01 至 P-04, B21｜720p 合成來源、tee 取樣與 MediaMTX 重啟, P08｜隔離站重跑與修正後連續驗證, camera_stream.py｜隔離 legacy 與 tee 比較, main(), receive(), start_media() (+1 more)

### Community 88 - "用戶端即時監控與多語介面"
Cohesion: 0.18
Nodes (12): SSH 僅轉送 HTTP，隔離機內 WHEP 實收 36 幀, 用戶端將觀看來源或分享手機交給主機 AI, 開始分享、鏡頭切換與選用麥克風, Tailscale 三步連線指引與主機可達性, check-connection｜重新檢查手機連線, 手機選用 AI 區的主機結果與共用分布圖, join.html · Client 觀看與相機分享, 交給主機 AI 監控與查看共用結果 (+4 more)

### Community 89 - "個人錄影與容量管理"
Cohesion: 0.36
Nodes (14): 循環錄影額度｜16 MB 起，最高取帳號與全站限制的較小者, GET／POST /api/archive/capacity｜個人循環錄影用量和額度, confirmation｜移除批次、時間與容量明細, B49｜錄影容量調低前預告、取消與清單重查, 調低容量前預告時間範圍與釋放空間, 循環錄影容量與減量確認, test_dvr.py｜額度保存、覆寫確認與帳號隔離, 循環錄影上限｜預告移除時間、段數及可釋放空間 (+6 more)

### Community 90 - "JEV 分數門檻與五次推論靈敏度"
Cohesion: 0.31
Nodes (16): 分析字幕預設開啟並保存於 temp/analysis-settings.json, VLM direct｜首次 YES 建立事件，連續 YES 決定通知, POST /api/analysis/config｜連續分析、每輪等待、字幕及 VLM 通知次數, B59｜預設分析字幕、關閉偏好保存及連續 YES 通知範圍, 通知前的連續 YES 次數與分析字幕偏好, 設定 → 分析模式｜VLM 與 JEV 共用連續分析和每輪等待, 啟用簡訊或 Webhook 的 VLM 條件監控才顯示連續 YES 次數, analysis-settings｜分析模式內 VLM 和 JEV 的共用排程 (+8 more)

### Community 91 - "相機取樣與推論封裝"
Cohesion: 0.18
Nodes (3): AlertState, InferenceEngine, InferenceResult

### Community 92 - "服務安裝與模型檢查"
Cohesion: 0.15
Nodes (11): devices, group_add, services, llm-monitor, 預設本機 SigLIP 2 情境比對, Qwen3.5 0.8B Q8｜兩次解說為 22,068 與 13,145 ms, Qwen3-VL 2B｜768 與 256 px 長邊上限均超過 120 秒, SigLIP 2 B/16 ONNX｜多情境結果 1,788 ms (+3 more)

### Community 93 - "服務、推論與控制日誌"
Cohesion: 0.17
Nodes (8): readLogs｜推論、API 及服務警告的最近 2048 筆紀錄, logs｜全站操作及推論診斷, GET /api/agent/logs｜篩選與接續診斷日誌, DiagnosticHandler, logs(), Journal, test_journal_redacts_service_messages_and_reports_gaps(), GET /api/agent/logs · readLogs

### Community 94 - "分頁焦點與最新推論結果"
Cohesion: 0.31
Nodes (13): source_results｜每路取樣、完成時間、速度與推論結果, B51｜USB 與手機逐路切換、焦點結果、FPS 與毫秒數, B52｜同帳號雙路錄影、所有相機分列與獨立停錄, P11｜逐路模式、焦點結果與推論速度、所有相機事件分列, 管理員聚焦只切換當前分頁詳細結果, 點選影像或聚焦按鈕切換本分頁結果, 逐路推論 FPS、上次推論耗時與雙路合批耗時, 主機同步總開關、各路模式選單與焦點速度 (+5 more)

### Community 95 - "Laya Vision 權重和影像批次"
Cohesion: 0.39
Nodes (14): classify(), Vega / Qwen3.5-0.8B 第六題｜暖機中位 1.319 秒，出現分數 85.89, 多來源推論負載｜1、2、3 路離線 JPEG 各 24 輪, SmolVLM 201M 模擬 1 路｜每輪平均 315 ms，P95 348 ms, SmolVLM 201M 模擬 2 路｜每輪平均 597 ms，P95 626 ms, SmolVLM 201M 模擬 3 路｜每輪平均 879 ms，P95 942 ms, Vega Qwen3.5 0.8B 模擬 1 路｜每輪平均 667 ms，P95 770 ms, Vega Qwen3.5 0.8B 模擬 2 路｜每輪平均 1323 ms，P95 1494 ms (+6 more)

### Community 96 - "回放權限與儲存測試"
Cohesion: 0.27
Nodes (13): 錄影與權限回歸｜隔離 ARM64 161 項及 Node.js 15 項通過, B22｜跨段循環播放、停錄尾段解碼和帳號隔離, test_dvr.py｜異動寫入與跨帳號隔離, clip(), test_grouping_across_columns_keeps_separate_events_and_private_previews(), test_motion_is_private_replayable_and_never_updates_a_different_recording(), test_only_selected_event_returns_the_evidence(), test_recording_mode_is_explicit_and_survives_stop() (+5 more)

### Community 97 - "VLM 單題提示詞與具名卡片"
Cohesion: 0.24
Nodes (12): B10｜分析忙碌或引擎不可用時保留原設定, profile_client(), setup_engine(), test_busy_engine_rejects_switch(), test_cloud_profile_requires_pause_and_never_grants_consent(), test_engine_switch_persists_and_replaces_client(), test_monitor_prompt_change_does_not_overwrite_a_newer_profile(), test_preset_persists_across_cards_and_provider_branches() (+4 more)

### Community 98 - "用戶端即時監控與多語介面"
Cohesion: 0.24
Nodes (14): B50｜未配對手機也可由用戶端返回監控, 管理員從用戶端頂端返回監控, ai-event-monitor.png｜登入、主機、用戶端和錄影頁的共用雷達圖示, controls.cjs｜安裝、縮放、區間亮邊、容量與返回操作, vision-browser.cjs --controls-only｜隔離瀏覽器控制項驗證, 隔離測試站｜Playwright、H.264 Chromium、Python、FFmpeg libx264, 開啟用戶端後由頁首回到監控, 錄影頁｜favicon 與 apple-touch-icon (+6 more)

### Community 100 - "隔離驗收站設定"
Cohesion: 0.14
Nodes (14): ALLOW_JEV_IMAGES, ANALYSIS_MODE, ARCHIVE_QUOTA_MB, ARCHIVE_TOTAL_MB, AUTH_ALLOWED_EMAILS, AUTH_PUBLIC_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (+6 more)

### Community 101 - "同步多來源回歸測試"
Cohesion: 0.35
Nodes (10): ANALYSIS_MODE、SIGLIP_THREADS 與設定優先權, RUNTIME.md · 執行環境與持久化, keep-timing｜一次性恢復本機監控時保留推論間隔, MONITOR_DATA_DIR 與 MONITOR_RUNTIME_DIR 掛載, resume-laya-once｜一次性恢復本機 Vega 持續監控, resume-smolvlm-once｜一次性恢復本機 Laya Vision SmolVLM 持續監控, resume_local_analysis(), test_laya_restart_keeps_configured_delay_only_when_requested() (+2 more)

### Community 102 - "CV 多時間差分與異動區間"
Cohesion: 0.34
Nodes (8): Node 合成影格｜8 項 CV 測試, MotionDetector｜每台相機的歷史取樣與中斷重設, 異動轉平穩｜整體低於 0.6 且距上次達標已滿 0.75 秒, 變化中轉趨緩中｜近期分數低於 0.6 至少 0.5 秒, MotionDetector｜相鄰取樣與一、兩秒前畫面, 直播旁或下方的獨立變化熱圖與異動起訖, scene-activity｜目前活動狀態, MotionDetector

### Community 103 - "SmolVLM 雙路推論及特徵傳遞"
Cohesion: 0.27
Nodes (7): CUDA SmolVLM 雙路新影格同輪合批與逐路回退, RTX 2080 Ti 合成雙圖測試｜逐張 231 ms、合批 212 ms, B53｜CUDA SmolVLM 正反序合批與單張分數比對, pair(), process(), compare(), synthetic()

### Community 104 - "黑箱測試站建立與清理"
Cohesion: 0.15
Nodes (11): 驗收環境與模擬錄影範圍, COMPOSE_FILE, COMPOSE_PROJECT_NAME, MONITOR_DATA_DIR, MONITOR_RUNTIME_DIR, SERVICE_BIND, check-platform.sh script, VLM_CHECK_EMAIL (+3 more)

### Community 105 - "每路分析模式、主機路由與相機設定"
Cohesion: 0.33
Nodes (11): camera-modes.json｜按來源保存模式，共用情境與排程, POST /api/settings/camera-mode｜來源、版本及模式, 管理員按相機設定 CV、VLM、JEV 或關閉, active_modes(), initial(), load(), mode_for(), routes() (+3 more)

### Community 106 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.33
Nodes (5): B11｜斷線重連、權限晚到與取消分享, WHIP 相機發布、編碼與心跳, 手機「開始分享」、「停止分享」與 USB 回退, CameraPublisher, chooseVideoCodec()

### Community 108 - "私人 HTTPS 與 Tailscale 路由檢查"
Cohesion: 0.21
Nodes (7): route_script(), test_cannot_register_over_host_camera(), test_live_ice_patch_is_scoped_idempotent_and_rejects_unrelated_profiles(), open(), test_no_sudo_on_unrelated_errors_or_existing_public_routes(), test_private_serve_retries_only_the_exact_proxy_on_authorization_denial(), run()

### Community 109 - "模型準備與視覺服務驗證"
Cohesion: 0.15
Nodes (12): A signed-in member can share without controlling the host, A heartbeat alone does not prove playable video, A disconnected AI source falls back without transferring cloud consent, Invalid camera requests have no effect, Private QR contains an address only, Guests only see service readiness, Without a private address the QR stays unavailable, Consent must identify the current camera and generation (+4 more)

### Community 110 - "CV 畫面變化與敏感度"
Cohesion: 0.27
Nodes (9): CV 畫面變化｜人物進出、鏡頭移動與個人錄影, CV 異動區間｜依相機儲存起訖與敏感度, CV 畫面變化｜跨時間差分與個人錄影, 偵測敏感度｜極低、低、中、高、極高, scene-key｜微弱至強烈的熱圖圖例, scene-note｜保持分頁可見，錄影相機可保存異動, scene-panel｜CV 畫面變化, scene-save-error｜異動保存失敗提示 (+1 more)

### Community 111 - "串流分段與循環錄影"
Cohesion: 0.32
Nodes (9): 分頁聚焦、逐路分析模式與個人多路錄影, Jev 只並行傳送已確認的相機，每輪最多四個請求, 單次分析只取主機指定來源, VLM Monitor 產品需求｜P01 至 P11, P02｜辨識主機、手機、AI 來源及個人錄影, P04｜本機免雲端金鑰與 Jev 雙重同意, P05｜推論期間保持播放與影格新鮮度, 共用監控開關與各路獨立檢視 (+1 more)

### Community 112 - "OpenCV 與相機測試替身"
Cohesion: 0.21
Nodes (3): CameraError, _encode_jpeg(), OpenCVCamera

### Community 113 - "OpenCV 與相機測試替身"
Cohesion: 0.27
Nodes (4): CameraSource, FrameCapture, MockCamera, test_mock_camera_produces_frames()

### Community 114 - "Laya 與 Qwen 分類服務"
Cohesion: 0.58
Nodes (9): Laya Vision 與 Vega／Qwen3.5-0.8B｜六情境實拍對照, 哭鬧 60 × 2｜Laya 新提示命中 4/4，誤報 1/55。Vega 命中 1/4，誤報 0/55, 火焰 67 × 2｜Laya 新提示命中 11/11，誤報 0/35。Vega 命中 10/11，誤報 1/35, 保留組寵物和室內雜物各命中 2/3，誤報 0/23 和 0/19, 人員 70 × 2｜Laya 新提示命中 16/18，誤報 0/32。Vega 命中 16/18，誤報 0/32, 寵物 50 × 2｜Laya 新提示命中 5/6，誤報 0/53。Vega 命中 5/6，誤報 0/53, 室內雜物 45 × 3｜Laya 新提示命中 3/4，誤報 0/44。Vega 命中 4/4，誤報 44/44, 煙霧 65 × 3｜Laya 新提示命中 11/13，誤報 0/35。Vega 命中 11/13，誤報 14/35 (+1 more)

### Community 115 - "用戶端即時監控與多語介面"
Cohesion: 0.38
Nodes (6): 各相機最新一次完整解說與字幕, GET /api/v1/cameras｜analysis.descriptions 依來源 ID 提供字幕, source_results[source_id].description｜每台相機最多 4000 字, vision-browser.cjs --describe-only｜本機 Qwen3-VL 2B 逐相機字幕驗證, 逐路解說字幕與設定中的上次結果全文, descriptions

### Community 116 - "HTTP 操作與事件契約"
Cohesion: 0.24
Nodes (10): /api/v1/session 與 /api/v1/cameras 快照, v1 相機快照與 MediaMTX ready 狀態, get_service_info(), active_provider(), camera_snapshot(), cameras(), session_info(), GET /api/v1/session · sessionInfo (+2 more)

### Community 117 - "存取控制與回應遮蔽"
Cohesion: 0.20
Nodes (9): 匿名 /healthz 服務探測, guard(), audit(), metadata(), redact(), health(), agent(), GET /api/agent/metadata · getMetadata (+1 more)

### Community 118 - "Jetson、NVML 與系統資源取樣"
Cohesion: 0.24
Nodes (3): needed(), remote_frames(), SelectedSourceFrameThread

### Community 119 - "Laya 運算裝置與效率測試"
Cohesion: 0.33
Nodes (5): CameraProtocol, check_camera(), check_ollama(), ComponentHealth, OllamaClientProtocol

### Community 121 - "Laya 與 Qwen 分類服務"
Cohesion: 0.53
Nodes (8): confirm_host_change(), ollama_ready(), packages(), prepare_ollama(), prepare_uv(), model-prereqs.sh script, Ollama 缺少或未啟動時的互動確認, 校驗 uv 0.12.19 與專案隔離環境

### Community 124 - "Jev 雲端同意與多相機授權"
Cohesion: 0.32
Nodes (6): 離線 ONNX 合成圖回歸與 Jev 模擬邊界, B08｜Jev 雙重授權、來源世代及撤回, 待驗｜Jev 官方圖像 API、版本、錯誤和成本, no_consent(), test_jev_sends_one_asset_with_multiple_questions_and_removes_sensitive_errors(), test_no_frame_leaves_the_host_without_both_cloud_switches()

### Community 125 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.32
Nodes (6): on_stream_chunk(), 系統 CPU、RAM、GPU 與連線狀態, initializeWebSocket(), loadMetrics(), updateConnectionStatus(), updateSystemMetrics()

### Community 126 - "情境分數圖與即時推論序號"
Cohesion: 0.43
Nodes (7): Socket.IO 狀態、來源、推論片段與指標, B55｜多路連續分析、新推論序號、連續同分與手機即時訂閱, vision-browser.cjs --scores-only｜合成雙路分數與手機即時結果, 測試即時分數、視窗與跨模式保存, 手機觀看頁展開 AI 分析才接收即時 Socket.IO 狀態, 手機觀看頁載入 Socket.IO 與 client.js 接收分數, assert

### Community 127 - "舊版 MediaMTX 使用者"
Cohesion: 0.29
Nodes (7): authInternalUsers, ips, pass, permissions, user, action, path

### Community 130 - "vLLM 啟動腳本"
Cohesion: 0.33
Nodes (5): HF_HOME, start-vllm.sh script, VLLM_ATTENTION_BACKEND, VLLM_NO_USAGE_STATS, VLLM_USE_V1

### Community 131 - "操作確認與前置條件"
Cohesion: 0.73
Nodes (6): mount(), offline(), online(), reset(), start(), status()

### Community 134 - "舊版 MediaMTX 發布路徑"
Cohesion: 0.40
Nodes (5): runOnReady, source, paths, all_others, camera

### Community 137 - "同步多來源回歸測試"
Cohesion: 0.83
Nodes (3): install_unit(), local-service.sh script, wait_local()

## Knowledge Gaps
- **92 isolated node(s):** `COMPOSE_FILE`, `COMPOSE_PROJECT_NAME`, `MONITOR_DATA_DIR`, `MONITOR_RUNTIME_DIR`, `SERVICE_BIND` (+87 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 886 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MODULES.md · 模組與修改入口` connect `行動裝置與服務整合測試` to `HLS 備用埠與同源代理`, `模型準備與視覺服務驗證`, `共享狀態與主機回歸`, `用戶端即時監控與多語介面`, `平台操作驗收步驟`, `事件時間軸、縮放與回放`, `分析類別、模型與即時設定`, `HTTP 操作與事件契約`, `模型準備與視覺服務驗證`, `VLM 單題條件與回覆判斷`, `Web 設計原則、間距與互動驗收`, `來源註冊與解除分享`, `HLS 備用埠與同源代理`, `HTTP 操作與事件契約`, `私人 HTTPS 與 Tailscale 路由檢查`, `Web 設計原則、間距與互動驗收`, `SigLIP 2 本機情境評分`, `行動裝置與服務整合測試`, `MCP 工具與限時金鑰管理`, `用戶端即時監控與多語介面`, `服務安裝與模型檢查`, `帳號及媒體契約測試`, `VLM 單題提示詞與具名卡片`, `影片回放與事件時間軸`, `介面語言、儲存與提示`, `Laya 與 Qwen 分類服務`, `影片回放與事件時間軸`, `影片回放與事件時間軸`, `行動裝置與服務整合測試`, `登入、相機與服務端點`, `平台操作與瀏覽器驗收`, `CV 異動與回放驗收`, `本機 MediaMTX 設定`, `HLS 備用埠與同源代理`, `Docker 啟動權限與 Snap 相容性`, `用戶端即時監控與多語介面`, `私人 HTTPS 與 Tailscale 路由檢查`, `模型準備與視覺服務驗證`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `index.html · Server 主機監控控制台` (e.g. with `深色玻璃僅用於導覽、控制和影像標籤` and `host-link｜Back to monitor → /#monitor`) actually correct?**
  _`index.html · Server 主機監控控制台` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `COMPOSE_FILE`, `COMPOSE_PROJECT_NAME`, `MONITOR_DATA_DIR` to the rest of the system?**
  _92 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `JEV 分數門檻與五次推論靈敏度` be split into smaller, more focused modules?**
  _Cohesion score 0.06792058516196448 - nodes in this community are weakly interconnected._
- **Why does `平台驗收紀錄｜2026-12-28 Agent API、無人值守 CV 與平台回歸` connect `Laya 與 Qwen 分類服務` to `JEV 分數門檻與五次推論靈敏度`, `Ollama 本機視覺能力與安裝`, `模型準備與視覺服務驗證`, `行動裝置與服務整合測試`, `共享狀態與主機回歸`, `平台操作驗收步驟`, `事件時間軸、縮放與回放`, `分析類別、模型與即時設定`, `事件預覽與封存等待`, `VLM 單題條件與回覆判斷`, `桌機 GPU 監測與主機分類器設定`, `Web 設計原則、間距與互動驗收`, `Agent 存取範圍與憑證撤銷`, `回放權限與儲存測試`, `影片回放與事件時間軸`, `HTTP 操作與事件契約`, `私人 HTTPS 與 Tailscale 路由檢查`, `SigLIP 2 本機情境評分`, `模型情境問題與自訂條件`, `服務安裝與模型檢查`, `帳號及媒體契約測試`, `影片回放與事件時間軸`, `Laya Vision 權重和影像批次`, `Laya 與 Qwen 分類服務`, `個人錄影與容量管理`, `SmolVLM CUDA 裝置與原生精度`, `行動裝置與服務整合測試`, `VLM 單題條件與回覆判斷`, `登入、相機與服務端點`, `串流分段與循環錄影`, `模型準備與視覺服務驗證`, `平台操作與瀏覽器驗收`, `Laya Vision 權重和影像批次`, `CV 異動與回放驗收`, `服務安裝與模型檢查`, `Laya 與 Qwen 分類服務`, `Web 設計原則、間距與互動驗收`, `Docker 啟動權限與 Snap 相容性`, `Laya 與 Qwen 分類服務`, `聚焦相機的連續變化熱圖`, `GStreamer 串流與影格取樣`, `用戶端即時監控與多語介面`, `服務安裝與模型檢查`, `Laya Vision 權重和影像批次`, `回放權限與儲存測試`, `串流分段與循環錄影`, `Laya 與 Qwen 分類服務`, `Jev 雲端同意與多相機授權`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Should `Ollama 本機視覺能力與安裝` be split into smaller, more focused modules?**
  _Cohesion score 0.05378151260504202 - nodes in this community are weakly interconnected._
- **Why does `ANALYSIS.md · 影像分析與事件` connect `JEV 分數門檻與五次推論靈敏度` to `模型準備與視覺服務驗證`, `行動裝置與服務整合測試`, `共享狀態與主機回歸`, `模型情境問題與自訂條件`, `事件時間軸、縮放與回放`, `分析類別、模型與即時設定`, `模型準備與視覺服務驗證`, `VLM 單題條件與回覆判斷`, `桌機 GPU 監測與主機分類器設定`, `Laya 與 Qwen 分類服務`, `來源註冊與解除分享`, `Web 設計原則、間距與互動驗收`, `SigLIP 2 本機情境評分`, `行動裝置與服務整合測試`, `SigLIP 2 本機情境評分`, `模型情境問題與自訂條件`, `用戶端即時監控與多語介面`, `服務安裝與模型檢查`, `來源註冊與解除分享`, `VLM 單題提示詞與具名卡片`, `影片回放與事件時間軸`, `Laya Vision 權重和影像批次`, `Laya 與 Qwen 分類服務`, `SmolVLM CUDA 裝置與原生精度`, `行動裝置與服務整合測試`, `VLM 單題條件與回覆判斷`, `登入、相機與服務端點`, `Laya Vision 權重和影像批次`, `CV 異動與回放驗收`, `服務安裝與模型檢查`, `來源註冊與解除分享`, `無人值守的主機 CV`, `JEV 分數門檻與五次推論靈敏度`, `分頁焦點與最新推論結果`, `Laya Vision 權重和影像批次`, `同步多來源回歸測試`, `SmolVLM 雙路推論及特徵傳遞`, `每路分析模式、主機路由與相機設定`, `串流分段與循環錄影`, `Laya 與 Qwen 分類服務`, `用戶端即時監控與多語介面`, `Laya 與 Qwen 分類服務`, `Web 設計原則、間距與互動驗收`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._