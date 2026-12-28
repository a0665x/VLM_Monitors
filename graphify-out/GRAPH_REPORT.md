# Graph Report - VLM_Monitors  (2026-12-28)

> 程式與規格版本 `39eb0ec`，包含多相機監控、分析模式與頻率整合、JEV 分數門檻、即時分數圖、VLM 提示詞卡片、本機口述、五段靈敏度、字幕與 Ollama 視覺模型安裝。請用 [coverage.json](coverage.json) 核對實際來源。未取得語意擷取的 token 用量，報表的 0 表示未計量。

## 本次索引範圍

[專案導覽](../spec/PROJECT_MAP.md) · [BDD](../spec/BDD.md) · [服務埠](../spec/RUNTIME.md#連線) · [CV 判斷](../spec/ANALYSIS.md#cv-多時間間隔絕對差分) · [異動保存](../spec/ACCOUNTS_ARCHIVE.md#cv-異動區間) · [Docker 啟動](../spec/SERVICE.md#docker-啟動檢查) · [驗收紀錄](../spec/ACCEPTANCE.md) · [規格關聯](spec-graph.html) · [全圖](graph.html) · [更新方法](../spec/GRAPHIFY.md)

239 份來源含 189 個程式與設定檔、33 份 Markdown、4 份 HTML、1 個 SVG 和 12 份額外來源。最後一批更新 18 個程式與設定檔、9 份 Markdown 和 1 個 HTML 頁面，並重新驗證 13 份補充來源（其中 1 份與主索引重疊）。翻譯資料檔只建立檔案節點。圖譜不包含私有錄影、帳號或模型。

### 從需求追到實作

| 要核對的行為 | 查詢與證據 |
| --- | --- |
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

3472 個節點、12523 筆原始關聯，所有端點均可解析。社群分析合併同端點的 605 筆額外關聯。[完整診斷](diagnostics.json)列出重複與自我連結。

## Corpus Check
- 227 files · ~122,173 words
- Verdict: corpus is large enough that graph structure adds value.
- 補充處理器另涵蓋 12 份來源，其餘為 3 份排除清單及展示用 preview.css。

## Summary
- 3472 nodes · 11918 edges · 150 communities (125 shown, 25 thin omitted)
- Extraction: 60% EXTRACTED · 40% INFERRED · 0% AMBIGUOUS · INFERRED: 4708 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- 請依 [Graphify 維護](../spec/GRAPHIFY.md) 核對來源雜湊與補充證據，並檢查待更新的語意文件。發布的來源版本見 `graph.json` 的 `built_at_commit`。

## Community Hubs (Navigation)
- 用戶端即時監控與多語介面
- 舊版 MediaMTX 路徑預設
- 模型情境問題與自訂條件
- 舊版 MediaMTX 全域設定
- 平台操作驗收步驟
- Web 設計原則、間距與互動驗收
- GStreamer 串流與影格取樣
- 登入、相機與服務端點
- 分析類別、模型與即時設定
- JEV 分數門檻與五次推論靈敏度
- 行動裝置與服務整合測試
- 事件時間軸、縮放與回放
- 影片回放與事件時間軸
- 來源註冊與解除分享
- Laya 與 Qwen 分類服務
- 事件預覽與封存等待
- Laya Vision 權重和影像批次
- 逐路推論、情境命中與警報視窗
- 行動裝置與服務整合測試
- Web 設計原則、間距與互動驗收
- 桌機 GPU 監測與主機分類器設定
- VLM 單題提示詞與具名卡片
- 回放權限與儲存測試
- HTTP 操作與事件契約
- 個人錄影與容量管理
- SigLIP 2 本機情境評分
- 模型準備與視覺服務驗證
- 情境分數圖與即時推論序號
- 模型準備與視覺服務驗證
- 行動裝置與服務整合測試
- 模型準備與視覺服務驗證
- Docker 環境參數
- Web 設計原則、間距與互動驗收
- 私人 HTTPS 與 Tailscale 路由檢查
- 事件時間軸、縮放與回放
- SmolVLM CUDA 裝置與原生精度
- HLS 備用埠與同源代理
- 模型情境問題與自訂條件
- 共享狀態與主機回歸
- Docker 啟動權限與 Snap 相容性
- 來源註冊與解除分享
- Web 設計原則、間距與互動驗收
- 帳號及媒體契約測試
- HTTP 操作與事件契約
- Web 設計原則、間距與互動驗收
- 服務安裝與模型檢查
- 模型準備與視覺服務驗證
- Docker 相機裝置掛載
- Laya 與 Qwen 分類服務
- CV 異動與回放驗收
- HLS 備用埠與同源代理
- VLM 單題條件與回覆判斷
- OpenCV 與相機測試替身
- 帳號及媒體契約測試
- VLM 單題條件與回覆判斷
- 分頁 CV 取樣與熱圖
- 串流分段與循環錄影
- SmolVLM 雙路推論及特徵傳遞
- Laya 與 Qwen 分類服務
- 事件預覽與封存等待
- 相機取樣與推論封裝
- 本機 MediaMTX 設定
- Laya 與 Qwen 分類服務
- 本機 Ollama 視覺模型安裝
- 串流分段與循環錄影
- 共享狀態與主機回歸
- JEV 背景安裝與狀態回報
- HLS 備用埠與同源代理
- Laya 運算裝置與效率測試
- Web 設計原則、間距與互動驗收
- JEV 背景安裝與狀態回報
- 平台操作與瀏覽器驗收
- Laya Vision 權重和影像批次
- 提示詞本機口述與語音測試
- GStreamer 串流與影格取樣
- 私人 HTTPS 與 Tailscale 路由檢查
- Laya 運算裝置與效率測試
- 相機取樣與推論封裝
- 聚焦相機的連續變化熱圖
- Web 設計原則、間距與互動驗收
- 來源註冊與解除分享
- 同步多來源回歸測試
- CV 畫面變化與敏感度
- 分頁焦點與最新推論結果
- HTTP 操作與事件契約
- 相機取樣與推論封裝
- 影片回放與事件時間軸
- 影片回放與事件時間軸
- 服務安裝與模型檢查
- Ollama 本機視覺能力與安裝
- 個人錄影與容量管理
- Web 設計原則、間距與互動驗收
- 串流分段與循環錄影
- 隔離驗收站設定
- CV 多時間差分與異動區間
- CV 畫面變化與敏感度
- 每路分析模式、主機路由與相機設定
- Jev 雲端同意與多相機授權
- Web 設計原則、間距與互動驗收
- CV 異動與回放驗收
- 主機本機模型安裝與驗證
- Laya 運算裝置與效率測試
- 私人 HTTPS 與 Tailscale 路由檢查
- 影片回放與事件時間軸
- 黑箱測試站建立與清理
- 分析類別、模型與即時設定
- 工具註冊
- 模型準備與視覺服務驗證
- Ollama 本機下載與切換驗收
- Laya 與 Qwen 分類服務
- Laya 與 Qwen 分類服務
- 相機取樣與推論封裝
- Laya 運算裝置與效率測試
- Laya 與 Qwen 分類服務
- 串流分段與循環錄影
- 來源註冊與解除分享
- 共享狀態與主機回歸
- SmolVLM 雙路推論及特徵傳遞
- 用戶端即時監控與多語介面
- Web 設計原則、間距與互動驗收
- Jetson、NVML 與系統資源取樣
- 舊版 MediaMTX 使用者
- Laya 與 Qwen 分類服務
- CV 異動與回放驗收
- Ollama 分層進度與單一下載驗證
- vLLM 啟動腳本
- 帳號及媒體契約測試
- Web 設計原則、間距與互動驗收
- 操作確認與前置條件
- 服務安裝與模型檢查
- 舊版 MediaMTX 發布路徑
- 行動裝置與服務整合測試
- SigLIP、Laya 與 Jev 影像判斷
- 同步多來源回歸測試
- 登入、相機與服務端點
- VLM 單題條件與回覆判斷
- 舊版驗證排除動作
- Web 設計原則、間距與互動驗收

## God Nodes (most connected - your core abstractions)
1. `平台驗收紀錄｜2026-12-28 短事件、獨立熱圖、語言及 Docker 啟動` - 198 edges
2. `index.html · Server 主機監控控制台` - 135 edges
3. `ANALYSIS.md · 影像分析與事件` - 130 edges
4. `design · VLM Monitor 介面設計與驗收規範` - 119 edges
5. `BDD 行為驗收矩陣｜B01 至 B60` - 103 edges
6. `MODULES.md · 模組與修改入口` - 93 edges
7. `API.md · HTTP 與事件契約` - 90 edges
8. `AppState` - 76 edges
9. `pathDefaults` - 71 edges
10. `PROJECT_MAP.md · VLM Monitor 專案導覽` - 68 edges

## Surprising Connections (you probably didn't know these)
- `離線模型基準｜冷啟動 6971 ms，後 10 次中位數 421.5 ms` --conceptually_related_to--> `test_model_thread_budget_leaves_room_for_video()`  [INFERRED]
  spec/ACCEPTANCE.md → tests/behavior/test_camera_pipeline.py
- `B38｜兩台相機獨立顯示確認事件、過期與暫停` --conceptually_related_to--> `test_reduced_motion_disables_nonessential_animation()`  [INFERRED]
  spec/BDD.md → tests/unit/test_mobile_webui.py
- `setup()` --implements--> `Docker 安裝、USB 相機與本機首次設定`  [INFERRED]
  src/services/accounts.py → README.md
- `舊埠公開轉送風險｜改用 15050 與 18889` --conceptually_related_to--> `forwarded_ports()`  [INFERRED]
  spec/ACCEPTANCE.md → src/services/tailnet.py
- `capacity()` --implements--> `GET／POST /api/archive/capacity｜個人循環錄影用量和額度`  [INFERRED]
  src/services/archive.py → spec/API.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **手機同源登入、發現相機、收送影像及釋放連線** — spec_ios_client_join, spec_ios_client_camera_directory, spec_ios_client_whep, spec_ios_client_whip, spec_ios_client_disconnect [EXTRACTED 1.00]
- **兩種本機模型使用一次性恢復檔選擇保留推論間隔或立即續跑** — spec_runtime_resume_laya_once, spec_runtime_resume_smolvlm_once, spec_runtime_keep_timing, spec_runtime_resume_no_delay [EXTRACTED 1.00]
- **可見分頁取樣、差分、分段、登入驗證及個人跨日回放** — spec_analysis_cv_sampling, spec_analysis_cv_absolute_difference, spec_analysis_cv_confirmation, spec_accounts_archive_cv_clock, spec_accounts_archive_cv_writes, spec_api_archive_motion, spec_accounts_archive_cv_validation, spec_accounts_archive_cv_storage, spec_accounts_archive_cv_replay [INFERRED 0.95]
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
- **視覺、間距、互動三層優先級** — spec_design_priority, spec_design_apple_hig, spec_design_carbon, spec_design_ant_design [EXTRACTED 1.00]
- **所選串流的本機編碼、樣本保存與相似度圓圖** — spec_design_siglip2_vision_model, spec_design_onnx_runtime_web, spec_design_embedding_sampling, spec_design_embedding_retention, spec_design_embedding_projection, spec_design_cosine_distance, spec_design_embedding_density [EXTRACTED 1.00]
- **HLS 選埠、Compose 環境、媒體發布、來源網址、登入代理和公開轉送檢查** — scripts_check_ports_check_ports, docker_compose_environment_monitor_hls_port, src_services_media_runtime_start_media, src_server_source_urls, src_services_stream_gateway_proxy_hls, scripts_docker_tailnet, spec_bdd_b41 [INFERRED 0.95]

## Communities (150 total, 25 thin omitted)

### Community 0 - "用戶端即時監控與多語介面"
Cohesion: 0.05
Nodes (96): Tailscale 掃碼、WHEP 觀看與 WHIP 分享, B45｜繁中瀏覽器首次顯示英文，切換後重整及跨頁同步, 各相機最新一次完整解說與字幕, GET /api/v1/cameras｜analysis.descriptions 依來源 ID 提供字幕, source_results[source_id].description｜每台相機最多 4000 字, B45｜初始英文、跨分頁翻譯、偏好保存與英文 Docker 引導, B50｜未配對手機也可由用戶端返回監控, 管理員從用戶端頂端返回監控 (+88 more)

### Community 1 - "舊版 MediaMTX 路徑預設"
Cohesion: 0.03
Nodes (71): pathDefaults, fallback, maxReaders, overridePublisher, playback, record, recordDeleteAfter, recordFormat (+63 more)

### Community 2 - "模型情境問題與自訂條件"
Cohesion: 0.07
Nodes (44): 選用 Jev 圖像、Ollama、vLLM 與 Qwen 分類, 預設本機 SigLIP 2 情境比對, SigLIP 2 B/16 ONNX｜多情境結果 1,788 ms, JetPack 6 隔離 Ollama 0.40.26｜Laya 421M 文字判斷, Qwen 兩階段合成紅圓｜單次冷啟 98.7 秒, qwen3.5:latest 讀圖逾時｜並行監控與錄影, ANALYSIS.md · 影像分析與事件, image_questions｜依本機影像模型選擇情境問句 (+36 more)

### Community 3 - "舊版 MediaMTX 全域設定"
Cohesion: 0.03
Nodes (69): api, apiAddress, authHTTPAddress, authJWTJWKS, authMethod, encryption, hls, hlsAddress (+61 more)

### Community 4 - "平台操作驗收步驟"
Cohesion: 0.05
Nodes (66): playbackSample(), accessible(), args, assert, attempts, base, button(), capture() (+58 more)

### Community 5 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.05
Nodes (58): 明暗影片與狀態可及性驗收, P3 Ant Design 僅補充元件行為與回饋, Ant Design · Data display, Ant Design · Feedback, Ant Design · Layout, P1 Apple HIG 視覺與無障礙, Apple Hig · Accessibility, Apple Hig · Color (+50 more)

### Community 6 - "GStreamer 串流與影格取樣"
Cohesion: 0.06
Nodes (13): 720p30 串流比較｜legacy 185.9 MiB，tee 140.2 MiB, GStreamer tee｜單次開啟 USB，分流直播和取樣, B21｜720p 合成來源、tee 取樣與 MediaMTX 重啟, CAMERA_PIPELINE=tee 與 CAMERA_SAMPLE_FPS=6, camera_stream.py｜隔離 legacy 與 tee 比較, TwilioNotifier, CameraThread, test_gstreamer_only_sends_the_sample_branch_to_python() (+5 more)

### Community 7 - "登入、相機與服務端點"
Cohesion: 0.06
Nodes (34): 管理員、一般成員與共享即時影像, docker-account 與 account-setup 首次設定, Google OpenID Connect 登入與同信箱連結, /auth/status、Cookie、CSRF 與角色檢查, 來源命名、保留 ID 與相機操作權限, B01｜匿名健康狀態與首次設定碼失效, B03｜member 僅維護自己的發布來源, Accounts (+26 more)

### Community 8 - "分析類別、模型與即時設定"
Cohesion: 0.12
Nodes (42): 舊版手動套用驗收｜分層設定、還原、重試與重新載入, 直播中切換模型｜同一播放器與目前生效設定, 管理員 POST /api/settings/profile｜整組套用, B30｜模型與文字快速切換，共用原直播並自動保存最後有效選擇, 設定立即切換，失敗保留原模式, 停用計分、編輯或移除自訂情境, 點模型名稱進入分析模式，保留直播與自動套用, 保留原直播與啟停控制，切換中標出目前生效組合 (+34 more)

### Community 9 - "JEV 分數門檻與五次推論靈敏度"
Cohesion: 0.11
Nodes (50): 分析字幕預設開啟並保存於 temp/analysis-settings.json, VLM direct｜首次 YES 建立事件，連續 YES 決定通知, POST /api/analysis/config｜連續分析、每輪等待、字幕及 VLM 通知次數, POST profile 或 decisions｜score_threshold 的範圍與保存, 管理員 POST smoothing｜one、quick、standard、steady、five, GET /api/settings/decisions｜smoothing_presets 與 smoothing_default, 管理員以 smoothing_default 取得預設 standard, smoothing_presets 回傳固定五次推論的五種命中選項 (+42 more)

### Community 10 - "行動裝置與服務整合測試"
Cohesion: 0.09
Nodes (7): test_camera_thread(), ARCHITECTURE.md · 系統架構, 排程、影像模式與外部模型介面, prepare_capture(), get_audio_devices(), fresh(), configure_logging()

### Community 11 - "事件時間軸、縮放與回放"
Cohesion: 0.12
Nodes (47): 時間軸驗收｜Docker 176 項、Node 15 項及隔離 Chromium 操作, 區間亮邊｜先逐事件判斷已封存影片交集再聚合, GET /api/monitor/timeline｜管理員按來源查詢至多七天的觸發區間, GET /api/monitor/timeline/<id>｜單筆明細、下一筆 ID 與 review, 監控時間軸 footage｜帳號與相機可回放的連續區間, /archive?source_id=...&at=...｜依本地日期定位帳號自己的錄影, GET /api/monitor/timeline/<id>/thumbnail｜管理員的個人事件 JPEG, GET /api/monitor/timeline｜主機區間 video 與分頁 footage (+39 more)

### Community 12 - "影片回放與事件時間軸"
Cohesion: 0.11
Nodes (41): 先前 22 時 Chromium 回放驗收｜跨段、調速與按需開啟事件, 同來源 AI 事件｜每批 50 筆摘要，選取才載入單筆明細與截圖, GET /api/archive/event/{event_id}｜選取後取得單筆證據與 review, B23｜事件列、鍵盤或標記選取後才取單筆明細與截圖, P06｜同帳號多相機獨立錄影、縮時取樣與事件回放, replay-browser.cjs｜暫存帳號、合成影片與 Chromium 回放流程, 點選標記或事件列，確認前後各 10 秒的單點回放, 依本地日期拖曳時間軸、前後跳 10 秒、0.5 至 4 倍速及全螢幕 (+33 more)

### Community 13 - "來源註冊與解除分享"
Cohesion: 0.09
Nodes (36): route(), v1 來源 register、heartbeat、select 與 disconnect, agx-local、camera 與遠端 ID 對應, _change_source(), client_join(), disconnect_source(), emit_sources_update(), ensure_selected_source_thread() (+28 more)

### Community 14 - "Laya 與 Qwen 分類服務"
Cohesion: 0.11
Nodes (42): 平台驗收紀錄｜2026-12-28 短事件、獨立熱圖、語言及 Docker 啟動, 先前 57 段｜寶寶 60 × 2，無已確認哭鬧正例，誤報 1/55, 既有室內雜物情境｜45 × 3，保留 30 秒合併, 探索性人工檢視｜人 70 × 2，命中 12/14, 探索性人工檢視｜寵物 50 × 2，命中 2/6 升至 3/6, 單一 FFmpeg 錄影程序｜100 次 RSS 取樣中位數 44.2 MiB、最高 47.6 MiB, FIRESENSE 原始資料說明與 Kaggle 資料鏡像, FIRESENSE 與一般畫面｜57 段、837 張影格的 SmolVLM 六題評估 (+34 more)

### Community 15 - "事件預覽與封存等待"
Cohesion: 0.13
Nodes (36): B43｜封存前點選、取消等待、預約播放或僅看預覽, 兩次實機觸發各跨三段｜前後各 10 秒，解碼 600 幀, 本機自訂事件離線回放｜4 個樣本、1.30 秒，前後各 10 秒，跨三段解碼 639 幀, 16:04:44 自訂事件 31.66 秒、22 個達標樣本｜跨 6 段解碼 1,550 幀, 存好後自動播放｜預約、靜音預覽與尾段等待, 封存等待｜每秒重查，目標終點後留 15 秒，最多約 27 秒, 監控與個人事件共用 review｜trigger、start、end、clips 與 frame, GET /api/archive/playback｜loop_recording 與 server_time (+28 more)

### Community 16 - "Laya Vision 權重和影像批次"
Cohesion: 0.10
Nodes (33): batched_reader(), _features(), fuse_patch_projection(), forward(), __init__(), image_features(), _prompt(), load() (+25 more)

### Community 17 - "逐路推論、情境命中與警報視窗"
Cohesion: 0.12
Nodes (29): 固定最近五次推論，每台相機、設定世代與情境獨立判斷, score_threshold｜所有 JEV 相機及情境共用分數門檻, 確認事件時回溯視窗內最早命中, JEV 五段靈敏度｜預設最近五次累計三次命中, 多台相機排隊不增加未命中次數, 切換設定或移除來源重設相應視窗, 依相機和情境分開判斷, 解除後以全新命中證據建立新區間 (+21 more)

### Community 18 - "行動裝置與服務整合測試"
Cohesion: 0.12
Nodes (34): README · VLM Monitor 快速入門, 本專案開發偏好｜2026-12-25 生效，P-01 至 P-04, BDD 行為驗收矩陣｜B01 至 B60, 介面修改前核對設計規範與驗收紀錄, 文件索引｜依讀者與工作查找現行規格, 交接查閱順序｜行為、執行方式、結果與限制, IOS_CLIENT.md · iOS 用戶端 MVP 串接規格, 待驗收的 iPhone 權限、中斷與背景恢復 (+26 more)

### Community 19 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.11
Nodes (41): microphone-help｜音訊裝置選擇與狀態回饋, 儲存 Twilio、Webhook 與通知冷卻設定, 系統 CPU、RAM、GPU 與連線狀態, 主機相機與音訊裝置選擇, analysisOptions(), applyPromptText(), dbToPercent(), debounce() (+33 more)

### Community 20 - "桌機 GPU 監測與主機分類器設定"
Cohesion: 0.09
Nodes (26): NVIDIA_DRIVER_CAPABILITIES, NVIDIA_VISIBLE_DEVICES, environment, runtime, services, llm-monitor, 2026-12-25 GPU 與 Laya 更新驗證｜Docker 171 項、Node 三組及隔離 Chromium 監控介面通過, 原監控容器 GPU 為 null｜Orin 的 nvidia-smi 使用率為 N/A (+18 more)

### Community 21 - "VLM 單題提示詞與具名卡片"
Cohesion: 0.12
Nodes (30): VLM direct｜監控和設定共用單題提示詞卡片, PromptStore｜具名卡片、現用提示與最近 50 題分開保存, API.md · HTTP 與事件契約, POST /api/prompt/cards｜管理員新增、編輯或移除具名卡片, 提示詞 API｜取得現用條件、歷史與管理員的具名卡片, B10｜分析忙碌或引擎不可用時保留原設定, B56｜YES / NO 內建、具名、近期卡片與跨頁條件同步, YES / NO 五張內建提示卡與下一輪套用 (+22 more)

### Community 22 - "回放權限與儲存測試"
Cohesion: 0.09
Nodes (34): 錄影與權限回歸｜隔離 ARM64 161 項及 Node.js 15 項通過, 720p30 H.264 實測｜兩段 10 秒正片與 0.27 秒停錄尾段, MediaMTX 與 FFmpeg 實測｜H.264／MP4、VP8／WebM 和停錄尾段可解碼, 真實 FFmpeg 分段器｜H.264 及 VP8 各兩段 4 秒與可解碼短尾段, FFmpeg 目標分段 4 秒｜下一個關鍵影格決定邊界, 循環錄影｜H.264 存 MP4，VP8、VP9、AV1 存 WebM, GET /api/archive/clip/{clip_id}｜MP4 或 WebM 的 Range 與 206, B22｜跨段循環播放、停錄尾段解碼和帳號隔離 (+26 more)

### Community 23 - "HTTP 操作與事件契約"
Cohesion: 0.11
Nodes (39): 先前 22 時錄影更新｜SQLite 與串流正常，當輪正式錄影關閉, 先前 22 時回放驗收｜實體 iPhone、長期滿碟及突發斷電復原待測, 同帳號逐路開啟錄影，可同時錄製多台相機, GET /api/archive 與 POST /api/archive/config｜帳號、來源和錄影模式, GET /api/archive/frame/{frame_id} 與 UTC 日非同步縮時匯出, GET /api/archive/playback｜帳號及相機限定的實際時間範圍, 多路共用帳號容量，無聲循環影片須封存後才能播放, 同一帳號各路可分別啟停錄影 (+31 more)

### Community 24 - "個人錄影與容量管理"
Cohesion: 0.11
Nodes (12): 儲存用量單次掃描｜中位數 106.73 ms 降至 26.02 ms, 帳號與來源複合主鍵、獨立錄影寫入器與共用容量, 依 UTC 日期匯出取樣影格的 12 fps 縮時 MP4 與 JSON, MediaMTX → FFmpeg 串流複製 → 個人 Archive 封閉片段, B15｜容量限制、硬連結去重及來源隔離, 待驗｜多端錄影與推論長時間負載, Archive, StorageFull (+4 more)

### Community 25 - "SigLIP 2 本機情境評分"
Cohesion: 0.12
Nodes (21): main(), bundled_status(), classify(), classify_bundled(), local_url(), status(), encoder(), evaluate() (+13 more)

### Community 26 - "模型準備與視覺服務驗證"
Cohesion: 0.10
Nodes (17): install(), verified(), digest(), install(), digest(), fetch(), install(), classifier() (+9 more)

### Community 27 - "情境分數圖與即時推論序號"
Cohesion: 0.13
Nodes (36): 警報只依後端 active，分數圖不顯示歷史方格, 分數柱只顯示當次 present 分數乘以 100, same_scores｜逐路比較全部啟用情境的連續同分筆數, sequence｜逐路取得新推論才遞增, 後端負責計數，前端只呈現結果, 警報圓點與輔助文字皆採後端狀態, decision_result.triggers[id] 回傳視窗、命中、狀態與歷史, decision_result 與 source_results[id].decision 的 sequence 和 same_scores (+28 more)

### Community 28 - "模型準備與視覺服務驗證"
Cohesion: 0.11
Nodes (16): main(), main(), worker_stats(), main(), 離線模型基準｜冷啟動 6971 ms，後 10 次中位數 421.5 ms, benchmark_decisions 離線 SigLIP 2 基準, backend_name(), default_model() (+8 more)

### Community 29 - "行動裝置與服務整合測試"
Cohesion: 0.09
Nodes (6): ACCOUNTS_ARCHIVE.md · 帳號、循環錄影與事件回放, 帳號、錄影容量、循環分段與回放模組, MODULES.md · 模組與修改入口, v1 用戶端、私人網路與 WebRTC, 帳號、錄影、回放和匯出入口, test_host_snapshot_must_be_private_https()

### Community 30 - "模型準備與視覺服務驗證"
Cohesion: 0.09
Nodes (11): verify_gst_latency(), verify_latency(), frame(), scene_change(), scene_signature(), run(), serve(), generate() (+3 more)

### Community 31 - "Docker 環境參數"
Cohesion: 0.06
Nodes (36): ALLOW_JEV_IMAGES, ANALYSIS_MODE, ARCHIVE_MIN_FREE_MB, ARCHIVE_QUOTA_MB, ARCHIVE_RETENTION_DAYS, ARCHIVE_TOTAL_MB, AUTH_ALLOWED_EMAILS, AUTH_PUBLIC_URL (+28 more)

### Community 32 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.07
Nodes (33): CV 時序比對｜ui-temporal-20261227/comparison.png, 2026-12-27 合成畫面｜監控動效與 CV 疊圖示範, 2026-12-27 修改前基準, 320 × 720 五情境免橫移, 歷史紀錄｜按區選取背景特徵與水平垂直平移補償, 歷史紀錄｜最小變化區 0.1%、0.25%、0.5%、1%、2%, 歷史紀錄｜Canny、拉普拉斯與亮度補償, 歷史紀錄｜2026-12-27 的 CV 方法與顯示方式已取代 (+25 more)

### Community 33 - "私人 HTTPS 與 Tailscale 路由檢查"
Cohesion: 0.14
Nodes (25): matches(), SSH 僅轉送 HTTP，隔離機內 WHEP 實收 36 幀, GET /api/share 及 /api/share/qr.svg, CLIENT_NETWORK · 手機連線與 WebRTC, 監控中更新 MediaMTX 的 WebRTC 監聽位址, 私人代理授權｜只在既有檔案路徑回覆 401 時以 sudo 重試, 私人 Serve 根路由與 HTTPS 加入網址, 私人 HTTPS /join｜已核對網址才顯示 QR (+17 more)

### Community 34 - "事件時間軸、縮放與回放"
Cohesion: 0.10
Nodes (27): 兩頁隔離 Chromium 回放驗收｜Docker 179 項、Node 15 項通過, GET /api/archive/recording｜依來源列出 recordings, 所有相機｜逐路查詢 mode=all 並合併 AI 與個人 CV, GET /api/monitor/timeline/cameras｜歷史來源 ID, AnalysisWorker → 管理員事件時間軸的七天觸發區間, B29｜錄影與分析切換、跨分頁 409 和失敗復原, B52｜同帳號雙路錄影、所有相機分列與獨立停錄, 主機首屏監控與多路影像 (+19 more)

### Community 35 - "SmolVLM CUDA 裝置與原生精度"
Cohesion: 0.10
Nodes (24): load(), HF_HOME, start-decision.sh script, 主機專用分類環境與固定版權重, Linux 桌機 NVIDIA GPU｜監控容器與主機分類器, 主機分類器｜LAYA_DEVICE=cuda 與 vlm-decision.service, RTX 2080 Ti 與 SmolVLM 五情境分類｜CUDA FP32 中位數 105.5 ms, SmolVLM｜只用原生 BF16，其他 CUDA 顯示卡採 FP32 (+16 more)

### Community 36 - "HLS 備用埠與同源代理"
Cohesion: 0.13
Nodes (23): install-media.sh script, 2026-12-28｜短事件、獨立熱圖與語言驗收, 264 項隔離 Python 測試、npm、Chromium 與 Docker 重建, 調整限制時序後容器 healthy，USB、MediaMTX 與 SigLIP 2 就緒, 2026-12-28｜Docker 啟動與相機串流驗收, 主機 HLS 18888｜MediaMTX v1.21.1 與 Flask 代理回 200, docker-default｜UID 1000、NoNewPrivs=1 與零有效 capabilities, Snap Docker 29.10.0｜AppArmor 拒絕 docker-init，退出碼 255 (+15 more)

### Community 37 - "模型情境問題與自訂條件"
Cohesion: 0.14
Nodes (27): 具名自訂情境｜穩定 ID、顯示名稱與可觀察條件, describe｜VLM 畫面解說、獨立問題與逐路字幕, JEV｜多情境判斷類別, 排程、決策、引擎與提示詞持久化, VLM｜direct 自訂提示與 describe 畫面解說, POST /api/settings/profile 的 custom_scenarios 定義, GET／POST /api/settings/decisions｜模式、情境、問題與快速編輯, 解說問題 question｜省略沿用、空字串重設 (+19 more)

### Community 38 - "共享狀態與主機回歸"
Cohesion: 0.10
Nodes (22): 查詢入口｜AnalysisWorker、SigLIP、WHEP 與 AppState, USB 擷取、遠端影格與編碼, AnalysisThread, emit_inference_stream_update(), AppState, test_admin_can_choose_analysis_criteria_and_analyze_a_fresh_frame(), test_continuous_checkbox_preserves_interval_and_persists(), test_continuous_latest_frame_only_and_no_status_churn() (+14 more)

### Community 39 - "Docker 啟動權限與 Snap 相容性"
Cohesion: 0.08
Nodes (26): context, target, interval, retries, start_period, test, timeout, build (+18 more)

### Community 40 - "來源註冊與解除分享"
Cohesion: 0.14
Nodes (23): /api/analysis/trigger、auto、config 與引擎設定, 畫面解說的事件門檻、通知與啟用聲音偵測請求回 409, B39｜逐路解說不因 YES 或音量觸發，切回監控復原, vision-browser.cjs --describe-only｜本機 Qwen3-VL 2B 逐相機字幕驗證, 解說保留循環錄影，歷史事件仍可回放, 解說保留監控與錄影，收起事件時間軸, create_inference_client(), broadcast_status() (+15 more)

### Community 41 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.16
Nodes (24): Chromium 單執行緒載入與影像編碼量測, 歷史紀錄｜2026-12-27 異動、回答與影像語意 · 原先的 CV, 異動、回答與影像語意 · 原先的 VLM, 異動、回答與影像語意 · 圓圖桌面版, 異動、回答與影像語意 · 圓圖手機版, 歷史紀錄｜2026-12-27 異動、回答與影像語意 · 異動區間, 2026-12-27 異動、回答與影像語意驗收, 異動、回答與影像語意 · VLM 回答區間 (+16 more)

### Community 42 - "帳號及媒體契約測試"
Cohesion: 0.12
Nodes (19): B02｜登入、CSRF 更新及登出撤銷, scrape_web_page(), active_image_provider(), admin(), check_contract(), cloud(), guest(), live() (+11 more)

### Community 43 - "HTTP 操作與事件契約"
Cohesion: 0.11
Nodes (21): /api/v1/session 與 /api/v1/cameras 快照, 主機狀態及行動端 analysis 的 decision_window, Socket.IO 狀態、來源、推論片段與指標, 主機狀態和行動端提供推論視窗與判定結果, decision_result.triggers 的歷史判定與命中分子, v1 相機快照與 MediaMTX ready 狀態, v1 相機目錄與 ready 三態, build_status_payload() (+13 more)

### Community 44 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.07
Nodes (22): 卡片邊界差最多 1 CSS px, Carbon 13 級間距 2–160 px, 命中與未命中共用色票及文字形狀, 操作區中心、邊緣與四個導覽入口檢查, 每輪修改與驗收方法, Apple 文字角色與繁中字體, 固定值計數範圍與側欄避讓, 390px 螢幕內側 344px，五項畫布 426px (+14 more)

### Community 45 - "服務安裝與模型檢查"
Cohesion: 0.13
Nodes (21): devices, group_add, services, llm-monitor, 首次啟動｜./run.sh 選 w 與 docker-first --dry-run, OLLAMA_HOST, bootstrap-local.sh script, require_docker_access() (+13 more)

### Community 46 - "模型準備與視覺服務驗證"
Cohesion: 0.15
Nodes (14): 離線規格搜尋、完整圖譜和合成示範, evidence(), add(), identifier(), main(), route_handlers(), save(), supplemental() (+6 more)

### Community 47 - "Docker 相機裝置掛載"
Cohesion: 0.16
Nodes (19): MONITOR_HLS_PORT, Docker 安裝、USB 相機與本機首次設定, check_port(), check_ports(), SERVICE_BIND, docker-service.sh script, 匿名 /healthz 服務探測, Docker 啟動失敗或 8888 被占用的排查入口 (+11 more)

### Community 48 - "Laya 與 Qwen 分類服務"
Cohesion: 0.16
Nodes (17): Request, CameraPair, classify(), classify_text(), dispatch(), ImageRequest, laya(), reap_idle() (+9 more)

### Community 49 - "CV 異動與回放驗收"
Cohesion: 0.18
Nodes (19): AbsoluteDifference｜RGB 平均絕對差與多間隔加權, 整體分數與近期分數共用面積分母, CV 五段敏感度｜RGB 門檻與最低加權面積占比, CV 敏感度高｜平均絕對差 27、面積占比 0.009, CV 敏感度低｜平均絕對差 45、面積占比 0.030, CV 敏感度中（預設）｜平均絕對差 36、面積占比 0.018, CV 敏感度極高｜平均絕對差 19、面積占比 0.004, CV 敏感度極低｜平均絕對差 55、面積占比 0.045 (+11 more)

### Community 50 - "HLS 備用埠與同源代理"
Cohesion: 0.12
Nodes (13): MTX_MOQ, start-local.sh script, 單一 Gunicorn worker 與 initialize_backend, MediaRuntime 管理 MediaMTX 就緒與重啟, 失聯約 30 秒後離線與 AI 退回主機, ensure_valid_selected_source(), initialize_backend(), _mark_stale_sources_offline() (+5 more)

### Community 51 - "VLM 單題條件與回覆判斷"
Cohesion: 0.25
Nodes (22): 本機條件切換確認｜711 ms，複測 707 ms, 隔離介面驗收｜共用直播、過時回應、更新重試與雙相機提示, 模型即時切換驗收｜兩次合成紅圓皆為 YES、NO、YES, 各相機偵測狀態｜綠框偵測、紅框確認事件, direct｜單題條件監控、custom 事件與通知, 焦點相機在記憶體保留最近七次推論, parse_verdict｜只採用完整回答開頭的 YES 或 NO, source_results｜逐路完成時間、模式、分數、耗時及觸發視窗 (+14 more)

### Community 52 - "OpenCV 與相機測試替身"
Cohesion: 0.13
Nodes (7): CameraError, CameraSource, _encode_jpeg(), FrameCapture, MockCamera, OpenCVCamera, test_mock_camera_produces_frames()

### Community 53 - "帳號及媒體契約測試"
Cohesion: 0.13
Nodes (21): unload(), keepalive(), B05｜心跳不等於媒體就緒｜409 與 503, B06｜不合法的發布註冊應拒絕, B13｜停止分享、失聯或登出使 AI 回到主機, anonymous(), consistent_provider(), fallback() (+13 more)

### Community 54 - "VLM 單題條件與回覆判斷"
Cohesion: 0.21
Nodes (22): 快速切換五項至三項｜時間軸垂直位移 0 px, 自訂情境第六欄｜隔離瀏覽器流程與 320 px 時間軸位移 0, 1440 與 390 寬度驗證｜VLM 單題提示詞、解說和模型入口, 視窗版圖表驗收｜1440、390、320 px 時間軸位移均為 0 px, B19｜VLM 單題提示歷史與獨立畫面解說, B31｜情境重算時分布圖、明細與時間軸位置固定, B33｜具名情境確認、重載、停用、改名與移除, 五項切成三項的圖表與時間軸位置回歸 (+14 more)

### Community 55 - "分頁 CV 取樣與熱圖"
Cohesion: 0.19
Nodes (19): 每路約每 250 ms 做一次事件判定，長邊最多 320 px, 可見分頁的 CV 與其他來源的主機 AI 並行, 每路約每秒判定四次，聚焦熱圖最多十二次，長邊上限 320 像素, category-cv｜CV 畫面變化, 高敏感度與鏡頭移動提示, scene-settings｜多時間間隔絕對差分, attach(), changeLevel() (+11 more)

### Community 56 - "串流分段與循環錄影"
Cohesion: 0.15
Nodes (3): AnalysisWorker, pair(), process()

### Community 57 - "SmolVLM 雙路推論及特徵傳遞"
Cohesion: 0.17
Nodes (11): classify_pair(), connect_image_features(), _image(), _questions(), CUDA SmolVLM 雙路新影格同輪合批與逐路回退, RTX 2080 Ti 合成雙圖測試｜逐張 231 ms、合批 212 ms, B53｜CUDA SmolVLM 正反序合批與單張分數比對, compare() (+3 more)

### Community 58 - "Laya 與 Qwen 分類服務"
Cohesion: 0.20
Nodes (16): 模型選擇｜./run.sh models、menu p 與 --dry-run, CV、直接讀圖、兩階段文字分類與畫面解說, catalog(), choose(), command(), first_model(), install_model(), main() (+8 more)

### Community 59 - "事件預覽與封存等待"
Cohesion: 0.11
Nodes (8): 事件標記不重疊且不攔截拖曳, 事件預覽與回放逐項選取, intervals.js｜分頁內按相機保留最多 4096 段, 回放全螢幕與短事件按鈕太小, MonitorIntervals, chooseInterval(), assert, test

### Community 60 - "相機取樣與推論封裝"
Cohesion: 0.19
Nodes (11): OllamaResponse, OllamaClientProtocol, RiskPrompt, DummyCamera, DummyClient, DummyPromptStore, _jpeg_bytes(), test_engine_clears_after_acknowledgement() (+3 more)

### Community 61 - "本機 MediaMTX 設定"
Cohesion: 0.10
Nodes (20): source, api, apiAddress, source, hlsAddress, hlsAlwaysRemux, hlsSegmentDuration, hlsVariant (+12 more)

### Community 62 - "Laya 與 Qwen 分類服務"
Cohesion: 0.19
Nodes (16): 安裝引導回歸｜入口、確認與取消、未知模型、指定安裝和預覽, 2026-12-27 發布檢查｜252 項 Python 測試與 4 組前端測試檔通過, checkout(), run(), test_check_missing_files_is_read_only(), test_confirm_only_the_selected_classifier(), test_first_ollama_download_precedes_activation_and_preserves_profile(), test_first_run_preview_and_headless_never_change_host() (+8 more)

### Community 63 - "本機 Ollama 視覺模型安裝"
Cohesion: 0.34
Nodes (20): 新增 Ollama 本機視覺模型｜目錄、模型名稱與明確切換, --actions-only｜安裝、切換、麥克風、通知、QR、相機與匯出恢復, 瀏覽器下載 Qwen3.5 0.8B 後手動切換, Ollama 選單新增本機模型，下載與切換分開, 模型選單新增 Ollama 模型、顯示各層進度及重新查詢, Ollama 官方視覺模型目錄, Ollama 預設倉庫｜只送本機模型識別碼, 分析模式 → 視覺引擎 → Ollama → 模型 → 新增模型… (+12 more)

### Community 64 - "串流分段與循環錄影"
Cohesion: 0.19
Nodes (10): 分頁聚焦、逐路分析模式與個人多路錄影, Jev 只並行傳送已確認的相機，每輪最多四個請求, 單次分析只取主機指定來源, B25｜同輪先取各路新幀、授權撤回與焦點結果隔離, 先聚焦手機並確認監控開關，再等遠端關鍵影格, 共用監控開關與各路獨立檢視, await_remote_snapshot(), test_fixed_mode_takes_both_fresh_frames_before_first_inference() (+2 more)

### Community 65 - "共享狀態與主機回歸"
Cohesion: 0.12
Nodes (15): 最新影格與共享解碼｜避免排隊及重複解碼, B07｜模型發現一致且手機快照排除敏感資料, get_frame_for_selected_source(), get_status(), public_status(), put_latest(), selected_snapshot(), test_an_unplugged_camera_never_reuses_a_stale_frame_for_ai() (+7 more)

### Community 66 - "JEV 背景安裝與狀態回報"
Cohesion: 0.21
Nodes (18): GET／POST /api/settings/decision-install｜管理員本機判斷模型安裝, 安裝狀態｜idle、running、failed、ready, B46｜本機 JEV 安裝進度、重試與明確選用, 分析分類上方的安裝工作區, 設定頁安裝本機判斷模型｜使用者級 systemd 服務, 本機判斷模型與外部服務的前置條件, 安裝服務診斷與命令列備援, 安裝並啟動｜跨模式查看進度、重整、重試及使用此模型 (+10 more)

### Community 67 - "HLS 備用埠與同源代理"
Cohesion: 0.13
Nodes (11): GET /proxy/hls/{path}/index.m3u8｜已登入工作階段, 同源 WHEP、WHIP 與 HLS 代理, 私人 /join、同源 Cookie 與登入, docker-setup、本機管理與私人手機入口, MediaMTX HLS｜本機 TCP 8888 或 18888, 管理站 15050、媒體 loopback 與私人 ICE 8189, MediaMTX WebRTC 訊號｜TCP 18889, 公開 Funnel 與 MediaMTX 埠的轉送限制 (+3 more)

### Community 68 - "Laya 運算裝置與效率測試"
Cohesion: 0.15
Nodes (14): B20｜Laya、視覺模型加 Qwen 與本機安裝權限, test_catalog_uses_declared_vision_capability(), generate(), test_installer_accepts_local_tags_and_rejects_commands_and_remote_requests(), test_installer_needs_an_explicit_success(), test_invalid_prompt_does_not_corrupt_persistent_prompt(), test_local_laya_checks_service_then_sends_one_jpeg_and_honors_abstention(), handler() (+6 more)

### Community 69 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.20
Nodes (15): 可見監控頁每 15 秒取樣所選串流, ONNX Runtime Web 1.23.2, embedding-status｜影像編碼狀態播報, capture(), choose(), index(), marker(), paint() (+7 more)

### Community 70 - "JEV 背景安裝與狀態回報"
Cohesion: 0.17
Nodes (6): enable(), serve(), vlm-model-install.socket｜0600 使用者通訊端, decision_install(), exchange(), test_user_socket_no_container_control()

### Community 71 - "平台操作與瀏覽器驗收"
Cohesion: 0.15
Nodes (10): auditProblems(), reviewRuns(), 驗收修正｜每輪 14 項人工檢查降至 4 項, 更新前離線回歸｜139 項後端測試與 15 項 Node.js 測試, 晚間模型與串流回歸｜ARM64 Docker 154 項與三組 Node.js 測試通過, B18｜丟幀、無障礙違規與驗收失敗重試, P08｜隔離站重跑與修正後連續驗證, 無網路測試容器、pytest-bdd 與 Node 測試 (+2 more)

### Community 72 - "Laya Vision 權重和影像批次"
Cohesion: 0.32
Nodes (19): classify(), classify(), Laya Vision / SmolVLM 第六題｜暖機中位 0.396 秒，出現分數 70.16, Vega / Qwen3.5-0.8B 第六題｜暖機中位 1.319 秒，出現分數 85.89, 多來源推論負載｜1、2、3 路離線 JPEG 各 24 輪, Jetson Laya Vision 五項合成圖測試｜暖機中位 0.275 秒, Jetson Orin 本機相機六情境｜JEV 的 Laya Vision SmolVLM 201M 與循環錄影, SmolVLM 201M 模擬 1 路｜每輪平均 315 ms，P95 348 ms (+11 more)

### Community 73 - "提示詞本機口述與語音測試"
Cohesion: 0.27
Nodes (15): B57｜本機口述取代反白或全文，失敗和過期結果保留輸入, vision-browser.cjs --prompts-only｜提示卡、語音模擬與四語版面, 本機口述｜替換反白文字或整段條件, SpeechRecognition.processLocally, SpeechRecognition.available(), dictation.js｜共用欄位內的本機口述, bindDictation(), cancel() (+7 more)

### Community 74 - "GStreamer 串流與影格取樣"
Cohesion: 0.15
Nodes (3): encode_audio(), encode_image(), GeminiHandler

### Community 75 - "私人 HTTPS 與 Tailscale 路由檢查"
Cohesion: 0.20
Nodes (8): activate_ice(), configure(), enable_serve(), Tailscale Serve 私人 HTTPS 與自訂 VLM_SHARE_PORT, forwarded_ports(), get_share_status(), read_config(), resolve_private()

### Community 77 - "相機取樣與推論封裝"
Cohesion: 0.20
Nodes (5): PromptHistory, PromptHistoryEntry, PromptStore, test_load_creates_default(), test_update_increments_version()

### Community 78 - "聚焦相機的連續變化熱圖"
Cohesion: 0.24
Nodes (16): B44｜九項影格測試與 1440、390 px 熱圖不覆蓋直播, ChangeMap｜聚焦相機的連續變化熱圖，最高每秒 12 張, 首張、換來源、時間不增或間隔超過 1.25 秒時清空熱圖, ChangeMap 色階｜1、2、3 倍敏感度門檻, Web Worker → 聚焦相機相鄰取樣 → 獨立變化熱圖, B44｜相鄰取樣熱圖與事件歷史分開，不覆蓋 WebRTC, 獨立熱圖與等待回放｜桌面分欄, 獨立熱圖與等待回放｜窄版上下排列 (+8 more)

### Community 79 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.23
Nodes (17): 每幀耗時、推論速率、整機 GPU 與 RAM, 監控保留即時判讀，設定顯示效能與上次結果, 每帳號至多八組模型模式摘要，排除影像與提示詞, 系統統計資料可比較，窄版保留讀值, 多來源首屏主動作與系統統計缺失, 各模型近期效能與上次結果全文, 最近模型表現與唯讀上次結果, 唯讀的上次結果 (+9 more)

### Community 80 - "來源註冊與解除分享"
Cohesion: 0.16
Nodes (13): apply_profile(), decision_blocker(), decision_settings(), _preserve_trigger_settings(), profile_target(), reset_detection_state(), set_camera_mode(), _set_decision_mode() (+5 more)

### Community 81 - "同步多來源回歸測試"
Cohesion: 0.32
Nodes (11): ANALYSIS_MODE、SIGLIP_THREADS 與設定優先權, RUNTIME.md · 執行環境與持久化, keep-timing｜一次性恢復本機監控時保留推論間隔, MONITOR_DATA_DIR 與 MONITOR_RUNTIME_DIR 掛載, resume-laya-once｜一次性恢復本機 Vega 持續監控, resume-smolvlm-once｜一次性恢復本機 Laya Vision SmolVLM 持續監控, resume_local_analysis(), test_direct_resume_only_for_same_local_model() (+3 more)

### Community 82 - "CV 畫面變化與敏感度"
Cohesion: 0.25
Nodes (14): CV 畫面變化｜人物進出、鏡頭移動與個人錄影, 錄影回放｜按日期交集顯示跨日異動, archive_events 與 archive_motion 的關聯和清理, GET /api/archive/playback｜跨日異動起訖與事件明細, GET /api/monitor/timeline?mode=cv｜個人異動查詢, B40｜高敏感度下鏡頭移動、人物進入與離開各成一段, CV 異動區間｜依相機儲存起訖與敏感度, CV 畫面變化｜跨時間差分與個人錄影 (+6 more)

### Community 83 - "分頁焦點與最新推論結果"
Cohesion: 0.26
Nodes (12): source_results｜每路取樣、完成時間、速度與推論結果, B51｜USB 與手機逐路切換、焦點結果、FPS 與毫秒數, P11｜逐路模式、焦點結果與推論速度、所有相機事件分列, 管理員聚焦只切換當前分頁詳細結果, 點選影像或聚焦按鈕切換本分頁結果, 逐路推論 FPS、上次推論耗時與雙路合批耗時, 主機同步總開關、各路模式選單與焦點速度, monitor-performance｜監控列的聚焦相機推論速度 (+4 more)

### Community 84 - "HTTP 操作與事件契約"
Cohesion: 0.15
Nodes (15): P03｜私人 QR、登入觀看與主動分享, USB 與多路 WHIP 發布，WHEP 預設觀看, rewrite_location(), proxy_webrtc(), GET /api/v1/cameras · cameras, POST /api/v1/sources/register · registerCamera, POST /api/v1/sources/heartbeat · heartbeatCamera, POST /api/v1/sources/select · selectCamera (+7 more)

### Community 85 - "相機取樣與推論封裝"
Cohesion: 0.18
Nodes (3): AlertState, InferenceEngine, InferenceResult

### Community 86 - "影片回放與事件時間軸"
Cohesion: 0.16
Nodes (7): DEMO_ASSETS · 合成場景與文件截圖, Playwright 中文介面截圖與獨立預覽, 虛構客廳人寵與廚房火煙畫面, main(), service, assert, path

### Community 87 - "影片回放與事件時間軸"
Cohesion: 0.14
Nodes (15): devDependencies, axe-core@4.14.1, playwright@1.62.1, engines, node, name, private, scripts (+7 more)

### Community 88 - "服務安裝與模型檢查"
Cohesion: 0.26
Nodes (14): run.sh script, health(), setup-decisions.sh script, ready(), 自動準備 uv 與 SmolVLM｜健康檢查 ready, DECISION_PORT 與本機分類服務 18051, decision-setup｜all 只包含 Laya 和 Qwen, decision-up、decision-down 與 /health (+6 more)

### Community 89 - "Ollama 本機視覺能力與安裝"
Cohesion: 0.23
Nodes (10): 安裝界線｜Ollama 0.21.0 試用 Qwen3.5 0.8B 回覆 412, GET／POST /api/settings/ollama/install｜Ollama 預設倉庫的本機模型, 固定版 Laya 內部介面與 Ollama 小模型相容性, 自訂提示、畫面解說、模型安裝與串流分流入口, 管理員新增本機 Ollama 視覺模型，明確選取才切換, 待驗｜Llama 3.2 Vision 11B 和較小 Qwen 型號, 本機 JEV 安裝與 Ollama 模型選單新增入口, _failure() (+2 more)

### Community 90 - "個人錄影與容量管理"
Cohesion: 0.39
Nodes (13): 循環錄影額度｜16 MB 起，最高取帳號與全站限制的較小者, GET／POST /api/archive/capacity｜個人循環錄影用量和額度, confirmation｜移除批次、時間與容量明細, B49｜錄影容量調低前預告、取消與清單重查, 調低容量前預告時間範圍與釋放空間, 循環錄影容量與減量確認, test_dvr.py｜額度保存、覆寫確認與帳號隔離, 循環錄影上限｜預告移除時間、段數及可釋放空間 (+5 more)

### Community 91 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.28
Nodes (5): B11｜斷線重連、權限晚到與取消分享, WHIP 相機發布、編碼與心跳, 手機「開始分享」、「停止分享」與 USB 回退, CameraPublisher, chooseVideoCodec()

### Community 92 - "串流分段與循環錄影"
Cohesion: 0.15
Nodes (9): site(), test_camera_assignment_persists_with_revision_and_never_inherits_cloud(), switch(), test_custom_result_is_scored_and_archived_under_capture_name(), evaluate(), test_description_is_per_camera_never_an_event_even_when_text_says_yes(), test_failing_primary_does_not_pause_other_source(), test_routed_round_new_camera_cv_then_mixed_and_independent_reset() (+1 more)

### Community 93 - "隔離驗收站設定"
Cohesion: 0.13
Nodes (14): ALLOW_JEV_IMAGES, ANALYSIS_MODE, ARCHIVE_QUOTA_MB, ARCHIVE_TOTAL_MB, AUTH_ALLOWED_EMAILS, AUTH_PUBLIC_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (+6 more)

### Community 94 - "CV 多時間差分與異動區間"
Cohesion: 0.31
Nodes (9): Node 合成影格｜8 項 CV 測試, MotionDetector｜每台相機的歷史取樣與中斷重設, 異動轉平穩｜整體低於 0.6 且距上次達標已滿 0.75 秒, 變化中轉趨緩中｜近期分數低於 0.6 至少 0.5 秒, MotionDetector｜相鄰取樣與一、兩秒前畫面, 直播旁或下方的獨立變化熱圖與異動起訖, scene-activity｜目前活動狀態, MotionDetector (+1 more)

### Community 95 - "CV 畫面變化與敏感度"
Cohesion: 0.31
Nodes (13): 隔離錄影資料庫｜身分、版本、重送與刪除, 分頁時間軸｜motion_session 與 Unix 秒校時, Archive.save_motion｜錄影版本、身分與終點檢查, 異動確認、約每兩秒更新與結束補送, POST /api/archive/motion｜建立或延長錄影異動區間, 相同異動 ID 僅能延長區間, 相同 CV ID 的起點、帳號、來源與敏感度固定, 個人 CV 異動區間｜時間與設定資料 (+5 more)

### Community 96 - "每路分析模式、主機路由與相機設定"
Cohesion: 0.30
Nodes (13): camera-modes.json｜按來源保存模式，共用情境與排程, GET /api/settings/decisions?source_id=…｜按來源查詢詳細設定, POST /api/settings/camera-mode｜來源、版本及模式, 管理員按相機設定 CV、VLM、JEV 或關閉, 各相機模式快選與共用提示詞、情境及間隔, active_modes(), initial(), load() (+5 more)

### Community 97 - "Jev 雲端同意與多相機授權"
Cohesion: 0.26
Nodes (10): 離線 ONNX 合成圖回歸與 Jev 模擬邊界, B08｜Jev 雙重授權、來源世代及撤回, P04｜本機免雲端金鑰與 Jev 雙重同意, Docker 預設 SigLIP 2，區分 parallel_decision 與 Jev, 待驗｜Jev 官方圖像 API、版本、錯誤和成本, Jev 傳圖清單｜新增、暫停或更換主機指定來源後另行確認, test_jev_sends_one_asset_with_multiple_questions_and_removes_sensitive_errors(), test_local_mode_can_be_selected_without_a_cloud_key() (+2 more)

### Community 98 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.21
Nodes (13): AI 智能監控開關、監控流光與警報紅框, vision-browser.cjs --intervals-only 驗證七種寬度, 原位開關高 48 px，啟停各一次僅送兩次請求, 桌面與觸控共 84 組隔離渲染, 唯一啟停開關與已確認狀態, 桌面和手機對照與文字放大, 更新後時間軸上緣變化至多 1 CSS px, 歷史紀錄｜2026-12-27 監控開關、時間軸與舊版靈敏度標示 (+5 more)

### Community 99 - "CV 異動與回放驗收"
Cohesion: 0.31
Nodes (10): 2026-12-28｜CV 異動與個人錄影驗收, CV 異動區間｜僅保存本帳號已錄影來源, CV 多時間間隔絕對差分｜瀏覽器偵測畫面變化, 可見分頁解碼影像 → Web Worker → 分頁時間軸, 觀看與 CV 按分頁、主機 AI 按來源、錄影按帳號及來源, 裝置播放與 WebRTC 媒體直連, CV 畫面變化、區間保存與回放｜實作及測試, P09｜分頁 CV 異動、聚焦相機獨立熱圖與短事件回放 (+2 more)

### Community 100 - "主機本機模型安裝與驗證"
Cohesion: 0.29
Nodes (7): Installer, 安裝並啟動｜全主機同時一件背景工作, test_install_background_progress_single_writer_and_reuse(), run(), test_install_cold_start_and_failure_retry(), test_progress_parser(), until_done()

### Community 101 - "Laya 運算裝置與效率測試"
Cohesion: 0.15
Nodes (7): get_shared_state(), run(), __init__(), run(), get_cached_vision_models(), show_stats(), sync_sound_thread()

### Community 102 - "私人 HTTPS 與 Tailscale 路由檢查"
Cohesion: 0.19
Nodes (8): route_script(), test_cannot_register_over_host_camera(), test_live_ice_patch_is_scoped_idempotent_and_rejects_unrelated_profiles(), open(), test_network_readiness_comes_from_media_not_heartbeat(), test_no_sudo_on_unrelated_errors_or_existing_public_routes(), test_private_serve_retries_only_the_exact_proxy_on_authorization_denial(), run()

### Community 103 - "影片回放與事件時間軸"
Cohesion: 0.22
Nodes (7): api(), assets(), demo_account(), page(), qr(), status(), 隔離測試站與合成資料

### Community 104 - "黑箱測試站建立與清理"
Cohesion: 0.15
Nodes (11): 驗收環境與模擬錄影範圍, COMPOSE_FILE, COMPOSE_PROJECT_NAME, MONITOR_DATA_DIR, MONITOR_RUNTIME_DIR, SERVICE_BIND, check-platform.sh script, VLM_CHECK_EMAIL (+3 more)

### Community 105 - "分析類別、模型與即時設定"
Cohesion: 0.24
Nodes (8): /api/settings/engine 與 /api/models/vision, 本機 Ollama pull｜單一工作、分層進度與視覺能力核對, Ollama pull API 文件, Qwen / Llama Vision → Qwen2.5｜Llama 3.2 Vision 11B 讀圖, _model_capabilities(), profile-engine｜Ollama 與 vLLM 視覺引擎, refreshModels(), test_ollama_refreshes_tags_and_only_reuses_unchanged_capabilities()

### Community 107 - "模型準備與視覺服務驗證"
Cohesion: 0.15
Nodes (12): A signed-in member can share without controlling the host, A heartbeat alone does not prove playable video, A disconnected AI source falls back without transferring cloud consent, Invalid camera requests have no effect, Private QR contains an address only, Guests only see service readiness, Without a private address the QR stays unavailable, Consent must identify the current camera and generation (+4 more)

### Community 108 - "Ollama 本機下載與切換驗收"
Cohesion: 0.24
Nodes (8): 操作恢復回歸｜258 項離線 Python 測試及 4 組前端測試, 模型下載狀態與目前分層的 percent, B60｜新增本機 Ollama 模型、查看進度與明確切換, vision-browser.cjs --ollama-only｜隔離本機服務與介面驗證, install_ollama_model(), assert, path, assert

### Community 109 - "Laya 與 Qwen 分類服務"
Cohesion: 0.58
Nodes (9): Laya Vision 與 Vega／Qwen3.5-0.8B｜六情境實拍對照, 哭鬧 60 × 2｜Laya 新提示命中 4/4，誤報 1/55。Vega 命中 1/4，誤報 0/55, 火焰 67 × 2｜Laya 新提示命中 11/11，誤報 0/35。Vega 命中 10/11，誤報 1/35, 保留組寵物和室內雜物各命中 2/3，誤報 0/23 和 0/19, 人員 70 × 2｜Laya 新提示命中 16/18，誤報 0/32。Vega 命中 16/18，誤報 0/32, 寵物 50 × 2｜Laya 新提示命中 5/6，誤報 0/53。Vega 命中 5/6，誤報 0/53, 室內雜物 45 × 3｜Laya 新提示命中 3/4，誤報 0/44。Vega 命中 4/4，誤報 44/44, 煙霧 65 × 3｜Laya 新提示命中 11/13，誤報 0/35。Vega 命中 11/13，誤報 14/35 (+1 more)

### Community 110 - "Laya 與 Qwen 分類服務"
Cohesion: 0.47
Nodes (9): confirm_host_change(), ollama_ready(), packages(), prepare_ollama(), prepare_uv(), model-prereqs.sh script, 容器透過 127.0.0.1:11434 呼叫主機 Ollama, Ollama 缺少或未啟動時的互動確認 (+1 more)

### Community 111 - "相機取樣與推論封裝"
Cohesion: 0.27
Nodes (3): AnalysisThread, get_backend(), __init__()

### Community 112 - "Laya 運算裝置與效率測試"
Cohesion: 0.33
Nodes (5): CameraProtocol, check_camera(), check_ollama(), ComponentHealth, OllamaClientProtocol

### Community 114 - "串流分段與循環錄影"
Cohesion: 0.31
Nodes (4): ArchiveCapture 共享同源取幀, ArchiveCapture 共用遠端取樣與個人錄影, ArchiveCapture, needed()

### Community 116 - "共享狀態與主機回歸"
Cohesion: 0.29
Nodes (3): handle_connect(), handle_disconnect(), handle_request_status()

### Community 117 - "SmolVLM 雙路推論及特徵傳遞"
Cohesion: 0.25
Nodes (5): health(), tags(), version(), test_preflight_failure_never_generates_vision(), get()

### Community 118 - "用戶端即時監控與多語介面"
Cohesion: 0.29
Nodes (4): B16｜無麥克風、隱藏焦點與多語系版面, test_missing_microphone_cannot_enable_detection(), test_mobile_controls_have_keyboard_and_touch_feedback(), test_reduced_motion_disables_nonessential_animation()

### Community 119 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.25
Nodes (8): 歷史紀錄｜約 2 秒、至少 7 次不同時間的穩定取樣, 歷史紀錄｜校正取樣的連續性與中斷處理, 歷史紀錄｜淨空畫面、靜止物件與近距離遮擋限制, 歷史紀錄｜校正期間的狀態、空白讀值與暫停警報, 歷史紀錄｜6 × 4 分區的鏡頭轉向判定, 歷史紀錄｜CV 浮動基準與轉向校正驗收, 歷史紀錄｜Fn03 戶外與 Fn02 室內片段接續驗證, 歷史紀錄｜H.264 轉向後 24 次空景取樣對照

### Community 121 - "舊版 MediaMTX 使用者"
Cohesion: 0.29
Nodes (7): authInternalUsers, ips, pass, permissions, user, action, path

### Community 123 - "CV 異動與回放驗收"
Cohesion: 0.38
Nodes (7): 隔離 Chromium｜三段異動重整後可從錄影回放, 合成影像驗收的適用範圍, Node 20.19.1 單路 CPU 比對｜絕對差分平均約 0.75 ms, CV 異動驗收｜桌面鏡頭轉向, CV 異動驗收｜錄影回放, CV 異動驗收｜五段敏感度, 2026-12-28｜CV 絕對差分與錄影異動區間驗收

### Community 125 - "vLLM 啟動腳本"
Cohesion: 0.33
Nodes (5): HF_HOME, start-vllm.sh script, VLLM_ATTENTION_BACKEND, VLLM_NO_USAGE_STATS, VLLM_USE_V1

### Community 126 - "帳號及媒體契約測試"
Cohesion: 0.47
Nodes (6): 模擬私人 HTTPS 與實際 QR 解碼, B04｜私人 QR 只提供 /join，無合格網址回 409, 待驗｜真實 iPhone、跨裝置私人 HTTPS 與 Tailscale ICE, decode(), no_address(), test_private_qr_requires_exact_service_and_distinct_https_port()

### Community 127 - "Web 設計原則、間距與互動驗收"
Cohesion: 0.33
Nodes (5): 設計令牌與專案數值, design.css 全站共用設計令牌, 底部四入口與不攔截觸控的提示, 320 至 430 px 五項預設情境完整可見, assert

### Community 128 - "操作確認與前置條件"
Cohesion: 0.73
Nodes (6): mount(), offline(), online(), reset(), start(), status()

### Community 130 - "舊版 MediaMTX 發布路徑"
Cohesion: 0.40
Nodes (5): runOnReady, source, paths, all_others, camera

### Community 133 - "同步多來源回歸測試"
Cohesion: 0.83
Nodes (3): install_unit(), local-service.sh script, wait_local()

### Community 134 - "登入、相機與服務端點"
Cohesion: 0.67
Nodes (4): 回歸修正｜離線停錄、登出清理與重啟埠檢查, B14｜個人錄影隔離與離線停錄, test_owner_can_stop_recording_when_a_shared_camera_has_disconnected(), test_real_software_mp4_and_timestamp_manifest()

## Knowledge Gaps
- **92 isolated node(s):** `HF_HOME`, `VLLM_ATTENTION_BACKEND`, `VLLM_NO_USAGE_STATS`, `VLLM_USE_V1`, `SERVICE_BIND` (+87 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 864 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **25 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MODULES.md · 模組與修改入口` connect `行動裝置與服務整合測試` to `用戶端即時監控與多語介面`, `服務安裝與模型檢查`, `模型情境問題與自訂條件`, `平台操作驗收步驟`, `登入、相機與服務端點`, `分析類別、模型與即時設定`, `行動裝置與服務整合測試`, `影片回放與事件時間軸`, `來源註冊與解除分享`, `行動裝置與服務整合測試`, `Web 設計原則、間距與互動驗收`, `VLM 單題提示詞與具名卡片`, `HTTP 操作與事件契約`, `SigLIP 2 本機情境評分`, `模型準備與視覺服務驗證`, `情境分數圖與即時推論序號`, `模型準備與視覺服務驗證`, `模型準備與視覺服務驗證`, `私人 HTTPS 與 Tailscale 路由檢查`, `SmolVLM CUDA 裝置與原生精度`, `HLS 備用埠與同源代理`, `共享狀態與主機回歸`, `Docker 啟動權限與 Snap 相容性`, `Web 設計原則、間距與互動驗收`, `帳號及媒體契約測試`, `HTTP 操作與事件契約`, `Docker 相機裝置掛載`, `Laya 與 Qwen 分類服務`, `HLS 備用埠與同源代理`, `本機 MediaMTX 設定`, `共享狀態與主機回歸`, `HLS 備用埠與同源代理`, `平台操作與瀏覽器驗收`, `私人 HTTPS 與 Tailscale 路由檢查`, `HTTP 操作與事件契約`, `影片回放與事件時間軸`, `服務安裝與模型檢查`, `Web 設計原則、間距與互動驗收`, `Jev 雲端同意與多相機授權`, `CV 異動與回放驗收`, `私人 HTTPS 與 Tailscale 路由檢查`, `影片回放與事件時間軸`, `模型準備與視覺服務驗證`, `用戶端即時監控與多語介面`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `index.html · Server 主機監控控制台` (e.g. with `深色玻璃僅用於導覽、控制和影像標籤` and `host-link｜Back to monitor → /#monitor`) actually correct?**
  _`index.html · Server 主機監控控制台` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `HF_HOME`, `VLLM_ATTENTION_BACKEND`, `VLLM_NO_USAGE_STATS` to the rest of the system?**
  _92 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `用戶端即時監控與多語介面` be split into smaller, more focused modules?**
  _Cohesion score 0.053728661275831084 - nodes in this community are weakly interconnected._
- **Why does `index.html · Server 主機監控控制台` connect `Web 設計原則、間距與互動驗收` to `用戶端即時監控與多語介面`, `模型情境問題與自訂條件`, `Web 設計原則、間距與互動驗收`, `分析類別、模型與即時設定`, `JEV 分數門檻與五次推論靈敏度`, `事件時間軸、縮放與回放`, `事件預覽與封存等待`, `行動裝置與服務整合測試`, `Web 設計原則、間距與互動驗收`, `VLM 單題提示詞與具名卡片`, `情境分數圖與即時推論序號`, `行動裝置與服務整合測試`, `私人 HTTPS 與 Tailscale 路由檢查`, `事件時間軸、縮放與回放`, `模型情境問題與自訂條件`, `來源註冊與解除分享`, `Web 設計原則、間距與互動驗收`, `VLM 單題條件與回覆判斷`, `分頁 CV 取樣與熱圖`, `事件預覽與封存等待`, `本機 Ollama 視覺模型安裝`, `JEV 背景安裝與狀態回報`, `Web 設計原則、間距與互動驗收`, `提示詞本機口述與語音測試`, `聚焦相機的連續變化熱圖`, `Web 設計原則、間距與互動驗收`, `CV 畫面變化與敏感度`, `分頁焦點與最新推論結果`, `個人錄影與容量管理`, `Web 設計原則、間距與互動驗收`, `分析類別、模型與即時設定`, `Web 設計原則、間距與互動驗收`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **Should `舊版 MediaMTX 路徑預設` be split into smaller, more focused modules?**
  _Cohesion score 0.028169014084507043 - nodes in this community are weakly interconnected._
- **Why does `ANALYSIS.md · 影像分析與事件` connect `模型情境問題與自訂條件` to `用戶端即時監控與多語介面`, `分析類別、模型與即時設定`, `JEV 分數門檻與五次推論靈敏度`, `行動裝置與服務整合測試`, `來源註冊與解除分享`, `Laya 與 Qwen 分類服務`, `事件預覽與封存等待`, `Laya Vision 權重和影像批次`, `逐路推論、情境命中與警報視窗`, `行動裝置與服務整合測試`, `Web 設計原則、間距與互動驗收`, `桌機 GPU 監測與主機分類器設定`, `VLM 單題提示詞與具名卡片`, `SigLIP 2 本機情境評分`, `模型準備與視覺服務驗證`, `情境分數圖與即時推論序號`, `模型準備與視覺服務驗證`, `行動裝置與服務整合測試`, `模型準備與視覺服務驗證`, `事件時間軸、縮放與回放`, `SmolVLM CUDA 裝置與原生精度`, `模型情境問題與自訂條件`, `共享狀態與主機回歸`, `來源註冊與解除分享`, `服務安裝與模型檢查`, `Laya 與 Qwen 分類服務`, `VLM 單題條件與回覆判斷`, `SmolVLM 雙路推論及特徵傳遞`, `串流分段與循環錄影`, `Laya Vision 權重和影像批次`, `Laya 運算裝置與效率測試`, `同步多來源回歸測試`, `分頁焦點與最新推論結果`, `每路分析模式、主機路由與相機設定`, `Jev 雲端同意與多相機授權`, `CV 異動與回放驗收`, `分析類別、模型與即時設定`, `Laya 與 Qwen 分類服務`, `Laya 與 Qwen 分類服務`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._