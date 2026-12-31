# HTTP 與事件契約

新用戶端從 [OpenAPI 3.1](openapi-v1.json) 與 [iOS 串接順序](IOS_CLIENT.md) 開始。機器可讀契約涵蓋登入、相機、WebRTC 訊號和全部 /api/ 路由，包括設定、操作、事件與錄影。路徑均相對於同一個已驗證的站台。

## Agent 與自動化

[Agent 串接指南](AGENT_API.md) 提供限時金鑰、MCP 設定與操作範例。匿名 GET /api/openapi.json 提供本服務的契約，含 x-agent-scope 的操作支援 Bearer，每筆寫入依該操作的 JSON Schema 檢查。瀏覽器保留登入和 CSRF 流程。原有雲端同意及通知目的地等瀏覽器專用欄位不開放給 Agent。

| 路徑 | 用途 |
| --- | --- |
| GET、POST /api/agent/keys 及 POST /api/agent/keys/revoke | 僅限管理員 session 管理自己的金鑰。建立回 201，明文只出現一次。 |
| GET /api/agent/capabilities、/api/agent/metadata | 取得可用工具和彙整狀態。每台相機查 analysis.source_results 和 recordings，不依賴分頁焦點。 |
| POST /api/agent/motion | 為已錄影的 CV 來源啟停無人值守異動偵測。全站監控暫停時一併暫停。 |
| GET /api/agent/logs | 以 kind、source_id、limit 篩選，instance 與 after 接續查詢，reset 表示資料不連續。 |
| GET /api/agent/events、/api/agent/recordings、/api/agent/recordings/{clip_id} | 僅查詢本人。用 source_id、start、end、limit、cursor 分頁。檢查影片的事件、大小與可用狀態。下載用 /api/archive/clip/{clip_id}?download=1。 |

## 登入及權限

[accounts.py](../src/services/accounts.py) 管理 session、角色、所有權及 CSRF。未登入的頁面轉往登入頁。未登入讀取受保護 API 回 401。寫入缺 CSRF、角色不符或來源不屬該帳號可回 403。JSON 寫入需傳物件。請求上限 1 MiB。

| 路徑 | 方法及用途 |
| --- | --- |
| `/healthz` | GET 匿名僅回 `ready` 布林與 200 或 503。另查媒體及相機 readiness。 |
| `/auth/status` | GET 取得 `user`、`csrf`、`setup_required`、`google_enabled`。保留 Cookie 並以 `X-CSRF-Token` 提交寫入。 |
| `/auth/setup` | POST 首次管理員 `code,email,name,password`。完成後無法再次使用。 |
| `/auth/login`、`/auth/logout` | POST 本機帳密或登出。登入重建 session，重新取得 CSRF。失敗達限制時回 429。 |
| `/auth/google`、`/auth/google/callback` | GET 選用的瀏覽器 OpenID Connect 流程。 |

## 監控事件時間軸

### 每路分析模式與結果

`GET /api/status` 和狀態推送提供 `camera_modes`、`camera_revision`、`source_results`。管理員以 CSRF 和 `POST /api/settings/camera-mode` 送出 `source_id`、原 `camera_revision` 及 `category`（cv、vlm、jev、off）。jev 快選只使用本機模式。過期或未知來源回 409，缺模型回 503。詳細設定以來源查詢 `GET /api/settings/decisions?source_id=…`，儲存時帶來源、版本及分析世代。舊版來源切換 API 仍只供明確的主機選擇。

每路結果含取樣時間、完成時間 `completed_at`、`mode`、`latency_ms`、`fps` 及該類型的 `decision`、`verdict` 或 `description`。只有成功結果才進入 FPS 計算。雙路合批時 `decision.camera_count` 為 2。[分頁檢視](../static/js/camera-view.js)用選中的來源讀取結果，聚焦不需要 POST。

### 個人 CV 異動區間

