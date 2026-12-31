# 行為驗收與測試對照

[需求](PRD.md) · [可執行 Gherkin](../tests/behavior/platform.feature) · [步驟與 OpenAPI 驗證](../tests/behavior/test_platform.py) · [瀏覽器流程](../scripts/validate-platform.cjs) · [實測結果](ACCEPTANCE.md)

## 行為矩陣

每列先列可重現的起點和動作，再列需要觀察的結果。HTTP 和瀏覽器層使用不同證據，避免把模擬服務的成功視為實際串流成功。

| ID | Given 起點 | When 動作 | Then 可觀察結果 | 可執行證據 |
| --- | --- | --- | --- | --- |
| B01 | 新主機、尚未建立帳號 | 讀健康狀態、相機及首次設定 | 匿名只知就緒狀態，受保護媒體不可讀，成功建立管理員後設定碼失效 | [部署](../tests/behavior/test_operations.py) · [登入](../tests/unit/test_accounts_archive.py) |
| B02 | 未登入或既有工作階段 | 本機登入、刷新 CSRF、登出、再讀相機 | 登入能取得版本和相機，舊 session 無效，錯誤權限被拒 | [Gherkin](../tests/behavior/platform.feature) · [整合](../tests/integration/test_ui_states.py) |
| B03 | 已登入的 member | 註冊、續約、發布、停止，嘗試切 AI | 可維護自有來源，不能更改主機設定或接管他人分享 | [角色與來源](../tests/behavior/test_platform.py) · [所有權](../tests/unit/test_accounts_archive.py) |
| B04 | 有或無可驗證的私人 HTTPS | 請求 QR 並以三種比例解碼 | 可用時只包含 `/join`，訪客仍要登入。不可用時回 409。Funnel 或錯誤路由不可冒充私人入口 | [QR steps](../tests/behavior/test_platform.py) · [路由](../tests/behavior/test_private_media.py) |
| B05 | 手機有心跳但沒有媒體 | 選 AI 或中斷控制 API | 未就緒回 409，未知回 503，原選擇保留，舊心跳不造成重播 | [媒體狀態](../tests/behavior/test_private_media.py) · [Gherkin](../tests/behavior/platform.feature) |
| B06 | 發布 ID、名稱、欄位型別不合法 | 送出註冊 | 回 400，原清單和所有權不受影響 | [無效註冊範例](../tests/behavior/platform.feature) |
| B07 | 切換本機或 Jev 模式 | 由主機和手機分別發現服務 | 一致顯示使用中模型，手機快照沒有通知目的地和主機 RTSP URL | [Provider scenarios](../tests/behavior/test_platform.py) · [隱私](../tests/behavior/test_camera_pipeline.py) |
| B08 | Jev 預設停用、同意錯誤或已撤回 | 單次、連續分析或切回 USB | 不傳出影格，舊來源及世代不能沿用同意；合格模擬請求有單一 JPEG 和指定 choice 問題 | [授權](../tests/behavior/test_platform.py) · [傳輸](../tests/behavior/test_visual_decisions.py) · [撤回](../tests/behavior/test_camera_pipeline.py) |
| B09 | USB 影像可用，CPU 同時編碼與推論 | 連續分析、暫停及切換 | 只分析不同的新鮮影格，持續播放，暫停後不顯示過期判斷 | [排程](../tests/unit/test_continuous_analysis.py) · [影格](../tests/behavior/test_camera_pipeline.py) · 瀏覽器第 5 至 7 步 |
| B10 | 分析中或外接引擎不可用 | 更改模式或模型 | 忙碌和缺少服務可區別，失敗不覆寫原設定，UI 還原 | [API](../tests/unit/test_workspace_settings.py) · [自存](../tests/ui/settings-autosave.cjs) |
| B11 | 網路離線、權限拒絕或權限晚到 | 重連、重試或取消 | 顯示復原指引，停止即關閉鏡頭，晚到的授權不會重新啟動 | [發布生命週期](../tests/ui/publisher.cjs) · 瀏覽器第 15 至 18 步 |
| B12 | 兩個獨立瀏覽器工作階段 | 分享、放大、切換播放方式並選 AI | WHEP 實際解碼、HLS 可播放、WHIP 畫面到達主機。觀看切頁仍可停止分享 | [瀏覽器](../scripts/validate-platform.cjs) · [訊號](../tests/unit/test_client_network.py) |
| B13 | AI 正在使用遠端來源 | 明確停止、突然失聯或分享中登出 | 選擇回到主機，停止 Jev，介面移除或標離線。主動登出不必等待心跳逾時 | [失聯](../tests/behavior/platform.feature) · 瀏覽器第 24 至 27 步 |
| B14 | 已開啟個人取樣 | 保存場景變化、事件、回放、切換日期與匯出 | 其他帳號不可讀，回到今天能續看且不能選到未來，MP4 可解碼，時間戳記 JSON 對應同一來源，離線後仍可停止 | [錄影](../tests/unit/test_accounts_archive.py) · [整合](../tests/integration/test_ui_states.py) · 瀏覽器第 22 至 25 步 |
| B15 | 檔案含硬連結、磁碟受限或來源已切換 | 計算用量、寫入和清理 | 不重複計算硬連結，不追蹤符號連結，不混入錯誤帳號和來源 | [容量](../tests/behavior/test_camera_pipeline.py) · [儲存](../tests/unit/test_accounts_archive.py) |
| B16 | 無麥克風或收合進階面板 | 鍵盤切換、改語言、改視窗大小 | 不顯示可啟用的假裝置，隱藏面板不收焦點。監控有可辨識群組名稱，連續分析開關有單一標籤，鍵盤和點選均可用 | [版面](../tests/unit/test_mobile_webui.py) · [操作驗證](../scripts/validate-platform.cjs) |
| B17 | 媒體仍在啟動、已退出或埠衝突 | 啟動與重試 | 等候控制 API，退避重啟自有程序，忙碌埠保持未變。剛關閉的 TCP 連線不阻擋重跑 | [程序](../tests/behavior/test_media_runtime.py) · [啟動](../tests/behavior/test_operations.py) |
| B18 | 完整驗收曾失敗、畫面丟幀或出現輕微無障礙違規 | 執行下一輪並彙整報告 | 只計入未丟棄幀，任何自動違規都擋下，失敗重置連勝，重複失敗或耗盡次數須停止 | [判定規則](../scripts/acceptance-policy.cjs) · [失敗與恢復測試](../tests/ui/acceptance.cjs) |
| B19 | 已選本機影像模式 | 編輯 VLM 單題提示詞、儲存提示、重新整理，再改用畫面解說 | 可讀回歷史，問題獨立保留，回答顯示且不觸發告警 | [瀏覽器](../tests/integration/vision-browser.cjs) · [分析](../tests/behavior/test_local_inference.py) |
| B20 | 有本機分類器及 Ollama | 切換 Laya、視覺模型加 Qwen 或選取新增模型 | 可見服務狀態，通訊失敗不產生安全判斷，僅管理員可安裝本機模型 | [本機推論](../tests/behavior/test_local_inference.py) |
| B21 | 合成 720p 相機及獨立 MediaMTX | 比較兩條管線並重啟 tee 的媒體服務 | 播放持續解碼，RGB 取樣有界且唯讀，重啟後可再次收流 | [串流測試](../tests/integration/camera_stream.py) |
| B22 | 啟用循環錄影 | 取得兩段完整影片再停錄，切相機、拖曳和倍速播放 | 最後短片也能解碼，播放器跨段繼續，無法讀別人的片段。縮時可獨立選用 | [實際串流](../tests/integration/loop_stream.py) · [權限與輪替](../tests/behavior/test_dvr.py) |
| B23 | 當日有多個 AI 事件 | 以鍵盤、事件列或標記選一筆，再換選及收合 | 選取前不取細節，不提前載入事件截圖。選取後定位、僅一筆展開，可回看事發前及下載原片段。切日不殘留 | [回放流程](../tests/integration/replay-browser.cjs) · [事件證據](../tests/behavior/test_dvr.py) |
| B24 | Jetson 容器可讀核心 GPU 計數器 | 讀取系統用量、分析 Laya，再模擬 0 和缺少資料 | 顯示實際整機百分比，閒置 0% 與無法量測分開。只有完成的推論能標出 CPU 或 CUDA，舊服務不猜測 | [資源讀值](../tests/unit/test_system_monitor.py) · [裝置](../tests/behavior/test_local_inference.py) · [瀏覽器](../tests/integration/vision-browser.cjs) |
| B25 | 多個即時來源 | 啟動監控，模擬來源切換和授權失效 | 先取最新影格，僅已授權的來源並行送出。焦點結果不被其他鏡頭覆寫 | [同步與撤權](../tests/unit/test_monitor_round.py) |
| B26 | 管理員查看觸發歷史 | 切五種尺度、拖曳、點選分組再回放 | 現在位於時間刻度的 75%。點選後才載入縮圖，可切換群組內的事件，可靜音取預覽，確認播放後才開始回放自己的影片 | [時間軸](../tests/integration/vision-browser.cjs) · [權限](../tests/unit/test_accounts_archive.py) |
| B27 | 主機指定 CUDA 批次模式 | 一次性恢復後連續測五項 | 顯示實際權重裝置、耗時和顯存峰值，過期指令和雲端模式不得啟動 | [啟動](../tests/unit/test_monitor_round.py) · [對照](../scripts/benchmark_laya.py) |
| B28 | 監控和循環錄影共用同一來源 | 點選彩色事件、標記或事件列，取消或確認 | 取消不播放。確認後從事件前 10 秒播到結束後 10 秒。等待封存並接續，缺口不跳到無關影片 | [後端](../tests/behavior/test_dvr.py) · [播放](../tests/integration/replay-browser.cjs) |
| B29 | 已在錄影或分析 | 改相機、切換錄影模式、執行單次分析或遇到錯誤 | 確認後才取代目前的錄影。其他分頁異動回 409。無法切換時還原選項並解釋。暫停分析不影響錄影 | [工作台](../tests/integration/vision-browser.cjs) · [錄影](../tests/integration/replay-browser.cjs) |
| B30 | 管理員在模型設定頁 | 選 VLM 或 JEV，快速切換模型並連續修改文字 | 只呈現相關欄位，自動保存最後有效選擇。共用原直播。無效、過期、未授權和缺模型時保持原設定 | [設定](../tests/unit/test_workspace_settings.py) · [草稿](../tests/ui/settings-autosave.cjs) |
| B31 | 正在查看多情境分數 | 取消情境、等待新分數、再度更新 | 分布圖和時間軸左右對齊，切換後時間軸不位移 | [瀏覽器](../tests/integration/vision-browser.cjs) |
| B32 | 選擇 Laya 的不同輸入路徑 | 送出合成影像或觀察文字 | SmolVLM 直接讀圖，Ollama Laya 只讀文字，缺少證據保留 unknown | [影像](../tests/behavior/test_local_inference.py) · [文字](../tests/unit/test_decisions.py) |
| B33 | 使用者有單題提示或多情境設定 | 建立具名情境、取消、確認、重載、停用、改名與移除 | 明確確認後才新增卡片、分數欄和時間軸列。停用時移除分數柱，保留明細列。事件沿用當時名稱，舊版設定不得覆蓋修改 | [操作](../tests/integration/vision-browser.cjs) · [儲存](../tests/unit/test_workspace_settings.py) · [事件](../tests/unit/test_monitor_round.py) |
| B34 | 本機與手機共用六個情境 | 同一來源的煙霧依序為中、未中、中、未中、中 | 第五次才閃紅框並建立事件，時間軸回溯第一次命中。其他來源獨立計數，重複時間戳不累加 | [判定](../tests/unit/test_triggers.py) |
| B35 | 管理員設定 JEV 模型 | 從預設 5 次中 3 次改成 5 次中 2 次，切換情境 | 立即更新視窗和 X 軸，柱高顯示最新分數。視窗跟隨設定保留 | [主機](../tests/unit/test_workspace_settings.py) · [介面](../tests/integration/vision-browser.cjs) |
| B36 | 管理員要核對本機模型的提問 | 展開模型問題查看寵物，切換 SmolVLM 與 Vega，再修改自訂情境 | 顯示各模型實際使用的問題，自訂條件跟著編輯重繪。切換語言不改寫原文或傳送設定 | [介面](../tests/integration/vision-browser.cjs) · [問題選擇](../tests/unit/test_decisions.py) |
| B37 | VLM 持續監控合成紅圓 | 詢問紅圓、綠三角，再以中文問紅圓 | YES、NO、YES，兩個編輯入口同步，暫停清除邊框。解釋中提到 yes 不觸發 | [介面](../tests/integration/vision-browser.cjs) · [解析](../tests/unit/test_inference.py) |
| B38 | 兩台相機持續分析 | 單台確認事件，模擬過期、暫停和減少動態效果 | 各台獨立顯示，等待時無舊紅框，減少動態仍有文字和邊框 | [介面](../tests/integration/vision-browser.cjs) |
| B39 | VLM 畫面解說 | 逐路查看字幕，再切回條件監控 | 影像上方顯示各自解說，不因 YES 或音量觸發。停用通知與事件設定，保留錄影，切回後復原 | [多來源](../tests/unit/test_monitor_round.py) · [服務](../tests/unit/test_server_status.py) · [瀏覽器](../tests/integration/vision-browser.cjs) |
| B40 | 開啟 CV 並錄製本機相機 | 選高敏感度，移動鏡頭，等待穩定，人物進入、停住再離開 | 依序產生三段異動。回放頁顯示各段起訖，可播放對應影片。換來源、停錄、跨帳號和重送不能覆蓋其他事件 | [合成影格](../tests/ui/scene.cjs) · [瀏覽器](../tests/integration/scene-preview.cjs) · [錄影](../tests/behavior/test_dvr.py) |
| B41 | 其他專案正在監聽 8888 | 啟動 Docker 監控，再次執行 `up` | HLS 使用並沿用 18888，代理保留查詢參數和 Range，Funnel 檢查實際使用的埠。兩個 HLS 埠都忙碌時停止，其他必要埠衝突也會阻擋啟動 | [選埠](../tests/behavior/test_operations.py) · [媒體重啟](../tests/behavior/test_media_runtime.py) · [代理](../tests/unit/test_inference_backends.py) · [Funnel](../tests/unit/test_client_network.py) |
| B42 | Snap Docker 的 AppArmor 切換受阻 | 用舊映像與含 setpriv 的映像檢查啟動流程，再對照一般 Docker | Snap 舊映像須重建。受保護的入口允許 AppArmor 先套用，監控程序仍啟用 NoNewPrivs。一般 Docker 保留引擎層限制 | [引擎分支](../tests/behavior/test_operations.py) · [部署實測](ACCEPTANCE.md) |
| B43 | 循環錄影片段尚未封存 | 點異動區間，關閉或選擇存好後播放 | 立即顯示儲存狀態，關閉即停止重查。等待後可自動顯示縮圖或播放相交片段。停錄或逾時不會無限等候 | [回放](../tests/ui/intervals.cjs) · [帳號狀態](../tests/behavior/test_dvr.py) · [瀏覽器](../tests/integration/scene-preview.cjs) |
| B44 | 聚焦相機的移動人物剛停住 | 觀察熱圖及事件，再換鏡頭 | 熱圖只顯示最近一對取樣的差值，歷史比對可維持事件。換來源清空，桌面和手機均不覆蓋 WebRTC | [影格](../tests/ui/scene.cjs) · [版面](../tests/integration/scene-preview.cjs) |
| B45 | 新瀏覽器偏好繁中，沒有本站語言記錄 | 首次設定、切換語言、重整、跨頁開啟對話框及預覽啟動流程 | 初始英文，繁中選擇可保存。設定、儲存提示、對話框和輔助標籤同步翻譯，使用者內容不變。Docker 引導為英文 | [語系](../tests/integration/locale.cjs) · [啟動](../tests/behavior/test_model_setup.py) |
| B46 | 本機 JEV 模型尚未安裝 | 按安裝並啟動，切到 CV 與 VLM，重整後重試 | 一次只有一個工作。可見進度，完成時維持正在測試的模式，按使用才切換 | [主機](../tests/behavior/test_decision_install.py) · [介面](../tests/integration/controls.cjs) |
| B47 | 同一畫面以五級 CV 比較 | 測試亮度及異動面積邊界 | 新中等於舊極低，新極高等於舊中。較高等級可辨認較小區塊 | [合成影格](../tests/ui/scene.cjs) |
| B48 | 同一相機有已存及未錄影事件 | 滾輪縮放、按加減和快速時間按鈕 | 錨點穩定，僅有實際錄影的區間顯示亮邊，間隙與他人影片不計 | [介面](../tests/integration/controls.cjs) · [錄影](../tests/behavior/test_dvr.py) |
| B49 | 目前用量大於新上限 | 調低 MB，取消、重試、確認 | 預告時間、段數與容量。清單改變不沿用舊確認。只刪最舊片段，持續依新上限輪替 | [容量](../tests/behavior/test_dvr.py) · [提示](../tests/integration/controls.cjs) |
| B50 | 管理員尚未綁定手機 | 開啟用戶端，切換語言並回到監控 | 頁首有指定圖示與返回入口。保留登入狀態和語言 | [往返](../tests/integration/controls.cjs) |
| B51 | 一台 USB 和一台手機持續監控 | 點選影像或以鍵盤切換，改變手機模式 | 新手機預設 CV，聚焦不改主機世代。分數、FPS 與毫秒數按來源更新。切換某一路不會清除其他鏡頭的判斷視窗 | [監控](../tests/integration/cameras.cjs) · [排程](../tests/unit/test_monitor_round.py) |
| B52 | 同帳號錄製兩路 | 切到所有相機，停掉其中一路 | 每路各一列，回放只查該路，另一路寫入器、緩衝與異動授權保留 | [雙路錄影](../tests/behavior/test_dvr.py) · [時間軸](../tests/integration/cameras.cjs) |
| B53 | CUDA SmolVLM 收到兩張不同影像 | 逐張、合批、顛倒順序，各跑 1、4、5 項情境 | 異圖分數不同，分類相同且與單張各項分數差距至多 0.0005。缺少合批能力時退回逐張 | [CUDA 比對](../tests/integration/smolvlm_pair.py) · [特徵轉接](../tests/unit/test_decisions.py) |
| B54 | JEV 畫面持續取得 86% 的「出現」結果 | 在分析模式將門檻由 87% 調為 86%，保留 3/5 | 前者每次占一格且未命中，後者第三次命中就觸發。原始分數不變，虛線與圖例同步，重整後保留 | [判定](../tests/unit/test_triggers.py) · [設定](../tests/unit/test_workspace_settings.py) · [圖表](../tests/integration/scores.cjs) |
| B55 | 多路相機採固定間隔 | 在分析模式改為連續分析，展開手機觀看頁的 AI 分析 | 每個新結果更新序號。同分會標明連續筆數。重送狀態不重計，手機收合時停止推送連線 | [相機](../tests/unit/test_monitor_round.py) · [即時結果](../tests/integration/scores.cjs) |
| B56 | 已選 VLM 的 YES / NO | 點內建卡、儲存具名卡、重載後選近期卡並修改或移除具名卡 | 上方條件同步到監控與設定，移除後保留現用提示，解說問題與 JEV 情境不變 | [卡片](../tests/integration/prompts.cjs) · [儲存](../tests/unit/test_workspace_settings.py) |
| B57 | VLM 提示欄內已有文字 | 反白一段後按麥克風，再試取消、拒絕或結束卻沒有逐字稿 | 只在本機辨識成功時替換反白處，未選取則替換全文。失敗保留原文，稍後的結果不得覆蓋新輸入 | [口述](../static/js/dictation.js) · [瀏覽器](../tests/integration/prompts.cjs) |
| B58 | 設定 CV 或 JEV | 點選五段漸層或使用方向鍵 | 左端低敏，右端敏感，以圓點與底色標示選取處，無勾號及數字。JEV 從五次命中降至一次，CV 越往右能察覺越小的變化 | [JEV](../tests/integration/vision-browser.cjs) · [CV](../tests/integration/scene-preview.cjs) |
| B59 | 全新設定，VLM 條件監控 | 關閉分析字幕，調整頻率並重整，切換通知與模式 | 字幕預設開啟且保留關閉偏好。連續 YES 只在有開啟通知的條件監控中可見，不影響 JEV 或錄影判定 | [設定](../tests/unit/test_continuous_analysis.py) · [瀏覽器](../tests/integration/ollama.cjs) |
| B60 | 本機 Ollama | 在模型選單選新增模型，貼上名稱或執行範例，確認下載並重整 | 保留原模型，顯示進度，可重試。清單自動更新，排除純文字與雲端項目，明確選取後切換 | [安裝](../tests/behavior/test_local_inference.py) · [介面](../tests/integration/actions.cjs) · [本機服務](../tests/integration/ollama.cjs) |
| B61 | 管理員簽發限時 Agent 金鑰 | 用唯讀金鑰嘗試啟動、取片或發行金鑰，再撤銷 | 只列出允許的操作。Cookie 不會升級權限，撤銷後下一次請求回 401 | [權限](../tests/behavior/test_agent_api.py) · [授權](../src/services/agent_api.py) |
| B62 | 兩台相機在隔離主機上線 | 用 MCP 指定情境、啟動推論和錄影、查日誌、下載影片與縮時清單 | 各路有新推論結果，可按來源查事件，影片可解碼，匯出日期正確 | [MCP](../scripts/monitor_agent.py) · [整合](../tests/integration/agent_flow.py) |
| B63 | CV 相機已開個人錄影 | 啟用主機異動偵測、確認異動，暫停監控再停錄 | 無可見分頁仍能寫入異動，重複影格不重計，分頁不再重複寫入，停錄後結束 | [主機 CV](../src/services/host_motion.py) · [測試](../tests/behavior/test_agent_api.py) |

## 驗證政策

先重現使用者可見的失敗，再將觀察點做成斷言。優先測試業務行為、HTTP 與媒體結果。DOM 的外觀或字串檢查只用於低成本回歸。修正後先跑對應測試，再從登入重跑整條流程，不能僅重試已失敗的一步。

正式雲端推論、實機 iOS、私人網路跨裝置、Google 授權、實體麥克風、外部通知、長時間壓力與人工無障礙驗收清單見 [TODO](TODO.md)。
