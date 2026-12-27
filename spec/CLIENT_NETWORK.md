# 手機連線與 WebRTC

[使用手冊](USER_MANUAL.md) · [iOS 接入](IOS_CLIENT.md) · [訊號與資源契約](API.md)

## 讓手機加入

1. 將主機和手機加入同一個私人 Tailscale 網路，確認 ACL 允許手機連到主機的 HTTPS 與 ICE 埠。在主機執行 `tailscale status` 和 `tailscale serve status` 檢查現有對應。只要本機預覽時使用 `http://127.0.0.1:15050/join`。
2. 明確選擇私人分享時執行 `./run.sh docker-tailnet` 或原生 `./run.sh local-tailnet`。[路由配置](../scripts/docker-tailnet.py) 會重用已驗證的私人根路由，或經 [Tailscale Serve](https://tailscale.com/kb/1242/tailscale-serve) 在 HTTPS 15443 建立到本機 15050 的轉送。若已占用可在 shell 指定 `VLM_SHARE_PORT=15444`。對已執行的 Docker 服務，會透過本機 MediaMTX 控制 API 套用 WebRTC 監聽位址並核對結果，再寫入分享資訊。現有 WebRTC 觀看可能短暫重連，監控容器不重建。重複執行且位址一致時不更新監聽器。若既有 Serve 含檔案路徑而回覆 401，只以 sudo 重試指定的私人代理。請在主機終端機完成授權，保留其他路由。
3. 管理員到「手機連線」等待自動更新，掃 QR 或複製網址，手機開啟 HTTPS `/join` 並登入。QR 使用帶白邊的 SVG、Q 級容錯，只有網址，無密鑰、Cookie 或設定碼。無法驗證路由時不顯示可用 QR，端點回 409。
4. 先確認「所有相機」的主機預覽會動。要推流時切換「分享我的相機」，選鏡頭與名稱、明確開啟需要的麥克風，再開始分享。保持螢幕開啟和分頁在前景。其他人可觀看，管理員可以採用這路畫面作 AI 來源。

## 連線如何成立

- [tailnet.py](../src/services/tailnet.py) 比對目前主機的 DNS、HTTPS 根處理器與實際 loopback 位址，檢查 `AllowFunnel`。啟動腳本若讀到任何指向本服務埠的公開 Funnel，會阻止啟動。無法讀取 Tailscale 時本機模式仍可用。無法代查自訂代理或其他外部轉送。
- Docker 由主機把私人 URL 與 tailnet IPv4 寫到執行目錄的 `tailnet.json`。容器無 Tailscale 管理 socket，無法自動知道主機後續變更。變更後重跑 `./run.sh docker-up --no-build` 重新檢查並刷新設定。停止容器不會刪除既有 Serve 規則。
- [client_network.py](../src/services/client_network.py) 只有在已驗證私人分享時，才把 8189 的 ICE 位址換成 Tailscale IPv4 並啟用 UDP 和 TCP。Web 站台代理[訊號與 HLS](../src/services/stream_gateway.py)，媒體由 WebRTC 直接傳輸。HTTPS 正常只能證明網站可達。
- [WHEP 播放](../static/js/whep.js) 建立 recvonly 連線，收集 ICE，POST SDP 並使用 201 answer。關閉時 DELETE 工作階段。沒有公用 STUN 或 TURN 依賴。[播放器](../static/js/media-player.js) 預設 WebRTC，兩次建立失敗會嘗試 HLS，放大頁能手動切換相容播放。HLS 有額外延遲且取決於來源編碼。
- [WHIP 發布](../static/js/publisher.js) 先取得相機再註冊來源，優先 H.264 並保留 VP8，連線後再次回報媒體已連接，每 5 秒更新心跳。停用、結束分頁和登出會關閉相機與連線。突然終止時主機約 30 秒後將失聯來源標離線，若該來源供 AI 使用則回到 USB。重新整理頁面可能建立新的來源 ID，需重選錄影。
- 手機的 [API 介面](../static/js/camera-service.js) 每次讀一份 v1 快照，頁面可見時約每 4 秒更新。畫面可播放以 MediaMTX 的 ready path 為準。狀態查詢合併 750 ms 內重複請求。控制 API 暫時不可用時 ready 為 null。

若只有 QR 可打開但畫面不動，依序檢查 [埠與協定](RUNTIME.md)、VPN、瀏覽器權限、ICE、編碼、來源狀態和 [排錯](TROUBLESHOOTING.md)。實體 Safari、行動網路切換與螢幕鎖定需另外驗收。