[CV 監控](design.md#cv-畫面變化)只傳時間與設定資料。管理員開啟個人錄影後，`GET /api/archive/recording` 提供 `motion_session` 和主機 Unix 秒 `server_time`。修改該路錄影模式或停錄會使該路舊識別碼失效，服務重啟會使所有舊識別碼失效。

- `POST /api/archive/motion` 需管理員登入及 CSRF。JSON 包含 `id`（cv- 加 32 位小寫十六進位）、`source_id`、`session`、Unix 秒 `start`、`end` 及整數 `level`（0 至 4，極低至極高）。確認時建立，持續中約每兩秒和結束時延長，相同 ID 的較晚回應不能縮短區間。成功回 204，格式或時間無效回 400，錄影版本或來源不符回 409。僅在同帳號同來源已啟用個人錄影時寫入。瀏覽器離線或遭強制關閉可能只保存部分區間。
- [寫入驗證](../src/services/archive.py)以主機收到請求的時間為準。`end` 介於現在前 30 秒與後 5 秒，`start` 不得晚於 `end`，單段最多 24 小時。新 ID 的起點不可早於現在前 30 秒。既有 ID 的帳號、來源、起點及敏感度必須與首筆相同，否則回 409。舊請求重送時保留較晚的終點。
- `GET /api/monitor/timeline?mode=cv` 沿用下列相機與時間參數，讀取本帳號最近七天內與視窗相交的最多 4096 段異動，包含 `id,start,end,level,category=motion,runs=1`。一般 AI 查詢不包含這些資料。`/api/archive/playback` 的異動摘要以 `ts` 和 `end` 表達區間，跨日可查。以 `GET /api/archive/event/<event_id>` 取得當時的 `level` 與回放範圍。刪除事件時同步清理區間。

### AI 事件與錄影片段

「所有相機」為每路查詢 `mode=all`，合併該路 AI 事件與當前帳號的 CV 異動。錄影標記與播放範圍僅使用相同來源的已封存影片。

管理員登入後，以 `GET /api/monitor/timeline` 查詢 `source_id`、Unix 秒 `start`、`end`，上限七天。`bins` 為 1 到 360，預設 180，依相同事件列和起始時間分組。相鄰區間間隔小於一格時也合併顯示，保留逐筆詳情。回傳的 `intervals` 含第一筆 ID、起訖時間、類別、區間數及命中次數。主機事件的布林值 `video` 表示群組內至少有一個事件與查詢視窗內的個人錄影片段相交。CV 與分頁內的 VLM 回答由瀏覽器依 `footage` 判斷。`footage` 列出此帳號與來源可回放的連續區間（start、end），不回傳片段 ID。從 `GET /api/monitor/timeline/cameras` 取得仍有紀錄的來源 ID。點選後以 `GET /api/monitor/timeline/<id>` 取得單筆分數、模型、延遲、下一筆 ID 與該帳號可用的回放時間。連結 `/archive?source_id=...&at=...` 依瀏覽器當地日期定位，錄影授權與媒體仍沿用帳號隔離。

時間軸優先使用個人事件快照。缺少快照時，管理員可透過 `GET /api/monitor/timeline/<id>/thumbnail` 從本帳號同相機在事件內的已封存影片擷取 JPEG。無對應片段回 404，忙碌或逾時回 503。回應禁止快取。

`GET /api/archive/capacity` 回傳個人循環錄影的 `limit_bytes`、`used_bytes`、`min_bytes`、`max_bytes`。POST 帶整數 `limit_bytes` 和原本的 `expected_bytes`。範圍不符回 400，舊設定已變更回 409。若將移除影片，回 409、主機時間 `server_time` 與 `confirmation`。後者含段數 `count`、最後一筆 ID `through`、Unix 秒 `start` 與 `end`、釋放量 `bytes`、新上限 `limit_bytes` 和清單摘要 `selection`。確認後以 `confirm` 帶回完整物件。清單改變時重算，若仍需刪除則回 409，保留原上限與檔案。

條件監控模式 `direct` 在每次完成分析後回報 `source_results[source_id].verdict`，可能值為 `yes`、`no` 或 `unknown`。只有 `yes` 會把 `custom` 加入影像觸發清單。畫面解說沒有二元判定。`describe` 的 `source_results[source_id].description` 提供每台相機的完整解說（最多 4000 字），`triggers` 為空。手機 `GET /api/v1/cameras` 的 `analysis.descriptions` 依來源 ID 提供字幕。主機串流片段帶有 `analysis_epoch`，切換設定後應忽略舊回覆。此模式的事件門檻、通知及啟用聲音偵測請求回 409。錯誤與尚未取得結果的來源可省略該欄位。

管理員 POST `/api/settings/profile` 或 `/api/settings/decisions` 可帶 `score_threshold` 與 `smoothing`。門檻為 0 至 100 整數，預設 50。傳入字串、布林、小數或越界值回 400。省略時沿用既有門檻，切換情境卡或 VLM 也會保留。只有未棄答且模型判為 present、分數達標的結果可命中。固定最近 5 次推論。`one`、`quick`、`standard`、`steady`、`five` 分別代表命中 1 至 5 次，預設 `standard`。省略保留原視窗。舊檔案的 `trigger_rules` 讀入時忽略，舊頁面送出此欄位回 400，請重新整理。

主機狀態和行動端 analysis 包含 `decision_window`，依序為推論視窗大小與命中要求。`decision_result.results` 是最新分數，`decision_result.triggers[id]` 回傳 `window`、`required`、`hits`、`active` 與由舊到新的 `history`。歷史中 `below` 代表選擇 present 但低於門檻。原始分數與狀態不改寫。`decision_settings.score_threshold` 為生效百分比。每路 `source_results[id].decision` 及主機指定來源的 `decision_result` 帶有 `sequence` 和 `same_scores`，分別是這次偵測視窗開始以來的新推論筆數和全部情境連續同分的筆數。從 1 開始，重新建立追蹤器後重算。每個來源的 `source_results[id].triggers` 僅列出當前觸發的情境。

[區間儲存](../src/services/timeline.py) 保存確認過的事件統計。使用相同命中證據的推論視窗會延續同一區間。切換設定世代或來源會中斷區間。每五分鐘清理七天以前的資料，不儲存提示詞、解說或影像。

## 相機 MVP

[mobile.py](../src/services/mobile.py) 提供發現與快照。[server.py](../src/server.py) 共用來源變更邏輯。舊 `/api/sources/*` 仍供相容，原生用戶端只需使用 v1 相對路徑。

| 路徑 | 請求 | 行為 |
| --- | --- | --- |
| `/api/v1/session` | GET | `api_version=1`、角色、`can_select_ai`、快照位置、發布／心跳／停止、切換 AI、播放與錄影入口。 |
| `/api/v1/cameras` | GET | 來源、播放路徑、`selected_source_id`、模型及分析快照，含世代。媒體服務讀取失敗時 `media_ready=false` 且各路 `ready/viewers=null`。 |
| `/api/v1/sources/register` | POST `source_id`，可選 `label`、布林 `media_connected` | 註冊或更新自有來源，回傳 `source_id`、`whip`。連線成功可補一次 `media_connected=true`。 |
| `/api/v1/sources/heartbeat` | POST `source_id` | 每 5 秒續約，未知來源回 404。心跳不保證影像可讀。 |
| `/api/v1/sources/select` | POST `source_id` | 僅管理員能改變 AI。成功回 `selected_source_id`。來源不存在回 404、尚未發布回 409、媒體無法確認回 503。 |
| `/api/v1/sources/disconnect` | POST `source_id` | 移除自有來源，若 AI 使用該來源則切回 USB，回傳移除項與目前選擇。 |

自訂來源 ID 長度 1 到 100，可用小寫英數、底線與內部連字號。`camera`、`agx-local` 保留。名稱最長 80 個字。管理員可管理共用來源。一般成員僅可傳輸和移除自己的來源、管理個人錄影。觀看畫面不需變更全域 AI。

## 媒體與分享

- `GET /api/share` 回傳 `ready,url,message`。`GET /api/share/qr.svg` 回私人加入 QR 或 409。見 [私人網路](CLIENT_NETWORK.md)。
- [同源代理](../src/services/stream_gateway.py) 允許 `/proxy/webrtc/{path}/whep` 及 `.../whip`。POST 內容型別 `application/sdp`，接受 201、SDP answer 和同源 Location。依協商使用 PATCH 和 DELETE；支援傳遞 ETag、If-Match 與 Link。已關閉的合法工作階段再次清理可回 204。嵌入式瀏覽器播放器也可由同源 Origin 驗證。
- `GET /proxy/hls/{path}/index.m3u8` 及相對分段保留查詢參數與 Range。以上皆需有效 session。MediaMTX 連線異常回 502。

## 主機管理與相容介面

`/api/metrics` 與 `metrics_update` 的 `gpu` 可能為 null。有效的 `utilization_percent` 為 0 到 100，0 是閒置。`source` 為 `jetson_sysfs`、`tegrastats` 或 `nvml`。Jetson 的 `shared_memory=true` 表示共用系統 RAM，省略獨立顯存欄位。Laya 的 `decision_result.device` 與 `dtype` 只取自已完成推論的工作程序。舊服務可能不提供這兩個欄位。

| 路徑 | 契約 |
| --- | --- |
| `/`、`/join`、`/archive` | 管理工作台、手機用戶端、錄影。member 開啟根頁會前往 `/join`。 |
| `/api/service`、`/api/network`、`/api/sources` | GET 舊版服務、媒體和來源資料。v1 用戶端使用上方快照。 |
| `/api/status`、`/api/metrics` | GET 狀態與系統資源。成員及廣播不包含通知目的地和自訂通知內容。 |
| `/api/mode` | POST 舊版工作台模式。進入 camera 不自動註冊，明確指定 `register_source` 才會登記。 |
| `/api/settings/profile` | 管理員 POST `category`、`mode`、`scenarios`、`epoch`。可選填 `custom_scenarios` 陣列，省略沿用舊設定，空陣列移除全部。每項包含 `id`（`user_` 加 12 位小寫十六進位）、`name`（1–24 字）與 `prompt`（1–240 字）。最多 12 項，名稱不可重複。啟用項目的 ID 需在 `scenarios`。VLM 及兩階段模式需 `engine: {backend, model}`，自訂提示需 `prompt`，解說可帶 `question`。權限、欄位、版本和服務檢查通過才寫入。監控中改用 Jev 須先確認 `pause: true`，不會授予傳圖權限。成功回傳 `settings` 和 `status`。格式錯誤 400，忙碌或過期 409，模型或儲存不可用 503。 |
| [`/api/settings/decision-install`](../src/services/decision_install.py) | 限管理員。GET 讀取本機任務。POST 須有 CSRF，JSON 僅接受 `model` 欄位，限 `smolvlm`、`laya`、`qwen`、`siglip2`、`ollama_laya`。已排入回 202，同時有任務回 409 與 `busy`。無效輸入回 400，主機服務無法連線回 503。狀態 `state` 為 idle、running、failed 或 ready，可帶 model、phase、completed、total、bytes。最後三項代表已完成檔數、總檔數及當前檔案已下載的位元組。 |
| `/api/settings/decisions` | 管理員 GET 完整設定、`smoothing_presets`、`smoothing_default`、`image_questions`（以 `smolvlm` 和 `laya` 為鍵，值為內建情境 ID 到問題原文的對照，唯讀）、各判斷模型就緒狀態、`engine`、`epoch`、`prompt`、`auto` 和服務狀態。非管理員 GET、即時狀態與行動端只提供自訂情境的 ID 和名稱。此路徑的 POST 沿用情境定義，監控頁快速編輯附 `epoch`，過期或模式不符回 409。保留原有 POST `mode` 和 `scenarios`，須為非空且無重複的支援情境。選填 `question` 最長 1000 字，省略保留上次問題，空字串重設。參見 [ANALYSIS](ANALYSIS.md)。 |
| `/api/settings/ollama/install` | 登入後 GET 進度，管理員帶 CSRF 以 POST 傳 `model`（如 `molmo3:4b`）啟動[本機下載](../src/services/ollama_models.py)。僅接受預設倉庫的模型識別碼，省略標籤採 `latest`。受理 202，忙碌 409，無效名稱或非本機端點 400。狀態 `idle`、`pulling`、`installed`、`not_found`、`no_space`、`update_required` 或 `failed`。下載時可選的 `percent` 為目前分層進度。完成後由引擎清單核對本機視覺能力。 |
| `/api/settings/engine`、`/api/models/vision` | GET 可用引擎和視覺模型。前者 POST `backend,model`，忙碌 409、失敗 503。 |
| `/api/analysis/trigger` | POST 觸發非同步單次推論，已忙回 409。200 表示已接受，需再讀結果。 |
| `/api/analysis/auto` | POST `{"enabled":true}` 或 false。Jev 開啟及單次請求另帶 `cloud_source_id,cloud_epoch`。 |
| `/api/analysis/config` | POST `continuous_analysis`、`interval`、`threshold` 或 `show_inference_overlay`。`interval` 是一輪完成後的等待秒數，關閉連續分析時最短 0.1 秒。`show_inference_overlay` 接受布林值，預設開啟且保存。只有 VLM 連續 YES 的簡訊或 Webhook 通知使用 `threshold`。JEV 分數門檻請用 `/api/settings/profile` 的 `score_threshold`。 |
| `/api/prompt/current`、`/api/prompt/history`、`/api/prompt/update` | GET 目前提示及歷史。歷史回傳 `history` 字串清單，管理員另取得具名卡片 `cards`。更新端點 POST `text`，去除首尾空白後 1–1000 字。監控頁另帶 `epoch`，若模式已離開 direct 或世代不符回 409。 |
| `/api/prompt/cards` | 管理員帶 CSRF 以 POST 傳入 `action`（`add`、`edit` 或 `remove`）。新增和修改需提供 `name`（1–24 字）與 `text`（1–1000 字），修改和移除另需舊卡片 `previous`（原 name 與 text）。成功回傳更新後的 `cards`，欄位錯誤、重名或重複問題回 400，舊卡已變動回 409。只更新卡片，套用條件另走原有編輯流程。 |
| `/api/devices/video`、`/api/devices/audio`、`/api/devices/switch` | 影像清單回傳 `devices`、選中的 `current`（可為 null）和節點對來源 ID 的 `sources`。POST `video_device` 選擇現有擷取管線，離線回 409，不會中斷其他串流。可單獨送 `audio_device`。手機註冊和發布不可使用保留的 `host-usb-` 前綴。 |
| `/api/sound/toggle`、`/api/sound/config` | POST 主機聲音偵測與設定。沒有錄音裝置時不可啟用。 |
| `/api/config/notifications`、`/api/config/twilio` | POST 通知開關和目的地。實際傳送需另行設定。 |

## 個人錄影

所有操作在 [archive.py](../src/services/archive.py) 以當前帳號查詢。`GET /api/archive` 回傳狀態、可用日期、用量及匯出任務。`POST /api/archive/config` 接受 `source_id,enabled` 以及選填的 `mode`，可為 `loop` 或 `timelapse`。省略沿用原值，舊設定及舊用戶端預設縮時。來源已離線仍能停止先前的錄影。`GET /api/archive/recording` 按來源回傳 `recordings`，含各自的 `config`、`motion_session`、錄影相機名稱、錯誤與 `writing`。新版設定使用 `independent=true` 並必須帶該路的 `expected`，可同時開啟多路。舊版單路請求無法覆寫多路設定。最後一欄表示分段程序正在執行，可播放範圍仍以已封存影片為準。變更時可附 `expected`（原設定的 source_id、mode、enabled，原無設定傳 null）。其他分頁已變更時回 409 並保留較新的設定。

監控區間明細與個人錄影事件明細都含 [review](../src/services/timeline.py)。`trigger` 是事件起始秒，`start` 和 `end` 為前後各擴 10 秒的目標區間，`clips` 為同帳號同來源、與事件相交的連續片段清單，`frame` 為事件內可用的快照或 null。`recording` 表示該相機已設定循環錄影。`pending` 表示片段仍可能在封存中。客戶端可先讀取靜音預覽，使用者選擇播放後才會播放。等待時每秒重查明細，固定選取時的終點，最多追蹤約 27 秒。跨午夜不切斷，超過 0.35 秒的錄影缺口不跨越。

`GET /api/archive/playback` 要求 `source_id,start,end`，時間為 Unix 秒，範圍為正且不超過 90,000 秒。回傳 `clips`（id、start、end）、`frames`、`total_frames` 和當日 `events` 摘要。同一資料庫快照中的 `loop_recording` 是布林值，表示此帳號已對所查相機開啟循環錄影。回應的 `server_time` 是主機 Unix 秒。兩欄讓[分頁回放](../static/js/intervals.js)能判斷最近的事件是否仍可能封存，已可播放的影片以 `clips` 為準。依相機與登入帳號限制。影片含跨日片段，時間區間左閉右開。

- `GET /api/archive/clip/{clip_id}` 讀取該帳號的 MP4 或 WebM，支援 Range 與 206 回應。缺檔及其他帳號皆為 404。
- `GET /api/archive/event/{event_id}` 僅於選取後呼叫，回傳來源、時間、分類、可用的 `clip_id`、`frame_id` 和 `details`。歷史分析未保留時 details 為 null。刪除事件時連帶清理詳細資訊。
- `GET /api/archive/frame/{frame_id}` 讀 JPEG。`POST /api/archive/export` 以 `day` 選 UTC 日期，受理回 202，完成後 GET `/api/archive/download` 和 `/api/archive/metadata`。

## 即時事件

Socket.IO 連線時驗證帳號，發送 `connected`。`request_status` 可要求 `status_update`，另有 `sources_update`、`inference_stream` 與約每 2 秒的 `metrics_update`。連線撤銷由週期檢查移除。v1 手機可以僅輪詢，毋須依賴 Socket.IO。契約檢查見 [Gherkin steps](../tests/behavior/test_platform.py)。
