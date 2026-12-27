# iOS 用戶端 MVP 串接規格

目標是讓原生用戶端只依賴帳號、相機快照和媒體協定。當前交付為伺服器 v1、瀏覽器參考實作及 [OpenAPI 3.1](openapi-v1.json)。尚未建立 Swift App 或做 iPhone 實機驗收。

## 模組邊界

| 原生端職責 | 必需輸入與輸出 | 可對照實作 |
| --- | --- | --- |
| 站台與身分 | 驗證 HTTPS 加入網址，保存同一組 Cookie，登入後換取 CSRF，登出時銷毀 | [account.js](../static/js/account.js) · [accounts.py](../src/services/accounts.py) |
| 相機目錄 | 取得 v1 能力、來源、AI 與媒體狀態。只以 ID 關聯，不以顯示名稱判斷。 | [camera-service.js](../static/js/camera-service.js) · [mobile.py](../src/services/mobile.py) |
| 播放 | WHEP recvonly，保留 Location、ETag，停止時釋放連線。需要時才啟用 HLS。 | [whep.js](../static/js/whep.js) · [media-player.js](../static/js/media-player.js) |
| 分享 | 相機權限、WHIP 發布、心跳、連線失敗、取消與停止 | [publisher.js](../static/js/publisher.js) |
| 畫面 | 顯示授權、上線、等待、分享中、錯誤和可操作動作，不持有推論邏輯 | [client.js](../static/js/client.js) |
| 回放 | 個人範圍的相機、日期、縮圖、事件、匯出 | [API](API.md) · [archive.js](../static/js/archive.js) |

## 第一條可驗收路徑

1. 掃碼預期 `https://<私人主機>[:port]/join`。確認主機身分，保留 scheme、host、port，拒絕跨站媒體 URL。QR 沒有登入憑證。向該 origin 發送 `GET /auth/status`，保留 Cookie 與 csrf。需首次設定時引導回主機。
2. 以相同 Cookie 和 `X-CSRF-Token`，POST `/auth/login` 的 JSON email、password。成功後再次 GET `/auth/status`，更新 Cookie 和 CSRF。手機應保有獨立 session。Google 瀏覽器流程和原生回呼整合需另行設計。
3. 讀 `/api/v1/session` 確認版本、能力及 `cameras`，再讀 `/api/v1/cameras`。ready=true 可觀看，false 是尚無畫面，null 是媒體服務無法確認。來源變化只更新差異。畫面可見時參考每 4 秒讀一次，勿重疊請求。清單顯示 `selected_source_id` 和目前觀看項。
4. 依 `playback.whep` POST `application/sdp` offer，帶 Cookie、CSRF。收到 201 後套用 answer，以回應網址為基底解析 Location 並核對 origin。可等 ICE 收集完成再送完整 offer，或依 Accept-Patch 傳送候選。只在可見時維持必要的訂閱。HLS 相容播放器應對播放清單和分段沿用同站 Cookie。
5. 分享前由使用者操作，選鏡頭和麥克風。允許後才以 `{"source_id":"phone-a1","label":"客廳"}` POST 發現的 register 路徑。每次並行分享請使用獨立 ID。依回傳 `whip` 建立 sendonly 連線，優先 H.264，音訊選用 Opus。連線後用相同來源補送 `media_connected=true`。依 `renew_seconds` 心跳，正常為 5 秒。
6. 只有 `can_select_ai=true` 且 ready=true 才允許 POST `select_ai`。單純觀看不切換主機。影像分析由主機負責，手機不取得推論引擎金鑰。
7. 手動停止、權限撤銷或登出時，立即停止本機擷取，取消重連與心跳，釋放 peer 和伺服器工作階段，POST disconnect。最後才 POST `/auth/logout`。即使取消時權限視窗或註冊請求仍未完成，晚到的串流亦須關閉。

## 例外與實機驗收

401 重新登入。403 檢查角色、CSRF 與來源所有權，別自動接管其他來源。心跳 404 才嘗試重建登記。409 重新讀狀態，不能假定已有媒體。429 暫停重試。502 或 503 顯示服務中斷並退避。背景、鎖屏或網路切換後重新確認擷取狀態，不能只沿用先前的分享標籤。

完成原生實作後須用兩台實機驗收不同角色、Wi-Fi 和行動網路切換、拒絕／撤銷鏡頭權限、來電中斷、音訊路由、背景恢復、長時間分享耗電、VoiceOver 及登出後的相機指示燈。現有 [BDD](BDD.md) 覆蓋 HTTP、Chromium 和模擬手機，不能取代上述實測。
