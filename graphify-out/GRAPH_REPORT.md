# Graph Report - VLM_Monitors  (2026-12-27)

> **讀圖說明**　程式由 AST 抽取，文件由本次工作階段解析。未取得工作階段的 token 用量，報表的 0 是未計量。社群分析使用無向簡圖，同一對節點的多重關聯會合併。完整關聯保存在 graph.json，診斷見 diagnostics.json。程式與規格版本為 [2192740f](https://github.com/a0665x/VLM_Monitors/commit/2192740fb91cef94ea42499c6b0cbe752813966b)。

## 本次索引範圍

[專案導覽](../spec/PROJECT_MAP.md) · [BDD](../spec/BDD.md) · [實測](../spec/ACCEPTANCE.md) · [規格關聯](spec-graph.html) · [全圖](graph.html) · [更新方法](../spec/GRAPHIFY.md)

本機工作樹共 212 份來源，含 162 個程式與設定檔、33 份 Markdown、4 份 HTML、1 個 SVG 和 12 份補充檔。增量更新 9 個程式與設定檔、5 份語意文件或頁面，重算依賴及 OpenAPI、Gherkin、CSS 和 Docker 證據。更新後包含 2847 個節點和 9538 筆原始關聯。

### 圖譜診斷

無遺失端點。社群分析將同端點的 319 筆額外關聯合併，原始檔保留完整邊。12 筆自我連結與 13 筆完全重複記錄見 [診斷](diagnostics.json)。自我連結可能來自繼承、重試或回呼，不代表無窮遞迴。部分資料檔只有檔案節點。


## Corpus Check
- 200 files · ~102,590 words
- Verdict: corpus is large enough that graph structure adds value.
- 另補入 11 份來源。餘下 4 份未分類檔案為 3 份排除清單與展示用 preview.css。

## Summary
- 2847 nodes · 9219 edges · 130 communities (112 shown, 18 thin omitted)
- Extraction: 65% EXTRACTED · 35% INFERRED · 0% AMBIGUOUS · INFERRED: 3202 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- 舊版 MediaMTX 路徑預設
- 舊版 MediaMTX 全域設定
- Jetson、NVML 與系統資源取樣
- Web 設計原則、間距與互動驗收
- 本機推論回歸測試
- 補充圖譜證據
- 串流分段與循環錄影
- 監控事件區間和時間視野
- 監控事件區間和時間視野
- Web 設計原則、間距與互動驗收
- 分析類別、模型與即時設定
- 監控事件區間和時間視野
- 影像分析與模型釋放
- Laya Vision 權重和影像批次
- SigLIP、Laya 與 Jev 影像判斷
- Web 設計原則、間距與互動驗收
- 修改前視覺與觸控量測
- 影片回放與事件時間軸
- Web 設計原則、間距與互動驗收
- 平台操作驗收步驟
- Docker 環境參數
- 本機模型瀏覽器驗證
- Web 設計原則、間距與互動驗收
- Laya 與 Qwen 分類服務
- 監控事件區間和時間視野
- Laya Vision 權重和影像批次
- GStreamer 串流與影格取樣
- 同步多來源回歸測試
- 串流分段與循環錄影
- SigLIP、Laya 與 Jev 影像判斷
- 共享狀態與主機回歸
- 串流分段與循環錄影
- Ollama Laya 文字判斷和按需載入
- 影片回放與事件時間軸
- 串流分段與循環錄影
- 事件前後回放、等待與跨段播放
- Web 設計原則、間距與互動驗收
- 來源註冊與解除分享
- 帳號及媒體契約測試
- 本機推論回歸測試
- 自訂情境表單與啟用確認
- 來源註冊與解除分享
- Laya 與 Qwen 分類服務
- 帳號及媒體契約測試
- 相機取樣與推論封裝
- 平台操作驗收步驟
- 本機推論回歸測試
- 錄影設定、日期與回放來源
- 多情境分數與介面
- 來源註冊與解除分享
- 錄影設定、日期與回放來源
- 專案導覽、BDD 與圖譜維護
- Laya 運算裝置與效率測試
- 本機 MediaMTX 設定
- Web 設計原則、間距與互動驗收
- 專案導覽、BDD 與圖譜維護
- GStreamer 串流與影格取樣
- Laya Vision 權重和影像批次
- 本機推論回歸測試
- 監控事件區間和時間視野
- GStreamer 串流與影格取樣
- 模型安裝引導與本機驗證
- Laya 與 Qwen 分類服務
- Laya 同圖批次推論
- 帳號及媒體契約測試
- Web 設計原則、間距與互動驗收
- 本機推論回歸測試
- 專案導覽、BDD 與圖譜維護
- 串流分段與循環錄影
- Jetson、NVML 與系統資源取樣
- 影片回放與事件時間軸
- 相機取樣與推論封裝
- 操作確認與前置條件
- Ollama Laya 文字判斷和按需載入
- Ollama Laya 文字判斷和按需載入
- Laya 運算裝置與效率測試
- 回放權限與儲存測試
- 本機推論回歸測試
- 專案導覽、BDD 與圖譜維護
- 隔離驗收站設定
- 選用模型安裝流程測試
- 回放權限與儲存測試
- SigLIP、Laya 與 Jev 影像判斷
- Ollama 視覺模型安裝
- 本機推論回歸測試
- 回放權限與儲存測試
- Laya 運算裝置與效率測試
- SigLIP、Laya 與 Jev 影像判斷
- 容器裝置及權限
- SigLIP、Laya 與 Jev 影像判斷
- vLLM 與外部引擎相容性
- 專案導覽、BDD 與圖譜維護
- 工具註冊
- 專案導覽、BDD 與圖譜維護
- 黑箱測試站建立與清理
- OpenCV 與相機測試替身
- OpenCV 與相機測試替身
- Jetson、NVML 與系統資源取樣
- Socket.IO 用戶端狀態
- Laya Vision 權重和影像批次
- 專案導覽、BDD 與圖譜維護
- Web 設計原則、間距與互動驗收
- 本機推論回歸測試
- 本機推論回歸測試
- 相機取樣與推論封裝
- Laya 運算裝置與效率測試
- 本機推論回歸測試
- 影格推論與風險解釋
- Jetson、NVML 與系統資源取樣
- 影格推論與風險解釋
- 舊版 MediaMTX 使用者
- 操作確認與前置條件
- 容器健康檢查
- Laya Vision 權重和影像批次
- vLLM 啟動腳本
- 舊版 MediaMTX 發布路徑
- SigLIP、Laya 與 Jev 影像判斷
- 共享狀態與主機回歸
- Ollama Laya 文字判斷和按需載入
- 容器建置目標
- 來源註冊與解除分享
- 來源註冊與解除分享
- 舊版驗證排除動作

## God Nodes (most connected - your core abstractions)
1. `平台驗收紀錄｜多來源推論、實拍比較、模型切換與事件回放` - 180 edges
2. `design · VLM Monitor 介面設計與驗收規範` - 119 edges
3. `ANALYSIS.md · 影像分析與事件` - 115 edges
4. `index.html · Server 主機監控控制台` - 94 edges
5. `MODULES.md · 模組與修改入口` - 89 edges
6. `BDD 行為驗收矩陣｜B01 至 B39` - 81 edges
7. `API.md · HTTP 與事件契約` - 77 edges
8. `AppState` - 74 edges
9. `pathDefaults` - 71 edges
10. `PROJECT_MAP.md · VLM Monitor 專案導覽` - 66 edges

## Surprising Connections (you probably didn't know these)
- `recording()` --implements--> `GET /api/archive/recording｜錄影設定、相機名稱、錯誤與 writing`  [INFERRED]
  src/services/archive.py → spec/API.md
- `capacity()` --implements--> `GET／POST /api/archive/capacity｜個人循環錄影用量和額度`  [INFERRED]
  src/services/archive.py → spec/API.md
- `thumbnail()` --implements--> `GET /api/monitor/timeline/<id>/thumbnail｜管理員的個人事件 JPEG`  [INFERRED]
  src/services/archive.py → spec/API.md
- `detail()` --implements--> `GET /api/monitor/timeline/<id>｜單筆明細、下一筆 ID 與 review`  [INFERRED]
  src/services/timeline.py → spec/API.md
- `B23｜事件列、鍵盤或標記選取後才取單筆明細與截圖` --conceptually_related_to--> `test_older_events_are_not_lost_after_one_hundred()`  [INFERRED]
  spec/BDD.md → tests/behavior/test_dvr.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **手機同源登入、發現相機、收送影像及釋放連線** — spec_ios_client_join, spec_ios_client_camera_directory, spec_ios_client_whep, spec_ios_client_whip, spec_ios_client_disconnect [EXTRACTED 1.00]
- **同一批六情境 JPEG 的兩種模型與三種模擬來源負載** — spec_acceptance_multi_source_load, spec_acceptance_multi_source_scope, spec_acceptance_smolvlm_sources_1, spec_acceptance_smolvlm_sources_2, spec_acceptance_smolvlm_sources_3, spec_acceptance_vega_sources_1, spec_acceptance_vega_sources_2, spec_acceptance_vega_sources_3 [EXTRACTED 1.00]
- **每台相機最近五次推論、命中要求、警報確認、事件區間與畫面歷史** — spec_analysis_inference_window, spec_analysis_distinct_inferences, spec_analysis_qualifying_frame, spec_analysis_hit_threshold, spec_analysis_trigger_confirmation, spec_analysis_trigger_merge, spec_analysis_hit_history [EXTRACTED 1.00]
- **私人 HTTPS 路由、WebRTC 監聽更新、加入與收送影像** — spec_client_network_serve_route, spec_client_network_live_ice, spec_client_network_verified_join, spec_client_network_ice_gateway, spec_client_network_whip_publisher, spec_client_network_whep_reader [EXTRACTED 1.00]
- **視覺、間距、互動三層優先級** — spec_design_priority, spec_design_apple_hig, spec_design_carbon, spec_design_ant_design [EXTRACTED 1.00]
- **圖譜重建依序涵蓋語意抽取、證據增補、匯出及核對** — spec_graphify_semantic_refresh, spec_graphify_supplemental_evidence, spec_graphify_shared_views, spec_graphify_graph_checks [EXTRACTED 1.00]
- **修改前主要發現** — spec_references_ui_baseline_browser_matrix, spec_references_ui_baseline_toast_blocker, spec_references_ui_baseline_small_targets, spec_references_ui_baseline_chart_scroll, spec_references_ui_baseline_hidden_metrics, spec_references_ui_baseline_palette_contrast [EXTRACTED 1.00]
- **兩種本機模型使用一次性恢復檔選擇保留推論間隔或立即續跑** — spec_runtime_resume_laya_once, spec_runtime_resume_smolvlm_once, spec_runtime_keep_timing, spec_runtime_resume_no_delay [EXTRACTED 1.00]
- **選用模型從用途預覽、安裝確認、本機檢查到分類服務就緒** — spec_service_model_setup, spec_service_model_selection, spec_service_model_catalog, spec_service_model_check, spec_service_model_smolvlm [EXTRACTED 1.00]
- **從同來源事件保存到兩頁確認、等待封存及連續回放** — spec_accounts_archive_loop_recording, spec_accounts_archive_event_evidence, spec_accounts_archive_event_review, spec_api_event_review, spec_api_review_pending, spec_api_review_continuity, static_index_event_review, static_archive_event_review [INFERRED 0.95]
- **各相機解說從後端結果到主機和手機字幕，停用事件並保留錄影** — spec_analysis_source_descriptions, spec_api_source_description, spec_api_analysis_descriptions, spec_webui_experience_description_captions, spec_webui_experience_describe_controls, spec_user_manual_describe_recording, spec_bdd_b39 [INFERRED 0.95]
- **個人循環錄影額度調整、覆寫確認、重查與片段輪替** — static_index_recording_limit, spec_user_manual_recording_limit, spec_api_archive_capacity, spec_api_capacity_confirmation, spec_accounts_archive_recording_limit, spec_accounts_archive_limit_confirmation, spec_testing_recording_limit [INFERRED 0.95]
- **主機確認後依相機判讀，手機只呈現聚焦來源** — spec_design_confirmed_monitor, spec_design_camera_light, spec_design_phone_light, static_js_app_updatesourcetilestates, static_js_client_updatefocuslight [INFERRED 0.95]
- **啟停、執行頻率及唯讀回顧的分工** — static_index_monitor_toggle, static_index_continuous_analysis, static_index_last_result, spec_user_manual_model_performance [INFERRED 0.95]
- **分頁觀看、全站共用模式、帳號錄影與事件查詢的獨立選擇** — spec_situation_room_source_identity, spec_situation_room_local_view, spec_situation_room_global_ai, spec_situation_room_account_recording, spec_situation_room_offline_fallback, spec_situation_room_event_timeline [INFERRED 0.95]

## Communities (130 total, 18 thin omitted)

### Community 0 - "舊版 MediaMTX 路徑預設"
Cohesion: 0.03
Nodes (71): pathDefaults, fallback, maxReaders, overridePublisher, playback, record, recordDeleteAfter, recordFormat (+63 more)

### Community 1 - "舊版 MediaMTX 全域設定"
Cohesion: 0.03
Nodes (69): api, apiAddress, authHTTPAddress, authJWTJWKS, authMethod, encryption, hls, hlsAddress (+61 more)

### Community 2 - "Jetson、NVML 與系統資源取樣"
Cohesion: 0.07
Nodes (19): digest(), fetch(), install(), verify_gst_latency(), verify_latency(), 早期 Jetson 與 Streamlit 轉向跨架構 Linux 服務, loop_stream.py｜無外網的 H.264 與 VP8 分段、連續性及停錄驗證, ensure_mediamtx() (+11 more)

### Community 3 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.04
Nodes (60): 2026-12-27 合成畫面｜監控動效與 CV 疊圖示範, 離線規格搜尋、完整圖譜和合成示範, 明暗影片與狀態可及性驗收, P3 Ant Design 僅補充元件行為與回饋, Ant Design · Data display, Ant Design · Feedback, Ant Design · Layout, P1 Apple HIG 視覺與無障礙 (+52 more)

### Community 4 - "本機推論回歸測試"
Cohesion: 0.07
Nodes (14): MODULES.md · 模組與修改入口, 排程、影像模式與外部模型介面, analyze_frame(), extract_evidence(), validate_results(), test_host_snapshot_must_be_private_https(), result(), test_distribution_and_identity_validation() (+6 more)

### Community 5 - "補充圖譜證據"
Cohesion: 0.08
Nodes (44): check_port(), activate_ice(), matches(), configure(), enable_serve(), 舊埠公開轉送風險｜改用 15050 與 18889, 模擬私人 HTTPS 與實際 QR 解碼, 先前 22 時回放驗收｜實體 iPhone、長期滿碟及突發斷電復原待測 (+36 more)

### Community 6 - "串流分段與循環錄影"
Cohesion: 0.06
Nodes (25): SERVICE_BIND, docker-service.sh script, install-media.sh script, MTX_MOQ, start-local.sh script, AnalysisWorker 全站共用模式、焦點來源與多路影格, ARCHITECTURE.md · 系統架構, 單一 Gunicorn worker 與 initialize_backend (+17 more)

### Community 7 - "監控事件區間和時間視野"
Cohesion: 0.11
Nodes (25): ANALYSIS.md · 影像分析與事件, 焦點相機在記憶體保留最近七次推論, 警報只依後端 active，分數圖不顯示歷史方格, 固定最近五次推論，每台相機、設定世代與情境獨立判斷, source_results｜逐路完成時間、模式、延遲、解說與觸發摘要, 確認事件時回溯視窗內最早命中, 後端負責計數，前端只呈現結果, 警報圓點與輔助文字皆採後端狀態 (+17 more)

### Community 8 - "監控事件區間和時間視野"
Cohesion: 0.08
Nodes (32): 設計令牌與專案數值, design.css 全站共用設計令牌, 介面修改前核對設計規範與驗收紀錄, 平台變體與人工可及性判讀, 帳號、錄影容量、循環分段與回放模組, 工作台、手機端、設定與本地化, 介面修改前核對設計規範與驗收紀錄, 介面修改前核對設計規範與驗收紀錄 (+24 more)

### Community 9 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.10
Nodes (40): AI 智能監控開關、監控流光與警報紅框, 主機只用監控開關啟停，上次結果改為唯讀, AI 智能監控與目前鏡頭狀態, show-inference-overlay-toggle｜即時推論文字開關, 系統 CPU、RAM、GPU 與連線狀態, 聲音音量偵測與門檻, 主機相機與音訊裝置選擇, analysisOptions() (+32 more)

### Community 10 - "分析類別、模型與即時設定"
Cohesion: 0.16
Nodes (39): 本機條件切換確認｜711 ms，複測 707 ms, 舊版手動套用驗收｜分層設定、還原、重試與重新載入, JEV｜多情境判斷類別, 直播中切換模型｜同一播放器與目前生效設定, 管理員 POST /api/settings/profile｜整組套用, B30｜模型與文字快速切換，共用原直播並自動保存最後有效選擇, 停用計分、編輯或移除自訂情境, 點模型名稱進入分析模式，保留直播與自動套用 (+31 more)

### Community 11 - "監控事件區間和時間視野"
Cohesion: 0.10
Nodes (33): GET /api/monitor/timeline｜管理員按來源查詢至多七天的觸發區間, GET /api/monitor/timeline/cameras｜歷史來源 ID, 監控時間軸 footage｜帳號與相機可回放的連續區間, AnalysisWorker → 管理員事件時間軸的七天觸發區間, 全站監控與事件時間軸入口, 事件時間軸獨立選相機與平移, 自訂情境的卡片、分數欄與時間軸列, 監控事件時間軸｜1、3、8、24 小時或 7 天 (+25 more)

### Community 12 - "影像分析與模型釋放"
Cohesion: 0.09
Nodes (17): Jev 只並行傳送已確認的相機，每輪最多四個請求, 單次分析只取焦點鏡頭, 各相機最新一次完整解說與字幕, source_results[source_id].description｜每台相機最多 4000 字, B25｜同輪先取各路新幀、授權撤回與焦點結果隔離, 選擇來源和情境後以同一顆開關啟停, 在相機卡設定全站 AI 焦點, 逐路解說字幕與設定中的上次結果全文 (+9 more)

### Community 13 - "Laya Vision 權重和影像批次"
Cohesion: 0.13
Nodes (34): 平台驗收紀錄｜多來源推論、實拍比較、模型切換與事件回放, 先前 57 段｜寶寶 60 × 2，無已確認哭鬧正例，誤報 1/55, 既有室內雜物情境｜45 × 3，保留 30 秒合併, 探索性人工檢視｜人 70 × 2，命中 12/14, 探索性人工檢視｜寵物 50 × 2，命中 2/6 升至 3/6, FIRESENSE 原始資料說明與 Kaggle 資料鏡像, FIRESENSE 與一般畫面｜57 段、837 張影格的 SmolVLM 六題評估, 火焰 70 × 2 改為 67 × 2｜調參組 6/7 升至 7/7，保留組維持 4/4 (+26 more)

### Community 14 - "SigLIP、Laya 與 Jev 影像判斷"
Cohesion: 0.11
Nodes (18): main(), share_status(), prepare_capture(), classify(), classify_bundled(), get_share_status(), read_config(), resolve_private() (+10 more)

### Community 15 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.12
Nodes (29): 最小變化區 0.1%、0.25%、0.5%、1%、2%, 每路最多 4 Hz、長邊最多 384 像素的定點比較, 最近五次有效比較累計三次命中, 提示收起與對話框焦點復原, VLM、JEV 設定分支與即時套用, 空白提示遮擋手機四個導覽入口, category-cv｜定點環境變化, index.html · Server 主機監控控制台 (+21 more)

### Community 16 - "修改前視覺與觸控量測"
Cohesion: 0.06
Nodes (34): 卡片邊界差最多 1 CSS px, 2026-12-27 修改前基準, Carbon 13 級間距 2–160 px, 320 × 720 五情境免橫移, 1440 × 960 雙來源操作區, 操作區中心、邊緣與四個導覽入口檢查, 2026-12-27 首輪版面驗收, 390 × 844 雙來源首屏 (+26 more)

### Community 17 - "影片回放與事件時間軸"
Cohesion: 0.15
Nodes (24): 兩次實機觸發各跨三段｜前後各 10 秒，解碼 600 幀, 先前 22 時 Chromium 回放驗收｜跨段、調速與按需開啟事件, 本機自訂事件離線回放｜4 個樣本、1.30 秒，前後各 10 秒，跨三段解碼 639 幀, 16:04:44 自訂事件 31.66 秒、22 個達標樣本｜跨 6 段解碼 1,550 幀, 同來源 AI 事件｜每批 50 筆摘要，選取才載入單筆明細與截圖, GET /api/archive/event/{event_id}｜選取後取得單筆證據與 review, 監控與個人事件共用 review｜trigger、start、end、clips 與 frame, B23｜事件列、鍵盤或標記選取後才取單筆明細與截圖 (+16 more)

### Community 18 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.15
Nodes (35): GET /api/v1/cameras｜analysis.descriptions 依來源 ID 提供字幕, SITUATION_ROOM · 多相機工作台, 分頁獨立播放與放大, 失聯約 30 秒後離線與 AI 退回主機, 切換分頁與縮圖訂閱管理, Jev 同意範圍與失效條件, 觀看分頁只呈現主機聚焦鏡頭的狀態, 主機與手機按相機顯示畫面解說字幕 (+27 more)

### Community 19 - "平台操作驗收步驟"
Cohesion: 0.06
Nodes (35): args, attempts, base, cycles, out, writeReport(), 更新前 Jetson AGX Orin 與 Chromium｜兩輪各 28 步, Server sign-in (+27 more)

### Community 20 - "Docker 環境參數"
Cohesion: 0.06
Nodes (35): ALLOW_JEV_IMAGES, ANALYSIS_MODE, ARCHIVE_MIN_FREE_MB, ARCHIVE_QUOTA_MB, ARCHIVE_RETENTION_DAYS, ARCHIVE_TOTAL_MB, AUTH_ALLOWED_EMAILS, AUTH_PUBLIC_URL (+27 more)

### Community 21 - "本機模型瀏覽器驗證"
Cohesion: 0.15
Nodes (29): 兩頁隔離 Chromium 回放驗收｜Docker 179 項、Node 15 項通過, 2026-12-25 GPU 與 Laya 更新驗證｜Docker 171 項、Node 三組及隔離 Chromium 監控介面通過, 時間軸驗收｜Docker 176 項、Node 15 項及隔離 Chromium 操作, 1440 與 390 寬度驗證｜VLM 單題提示詞、解說和模型入口, 本專案開發偏好｜2026-12-25 生效，P-01 至 P-04, B10｜分析忙碌或引擎不可用時保留原設定, B19｜VLM 單題提示歷史與獨立畫面解說, B20｜Laya、視覺模型加 Qwen 與本機安裝權限 (+21 more)

### Community 22 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.11
Nodes (15): 同源 WHEP、WHIP 與 HLS 代理, B11｜斷線重連、權限晚到與取消分享, WHIP 相機發布、編碼與心跳, v1 相機目錄與 ready 三態, IOS_CLIENT.md · iOS 用戶端 MVP 串接規格, 待驗收的 iPhone 權限、中斷與背景恢復, 私人 /join、同源 Cookie 與登入, WHEP recvonly 與 HLS 相容播放 (+7 more)

### Community 23 - "Laya 與 Qwen 分類服務"
Cohesion: 0.13
Nodes (20): classify(), load(), Request, unload(), classify(), classify_text(), dispatch(), ImageRequest (+12 more)

### Community 24 - "監控事件區間和時間視野"
Cohesion: 0.16
Nodes (34): 快速切換五項至三項｜時間軸垂直位移 0 px, 自訂情境第六欄｜隔離瀏覽器流程與 320 px 時間軸位移 0, 視窗版圖表驗收｜1440、390、320 px 時間軸位移均為 0 px, 分數柱只顯示當次 present 分數乘以 100, 管理員 POST smoothing｜one、quick、standard、steady、five, GET /api/settings/decisions｜smoothing_presets 與 smoothing_default, 管理員以 smoothing_default 取得預設 standard, smoothing_presets 回傳固定五次推論的五種命中選項 (+26 more)

### Community 25 - "Laya Vision 權重和影像批次"
Cohesion: 0.15
Nodes (26): classify(), classify(), load(), Laya Vision / SmolVLM 第六題｜暖機中位 0.396 秒，出現分數 70.16, 多來源推論負載｜1、2、3 路離線 JPEG 各 24 輪, Jetson Laya Vision 五項合成圖測試｜暖機中位 0.275 秒, Jetson Orin 本機相機六情境｜JEV 的 Laya Vision SmolVLM 201M 與循環錄影, SmolVLM 201M 模擬 1 路｜每輪平均 315 ms，P95 348 ms (+18 more)

### Community 26 - "GStreamer 串流與影格取樣"
Cohesion: 0.08
Nodes (7): test_camera_thread(), encode_audio(), encode_image(), get_audio_devices(), get_video_devices(), scrape_web_page(), configure_logging()

### Community 27 - "同步多來源回歸測試"
Cohesion: 0.14
Nodes (20): HF_HOME, start-decision.sh script, B27｜CUDA 批次、一次性恢復與五項連續量測, ANALYSIS_MODE、SIGLIP_THREADS 與設定優先權, RUNTIME.md · 執行環境與持久化, keep-timing｜一次性恢復本機監控時保留推論間隔, MONITOR_DATA_DIR 與 MONITOR_RUNTIME_DIR 掛載, resume-laya-once｜一次性恢復本機 Vega 持續監控 (+12 more)

### Community 28 - "串流分段與循環錄影"
Cohesion: 0.12
Nodes (25): 錄影與權限回歸｜隔離 ARM64 161 項及 Node.js 15 項通過, 720p30 H.264 實測｜兩段 10 秒正片與 0.27 秒停錄尾段, MediaMTX 與 FFmpeg 實測｜H.264／MP4、VP8／WebM 和停錄尾段可解碼, 循環錄影｜H.264 存 MP4，VP8、VP9、AV1 存 WebM, GET /api/archive/clip/{clip_id}｜MP4 或 WebM 的 Range 與 206, B22｜跨段循環播放、停錄尾段解碼和帳號隔離, 關鍵影格等待與 VP8 相容性, test_dvr.py｜相鄰區間分組與個人預覽隔離 (+17 more)

### Community 29 - "SigLIP、Laya 與 Jev 影像判斷"
Cohesion: 0.12
Nodes (24): TypeSafe Jev 影像預覽與 jev_image_choice, TypeSafe System One 圖像 API 預覽, /api/analysis/trigger、auto、config 與引擎設定, /api/v1/session 與 /api/v1/cameras 快照, 主機狀態及行動端 analysis 的 decision_window, API.md · HTTP 與事件契約, 匿名 /healthz 服務探測, Socket.IO 狀態、來源、推論片段與指標 (+16 more)

### Community 30 - "共享狀態與主機回歸"
Cohesion: 0.10
Nodes (21): USB 擷取、遠端影格與編碼, AnalysisThread, AppState, test_admin_can_choose_analysis_criteria_and_analyze_a_fresh_frame(), test_continuous_checkbox_preserves_interval_and_persists(), test_continuous_latest_frame_only_and_no_status_churn(), test_continuous_scheduler_does_not_wait_configured_interval(), test_classifier_failure_not_a_negative_decision() (+13 more)

### Community 31 - "串流分段與循環錄影"
Cohesion: 0.14
Nodes (15): ArchiveCapture 共享同源取幀, ACCOUNTS_ARCHIVE.md · 帳號、循環錄影與事件回放, 循環錄影額度｜16 MB 起，最高取帳號與全站限制的較小者, 依 UTC 日期匯出取樣影格的 12 fps 縮時 MP4 與 JSON, GET／POST /api/archive/capacity｜個人循環錄影用量和額度, ArchiveCapture 共用遠端取樣與個人錄影, test_dvr.py｜額度保存、覆寫確認與帳號隔離, 設定循環錄影上限與確認移除段數 (+7 more)

### Community 32 - "Ollama Laya 文字判斷和按需載入"
Cohesion: 0.11
Nodes (20): devices, group_add, services, llm-monitor, run.sh script, bootstrap-local.sh script, docker-install.sh script, digest() (+12 more)

### Community 33 - "影片回放與事件時間軸"
Cohesion: 0.08
Nodes (22): devDependencies, axe-core@4.14.1, playwright@1.62.1, engines, node, name, private, scripts (+14 more)

### Community 34 - "串流分段與循環錄影"
Cohesion: 0.15
Nodes (5): 先前 22 時錄影更新｜SQLite 與串流正常，當輪正式錄影關閉, MediaMTX → FFmpeg 串流複製 → 個人 Archive 封閉片段, Archive, StorageFull, Recorders

### Community 35 - "事件前後回放、等待與跨段播放"
Cohesion: 0.18
Nodes (27): GET /api/monitor/timeline/<id>｜單筆明細、下一筆 ID 與 review, /archive?source_id=...&at=...｜依本地日期定位帳號自己的錄影, GET /api/monitor/timeline/<id>/thumbnail｜管理員的個人事件 JPEG, B26｜五種尺度、75% 現在標線、群組縮圖與按需回放, 事件預覽與回放逐項選取, 事件詳情、斜紋分組與前後事件瀏覽, 先看縮圖，點圖或按「播放事件」再連續回放, 彩色區間的縮圖預覽與同窗播放 (+19 more)

### Community 36 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.14
Nodes (8): 每路 384 × 216 額外常駐陣列約 0.87 MiB, FixedScene, cost(), fine(), armed(), ceiling(), picture(), view()

### Community 37 - "來源註冊與解除分享"
Cohesion: 0.11
Nodes (18): agx-local、camera 與遠端 ID 對應, client_network(), ensure_selected_source_thread(), get_service_info(), get_sources(), _mark_stale_sources_offline(), _refresh_local_source_state(), serialize_source() (+10 more)

### Community 38 - "帳號及媒體契約測試"
Cohesion: 0.11
Nodes (20): B01｜匿名健康狀態與首次設定碼失效, B02｜登入、CSRF 更新及登出撤銷, B03｜member 僅維護自己的發布來源, B14｜個人錄影隔離與離線停錄, test_device_readiness_is_separate_from_login(), member_can_publish(), sign_out(), admin() (+12 more)

### Community 39 - "本機推論回歸測試"
Cohesion: 0.15
Nodes (13): main(), backend_name(), create_inference_client(), default_model(), _model_capabilities(), VLLMClient, get_vision_models(), mock_client() (+5 more)

### Community 40 - "自訂情境表單與啟用確認"
Cohesion: 0.15
Nodes (21): 具名自訂情境｜穩定 ID、顯示名稱與可觀察條件, POST /api/settings/profile 的 custom_scenarios 定義, 提示詞 API｜current、history、update 與世代檢查, VLM 持續比對一句話與條件編輯, VLM 自訂提示與歷史內容, 另存單題提示並確認切換 JEV，或於多情境模式新增並啟用, 新增「門口包裹」｜從監控頁建立具名情境, 口述取代條件｜本機辨識整段或反白部分 (+13 more)

### Community 41 - "來源註冊與解除分享"
Cohesion: 0.15
Nodes (17): 畫面解說的事件門檻、通知與啟用聲音偵測請求回 409, broadcast_status(), build_status_payload(), _change_source(), emit_inference_stream_update(), engine_settings(), _event_settings_unavailable(), reset_detection_state() (+9 more)

### Community 42 - "Laya 與 Qwen 分類服務"
Cohesion: 0.17
Nodes (21): load(), Jetson 自訂第六題｜紅色矩形合成影像與五項內建情境, Vega / Qwen3.5-0.8B 第六題｜暖機中位 1.319 秒，出現分數 85.89, 安裝界線｜Ollama 0.21.0 試用 Qwen3.5 0.8B 回覆 412, 2026-12-25 Jetson AGX Orin 32 GB｜Laya 0.6.0、VegaML 0.20.8 本機基準, 2026-12-25 正式同版 CPU FP32 三執行緒｜冷啟五項 66.612 秒，暖機中位數 35.427 秒, 隔離 CUDA BF16 相容 cuDNN 路徑｜冷啟五項 50.079 秒，暖機中位數 29.676 秒, 2026-12-25 隔離 CUDA 12.6 與 cuDNN 9.3 視覺 Conv3d 相容性 (+13 more)

### Community 43 - "帳號及媒體契約測試"
Cohesion: 0.13
Nodes (17): active_image_provider(), admin(), aged(), cloud(), guest(), live(), login(), media_outage() (+9 more)

### Community 44 - "相機取樣與推論封裝"
Cohesion: 0.16
Nodes (7): PromptHistory, PromptHistoryEntry, PromptStore, RiskPrompt, DummyPromptStore, test_load_creates_default(), test_update_increments_version()

### Community 45 - "平台操作驗收步驟"
Cohesion: 0.16
Nodes (23): playbackSample(), button(), capture(), cfg(), continuousPlayback(), cadence(), delay(), languages() (+15 more)

### Community 46 - "本機推論回歸測試"
Cohesion: 0.22
Nodes (19): 隔離介面驗收｜共用直播、過時回應、更新重試與雙相機提示, 模型即時切換驗收｜兩次合成紅圓皆為 YES、NO、YES, 各相機偵測狀態｜綠框偵測、紅框確認事件, direct｜單題條件監控、custom 事件與通知, parse_verdict｜只採用完整回答開頭的 YES 或 NO, source_results[id].triggers｜該相機當下觸發的情境, source_results[source_id].verdict｜yes、no、unknown, B38｜兩台相機獨立顯示確認事件、過期與暫停 (+11 more)

### Community 47 - "錄影設定、日期與回放來源"
Cohesion: 0.22
Nodes (22): 每帳號一台相機，監控頁或錄影頁啟用錄影, GET /api/archive/recording｜錄影設定、相機名稱、錯誤與 writing, 帳號錄影｜相機與模式變更前確認，離線仍能停止, 監控頁啟用循環錄影及確認新舊設定, 錄影日期｜不允許進入未來, 有讀屏名稱的錄影日期及前後一天按鈕, 相機、循環或縮時模式與錄影開關, 監控時間軸相機選單與錄影按鈕 (+14 more)

### Community 48 - "多情境分數與介面"
Cohesion: 0.21
Nodes (21): describe｜VLM 畫面解說、獨立問題與逐路字幕, 排程、決策、引擎與提示詞持久化, VLM｜direct 自訂提示與 describe 畫面解說, GET／POST /api/settings/decisions｜模式、情境、問題與快速編輯, 解說問題 question｜省略沿用、空字串重設, 解說問題獨立儲存，對應鏡頭顯示字幕, 決策分布與持續監控期間的雲端傳輸確認, validate_settings() (+13 more)

### Community 49 - "來源註冊與解除分享"
Cohesion: 0.13
Nodes (17): v1 來源 register、heartbeat、select 與 disconnect, client_join(), disconnect_source(), emit_sources_update(), get_audio_devices_list(), get_current_prompt(), get_metrics(), get_video_devices_list() (+9 more)

### Community 50 - "錄影設定、日期與回放來源"
Cohesion: 0.14
Nodes (21): 分頁觀看、全站共用監控模式與個人錄影, GET /api/archive 與 POST /api/archive/config｜帳號、來源和錄影模式, GET /api/archive/frame/{frame_id} 與 UTC 日非同步縮時匯出, GET /api/archive/playback｜帳號及相機限定的實際時間範圍, 每帳號一台來源，無聲循環影片須封存後才能播放, 帳號錄影與回放檢視分開，確認改錄後才重設取樣, 本地回放日期與 UTC 匯出日期, 儲存與下載｜UTC 日期縮時 MP4 及時間戳記 JSON (+13 more)

### Community 51 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.16
Nodes (14): project-spec-onboarding 專案文件導覽技能, 文件索引｜依讀者與工作查找現行規格, 交接查閱順序｜行為、執行方式、結果與限制, 使用者、管理員、設計、開發與行動端的閱讀路徑, 歷史實測｜2026-09-26 x86_64 與 RTX 2080 Ti, 歷史環境｜Ollama 與 vLLM 的 Qwen2.5-VL 配置, 技術概覽與演進｜舊術語對照現行產品, Docker 預設 SigLIP 2，區分 parallel_decision 與 Jev (+6 more)

### Community 53 - "本機 MediaMTX 設定"
Cohesion: 0.10
Nodes (20): source, api, apiAddress, source, hlsAddress, hlsAlwaysRemux, hlsSegmentDuration, hlsVariant (+12 more)

### Community 54 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.13
Nodes (13): DEMO_ASSETS · 合成場景與文件截圖, Playwright 中文介面截圖與獨立預覽, 虛構客廳人寵與廚房火煙畫面, CV 時序比對｜ui-temporal-20261227/comparison.png, main(), service, 13 組合成序列與 208 次比較, 固定鏡頭時序比對 · 同串流前後對照 (+5 more)

### Community 55 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.13
Nodes (10): auditProblems(), reviewRuns(), accessible(), 驗收修正｜每輪 14 項人工檢查降至 4 項, 更新前離線回歸｜139 項後端測試與 15 項 Node.js 測試, 晚間模型與串流回歸｜ARM64 Docker 154 項與三組 Node.js 測試通過, B18｜丟幀、無障礙違規與驗收失敗重試, 驗證迴圈｜連勝、重複失敗和上限 (+2 more)

### Community 57 - "Laya Vision 權重和影像批次"
Cohesion: 0.23
Nodes (15): health(), install(), verified(), setup-decisions.sh script, install_library(), ready(), verify_library(), 第三方 Laya Vision 權重與隔離套件｜CC BY-NC-SA 4.0 (+7 more)

### Community 58 - "本機推論回歸測試"
Cohesion: 0.15
Nodes (5): AlertState, InferenceEngine, InferenceResult, generate(), test_unavailable_vision_is_an_error_never_an_all_clear()

### Community 59 - "監控事件區間和時間視野"
Cohesion: 0.23
Nodes (14): 五級靈敏度與預設三次累計命中, 多台相機排隊不增加未命中次數, 切換設定或移除來源重設相應視窗, 依相機和情境分開判斷, B34｜兩台相機獨立累計煙霧，三次非連續命中才觸發, test_triggers.py｜非連續命中、重複時間、棄答與重疊證據, camera(), observe() (+6 more)

### Community 60 - "GStreamer 串流與影格取樣"
Cohesion: 0.22
Nodes (10): 720p30 串流比較｜legacy 185.9 MiB，tee 140.2 MiB, GStreamer tee｜單次開啟 USB，分流直播和取樣, B21｜720p 合成來源、tee 取樣與 MediaMTX 重啟, CAMERA_PIPELINE=tee 與 CAMERA_SAMPLE_FPS=6, camera_stream.py｜隔離 legacy 與 tee 比較, test_gstreamer_only_sends_the_sample_branch_to_python(), main(), receive() (+2 more)

### Community 61 - "模型安裝引導與本機驗證"
Cohesion: 0.22
Nodes (11): 模型選擇｜./run.sh models、menu p 與 --dry-run, first-run.sh script, catalog(), command(), main(), setup-menu.sh script, 主機既有模型檢查｜siglip2、smolvlm、laya、qwen、ollama-laya 五項通過, 模型 ID 與依賴｜ONNX、主機分類服務和本機 Ollama (+3 more)

### Community 62 - "Laya 與 Qwen 分類服務"
Cohesion: 0.20
Nodes (10): reap_idle(), 模型與串流更新後本機 Compose｜720p WebRTC 正常播放, 歷史 RTX 2080 Ti 五項分類樣本｜1128 ms, decision_result 情境分布與缺值顯示, STRUCTURED_DECISIONS.md · 舊版 Qwen 分類實驗與歷史評估, 設定立即切換，失敗保留原模式, 舊版 Qwen2.5-1.5B-Instruct 文字候選批次評分, RLCD 與社群 Qwen 推論實驗的差異 (+2 more)

### Community 63 - "Laya 同圖批次推論"
Cohesion: 0.19
Nodes (10): batched_reader(), _features(), fuse_patch_projection(), forward(), __init__(), image_features(), _prompt(), 同圖批次與線性投影回歸｜兩幅合成圖最大分數差約 0.93 個百分點 (+2 more)

### Community 64 - "帳號及媒體契約測試"
Cohesion: 0.14
Nodes (17): 來源命名、保留 ID 與相機操作權限, B05｜心跳不等於媒體就緒｜409 與 503, B06｜不合法的發布註冊應拒絕, B07｜模型發現一致且手機快照排除敏感資料, B13｜停止分享、失聯或登出使 AI 回到主機, test_members_and_broadcasts_do_not_receive_private_notification_destinations(), anonymous(), consistent_provider() (+9 more)

### Community 65 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.23
Nodes (17): 每幀耗時、推論速率、整機 GPU 與 RAM, 監控保留即時判讀，設定顯示效能與上次結果, 每帳號至多八組模型模式摘要，排除影像與提示詞, 系統統計資料可比較，窄版保留讀值, 多來源首屏主動作與系統統計缺失, 各模型近期效能與上次結果全文, 最近模型表現與唯讀上次結果, 唯讀的上次結果 (+9 more)

### Community 67 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.18
Nodes (4): Graphify 程式與規格圖譜維護, 離線開啟全圖與規格搜尋, 版控圖譜、來源雜湊與 built_at_commit, graph.html 與 spec-graph.html 共用 graph.json

### Community 68 - "串流分段與循環錄影"
Cohesion: 0.15
Nodes (13): 最新影格與共享解碼｜避免排隊及重複解碼, 儲存用量單次掃描｜中位數 106.73 ms 降至 26.02 ms, B15｜容量限制、硬連結去重及來源隔離, 待驗｜多端錄影與推論長時間負載, put_latest(), test_archive_quota_includes_export_links_and_ignores_symlinks(), test_capture_limits_only_the_outgoing_jpeg(), test_empty_compose_resolution_uses_device_discovery() (+5 more)

### Community 69 - "Jetson、NVML 與系統資源取樣"
Cohesion: 0.24
Nodes (8): 原監控容器 GPU 為 null｜Orin 的 nvidia-smi 使用率為 N/A, Jetson GPU 整機取樣｜24 對讀值的絕對差中位數 0.75 個百分點, /api/metrics 與 metrics_update｜GPU 閒置 0% 與缺值 null, 系統 GPU 與 Laya 效率入口, Jetson GPU 負載｜devfreq 的 gk20a 或 nvgpu 計數器, get_cached_metrics(), jetson_load(), SystemMonitor

### Community 70 - "影片回放與事件時間軸"
Cohesion: 0.38
Nodes (15): 依本地日期拖曳時間軸、前後跳 10 秒、0.5 至 4 倍速及全螢幕, 播放、前後跳 10 秒、0.5× 至 4× 與全螢幕, Recorded video 與 Timelapse 播放模式, 播放時間滑桿、錄影區段、事件標記與時間軸縮放, clearVideo(), drawScale(), fail(), go() (+7 more)

### Community 71 - "相機取樣與推論封裝"
Cohesion: 0.21
Nodes (9): OllamaResponse, OllamaClientProtocol, DummyCamera, DummyClient, _jpeg_bytes(), test_engine_clears_after_acknowledgement(), test_engine_transitions_to_risk_state(), test_unstructured_text_cannot_use_adapter_risk_or_explanation_as_verdict() (+1 more)

### Community 72 - "操作確認與前置條件"
Cohesion: 0.15
Nodes (7): get_frame_for_selected_source(), await_remote_snapshot(), fresh(), remote_frames(), selected_snapshot(), SelectedSourceFrameThread, test_an_unplugged_camera_never_reuses_a_stale_frame_for_ai()

### Community 73 - "Ollama Laya 文字判斷和按需載入"
Cohesion: 0.15
Nodes (15): README · VLM Monitor 快速入門, Docker 安裝、USB 相機與本機首次設定, CV、直接讀圖、兩階段文字分類與畫面解說, 選用 Jev 圖像、Ollama、vLLM 與 Qwen 分類, Tailscale 掃碼、WHEP 觀看與 WHIP 分享, 預設本機 SigLIP 2 情境比對, 驗收環境與模擬錄影範圍, 先聚焦手機並確認監控開關，再等遠端關鍵影格 (+7 more)

### Community 74 - "Ollama Laya 文字判斷和按需載入"
Cohesion: 0.24
Nodes (10): LocalOllama, JetPack 6 隔離 Ollama 0.40.26｜Laya 421M 文字判斷, qwen3.5:latest 讀圖逾時｜並行監控與錄影, ollama_laya｜視覺觀察與 Ollama Laya 文字判斷, 本機 /v1/systemone｜Ollama Laya 文字服務, Ollama Laya｜本機 0.40.4 以上或 JetPack 6 隔離安裝, JEV 多情境選擇｜Laya、Laya Vision、SigLIP 2、Qwen、Ollama Laya 與 TypeSafe Jev, bundled_status() (+2 more)

### Community 75 - "Laya 運算裝置與效率測試"
Cohesion: 0.23
Nodes (13): 合成圖獨立程序｜冷啟 21.565 秒，暖機五項 1.075 秒、單項 0.472 秒, 單一 FFmpeg 錄影程序｜100 次 RSS 取樣中位數 44.2 MiB、最高 47.6 MiB, 09:09:08 批次 GPU｜66.9 秒完成 99 輪，零失敗, 09:03:47 逐題 GPU｜完成間隔中位數 16.940 秒, 2026-12-26 開啟錄影前｜Jetson AGX Orin 32 GB，CUDA BF16 五項持續監控, 2026-12-25 正式 Laya｜40 筆 POST /laya 全部 HTTP 200，額外負載前回覆間隔中位數 26.897 秒, 09:54:23 更新後仍錄影｜93.2 秒 116 輪，中位 0.755 秒，P95 1.221 秒, 09:35:32 已開錄影｜93.2 秒 125 輪，中位 0.738 秒，P95 0.921 秒 (+5 more)

### Community 76 - "回放權限與儲存測試"
Cohesion: 0.14
Nodes (13): Google OpenID Connect 登入與同信箱連結, init_accounts(), callback(), google_login(), info(), login(), logout(), safe_destination() (+5 more)

### Community 77 - "本機推論回歸測試"
Cohesion: 0.35
Nodes (13): image_questions｜依本機影像模型選擇情境問句, 管理員核對所選模型實際使用的問題, GET /api/settings/decisions｜唯讀 image_questions, B36｜核對 SmolVLM 和 Vega 實際問句與自訂條件, 情境問題單元測試｜模型專用問法與自訂原文, Chromium 分層設定測試｜模型切換與實際問句, 展開「模型判斷的問題」核對 Laya Vision 和 Vega 問句, active_custom() (+5 more)

### Community 78 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.26
Nodes (9): evidence(), add(), identifier(), main(), route_handlers(), save(), supplemental(), verify() (+1 more)

### Community 79 - "隔離驗收站設定"
Cohesion: 0.13
Nodes (14): ALLOW_JEV_IMAGES, ANALYSIS_MODE, ARCHIVE_QUOTA_MB, ARCHIVE_TOTAL_MB, AUTH_ALLOWED_EMAILS, AUTH_PUBLIC_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (+6 more)

### Community 80 - "選用模型安裝流程測試"
Cohesion: 0.27
Nodes (10): 安裝引導回歸｜入口、確認與取消、未知模型、指定安裝和預覽, 2026-12-27 發布檢查｜252 項 Python 測試與 4 組前端測試檔通過, checkout(), run(), test_check_missing_files_is_read_only(), test_confirm_only_the_selected_classifier(), test_install_points_to_model_guide_without_starting_services(), test_ollama_check_and_pull_are_separate() (+2 more)

### Community 81 - "回放權限與儲存測試"
Cohesion: 0.26
Nodes (4): 管理員、一般成員與共享即時影像, docker-account 與 account-setup 首次設定, /auth/status、Cookie、CSRF 與角色檢查, Accounts

### Community 82 - "SigLIP、Laya 與 Jev 影像判斷"
Cohesion: 0.21
Nodes (7): 查詢入口｜AnalysisWorker、SigLIP、WHEP 與 AppState, abstain(), encoder(), rank(), Siglip, test_installer_needs_an_explicit_success(), stream()

### Community 83 - "Ollama 視覺模型安裝"
Cohesion: 0.28
Nodes (10): /api/settings/engine 與 /api/models/vision, GET／POST /api/settings/ollama/install｜本機限定清單, 管理員下載與切換本機 Ollama 視覺模型, Ollama 模型入口、下載與選用, Qwen / Llama Vision → Qwen2.5｜Llama 3.2 Vision 11B 讀圖, install_ollama_model(), ModelInstaller, Ollama 安裝清單、下載按鈕和狀態 (+2 more)

### Community 84 - "本機推論回歸測試"
Cohesion: 0.22
Nodes (11): profile_client(), setup_engine(), test_busy_engine_rejects_switch(), test_cloud_profile_requires_pause_and_never_grants_consent(), test_engine_switch_persists_and_replaces_client(), test_monitor_prompt_change_does_not_overwrite_a_newer_profile(), test_preset_persists_across_cards_and_provider_branches(), test_profile_applies_only_visible_fields_and_rejects_stale_tabs() (+3 more)

### Community 85 - "回放權限與儲存測試"
Cohesion: 0.20
Nodes (13): rewrite_location(), proxy_webrtc(), GET /api/v1/cameras · cameras, POST /api/v1/sources/register · registerCamera, POST /api/v1/sources/heartbeat · heartbeatCamera, POST /api/v1/sources/select · selectCamera, POST /api/v1/sources/disconnect · disconnectCamera, POST /proxy/webrtc/{path}/whep · createWHEP (+5 more)

### Community 86 - "Laya 運算裝置與效率測試"
Cohesion: 0.27
Nodes (7): main(), main(), worker_stats(), 離線模型基準｜冷啟動 6971 ms，後 10 次中位數 421.5 ms, benchmark_laya.py --repeat 3｜隔離 Laya 工作程序與合成 JPEG, LAYA_BATCH=1 與 /health 的 laya 工作程序驗證, test_model_thread_budget_leaves_room_for_video()

### Community 88 - "容器裝置及權限"
Cohesion: 0.15
Nodes (13): cap_drop, devices, group_add, image, init, network_mode, restart, security_opt (+5 more)

### Community 89 - "SigLIP、Laya 與 Jev 影像判斷"
Cohesion: 0.29
Nodes (9): 離線 ONNX 合成圖回歸與 Jev 模擬邊界, B08｜Jev 雙重授權、來源世代及撤回, P04｜本機免雲端金鑰與 Jev 雙重同意, 待驗｜Jev 官方圖像 API、版本、錯誤和成本, Jev 傳圖清單｜新增、暫停或更換相機後重新確認, test_jev_sends_one_asset_with_multiple_questions_and_removes_sensitive_errors(), test_local_mode_can_be_selected_without_a_cloud_key(), test_no_frame_leaves_the_host_without_both_cloud_switches() (+1 more)

### Community 90 - "vLLM 與外部引擎相容性"
Cohesion: 0.18
Nodes (8): 回歸修正｜離線停錄、登出清理與重啟埠檢查, B17｜媒體啟動、退避重啟與埠衝突, P01｜Ubuntu 或 Debian 單一路徑安裝, 待驗｜乾淨 amd64 和 ARM64 主機部署, run.sh docker-setup 與主機首次設定, runtime(), test_exited_relay_restarts_with_backoff_and_stops_only_its_own_process(), test_preflight_distinguishes_live_listeners_and_a_recently_closed_service()

### Community 91 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.17
Nodes (8): 觸控 Chromium 模擬手機｜WHIP 分享與 MP4 匯出, B12｜雙工作階段的 WHEP、WHIP 與 HLS 播放, B16｜無麥克風、隱藏焦點與多語系版面, P02｜辨識主機、手機、AI 來源及個人錄影, 待驗｜真實 iPhone、跨裝置私人 HTTPS 與 Tailscale ICE, test_webrtc_proxy_preserves_patch_and_location(), test_mobile_controls_have_keyboard_and_touch_feedback(), test_reduced_motion_disables_nonessential_animation()

### Community 93 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.15
Nodes (12): A signed-in member can share without controlling the host, A heartbeat alone does not prove playable video, A disconnected AI source falls back without transferring cloud consent, Invalid camera requests have no effect, Private QR contains an address only, Guests only see service readiness, Without a private address the QR stays unavailable, Consent must identify the current camera and generation (+4 more)

### Community 94 - "黑箱測試站建立與清理"
Cohesion: 0.17
Nodes (10): COMPOSE_FILE, COMPOSE_PROJECT_NAME, MONITOR_DATA_DIR, MONITOR_RUNTIME_DIR, SERVICE_BIND, check-platform.sh script, VLM_CHECK_EMAIL, VLM_CHECK_OUTPUT (+2 more)

### Community 95 - "OpenCV 與相機測試替身"
Cohesion: 0.21
Nodes (3): CameraError, _encode_jpeg(), OpenCVCamera

### Community 96 - "OpenCV 與相機測試替身"
Cohesion: 0.27
Nodes (4): CameraSource, FrameCapture, MockCamera, test_mock_camera_produces_frames()

### Community 97 - "Jetson、NVML 與系統資源取樣"
Cohesion: 0.20
Nodes (6): gpu_device(), monitor(), test_desktop_nvml_keeps_dedicated_memory(), test_jetson_in_monitor_container_reads_each_sample_without_nvml_or_cli(), test_missing_or_invalid_gpu_is_not_idle(), test_tegrastats_accepts_only_real_percentages()

### Community 98 - "Socket.IO 用戶端狀態"
Cohesion: 0.20
Nodes (5): get_status(), handle_connect(), handle_disconnect(), handle_request_status(), public_status()

### Community 99 - "Laya Vision 權重和影像批次"
Cohesion: 0.58
Nodes (9): Laya Vision 與 Vega／Qwen3.5-0.8B｜六情境實拍對照, 哭鬧 60 × 2｜Laya 新提示命中 4/4，誤報 1/55。Vega 命中 1/4，誤報 0/55, 火焰 67 × 2｜Laya 新提示命中 11/11，誤報 0/35。Vega 命中 10/11，誤報 1/35, 保留組寵物和室內雜物各命中 2/3，誤報 0/23 和 0/19, 人員 70 × 2｜Laya 新提示命中 16/18，誤報 0/32。Vega 命中 16/18，誤報 0/32, 寵物 50 × 2｜Laya 新提示命中 5/6，誤報 0/53。Vega 命中 5/6，誤報 0/53, 室內雜物 45 × 3｜Laya 新提示命中 3/4，誤報 0/44。Vega 命中 4/4，誤報 44/44, 煙霧 65 × 3｜Laya 新提示命中 11/13，誤報 0/35。Vega 命中 11/13，誤報 14/35 (+1 more)

### Community 100 - "專案導覽、BDD 與圖譜維護"
Cohesion: 0.29
Nodes (7): VLM Monitor 產品需求｜P01 至 P08, P05｜推論期間保持播放與影格新鮮度, P07｜原生用戶端透過 v1 發現相機與功能, P08｜隔離站重跑與修正後連續驗證, v1 相機契約、各自播放器與按帳號錄影, 待開發及驗證｜iOS 背景、音訊路由、身分更新與 VoiceOver, check_contract()

### Community 101 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.27
Nodes (10): 主機首屏監控與多路影像, 原位開關高 48 px，啟停各一次僅送兩次請求, 唯一啟停開關與已確認狀態, 更新後時間軸上緣變化至多 1 CSS px, 監控開關原位與時間軸穩定性驗收, 啟停與每輪完成後的分析頻率分開控制, 主機同步開關、逐路警報與失效熄燈, monitor-state｜目前鏡頭的監控狀態 (+2 more)

### Community 102 - "本機推論回歸測試"
Cohesion: 0.22
Nodes (6): test_catalog_uses_declared_vision_capability(), test_local_laya_checks_service_then_sends_one_jpeg_and_honors_abstention(), handler(), test_only_laya_worker_can_report_its_compute_device(), test_qwen_has_a_bounded_context_and_visible_answer(), respond()

### Community 103 - "本機推論回歸測試"
Cohesion: 0.20
Nodes (5): get_shared_state(), run(), __init__(), get_cached_vision_models(), test_ollama_refreshes_tags_and_only_reuses_unchanged_capabilities()

### Community 104 - "相機取樣與推論封裝"
Cohesion: 0.27
Nodes (3): AnalysisThread, get_backend(), __init__()

### Community 105 - "Laya 運算裝置與效率測試"
Cohesion: 0.33
Nodes (5): CameraProtocol, check_camera(), check_ollama(), ComponentHealth, OllamaClientProtocol

### Community 106 - "本機推論回歸測試"
Cohesion: 0.22
Nodes (3): 歷史修正｜HLS 查詢參數與位元組範圍轉送, proxy_hls(), test_hls_proxy_keeps_session_query_and_byte_range()

### Community 108 - "Jetson、NVML 與系統資源取樣"
Cohesion: 0.50
Nodes (7): 解說保留循環錄影，歷史事件仍可回放, 解說保留監控與錄影，收起事件時間軸, describe-add｜畫面解說的新增情境按鈕停用, 通知設定內的 SMS 與 Webhook 開關, Twilio、Webhook 與通知冷卻時間設定, threshold-slider｜連續觸發次數, syncEventControls()

### Community 109 - "影格推論與風險解釋"
Cohesion: 0.29
Nodes (3): run(), show_stats(), sync_sound_thread()

### Community 110 - "舊版 MediaMTX 使用者"
Cohesion: 0.29
Nodes (7): authInternalUsers, ips, pass, permissions, user, action, path

### Community 111 - "操作確認與前置條件"
Cohesion: 0.48
Nodes (4): ask(), dialog(), node(), record()

### Community 112 - "容器健康檢查"
Cohesion: 0.33
Nodes (6): interval, retries, start_period, test, timeout, healthcheck

### Community 113 - "Laya Vision 權重和影像批次"
Cohesion: 0.33
Nodes (3): health(), test_preflight_failure_never_generates_vision(), get()

### Community 114 - "vLLM 啟動腳本"
Cohesion: 0.33
Nodes (5): HF_HOME, start-vllm.sh script, VLLM_ATTENTION_BACKEND, VLLM_NO_USAGE_STATS, VLLM_USE_V1

### Community 115 - "舊版 MediaMTX 發布路徑"
Cohesion: 0.40
Nodes (5): runOnReady, source, paths, all_others, camera

### Community 118 - "Ollama Laya 文字判斷和按需載入"
Cohesion: 0.83
Nodes (3): install_unit(), local-service.sh script, wait_local()

### Community 119 - "容器建置目標"
Cohesion: 0.67
Nodes (3): context, target, build

## Knowledge Gaps
- **70 isolated node(s):** `SERVICE_BIND`, `COMPOSE_PROJECT_NAME`, `COMPOSE_FILE`, `MONITOR_DATA_DIR`, `MONITOR_RUNTIME_DIR` (+65 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 766 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MODULES.md · 模組與修改入口` connect `本機推論回歸測試` to `Jetson、NVML 與系統資源取樣`, `補充圖譜證據`, `串流分段與循環錄影`, `監控事件區間和時間視野`, `Web 設計原則、間距與互動驗收`, `SigLIP、Laya 與 Jev 影像判斷`, `Web 設計原則、間距與互動驗收`, `Web 設計原則、間距與互動驗收`, `平台操作驗收步驟`, `本機模型瀏覽器驗證`, `Web 設計原則、間距與互動驗收`, `Laya 與 Qwen 分類服務`, `GStreamer 串流與影格取樣`, `SigLIP、Laya 與 Jev 影像判斷`, `共享狀態與主機回歸`, `串流分段與循環錄影`, `Ollama Laya 文字判斷和按需載入`, `影片回放與事件時間軸`, `來源註冊與解除分享`, `帳號及媒體契約測試`, `本機推論回歸測試`, `帳號及媒體契約測試`, `錄影設定、日期與回放來源`, `多情境分數與介面`, `專案導覽、BDD 與圖譜維護`, `本機 MediaMTX 設定`, `Web 設計原則、間距與互動驗收`, `專案導覽、BDD 與圖譜維護`, `串流分段與循環錄影`, `影片回放與事件時間軸`, `操作確認與前置條件`, `回放權限與儲存測試`, `SigLIP、Laya 與 Jev 影像判斷`, `vLLM 與外部引擎相容性`, `專案導覽、BDD 與圖譜維護`, `專案導覽、BDD 與圖譜維護`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **What connects `SERVICE_BIND`, `COMPOSE_PROJECT_NAME`, `COMPOSE_FILE` to the rest of the system?**
  _70 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `舊版 MediaMTX 路徑預設` be split into smaller, more focused modules?**
  _Cohesion score 0.028169014084507043 - nodes in this community are weakly interconnected._
- **Why does `PROJECT_MAP.md · VLM Monitor 專案導覽` connect `串流分段與循環錄影` to `Jetson、NVML 與系統資源取樣`, `Web 設計原則、間距與互動驗收`, `本機推論回歸測試`, `補充圖譜證據`, `監控事件區間和時間視野`, `監控事件區間和時間視野`, `監控事件區間和時間視野`, `Laya Vision 權重和影像批次`, `SigLIP、Laya 與 Jev 影像判斷`, `Web 設計原則、間距與互動驗收`, `修改前視覺與觸控量測`, `Web 設計原則、間距與互動驗收`, `平台操作驗收步驟`, `本機模型瀏覽器驗證`, `Web 設計原則、間距與互動驗收`, `Laya 與 Qwen 分類服務`, `GStreamer 串流與影格取樣`, `同步多來源回歸測試`, `SigLIP、Laya 與 Jev 影像判斷`, `串流分段與循環錄影`, `Ollama Laya 文字判斷和按需載入`, `來源註冊與解除分享`, `自訂情境表單與啟用確認`, `Laya 與 Qwen 分類服務`, `專案導覽、BDD 與圖譜維護`, `Laya 與 Qwen 分類服務`, `專案導覽、BDD 與圖譜維護`, `Jetson、NVML 與系統資源取樣`, `影片回放與事件時間軸`, `Ollama Laya 文字判斷和按需載入`, `回放權限與儲存測試`, `Laya 運算裝置與效率測試`, `專案導覽、BDD 與圖譜維護`, `專案導覽、BDD 與圖譜維護`?**
  _High betweenness centrality (0.099) - this node is a cross-community bridge._
- **Should `舊版 MediaMTX 全域設定` be split into smaller, more focused modules?**
  _Cohesion score 0.02857142857142857 - nodes in this community are weakly interconnected._
- **Why does `ANALYSIS.md · 影像分析與事件` connect `監控事件區間和時間視野` to `Jetson、NVML 與系統資源取樣`, `本機推論回歸測試`, `串流分段與循環錄影`, `Web 設計原則、間距與互動驗收`, `分析類別、模型與即時設定`, `監控事件區間和時間視野`, `影像分析與模型釋放`, `Laya Vision 權重和影像批次`, `SigLIP、Laya 與 Jev 影像判斷`, `影片回放與事件時間軸`, `Web 設計原則、間距與互動驗收`, `本機模型瀏覽器驗證`, `Laya 與 Qwen 分類服務`, `監控事件區間和時間視野`, `Laya Vision 權重和影像批次`, `同步多來源回歸測試`, `SigLIP、Laya 與 Jev 影像判斷`, `共享狀態與主機回歸`, `串流分段與循環錄影`, `Ollama Laya 文字判斷和按需載入`, `來源註冊與解除分享`, `本機推論回歸測試`, `自訂情境表單與啟用確認`, `Laya 與 Qwen 分類服務`, `本機推論回歸測試`, `多情境分數與介面`, `專案導覽、BDD 與圖譜維護`, `Laya Vision 權重和影像批次`, `監控事件區間和時間視野`, `Laya 與 Qwen 分類服務`, `Laya 同圖批次推論`, `操作確認與前置條件`, `Ollama Laya 文字判斷和按需載入`, `Ollama Laya 文字判斷和按需載入`, `Laya 運算裝置與效率測試`, `本機推論回歸測試`, `SigLIP、Laya 與 Jev 影像判斷`, `Ollama 視覺模型安裝`, `Laya 運算裝置與效率測試`, `SigLIP、Laya 與 Jev 影像判斷`, `Laya Vision 權重和影像批次`, `專案導覽、BDD 與圖譜維護`, `本機推論回歸測試`, `Jetson、NVML 與系統資源取樣`?**
  _High betweenness centrality (0.093) - this node is a cross-community bridge._
- **Should `Jetson、NVML 與系統資源取樣` be split into smaller, more focused modules?**
  _Cohesion score 0.06584723441615452 - nodes in this community are weakly interconnected._