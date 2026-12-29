# iOS 用戶端 MVP 串接規格

目標是讓原生用戶端只依賴帳號、相機快照和媒體協定。當前交付為伺服器 v1、瀏覽器參考實作及 [OpenAPI 3.1](openapi-v1.json)。尚未建立 Swift App 或做 iPhone 實機驗收。

## iPhone 掃碼與安裝評估（2026-12-29）

**建議先沿用主機目前的私人 QR，讓使用者用 Safari 加入主畫面。若交付目標是下載原生 App，則以 TestFlight 測試 Swift 用戶端，安裝後在 App 內掃描同一張主機 QR。** 以下為評估，尚未改動線上服務。

### 現在就能試用

1. iPhone 連上主機所在的 Tailscale 私人網路。在主機開啟「手機連線」，掃 QR 後用 Safari 開啟，登入並確認進入 `/join`。
2. 在 Safari 點「分享」→「加入主畫面」。若有「打開為網頁 App」選項，開啟後點「加入」。從主畫面重開時如需驗證，請重新登入。[Apple 操作說明](https://support.apple.com/zh-tw/guide/iphone/iphea86e5236/ios)
3. 可使用現有網頁的多路觀看、手機相機分享與個人回放。影像仍需要連線，分享手機相機時保持前景與螢幕開啟。加入主畫面需要使用者確認。

主機端已驗證私人 HTTPS 15443 與 Docker 配置一致。`/healthz` 回 200，未登入的 `/join` 會導回登入頁並保留目的地，登入頁與圖示回 200，訪客讀取 QR API 回 401。這些結果僅代表主機側的連線及權限。手機上的 Tailscale 存取、WebRTC 媒體通道與主畫面重開仍待實機驗收。詳見[網路需求](CLIENT_NETWORK.md)。

### 交付選擇

| 路線 | 掃碼體驗 | 專案需要補的工作 |
| --- | --- | --- |
| Safari 主畫面網頁 App | 開啟現有私人網址，手動加入主畫面 | 已有 [Apple 圖示](../static/join.html)。建議加入 Web App Manifest，指定名稱、圖示、獨立視窗與 `start_url=/join`。登入頁與用戶端提供雙語步驟，從主畫面開啟時隱藏引導。 |
| TestFlight 原生測試版 | 開啟邀請連結，在 TestFlight 確認安裝 | 需開發 Swift 用戶端，使用 Mac 與 Xcode 建置簽署，以 Apple Developer Program 帳號上傳 App Store Connect。外部測試的首版需審查，每個版本最多測試 90 天。正式對外下載再改用 App Store。參閱 [Apple 發布流程](https://developer.apple.com/testflight/) 與[測試者說明](https://testflight.apple.com/)。 |
| App Clip | 掃碼後體驗部分原生功能 | 適合短暫流程，仍要開發並提交對應 App。持續觀看、分享與回放優先使用完整用戶端。參閱 [Apple App Clip](https://developer.apple.com/help/app-store-connect/offer-app-clip-experiences/overview-of-app-clips/)。 |

[iThome 報導](https://www.ithome.com.tw/news/181760)與 [OpenAI 官方說明](https://help.openai.com/en/articles/20001545-using-codex-cloud)提到的 Codex Cloud 可預覽部分 SwiftUI 介面。預覽連結需要開發環境擁有者帳號，無法作為使用者的安裝連結。可用模擬資料試作介面。簽署、相機授權、真實推流與裝置測試仍需另外完成。

### 保留同一張私人 QR

- [QR 產生器](../src/server.py)繼續只編碼已驗證的私人 HTTPS `/join`，不含密碼、工作階段或 Agent 金鑰。只有設定有效發布連結後，才在手機入口提供下載選項，並保留繼續使用網頁的入口。
- 首次安裝後，原生 App 提供「掃描主機 QR」和「貼上主機網址」。驗證協定、主機、埠和加入路徑，顯示主機供確認，再登入。重開時可沿用已確認的站台。下載邀請本身不授權相機。
- 不預設安裝後能自動帶回私人網址。正式版若需要 Universal Links，先規劃可供 Apple 驗證的受控網域與關聯檔。[Apple 關聯網域規格](https://developer.apple.com/documentation/xcode/supporting-associated-domains)說明 CDN 驗證機制。維持影像與帳號服務只在私人網路運作。
- 第一輪實機驗收涵蓋首次掃碼、關閉 Tailscale、登入失效、從主畫面重開、播放及回放、拒絕相機權限、分享中鎖屏後恢復，以及停止分享後鏡頭確實關閉。確認沒有將驗證回應、影像或錄影加入離線快取。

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
