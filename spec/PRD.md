# VLM Monitor 產品需求

## 使用者與目標

管理員需要在一個畫面確認相機是否工作、主機正在分析哪一台，以及最新判斷是否可用。一般成員需要從私人網址觀看或主動分享手機，且可以保有自己的回放。維護者需要在沒有使用者影像和雲端金鑰的情況下驗證主要操作。

## 交付行為

| 識別 | 使用者結果 | 驗收方式 |
| --- | --- | --- |
| P01 | Ubuntu 或 Debian 使用者可依單一路徑檢查 Docker、啟動本機模型和建立管理員。 | [部署](SERVICE.md)、[啟動測試](../tests/behavior/test_operations.py) |
| P02 | 管理員能分辨主機、用戶端、所選 AI 相機與個人錄影，桌機和窄螢幕均可操作。 | [使用手冊](USER_MANUAL.md)、[主機和手機驗收](../scripts/validate-platform.cjs) |
| P03 | QR 僅攜帶已驗證的私人加入網址。登入後預設 WebRTC 觀看，使用者主動允許後才分享。 | [網路](CLIENT_NETWORK.md)、[登入與 QR](../tests/behavior/platform.feature) |
| P04 | 不需雲端憑證即可本機判斷。Jev 圖像傳輸需要主機許可和當次相機同意。 | [模型契約](ANALYSIS.md)、[影像測試](../tests/behavior/test_visual_decisions.py) |
| P05 | 推論忙碌時播放仍更新，舊影格不累積，切換來源後不套用上一路結果。 | [影格測試](../tests/behavior/test_camera_pipeline.py)、[實測](ACCEPTANCE.md) |
| P06 | 帳號各選一台相機，支援循環錄影與縮時取樣、按實際時間拖曳、跨段串接播放。事件先列時間和分類，點選後才展開判斷、畫面與片段。可下載原片段或匯出縮時 MP4 及原始時間。 | [錄影規格](ACCOUNTS_ARCHIVE.md)、[整合測試](../tests/integration/test_ui_states.py) |
| P07 | 後續原生用戶端可依 v1 發現功能，不必操作 Web 頁面、存取 RTSP 或取得模型金鑰。 | [iOS 契約](IOS_CLIENT.md)、[OpenAPI](openapi-v1.json) |
| P08 | 操作流程可在獨立站重跑，失敗有可重現步驟，修正後須連續通過。 | [BDD](BDD.md)、[測試流程](TESTING.md) |

## 目前界線

主機以單一模式取用各路影格，單次分析只處理焦點鏡頭，所有已登入帳號共享即時畫面及分析狀態。回放按帳號保存。本機模型用於情境提示，不能取代人工確認或合格消防、醫療和人身安全設備。尚未交付原生 App、全天候連續影音檔、多租戶隔離、對外公開託管或正式無障礙認證。追蹤項目見 [待辦](TODO.md)。
