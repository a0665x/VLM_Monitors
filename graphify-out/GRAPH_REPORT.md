# Graph Report - VLM_Monitors  (2026-12-27)

> **讀圖說明**　程式由 AST 抽取，文件由本次工作階段解析。未取得工作階段的 token 用量，報表的 0 是未計量。社群分析使用無向簡圖，同一對節點的多重關聯會合併。完整關聯保存在 graph.json，診斷見 diagnostics.json。程式與規格版本為 [0d2b8225](https://github.com/a0665x/VLM_Monitors/commit/0d2b8225e43305c44a7ca4655c50c8cd2d760e31)。

## 本次索引範圍

[專案導覽](../spec/PROJECT_MAP.md) · [BDD](../spec/BDD.md) · [實測](../spec/ACCEPTANCE.md) · [規格關聯](spec-graph.html) · [全圖](graph.html) · [更新方法](../spec/GRAPHIFY.md)

本機工作樹共 221 份來源，含 171 個程式與設定檔、33 份 Markdown、4 份 HTML、1 個 SVG 和 12 份補充檔。增量更新 12 個程式與設定檔、2 份語意文件或頁面，重算依賴及 OpenAPI、Gherkin、CSS 和 Docker 證據。更新後包含 3009 個節點和 10180 筆原始關聯。

### 圖譜診斷

無遺失端點。社群分析將同端點的 335 筆額外關聯合併，原始檔保留完整邊。13 筆自我連結與 13 筆完全重複記錄見 [診斷](diagnostics.json)。自我連結可能來自繼承、重試或回呼，不代表無窮遞迴。部分資料檔只有檔案節點。


## Corpus Check
- 209 files · ~108,313 words
- Verdict: corpus is large enough that graph structure adds value.
- 另補入 12 份來源。餘下 4 份未分類檔案為 3 份排除清單與展示用 preview.css。

## Summary
- 3009 nodes · 9845 edges · 132 communities (113 shown, 19 thin omitted)
- Extraction: 65% EXTRACTED · 35% INFERRED · 0% AMBIGUOUS · INFERRED: 3477 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Web 設計原則、間距與互動驗收
- GStreamer 串流與影格取樣
- 專案導覽、BDD 與圖譜維護
- 舊版 MediaMTX 路徑預設
- 舊版 MediaMTX 全域設定
- Web 設計原則、間距與互動驗收
- Jetson、NVML 與系統資源取樣
- 監控事件區間和時間視野
- Laya 運算裝置與效率測試
- Laya 運算裝置與效率測試
- Jetson、NVML 與系統資源取樣
- 專案導覽、BDD 與圖譜維護
- Web 設計原則、間距與互動驗收
- 帳號及媒體契約測試
- 本機推論回歸測試
- Laya 與 Qwen 分類服務
- 本機模型瀏覽器驗證
- 來源註冊與解除分享
- Web 設計原則、間距與互動驗收
- 修改前視覺與觸控量測
- 來源註冊與解除分享
- Web 設計原則、間距與互動驗收
- 回放權限與儲存測試
- 分析類別、模型與即時設定
- Docker 環境參數
- 同步多來源回歸測試
- 平台操作驗收步驟
- 串流分段與循環錄影
- Web 設計原則、間距與互動驗收
- 回放權限與儲存測試
- Web 設計原則、間距與互動驗收
- 共享狀態與主機回歸
- 事件前後回放、等待與跨段播放
- 影片回放與事件時間軸
- 串流分段與循環錄影
- 監控事件區間和時間視野
- Laya 與 Qwen 分類服務
- 多情境分數與介面
- Web 設計原則、間距與互動驗收
- 本機模型瀏覽器驗證
- 錄影設定、日期與回放來源
- 共享狀態與主機回歸
- 串流分段與循環錄影
- 本機推論回歸測試
- Laya 與 Qwen 分類服務
- Laya 與 Qwen 分類服務
- 影像分析與模型釋放
- 相機取樣與推論封裝
- GStreamer 串流與影格取樣
- 本機 MediaMTX 設定
- 本機推論回歸測試
- Web 設計原則、間距與互動驗收
- 本機推論回歸測試
- 相機取樣與推論封裝
- 平台操作驗收步驟
- 模型安裝引導與本機驗證
- 錄影設定、日期與回放來源
- 監控事件區間和時間視野
- Web 設計原則、間距與互動驗收
- 選用模型安裝流程測試
- Laya 與 Qwen 分類服務
- 回放權限與儲存測試
- SigLIP、Laya 與 Jev 影像判斷
- 補充圖譜證據
- SigLIP 2 取樣與語意圓圖
- Laya 同圖批次推論
- Web 設計原則、間距與互動驗收
- 本機推論回歸測試
- GStreamer 串流與影格取樣
- Laya Vision 權重和影像批次
- 影片回放與事件時間軸
- Jetson、NVML 與系統資源取樣
- 本機推論回歸測試
- 影片回放與事件時間軸
- Ollama Laya 文字判斷和按需載入
- 監控事件區間和時間視野
- 共享狀態與主機回歸
- Laya 與 Qwen 分類服務
- 串流分段與循環錄影
- 來源註冊與解除分享
- 隔離驗收站設定
- 影片回放與事件時間軸
- Laya 與 Qwen 分類服務
- 回放權限與儲存測試
- 容器裝置及權限
- 本機推論回歸測試
- 黑箱測試站建立與清理
- Web 設計原則、間距與互動驗收
- 工具註冊
- 操作確認與前置條件
- Jetson、NVML 與系統資源取樣
- 專案導覽、BDD 與圖譜維護
- SigLIP、Laya 與 Jev 影像判斷
- Web 設計原則、間距與互動驗收
- Ollama Laya 文字判斷和按需載入
- 本機推論回歸測試
- OpenCV 與相機測試替身
- OpenCV 與相機測試替身
- 專案導覽、BDD 與圖譜維護
- 平台操作驗收步驟
- Laya 與 Qwen 分類服務
- Web 設計原則、間距與互動驗收
- 專案導覽、BDD 與圖譜維護
- 串流分段與循環錄影
- 操作確認與前置條件
- model-prereqs.sh Ollama 缺少或未啟動時的互動
- 帳號及媒體契約測試
- Socket.IO 用戶端狀態
- 串流分段與循環錄影
- 監控事件區間和時間視野
- 相機取樣與推論封裝
- 舊版 MediaMTX 使用者
- 本機推論回歸測試
- Laya 與 Qwen 分類服務
- 容器健康檢查
- vLLM 啟動腳本
- Ollama Laya 文字判斷和按需載入
- 舊版 MediaMTX 發布路徑
- Ollama Laya 文字判斷和按需載入
- SigLIP、Laya 與 Jev 影像判斷
- 串流分段與循環錄影
- 本機模型瀏覽器驗證
- 容器建置目標
- 來源註冊與解除分享
- 舊版驗證排除動作

## God Nodes (most connected - your core abstractions)
1. `平台驗收紀錄｜新主機安裝、操作恢復、多來源推論與事件回放` - 194 edges
2. `design · VLM Monitor 介面設計與驗收規範` - 125 edges
3. `index.html · Server 主機監控控制台` - 116 edges
4. `ANALYSIS.md · 影像分析與事件` - 115 edges
5. `MODULES.md · 模組與修改入口` - 89 edges
6. `BDD 行為驗收矩陣｜B01 至 B39` - 81 edges
7. `API.md · HTTP 與事件契約` - 77 edges
8. `AppState` - 74 edges
9. `pathDefaults` - 71 edges
10. `PROJECT_MAP.md · VLM Monitor 專案導覽` - 66 edges

## Surprising Connections (you probably didn't know these)
- `setup()` --implements--> `Docker 安裝、USB 相機與本機首次設定`  [INFERRED]
  src/services/accounts.py → README.md
- `recording()` --implements--> `GET /api/archive/recording｜錄影設定、相機名稱、錯誤與 writing`  [INFERRED]
  src/services/archive.py → spec/API.md
- `capacity()` --implements--> `GET／POST /api/archive/capacity｜個人循環錄影用量和額度`  [INFERRED]
  src/services/archive.py → spec/API.md
- `thumbnail()` --implements--> `GET /api/monitor/timeline/<id>/thumbnail｜管理員的個人事件 JPEG`  [INFERRED]
  src/services/archive.py → spec/API.md
- `舊埠公開轉送風險｜改用 15050 與 18889` --conceptually_related_to--> `forwarded_ports()`  [INFERRED]
  spec/ACCEPTANCE.md → src/services/tailnet.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **手機同源登入、發現相機、收送影像及釋放連線** — spec_ios_client_join, spec_ios_client_camera_directory, spec_ios_client_whep, spec_ios_client_whip, spec_ios_client_disconnect [EXTRACTED 1.00]
- **同一批六情境 JPEG 的兩種模型與三種模擬來源負載** — spec_acceptance_multi_source_load, spec_acceptance_multi_source_scope, spec_acceptance_smolvlm_sources_1, spec_acceptance_smolvlm_sources_2, spec_acceptance_smolvlm_sources_3, spec_acceptance_vega_sources_1, spec_acceptance_vega_sources_2, spec_acceptance_vega_sources_3 [EXTRACTED 1.00]
- **每台相機最近五次推論、命中要求、警報確認、事件區間與畫面歷史** — spec_analysis_inference_window, spec_analysis_distinct_inferences, spec_analysis_qualifying_frame, spec_analysis_hit_threshold, spec_analysis_trigger_confirmation, spec_analysis_trigger_merge, spec_analysis_hit_history [EXTRACTED 1.00]
- **私人 HTTPS 路由、WebRTC 監聽更新、加入與收送影像** — spec_client_network_serve_route, spec_client_network_live_ice, spec_client_network_verified_join, spec_client_network_ice_gateway, spec_client_network_whip_publisher, spec_client_network_whep_reader [EXTRACTED 1.00]
- **鏡頭轉向後重新建立穩定基準與恢復偵測** — spec_design_cv_changed_view, spec_design_cv_reference, spec_design_cv_calibration_state, spec_design_cv_calibration, spec_design_cv_calibration_interruption, spec_design_cv_floating_reference [EXTRACTED 1.00]
- **所選串流的本機編碼、樣本保存與相似度圓圖** — spec_design_siglip2_vision_model, spec_design_onnx_runtime_web, spec_design_embedding_sampling, spec_design_embedding_retention, spec_design_embedding_projection, spec_design_cosine_distance, spec_design_embedding_density [EXTRACTED 1.00]
- **視覺、間距、互動三層優先級** — spec_design_priority, spec_design_apple_hig, spec_design_carbon, spec_design_ant_design [EXTRACTED 1.00]
- **圖譜重建依序涵蓋語意抽取、證據增補、匯出及核對** — spec_graphify_semantic_refresh, spec_graphify_supplemental_evidence, spec_graphify_shared_views, spec_graphify_graph_checks [EXTRACTED 1.00]
- **修改前主要發現** — spec_references_ui_baseline_browser_matrix, spec_references_ui_baseline_toast_blocker, spec_references_ui_baseline_small_targets, spec_references_ui_baseline_chart_scroll, spec_references_ui_baseline_hidden_metrics, spec_references_ui_baseline_palette_contrast [EXTRACTED 1.00]
- **兩種本機模型使用一次性恢復檔選擇保留推論間隔或立即續跑** — spec_runtime_resume_laya_once, spec_runtime_resume_smolvlm_once, spec_runtime_keep_timing, spec_runtime_resume_no_delay [EXTRACTED 1.00]
- **選用模型從用途預覽、安裝確認、本機檢查到分類服務就緒** — spec_service_model_setup, spec_service_model_selection, spec_service_model_catalog, spec_service_model_check, spec_service_model_smolvlm [EXTRACTED 1.00]
- **從同來源事件保存到兩頁確認、等待封存及連續回放** — spec_accounts_archive_loop_recording, spec_accounts_archive_event_evidence, spec_accounts_archive_event_review, spec_api_event_review, spec_api_review_pending, spec_api_review_continuity, static_index_event_review, static_archive_event_review [INFERRED 0.95]
- **各相機解說從後端結果到主機和手機字幕，停用事件並保留錄影** — spec_analysis_source_descriptions, spec_api_source_description, spec_api_analysis_descriptions, spec_webui_experience_description_captions, spec_webui_experience_describe_controls, spec_user_manual_describe_recording, spec_bdd_b39 [INFERRED 0.95]
- **個人循環錄影額度調整、覆寫確認、重查與片段輪替** — static_index_recording_limit, spec_user_manual_recording_limit, spec_api_archive_capacity, spec_api_capacity_confirmation, spec_accounts_archive_recording_limit, spec_accounts_archive_limit_confirmation, spec_testing_recording_limit [INFERRED 0.95]
- **分頁觀看、全站共用模式、帳號錄影與事件查詢的獨立選擇** — spec_situation_room_source_identity, spec_situation_room_local_view, spec_situation_room_global_ai, spec_situation_room_account_recording, spec_situation_room_offline_fallback, spec_situation_room_event_timeline [INFERRED 0.95]

## Communities (132 total, 19 thin omitted)

### Community 0 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.06
Nodes (54): 最小變化區 0.1%、0.25%、0.5%、1%、2%, 校正期間的狀態、空白讀值與暫停警報, CV 浮動基準與各鏡頭獨立學習, CV 浮動基準與轉向校正驗收, CV 異動區間與時間平滑, Fn03 戶外與 Fn02 室內片段接續驗證, 每路最多 4 Hz、長邊最多 384 像素的定點比較, 13 組合成序列與 208 次比較 (+46 more)

### Community 1 - "GStreamer 串流與影格取樣"
Cohesion: 0.06
Nodes (16): test_camera_thread(), verify_gst_latency(), verify_latency(), 排程、影像模式與外部模型介面, 自訂提示、畫面解說、模型安裝與串流分流入口, prepare_capture(), scene_change(), scene_signature() (+8 more)

### Community 2 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.06
Nodes (56): project-spec-onboarding 專案文件導覽技能, 本專案開發偏好｜2026-12-25 生效，P-01 至 P-04, /auth/status、Cookie、CSRF 與角色檢查, 同源 WHEP、WHIP 與 HLS 代理, 裝置播放與 WebRTC 媒體直連, CLIENT_NETWORK · 手機連線與 WebRTC, WHEP 接收、工作階段釋放與 HLS 備援, 文件索引｜依讀者與工作查找現行規格 (+48 more)

### Community 3 - "舊版 MediaMTX 路徑預設"
Cohesion: 0.03
Nodes (71): pathDefaults, fallback, maxReaders, overridePublisher, playback, record, recordDeleteAfter, recordFormat (+63 more)

### Community 4 - "舊版 MediaMTX 全域設定"
Cohesion: 0.03
Nodes (69): api, apiAddress, authHTTPAddress, authJWTJWKS, authMethod, encryption, hls, hlsAddress (+61 more)

### Community 5 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.04
Nodes (62): AI 智能監控開關、監控流光與警報紅框, P3 Ant Design 僅補充元件行為與回饋, Ant Design · Data display, Ant Design · Feedback, Ant Design · Layout, P1 Apple HIG 視覺與無障礙, Apple Hig · Accessibility, Apple Hig · Color (+54 more)

### Community 6 - "Jetson、NVML 與系統資源取樣"
Cohesion: 0.06
Nodes (17): check_port(), digest(), fetch(), install(), ACCOUNTS_ARCHIVE.md · 帳號、循環錄影與事件回放, ARCHITECTURE.md · 系統架構, 帳號、錄影容量、循環分段與回放模組, MODULES.md · 模組與修改入口 (+9 more)

### Community 7 - "監控事件區間和時間視野"
Cohesion: 0.07
Nodes (40): 警報只依後端 active，分數圖不顯示歷史方格, 固定最近五次推論，每台相機、設定世代與情境獨立判斷, 確認事件時回溯視窗內最早命中, 後端負責計數，前端只呈現結果, 五級靈敏度與預設三次累計命中, 警報圓點與輔助文字皆採後端狀態, 多台相機排隊不增加未命中次數, 切換設定或移除來源重設相應視窗 (+32 more)

### Community 8 - "Laya 運算裝置與效率測試"
Cohesion: 0.06
Nodes (19): backend_name(), create_inference_client(), default_model(), _model_capabilities(), VLLMClient, TwilioNotifier, CameraProtocol, check_camera() (+11 more)

### Community 9 - "Laya 運算裝置與效率測試"
Cohesion: 0.08
Nodes (23): main(), main(), worker_stats(), main(), digest(), install(), main(), 離線模型基準｜冷啟動 6971 ms，後 10 次中位數 421.5 ms (+15 more)

### Community 10 - "Jetson、NVML 與系統資源取樣"
Cohesion: 0.08
Nodes (32): README · VLM Monitor 快速入門, Docker 安裝、USB 相機與本機首次設定, 模型選擇｜./run.sh models、menu p 與 --dry-run, CV、直接讀圖、兩階段文字分類與畫面解說, 離線規格搜尋、完整圖譜和合成示範, 選用 Jev 圖像、Ollama、vLLM 與 Qwen 分類, 預設本機 SigLIP 2 情境比對, run.sh script (+24 more)

### Community 11 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.09
Nodes (24): activate_ice(), matches(), configure(), enable_serve(), evidence(), add(), identifier(), main() (+16 more)

### Community 12 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.09
Nodes (44): devices, group_add, services, llm-monitor, Compose 選用主機音量偵測, 解說保留監控與錄影，收起事件時間軸, microphone-help｜音訊裝置選擇與狀態回饋, 通知設定內的 SMS 與 Webhook 開關 (+36 more)

### Community 13 - "帳號及媒體契約測試"
Cohesion: 0.10
Nodes (33): B05｜心跳不等於媒體就緒｜409 與 503, B06｜不合法的發布註冊應拒絕, scrape_web_page(), active_image_provider(), admin(), anonymous(), check_contract(), cloud() (+25 more)

### Community 14 - "本機推論回歸測試"
Cohesion: 0.12
Nodes (26): 具名自訂情境｜穩定 ID、顯示名稱與可觀察條件, ANALYSIS.md · 影像分析與事件, image_questions｜依本機影像模型選擇情境問句, TypeSafe Jev 影像預覽與 jev_image_choice, JEV｜多情境判斷類別, ollama_laya｜視覺觀察與 Ollama Laya 文字判斷, parallel_decision｜視覺模型與獨立 Qwen2.5 文字分類器, SigLIP 2 B/16 本機 siglip2 與 image_text_ensemble (+18 more)

### Community 15 - "Laya 與 Qwen 分類服務"
Cohesion: 0.13
Nodes (35): 平台驗收紀錄｜新主機安裝、操作恢復、多來源推論與事件回放, 先前 57 段｜寶寶 60 × 2，無已確認哭鬧正例，誤報 1/55, 既有室內雜物情境｜45 × 3，保留 30 秒合併, 探索性人工檢視｜人 70 × 2，命中 12/14, 探索性人工檢視｜寵物 50 × 2，命中 2/6 升至 3/6, FIRESENSE 原始資料說明與 Kaggle 資料鏡像, FIRESENSE 與一般畫面｜57 段、837 張影格的 SmolVLM 六題評估, 火焰 70 × 2 改為 67 × 2｜調參組 6/7 升至 7/7，保留組維持 4/4 (+27 more)

### Community 16 - "本機模型瀏覽器驗證"
Cohesion: 0.14
Nodes (27): 隔離介面驗收｜共用直播、過時回應、更新重試與雙相機提示, describe｜VLM 畫面解說、獨立問題與逐路字幕, 各相機偵測狀態｜綠框偵測、紅框確認事件, direct｜單題條件監控、custom 事件與通知, 焦點相機在記憶體保留最近七次推論, parse_verdict｜只採用完整回答開頭的 YES 或 NO, 各相機最新一次完整解說與字幕, source_results｜逐路完成時間、模式、延遲、解說與觸發摘要 (+19 more)

### Community 17 - "來源註冊與解除分享"
Cohesion: 0.10
Nodes (25): /api/analysis/trigger、auto、config 與引擎設定, 畫面解說的事件門檻、通知與啟用聲音偵測請求回 409, broadcast_status(), build_status_payload(), client_join(), decision_blocker(), decision_settings(), engine_settings() (+17 more)

### Community 18 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.11
Nodes (31): 網頁下載並選用主機 Ollama 視覺模型, OLLAMA_HOST, bootstrap-local.sh script, --actions-only｜安裝、切換、麥克風、通知、QR、相機與匯出恢復, 安裝界線｜Ollama 0.21.0 試用 Qwen3.5 0.8B 回覆 412, 瀏覽器下載 Qwen3.5 0.8B 後手動切換, 操作恢復回歸｜258 項離線 Python 測試及 4 組前端測試, GET／POST /api/settings/ollama/install｜本機限定清單 (+23 more)

### Community 19 - "修改前視覺與觸控量測"
Cohesion: 0.06
Nodes (34): 卡片邊界差最多 1 CSS px, 2026-12-27 修改前基準, 320 × 720 五情境免橫移, 1440 × 960 雙來源操作區, 命中與未命中共用色票及文字形狀, JEV 時間軸只列情境, 2026-12-27 首輪版面驗收, 390 × 844 雙來源首屏 (+26 more)

### Community 20 - "來源註冊與解除分享"
Cohesion: 0.11
Nodes (32): v1 來源 register、heartbeat、select 與 disconnect, SITUATION_ROOM · 多相機工作台, 失聯約 30 秒後離線與 AI 退回主機, agx-local、camera 與遠端 ID 對應, _change_source(), disconnect_source(), emit_sources_update(), ensure_selected_source_thread() (+24 more)

### Community 21 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.12
Nodes (30): design.css 全站共用設計令牌, 平台變體與人工可及性判讀, 口述取代條件｜本機辨識整段或反白部分, WEBUI_EXPERIENCE · Web 介面與互動規格, 四語同步、鍵盤操作與可及性人工檢查, 首次設定與登入共用表單, SpeechRecognition.processLocally, SpeechRecognition.available() (+22 more)

### Community 22 - "回放權限與儲存測試"
Cohesion: 0.06
Nodes (28): Google OpenID Connect 登入與同信箱連結, 匿名 /healthz 服務探測, B07｜模型發現一致且手機快照排除敏感資料, P07｜原生用戶端透過 v1 發現相機與功能, v1 相機契約、各自播放器與按帳號錄影, 待開發及驗證｜iOS 背景、音訊路由、身分更新與 VoiceOver, init_accounts(), callback() (+20 more)

### Community 23 - "分析類別、模型與即時設定"
Cohesion: 0.20
Nodes (33): 直播中切換模型｜同一播放器與目前生效設定, /api/settings/engine 與 /api/models/vision, 設定立即切換，失敗保留原模式, 停用計分、編輯或移除自訂情境, 點模型名稱進入分析模式，保留直播與自動套用, 保留原直播與啟停控制，切換中標出目前生效組合, 管理員依 VLM 或 JEV 分層設定並自動更新, analysis-profile｜選擇分析類別、服務檢查與重試 (+25 more)

### Community 24 - "Docker 環境參數"
Cohesion: 0.06
Nodes (35): ALLOW_JEV_IMAGES, ANALYSIS_MODE, ARCHIVE_MIN_FREE_MB, ARCHIVE_QUOTA_MB, ARCHIVE_RETENTION_DAYS, ARCHIVE_TOTAL_MB, AUTH_ALLOWED_EMAILS, AUTH_PUBLIC_URL (+27 more)

### Community 25 - "同步多來源回歸測試"
Cohesion: 0.13
Nodes (14): 排程、決策、引擎與提示詞持久化, B27｜CUDA 批次、一次性恢復與五項連續量測, ANALYSIS_MODE、SIGLIP_THREADS 與設定優先權, keep-timing｜一次性恢復本機監控時保留推論間隔, MONITOR_DATA_DIR 與 MONITOR_RUNTIME_DIR 掛載, resume-laya-once｜一次性恢復本機 Vega 持續監控, resume-smolvlm-once｜一次性恢復本機 Laya Vision SmolVLM 持續監控, resume_local_analysis() (+6 more)

### Community 26 - "平台操作驗收步驟"
Cohesion: 0.06
Nodes (33): args, attempts, base, cycles, out, Server sign-in, USB camera playback, Scenario selection and reload (+25 more)

### Community 27 - "串流分段與循環錄影"
Cohesion: 0.12
Nodes (20): 分頁觀看、全站共用監控模式與個人錄影, ArchiveCapture 共享同源取幀, Jev 只並行傳送已確認的相機，每輪最多四個請求, 單次分析只取焦點鏡頭, AnalysisWorker 全站共用模式、焦點來源與多路影格, ArchiveCapture 共用遠端取樣與個人錄影, B25｜同輪先取各路新幀、授權撤回與焦點結果隔離, 選擇來源和情境後以同一顆開關啟停 (+12 more)

### Community 28 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.18
Nodes (32): GET /api/v1/cameras｜analysis.descriptions 依來源 ID 提供字幕, 分頁獨立播放與放大, 切換分頁與縮圖訂閱管理, 逐路解說字幕與設定中的上次結果全文, 觀看分頁只呈現主機聚焦鏡頭的狀態, 主機與手機按相機顯示畫面解說字幕, AI 智能監控與目前鏡頭狀態, 多相機總覽、放大觀看與 HLS 相容模式 (+24 more)

### Community 29 - "回放權限與儲存測試"
Cohesion: 0.11
Nodes (22): 回歸修正｜離線停錄、登出清理與重啟埠檢查, B01｜匿名健康狀態與首次設定碼失效, B03｜member 僅維護自己的發布來源, B13｜停止分享、失聯或登出使 AI 回到主機, B14｜個人錄影隔離與離線停錄, B17｜媒體啟動、退避重啟與埠衝突, BDD 行為驗收矩陣｜B01 至 B39, runtime() (+14 more)

### Community 30 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.16
Nodes (24): Chromium 單執行緒載入與影像編碼量測, 異動、回答與影像語意 · 原先的 CV, 異動、回答與影像語意 · 原先的 VLM, 異動、回答與影像語意 · 圓圖桌面版, 異動、回答與影像語意 · 圓圖手機版, 異動、回答與影像語意 · 異動區間, 2026-12-27 異動、回答與影像語意驗收, 異動、回答與影像語意 · VLM 回答區間 (+16 more)

### Community 31 - "共享狀態與主機回歸"
Cohesion: 0.10
Nodes (20): 查詢入口｜AnalysisWorker、SigLIP、WHEP 與 AppState, AnalysisThread, emit_inference_stream_update(), initialize_backend(), AppState, test_admin_can_choose_analysis_criteria_and_analyze_a_fresh_frame(), test_continuous_checkbox_preserves_interval_and_persists(), test_continuous_latest_frame_only_and_no_status_churn() (+12 more)

### Community 32 - "事件前後回放、等待與跨段播放"
Cohesion: 0.19
Nodes (25): 兩次實機觸發各跨三段｜前後各 10 秒，解碼 600 幀, 重啟後 16.033 秒錄影缺口｜區間分開，查詢空檔無錯配, 本機自訂事件離線回放｜4 個樣本、1.30 秒，前後各 10 秒，跨三段解碼 639 幀, 16:04:44 自訂事件 31.66 秒、22 個達標樣本｜跨 6 段解碼 1,550 幀, 監控與個人事件共用 review｜trigger、start、end、clips 與 frame, B28｜兩頁事件回放確認、等待封存及缺口隔離, 隔離帳號事件回放｜合成 H.264 跨三段播放 20 秒後自動停止, 先看縮圖，點圖或按「播放事件」再連續回放 (+17 more)

### Community 33 - "影片回放與事件時間軸"
Cohesion: 0.16
Nodes (22): 兩頁隔離 Chromium 回放驗收｜Docker 179 項、Node 15 項通過, 先前 22 時 Chromium 回放驗收｜跨段、調速與按需開啟事件, 先前 22 時回放驗收｜實體 iPhone、長期滿碟及突發斷電復原待測, 同來源 AI 事件｜每批 50 筆摘要，選取才載入單筆明細與截圖, GET /api/archive/event/{event_id}｜選取後取得單筆證據與 review, B22｜跨段循環播放、停錄尾段解碼和帳號隔離, B23｜事件列、鍵盤或標記選取後才取單筆明細與截圖, B29｜錄影與分析切換、跨分頁 409 和失敗復原 (+14 more)

### Community 34 - "串流分段與循環錄影"
Cohesion: 0.15
Nodes (5): 先前 22 時錄影更新｜SQLite 與串流正常，當輪正式錄影關閉, MediaMTX → FFmpeg 串流複製 → 個人 Archive 封閉片段, Archive, StorageFull, Recorders

### Community 35 - "監控事件區間和時間視野"
Cohesion: 0.16
Nodes (24): API.md · HTTP 與事件契約, GET /api/monitor/timeline｜管理員按來源查詢至多七天的觸發區間, GET /api/monitor/timeline/<id>｜單筆明細、下一筆 ID 與 review, 監控時間軸 footage｜帳號與相機可回放的連續區間, GET /api/monitor/timeline/<id>/thumbnail｜管理員的個人事件 JPEG, B26｜五種尺度、75% 現在標線、群組縮圖與按需回放, 全站監控與事件時間軸入口, vision-browser.cjs --timeline-only｜隔離帳號與合成事件 (+16 more)

### Community 36 - "Laya 與 Qwen 分類服務"
Cohesion: 0.16
Nodes (18): classify(), Request, classify(), classify_text(), dispatch(), ImageRequest, keepalive(), laya() (+10 more)

### Community 37 - "多情境分數與介面"
Cohesion: 0.15
Nodes (15): VLM｜direct 自訂提示與 describe 畫面解說, POST /api/settings/profile 的 custom_scenarios 定義, GET／POST /api/settings/decisions｜模式、情境、問題與快速編輯, 解說問題 question｜省略沿用、空字串重設, 管理員 POST /api/settings/profile｜整組套用, 舊 trigger_rules 設定的相容處理, 解說問題獨立儲存，對應鏡頭顯示字幕, apply_profile() (+7 more)

### Community 38 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.21
Nodes (23): GET /api/monitor/timeline/cameras｜歷史來源 ID, 依偵測模式切換時間軸, 事件時間軸同寬與現在虛線 75%, 事件時間軸獨立選相機與平移, 拖曳事件時間軸與 75% 現在標線, 監控頁 Event timeline 與獨立相機選單, 事件時間軸相機與循環錄影來源, timeline-labels 與 timeline-lanes｜各模式的時間軸列及標籤 (+15 more)

### Community 39 - "本機模型瀏覽器驗證"
Cohesion: 0.24
Nodes (23): 快速切換五項至三項｜時間軸垂直位移 0 px, 自訂情境第六欄｜隔離瀏覽器流程與 320 px 時間軸位移 0, 2026-12-25 GPU 與 Laya 更新驗證｜Docker 171 項、Node 三組及隔離 Chromium 監控介面通過, 舊版手動套用驗收｜分層設定、還原、重試與重新載入, 時間軸驗收｜Docker 176 項、Node 15 項及隔離 Chromium 操作, 1440 與 390 寬度驗證｜VLM 單題提示詞、解說和模型入口, 視窗版圖表驗收｜1440、390、320 px 時間軸位移均為 0 px, B19｜VLM 單題提示歷史與獨立畫面解說 (+15 more)

### Community 40 - "錄影設定、日期與回放來源"
Cohesion: 0.15
Nodes (23): 依 UTC 日期匯出取樣影格的 12 fps 縮時 MP4 與 JSON, GET /api/archive 與 POST /api/archive/config｜帳號、來源和錄影模式, GET /api/archive/frame/{frame_id} 與 UTC 日非同步縮時匯出, GET /api/archive/clip/{clip_id}｜MP4 或 WebM 的 Range 與 206, GET /api/archive/playback｜帳號及相機限定的實際時間範圍, 每帳號一台來源，無聲循環影片須封存後才能播放, 帳號錄影與回放檢視分開，確認改錄後才重設取樣, 本地回放日期與 UTC 匯出日期 (+15 more)

### Community 41 - "共享狀態與主機回歸"
Cohesion: 0.13
Nodes (16): 情境問題單元測試｜模型專用問法與自訂原文, result(), test_bundled_ollama_only_accepts_local_systemone_service(), test_distribution_and_identity_validation(), test_image_questions_are_model_specific_and_keep_custom_text(), test_mode_atomic_switch_and_busy(), test_offline_classifier_blocks_start_without_vision(), test_ollama_laya_observer_separates_image_from_decision_text() (+8 more)

### Community 42 - "串流分段與循環錄影"
Cohesion: 0.19
Nodes (15): 儲存用量單次掃描｜中位數 106.73 ms 降至 26.02 ms, 循環錄影額度｜16 MB 起，最高取帳號與全站限制的較小者, GET／POST /api/archive/capacity｜個人循環錄影用量和額度, B15｜容量限制、硬連結去重及來源隔離, test_dvr.py｜額度保存、覆寫確認與帳號隔離, 待驗｜多端錄影與推論長時間負載, 設定循環錄影上限與確認移除段數, archive_usage() (+7 more)

### Community 43 - "本機推論回歸測試"
Cohesion: 0.13
Nodes (16): B20｜Laya、視覺模型加 Qwen 與本機安裝權限, test_catalog_uses_declared_vision_capability(), test_describe_uses_image_and_free_text_without_alerts(), generate(), test_gstreamer_only_sends_the_sample_branch_to_python(), test_installer_needs_an_explicit_success(), test_installer_rejects_unlisted_and_remote_requests(), test_invalid_prompt_does_not_corrupt_persistent_prompt() (+8 more)

### Community 44 - "Laya 與 Qwen 分類服務"
Cohesion: 0.19
Nodes (16): load(), HF_HOME, start-decision.sh script, Jetson 自訂第六題｜紅色矩形合成影像與五項內建情境, 2026-12-25 Jetson AGX Orin 32 GB｜Laya 0.6.0、VegaML 0.20.8 本機基準, 2026-12-25 正式同版 CPU FP32 三執行緒｜冷啟五項 66.612 秒，暖機中位數 35.427 秒, 隔離 CUDA BF16 相容 cuDNN 路徑｜冷啟五項 50.079 秒，暖機中位數 29.676 秒, 2026-12-25 隔離 CUDA 12.6 與 cuDNN 9.3 視覺 Conv3d 相容性 (+8 more)

### Community 45 - "Laya 與 Qwen 分類服務"
Cohesion: 0.22
Nodes (17): health(), install(), verified(), setup-decisions.sh script, install_library(), ready(), verify_library(), 自動準備 uv 與 SmolVLM｜健康檢查 ready (+9 more)

### Community 46 - "影像分析與模型釋放"
Cohesion: 0.13
Nodes (17): 最新影格與共享解碼｜避免排隊及重複解碼, B09｜連續分析取新幀，暫停不留過期判斷, USB 擷取、遠端影格與編碼, P05｜推論期間保持播放與影格新鮮度, get_frame_for_selected_source(), public_status(), put_latest(), selected_snapshot() (+9 more)

### Community 47 - "相機取樣與推論封裝"
Cohesion: 0.19
Nodes (11): OllamaResponse, OllamaClientProtocol, RiskPrompt, DummyCamera, DummyClient, DummyPromptStore, _jpeg_bytes(), test_engine_clears_after_acknowledgement() (+3 more)

### Community 49 - "本機 MediaMTX 設定"
Cohesion: 0.10
Nodes (20): source, api, apiAddress, source, hlsAddress, hlsAlwaysRemux, hlsSegmentDuration, hlsVariant (+12 more)

### Community 50 - "本機推論回歸測試"
Cohesion: 0.18
Nodes (18): 本機條件切換確認｜711 ms，複測 707 ms, 模型即時切換驗收｜兩次合成紅圓皆為 YES、NO、YES, 提示詞 API｜current、history、update 與世代檢查, B37｜VLM 持續比對、雙入口同步與開頭判定, vision-browser.cjs --match-only｜qwen3-vl:2b 合成紅圓持續比對, VLM 持續比對一句話與條件編輯, VLM 自訂提示與歷史內容, 另存單題提示並確認切換 JEV，或於多情境模式新增並啟用 (+10 more)

### Community 51 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.18
Nodes (7): SSH 僅轉送 HTTP，隔離機內 WHEP 實收 36 幀, B11｜斷線重連、權限晚到與取消分享, WHIP 相機發布、編碼與心跳, 手機「開始分享」、「停止分享」與 USB 回退, CameraPublisher, chooseVideoCodec(), WhepReader

### Community 52 - "本機推論回歸測試"
Cohesion: 0.19
Nodes (17): B10｜分析忙碌或引擎不可用時保留原設定, B30｜模型與文字快速切換，共用原直播並自動保存最後有效選擇, body(), draft(), plan, test_pending_profile_gets_next_frame_boundary(), profile_client(), setup_engine() (+9 more)

### Community 53 - "相機取樣與推論封裝"
Cohesion: 0.17
Nodes (5): PromptHistory, PromptHistoryEntry, PromptStore, test_load_creates_default(), test_update_increments_version()

### Community 54 - "平台操作驗收步驟"
Cohesion: 0.18
Nodes (19): playbackSample(), button(), capture(), cfg(), continuousPlayback(), cadence(), delay(), link() (+11 more)

### Community 55 - "模型安裝引導與本機驗證"
Cohesion: 0.23
Nodes (15): catalog(), choose(), classifier(), command(), first_model(), install_model(), main(), 首次引導完成｜主機 Ollama、Qwen3-VL 2B、MediaMTX 與管理員登入 (+7 more)

### Community 56 - "錄影設定、日期與回放來源"
Cohesion: 0.26
Nodes (19): 每帳號一台相機，監控頁或錄影頁啟用錄影, /archive?source_id=...&at=...｜依本地日期定位帳號自己的錄影, 帳號錄影｜相機與模式變更前確認，離線仍能停止, 監控頁啟用循環錄影及確認新舊設定, 錄影日期｜不允許進入未來, 有讀屏名稱的錄影日期及前後一天按鈕, export-status｜每日 MP4 建立進度與下載入口, 相機、循環或縮時模式與錄影開關 (+11 more)

### Community 57 - "監控事件區間和時間視野"
Cohesion: 0.27
Nodes (18): 分數柱只顯示當次 present 分數乘以 100, decision_result 情境分布與缺值顯示, 自訂情境的卡片、分數欄與時間軸列, 快速勾選情境｜X 軸僅保留啟用項目, 自訂情境要達到命中次數才記錄事件, 決策分布與持續監控期間的雲端傳輸確認, 監控與設定共用最新分數圖｜X 軸僅顯示啟用的情境, 監控分數圖與事件時間軸共用版面 (+10 more)

### Community 58 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.22
Nodes (14): 可見監控頁每 15 秒取樣所選串流, ONNX Runtime Web 1.23.2, capture(), choose(), index(), marker(), paint(), receive() (+6 more)

### Community 59 - "選用模型安裝流程測試"
Cohesion: 0.22
Nodes (14): 安裝引導回歸｜入口、確認與取消、未知模型、指定安裝和預覽, checkout(), run(), test_check_missing_files_is_read_only(), test_confirm_only_the_selected_classifier(), test_first_ollama_download_precedes_activation_and_preserves_profile(), test_first_run_preview_and_headless_never_change_host(), test_fresh_menu_invokes_the_whole_setup_on_enter() (+6 more)

### Community 60 - "Laya 與 Qwen 分類服務"
Cohesion: 0.18
Nodes (17): 合成圖獨立程序｜冷啟 21.565 秒，暖機五項 1.075 秒、單項 0.472 秒, 單一 FFmpeg 錄影程序｜100 次 RSS 取樣中位數 44.2 MiB、最高 47.6 MiB, 09:09:08 批次 GPU｜66.9 秒完成 99 輪，零失敗, 09:03:47 逐題 GPU｜完成間隔中位數 16.940 秒, 2026-12-26 開啟錄影前｜Jetson AGX Orin 32 GB，CUDA BF16 五項持續監控, 720p30 H.264 實測｜兩段 10 秒正片與 0.27 秒停錄尾段, 09:54:23 更新後仍錄影｜93.2 秒 116 輪，中位 0.755 秒，P95 1.221 秒, 09:35:32 已開錄影｜93.2 秒 125 輪，中位 0.738 秒，P95 0.921 秒 (+9 more)

### Community 61 - "回放權限與儲存測試"
Cohesion: 0.16
Nodes (16): 錄影與權限回歸｜隔離 ARM64 161 項及 Node.js 15 項通過, test_dvr.py｜相鄰區間分組與個人預覽隔離, headers(), clip(), site(), test_capacity_is_per_viewer_and_requires_current_overwrite_consent(), change(), test_grouping_across_columns_keeps_separate_events_and_private_previews() (+8 more)

### Community 62 - "SigLIP、Laya 與 Jev 影像判斷"
Cohesion: 0.16
Nodes (15): /api/v1/session 與 /api/v1/cameras 快照, 主機狀態及行動端 analysis 的 decision_window, Socket.IO 狀態、來源、推論片段與指標, 主機狀態和行動端提供推論視窗與判定結果, decision_result.triggers 的歷史判定與命中分子, v1 相機快照與 MediaMTX ready 狀態, client_network(), get_service_info() (+7 more)

### Community 63 - "補充圖譜證據"
Cohesion: 0.29
Nodes (17): Tailscale 掃碼、WHEP 觀看與 WHIP 分享, GET /api/share 及 /api/share/qr.svg, 私人代理授權｜只在既有檔案路徑回覆 401 時以 sudo 重試, 私人 Serve 根路由與 HTTPS 加入網址, 私人 HTTPS /join｜已核對網址才顯示 QR, 手機連線、觀看與分享, 手機連線查詢失敗時隱藏舊 QR 與連結, 監控期間開啟手機私人 HTTPS (+9 more)

### Community 65 - "Laya 同圖批次推論"
Cohesion: 0.19
Nodes (10): batched_reader(), _features(), fuse_patch_projection(), forward(), __init__(), image_features(), _prompt(), 同圖批次與線性投影回歸｜兩幅合成圖最大分數差約 0.93 個百分點 (+2 more)

### Community 66 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.23
Nodes (17): 每幀耗時、推論速率、整機 GPU 與 RAM, 監控保留即時判讀，設定顯示效能與上次結果, 每帳號至多八組模型模式摘要，排除影像與提示詞, 系統統計資料可比較，窄版保留讀值, 多來源首屏主動作與系統統計缺失, 各模型近期效能與上次結果全文, 最近模型表現與唯讀上次結果, 唯讀的上次結果 (+9 more)

### Community 68 - "GStreamer 串流與影格取樣"
Cohesion: 0.25
Nodes (9): 720p30 串流比較｜legacy 185.9 MiB，tee 140.2 MiB, GStreamer tee｜單次開啟 USB，分流直播和取樣, B21｜720p 合成來源、tee 取樣與 MediaMTX 重啟, CAMERA_PIPELINE=tee 與 CAMERA_SAMPLE_FPS=6, camera_stream.py｜隔離 legacy 與 tee 比較, main(), receive(), start_media() (+1 more)

### Community 69 - "Laya Vision 權重和影像批次"
Cohesion: 0.30
Nodes (13): classify(), load(), Laya Vision / SmolVLM 第六題｜暖機中位 0.396 秒，出現分數 70.16, 多來源推論負載｜1、2、3 路離線 JPEG 各 24 輪, Jetson Laya Vision 五項合成圖測試｜暖機中位 0.275 秒, SmolVLM 201M 模擬 1 路｜每輪平均 315 ms，P95 348 ms, SmolVLM 201M 模擬 2 路｜每輪平均 597 ms，P95 626 ms, SmolVLM 201M 模擬 3 路｜每輪平均 879 ms，P95 942 ms (+5 more)

### Community 70 - "影片回放與事件時間軸"
Cohesion: 0.38
Nodes (15): 依本地日期拖曳時間軸、前後跳 10 秒、0.5 至 4 倍速及全螢幕, 播放、前後跳 10 秒、0.5× 至 4× 與全螢幕, Recorded video 與 Timelapse 播放模式, 播放時間滑桿、錄影區段、事件標記與時間軸縮放, clearVideo(), drawScale(), fail(), go() (+7 more)

### Community 71 - "Jetson、NVML 與系統資源取樣"
Cohesion: 0.16
Nodes (6): run(), get_cached_metrics(), __init__(), show_stats(), sync_sound_thread(), SystemMonitor

### Community 72 - "本機推論回歸測試"
Cohesion: 0.18
Nodes (3): AlertState, InferenceEngine, InferenceResult

### Community 73 - "影片回放與事件時間軸"
Cohesion: 0.14
Nodes (15): devDependencies, axe-core@4.14.1, playwright@1.62.1, engines, node, name, private, scripts (+7 more)

### Community 74 - "Ollama Laya 文字判斷和按需載入"
Cohesion: 0.21
Nodes (8): LocalOllama, JetPack 6 隔離 Ollama 0.40.26｜Laya 421M 文字判斷, qwen3.5:latest 讀圖逾時｜並行監控與錄影, 本機 /v1/systemone｜Ollama Laya 文字服務, bundled_status(), classify_bundled(), local_url(), status()

### Community 75 - "監控事件區間和時間視野"
Cohesion: 0.33
Nodes (15): 管理員 POST smoothing｜one、quick、standard、steady、five, GET /api/settings/decisions｜smoothing_presets 與 smoothing_default, 管理員以 smoothing_default 取得預設 standard, smoothing_presets 回傳固定五次推論的五種命中選項, 舊 trigger_rules 載入時忽略，舊頁提交回 400, B35｜固定五次，門檻從三次改為兩次，切換情境保留設定, 靈敏度 1 最敏感、5 最保守，預設 3, vision-browser.cjs --profile-only｜固定五次的預設門檻與快速選項 (+7 more)

### Community 76 - "共享狀態與主機回歸"
Cohesion: 0.16
Nodes (9): B12｜雙工作階段的 WHEP、WHIP 與 HLS 播放, P02｜辨識主機、手機、AI 來源及個人錄影, route_script(), test_cannot_register_over_host_camera(), test_network_readiness_comes_from_media_not_heartbeat(), test_no_sudo_on_unrelated_errors_or_existing_public_routes(), test_private_serve_retries_only_the_exact_proxy_on_authorization_denial(), run() (+1 more)

### Community 77 - "Laya 與 Qwen 分類服務"
Cohesion: 0.13
Nodes (5): health(), load(), unload(), test_preflight_failure_never_generates_vision(), get()

### Community 78 - "串流分段與循環錄影"
Cohesion: 0.17
Nodes (7): MediaMTX 與 FFmpeg 實測｜H.264／MP4、VP8／WebM 和停錄尾段可解碼, 關鍵影格等待與 VP8 相容性, loop_stream.py｜無外網的 H.264 與 VP8 分段、連續性及停錄驗證, 先聚焦手機並確認監控開關，再等遠端關鍵影格, output_format(), test_host_snapshot_must_be_private_https(), run()

### Community 79 - "來源註冊與解除分享"
Cohesion: 0.17
Nodes (3): _set_decision_mode(), SoundDetectionThread, test_describe_blocks_event_settings_and_restores_detector_on_exit()

### Community 80 - "隔離驗收站設定"
Cohesion: 0.14
Nodes (14): ALLOW_JEV_IMAGES, ANALYSIS_MODE, ARCHIVE_QUOTA_MB, ARCHIVE_TOTAL_MB, AUTH_ALLOWED_EMAILS, AUTH_PUBLIC_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (+6 more)

### Community 81 - "影片回放與事件時間軸"
Cohesion: 0.20
Nodes (7): api(), assets(), demo_account(), page(), qr(), status(), 隔離測試站與合成資料

### Community 82 - "Laya 與 Qwen 分類服務"
Cohesion: 0.33
Nodes (14): classify(), Vega / Qwen3.5-0.8B 第六題｜暖機中位 1.319 秒，出現分數 85.89, 2026-12-25 正式 Laya｜五項情境與 5 秒等待，兩輪耗時 21.333 和 37.360 秒, 2026-12-25 正式 Laya｜40 筆 POST /laya 全部 HTTP 200，額外負載前回覆間隔中位數 26.897 秒, Vega Qwen3.5 0.8B 模擬 2 路｜每輪平均 1323 ms，P95 1494 ms, Vega Qwen3.5 0.8B 模擬 3 路｜每輪平均 1983 ms，P95 2181 ms, Vega／Qwen3.5-0.8B 六題｜平均／中位／P95 676.2 / 680.6 / 775.4 ms, laya｜本機 Laya 影像選項與 laya_image_choice (+6 more)

### Community 83 - "回放權限與儲存測試"
Cohesion: 0.25
Nodes (3): 管理員、一般成員與共享即時影像, 來源命名、保留 ID 與相機操作權限, Accounts

### Community 84 - "容器裝置及權限"
Cohesion: 0.15
Nodes (13): cap_drop, devices, group_add, image, init, network_mode, restart, security_opt (+5 more)

### Community 85 - "本機推論回歸測試"
Cohesion: 0.29
Nodes (9): 離線 ONNX 合成圖回歸與 Jev 模擬邊界, B08｜Jev 雙重授權、來源世代及撤回, P04｜本機免雲端金鑰與 Jev 雙重同意, 待驗｜Jev 官方圖像 API、版本、錯誤和成本, Jev 傳圖清單｜新增、暫停或更換相機後重新確認, test_jev_sends_one_asset_with_multiple_questions_and_removes_sensitive_errors(), test_local_mode_can_be_selected_without_a_cloud_key(), test_no_frame_leaves_the_host_without_both_cloud_switches() (+1 more)

### Community 86 - "黑箱測試站建立與清理"
Cohesion: 0.15
Nodes (11): 驗收環境與模擬錄影範圍, COMPOSE_FILE, COMPOSE_PROJECT_NAME, MONITOR_DATA_DIR, MONITOR_RUNTIME_DIR, SERVICE_BIND, check-platform.sh script, VLM_CHECK_EMAIL (+3 more)

### Community 87 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.19
Nodes (7): 事件標記不重疊且不攔截拖曳, vision-browser.cjs --intervals-only 驗證七種寬度, 事件預覽與回放逐項選取, 回放全螢幕與短事件按鈕太小, 底部四入口與不攔截觸控的提示, 320 至 430 px 五項預設情境完整可見, toast 暫時通知與禮貌播報

### Community 89 - "操作確認與前置條件"
Cohesion: 0.28
Nodes (10): ask(), dialog(), node(), record(), mount(), offline(), online(), reset() (+2 more)

### Community 90 - "Jetson、NVML 與系統資源取樣"
Cohesion: 0.18
Nodes (6): gpu_device(), monitor(), test_desktop_nvml_keeps_dedicated_memory(), test_jetson_in_monitor_container_reads_each_sample_without_nvml_or_cli(), test_missing_or_invalid_gpu_is_not_idle(), test_tegrastats_accepts_only_real_percentages()

### Community 91 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.15
Nodes (12): A signed-in member can share without controlling the host, A heartbeat alone does not prove playable video, A disconnected AI source falls back without transferring cloud consent, Invalid camera requests have no effect, Private QR contains an address only, Guests only see service readiness, Without a private address the QR stays unavailable, Consent must identify the current camera and generation (+4 more)

### Community 93 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.24
Nodes (9): DEMO_ASSETS · 合成場景與文件截圖, Playwright 中文介面截圖與獨立預覽, 虛構客廳人寵與廚房火煙畫面, CV 時序比對｜ui-temporal-20261227/comparison.png, 2026-12-27 合成畫面｜監控動效與 CV 疊圖示範, 合成光影、大小方形與紙箱的量測, 固定鏡頭時序比對 · 同串流前後對照, CV 桌面與觸控預覽驗收 (+1 more)

### Community 94 - "Ollama Laya 文字判斷和按需載入"
Cohesion: 0.24
Nodes (8): 首次啟動｜./run.sh 選 w 與 docker-first --dry-run, require_docker_access(), docker-access.sh script, first-run.sh script, setup-menu.sh script, 新主機安裝｜Debian 12 ARM64、3 vCPU、6 GiB 與 vivid 相機, Docker socket 權限修正後以單次 sudo 繼續, docker-first 首次安裝與既有服務檢查

### Community 95 - "本機推論回歸測試"
Cohesion: 0.17
Nodes (5): get_shared_state(), run(), __init__(), get_cached_vision_models(), test_ollama_refreshes_tags_and_only_reuses_unchanged_capabilities()

### Community 96 - "OpenCV 與相機測試替身"
Cohesion: 0.21
Nodes (3): CameraError, _encode_jpeg(), OpenCVCamera

### Community 97 - "OpenCV 與相機測試替身"
Cohesion: 0.27
Nodes (4): CameraSource, FrameCapture, MockCamera, test_mock_camera_produces_frames()

### Community 98 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.29
Nodes (7): auditProblems(), reviewRuns(), accessible(), 驗收修正｜每輪 14 項人工檢查降至 4 項, B18｜丟幀、無障礙違規與驗收失敗重試, 驗證迴圈｜連勝、重複失敗和上限, pass

### Community 99 - "平台操作驗收步驟"
Cohesion: 0.24
Nodes (7): languages(), layout(), 四語系與七種寬度｜每輪 4 項即時字幕檢查, B16｜無麥克風、隱藏焦點與多語系版面, 待驗｜外部授權、麥克風、通知與人工可及性, test_mobile_controls_have_keyboard_and_touch_feedback(), test_reduced_motion_disables_nonessential_animation()

### Community 100 - "Laya 與 Qwen 分類服務"
Cohesion: 0.58
Nodes (9): Laya Vision 與 Vega／Qwen3.5-0.8B｜六情境實拍對照, 哭鬧 60 × 2｜Laya 新提示命中 4/4，誤報 1/55。Vega 命中 1/4，誤報 0/55, 火焰 67 × 2｜Laya 新提示命中 11/11，誤報 0/35。Vega 命中 10/11，誤報 1/35, 保留組寵物和室內雜物各命中 2/3，誤報 0/23 和 0/19, 人員 70 × 2｜Laya 新提示命中 16/18，誤報 0/32。Vega 命中 16/18，誤報 0/32, 寵物 50 × 2｜Laya 新提示命中 5/6，誤報 0/53。Vega 命中 5/6，誤報 0/53, 室內雜物 45 × 3｜Laya 新提示命中 3/4，誤報 0/44。Vega 命中 4/4，誤報 44/44, 煙霧 65 × 3｜Laya 新提示命中 11/13，誤報 0/35。Vega 命中 11/13，誤報 14/35 (+1 more)

### Community 101 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.31
Nodes (10): 原位開關高 48 px，啟停各一次僅送兩次請求, 唯一啟停開關與已確認狀態, AI 智能監控開關與主要播放至少 48 × 48, 更新後時間軸上緣變化至多 1 CSS px, 監控開關原位與時間軸穩定性驗收, 主機同步開關、逐路警報與失效熄燈, monitor-state｜目前鏡頭的監控狀態, monitor-toggle｜AI 智能監控原位開關 (+2 more)

### Community 102 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.24
Nodes (5): 更新前離線回歸｜139 項後端測試與 15 項 Node.js 測試, 晚間模型與串流回歸｜ARM64 Docker 154 項與三組 Node.js 測試通過, P08｜隔離站重跑與修正後連續驗證, 無網路測試容器、pytest-bdd 與 Node 測試, pending()

### Community 103 - "串流分段與循環錄影"
Cohesion: 0.33
Nodes (4): MediaRuntime 管理 MediaMTX 就緒與重啟, invalidate_paths(), MediaRuntime, start_media()

### Community 105 - "model-prereqs.sh Ollama 缺少或未啟動時的互動"
Cohesion: 0.53
Nodes (8): confirm_host_change(), ollama_ready(), packages(), prepare_ollama(), prepare_uv(), model-prereqs.sh script, Ollama 缺少或未啟動時的互動確認, 校驗 uv 0.12.19 與專案隔離環境

### Community 106 - "帳號及媒體契約測試"
Cohesion: 0.31
Nodes (9): 模擬私人 HTTPS 與實際 QR 解碼, B02｜登入、CSRF 更新及登出撤銷, B04｜私人 QR 只提供 /join，無合格網址回 409, P03｜私人 QR、登入觀看與主動分享, 待驗｜真實 iPhone、跨裝置私人 HTTPS 與 Tailscale ICE, 透過私人 Tailscale 登入「所有相機」觀看, decode(), no_address() (+1 more)

### Community 107 - "Socket.IO 用戶端狀態"
Cohesion: 0.29
Nodes (3): handle_connect(), handle_disconnect(), handle_request_status()

### Community 108 - "串流分段與循環錄影"
Cohesion: 0.39
Nodes (3): 循環錄影｜H.264 存 MP4，VP8、VP9、AV1 存 WebM, Recorder, segment_command()

### Community 109 - "監控事件區間和時間視野"
Cohesion: 0.43
Nodes (8): GET /api/archive/recording｜錄影設定、相機名稱、錯誤與 writing, 主機首屏監控與多路影像, 啟停與每輪完成後的分析頻率分開控制, recording-indicator 即時影像的錄影狀態, 監控時間軸相機選單與錄影按鈕, changeRecording(), paintRecording(), refreshRecording()

### Community 111 - "舊版 MediaMTX 使用者"
Cohesion: 0.29
Nodes (7): authInternalUsers, ips, pass, permissions, user, action, path

### Community 112 - "本機推論回歸測試"
Cohesion: 0.71
Nodes (7): 管理員核對所選模型實際使用的問題, GET /api/settings/decisions｜唯讀 image_questions, B36｜核對 SmolVLM 和 Vega 實際問句與自訂條件, Chromium 分層設定測試｜模型切換與實際問句, 展開「模型判斷的問題」核對 Laya Vision 和 Vega 問句, 顯示語言｜切換介面語言時保留提示詞與模型輸出, question-list｜展開模型實際使用的問題

### Community 113 - "Laya 與 Qwen 分類服務"
Cohesion: 0.57
Nodes (5): 歷史 RTX 2080 Ti 五項分類樣本｜1128 ms, STRUCTURED_DECISIONS.md · 舊版 Qwen 分類實驗與歷史評估, 舊版 Qwen2.5-1.5B-Instruct 文字候選批次評分, RLCD 與社群 Qwen 推論實驗的差異, 歷史方案 structured_vision 與結構化輸出

### Community 114 - "容器健康檢查"
Cohesion: 0.33
Nodes (6): interval, retries, start_period, test, timeout, healthcheck

### Community 115 - "vLLM 啟動腳本"
Cohesion: 0.33
Nodes (5): HF_HOME, start-vllm.sh script, VLLM_ATTENTION_BACKEND, VLLM_NO_USAGE_STATS, VLLM_USE_V1

### Community 117 - "舊版 MediaMTX 發布路徑"
Cohesion: 0.40
Nodes (5): runOnReady, source, paths, all_others, camera

### Community 118 - "Ollama Laya 文字判斷和按需載入"
Cohesion: 0.60
Nodes (3): Qwen3.5 0.8B Q8｜兩次解說為 22,068 與 13,145 ms, Qwen3-VL 2B｜768 與 256 px 長邊上限均超過 120 秒, SigLIP 2 B/16 ONNX｜多情境結果 1,788 ms

### Community 120 - "串流分段與循環錄影"
Cohesion: 0.83
Nodes (3): install_unit(), local-service.sh script, wait_local()

### Community 122 - "容器建置目標"
Cohesion: 0.67
Nodes (3): context, target, build

## Knowledge Gaps
- **68 isolated node(s):** `SERVICE_BIND`, `COMPOSE_PROJECT_NAME`, `COMPOSE_FILE`, `MONITOR_DATA_DIR`, `MONITOR_RUNTIME_DIR` (+63 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 776 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `平台驗收紀錄｜新主機安裝、操作恢復、多來源推論與事件回放` connect `Laya 與 Qwen 分類服務` to `GStreamer 串流與影格取樣`, `專案導覽、BDD 與圖譜維護`, `Jetson、NVML 與系統資源取樣`, `監控事件區間和時間視野`, `Laya 運算裝置與效率測試`, `Jetson、NVML 與系統資源取樣`, `專案導覽、BDD 與圖譜維護`, `本機推論回歸測試`, `本機模型瀏覽器驗證`, `Web 設計原則、間距與互動驗收`, `Web 設計原則、間距與互動驗收`, `平台操作驗收步驟`, `回放權限與儲存測試`, `事件前後回放、等待與跨段播放`, `影片回放與事件時間軸`, `串流分段與循環錄影`, `Laya 與 Qwen 分類服務`, `Web 設計原則、間距與互動驗收`, `本機模型瀏覽器驗證`, `串流分段與循環錄影`, `Laya 與 Qwen 分類服務`, `Laya 與 Qwen 分類服務`, `影像分析與模型釋放`, `本機推論回歸測試`, `Web 設計原則、間距與互動驗收`, `本機推論回歸測試`, `平台操作驗收步驟`, `模型安裝引導與本機驗證`, `選用模型安裝流程測試`, `Laya 與 Qwen 分類服務`, `回放權限與儲存測試`, `Laya 同圖批次推論`, `GStreamer 串流與影格取樣`, `Laya Vision 權重和影像批次`, `Ollama Laya 文字判斷和按需載入`, `串流分段與循環錄影`, `Laya 與 Qwen 分類服務`, `本機推論回歸測試`, `Web 設計原則、間距與互動驗收`, `Ollama Laya 文字判斷和按需載入`, `專案導覽、BDD 與圖譜維護`, `平台操作驗收步驟`, `Laya 與 Qwen 分類服務`, `專案導覽、BDD 與圖譜維護`, `帳號及媒體契約測試`, `Ollama Laya 文字判斷和按需載入`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **What connects `SERVICE_BIND`, `COMPOSE_PROJECT_NAME`, `COMPOSE_FILE` to the rest of the system?**
  _68 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Web 設計原則、間距與互動驗收` be split into smaller, more focused modules?**
  _Cohesion score 0.055412371134020616 - nodes in this community are weakly interconnected._
- **Why does `MODULES.md · 模組與修改入口` connect `Jetson、NVML 與系統資源取樣` to `GStreamer 串流與影格取樣`, `專案導覽、BDD 與圖譜維護`, `Laya 運算裝置與效率測試`, `Laya 運算裝置與效率測試`, `Jetson、NVML 與系統資源取樣`, `專案導覽、BDD 與圖譜維護`, `Web 設計原則、間距與互動驗收`, `帳號及媒體契約測試`, `本機推論回歸測試`, `Web 設計原則、間距與互動驗收`, `來源註冊與解除分享`, `Web 設計原則、間距與互動驗收`, `平台操作驗收步驟`, `Web 設計原則、間距與互動驗收`, `回放權限與儲存測試`, `Web 設計原則、間距與互動驗收`, `共享狀態與主機回歸`, `監控事件區間和時間視野`, `Laya 與 Qwen 分類服務`, `共享狀態與主機回歸`, `串流分段與循環錄影`, `影像分析與模型釋放`, `本機 MediaMTX 設定`, `Web 設計原則、間距與互動驗收`, `本機推論回歸測試`, `錄影設定、日期與回放來源`, `監控事件區間和時間視野`, `補充圖譜證據`, `SigLIP 2 取樣與語意圓圖`, `影片回放與事件時間軸`, `共享狀態與主機回歸`, `串流分段與循環錄影`, `影片回放與事件時間軸`, `本機推論回歸測試`, `專案導覽、BDD 與圖譜維護`, `平台操作驗收步驟`, `專案導覽、BDD 與圖譜維護`?**
  _High betweenness centrality (0.100) - this node is a cross-community bridge._
- **Should `GStreamer 串流與影格取樣` be split into smaller, more focused modules?**
  _Cohesion score 0.05935938877461064 - nodes in this community are weakly interconnected._
- **Why does `PROJECT_MAP.md · VLM Monitor 專案導覽` connect `專案導覽、BDD 與圖譜維護` to `GStreamer 串流與影格取樣`, `Web 設計原則、間距與互動驗收`, `Jetson、NVML 與系統資源取樣`, `監控事件區間和時間視野`, `Laya 運算裝置與效率測試`, `Jetson、NVML 與系統資源取樣`, `專案導覽、BDD 與圖譜維護`, `本機推論回歸測試`, `Laya 與 Qwen 分類服務`, `修改前視覺與觸控量測`, `來源註冊與解除分享`, `Web 設計原則、間距與互動驗收`, `平台操作驗收步驟`, `串流分段與循環錄影`, `回放權限與儲存測試`, `Web 設計原則、間距與互動驗收`, `監控事件區間和時間視野`, `Laya 與 Qwen 分類服務`, `Web 設計原則、間距與互動驗收`, `Web 設計原則、間距與互動驗收`, `影片回放與事件時間軸`, `專案導覽、BDD 與圖譜維護`, `Laya 與 Qwen 分類服務`?**
  _High betweenness centrality (0.089) - this node is a cross-community bridge._
- **Should `專案導覽、BDD 與圖譜維護` be split into smaller, more focused modules?**
  _Cohesion score 0.05553923009109609 - nodes in this community are weakly interconnected._