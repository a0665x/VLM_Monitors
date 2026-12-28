# 操作排錯

先辨認是哪個動作失敗。避免在尚未確定原因前刪除帳號、清空設定、停止其他人的服務或改動整套網路規則。

```mermaid
flowchart TD
    A["打不開或看不到畫面"] --> B{"主機 /healthz 可用？"}
    B -->|否| C["檢查容器狀態、埠及啟動記錄"]
    B -->|是| D{"登入後主機有動態預覽？"}
    D -->|否| E["檢查 V4L2、群組、編碼和 MediaMTX"]
    D -->|是| F{"手機可開啟 /join？"}
    F -->|否| G["檢查私人 HTTPS、DNS、VPN 與登入"]
    F -->|是| H["檢查 ICE 8189、串流狀態和播放方式"]
```

## 安裝與啟動

```bash
docker compose version
docker compose config --quiet
v4l2-ctl --list-devices
./run.sh docker-status
curl -fsS http://127.0.0.1:15050/healthz
./run.sh docker-logs
```

- `/healthz` 僅表示 Web 服務完成初始化。未登入查 `/api/status` 回 401 屬預期行為。帳號設定碼由主機執行 `./run.sh docker-account` 查看。
- `./run.sh up` 找不到 `/dev/video0` 時，會在建立容器前退出。Compose 需要掛載主機的相機裝置。插入相機後重跑，若 `v4l2-ctl --list-devices` 顯示擷取節點是 `/dev/video2`，可執行 `VIDEO_DEVICE=/dev/video2 ./run.sh up`。
- 其他專案占用 8888 時，`./run.sh up` 會自動改用 18888 提供 HLS，管理頁仍使用 15050。兩個埠都被占用或其他必要埠發生衝突時，用 `ss -ltnup` 核對[服務埠](RUNTIME.md)。只停止已識別且由自己啟動的衝突服務。不要依程序名稱批次終止。檢查允許已結束 TCP 連線的正常回收。
- 若容器反覆重啟，記錄顯示 `exec /sbin/docker-init: operation not permitted`，請核對 `docker info --format '{{.DockerRootDir}}'` 和核心記錄。若 AppArmor 對 `snap.docker.dockerd` 顯示 `info="no new privs"`，執行 `./run.sh up` 重建映像。對資料根目錄位於 `/var/snap/docker/` 下的引擎，[啟動腳本](../scripts/docker-access.sh) 會確認[映像入口](../Dockerfile) 含有 `setpriv --no-new-privs`，等 AppArmor 切換完成後才對監控服務啟用限制。其他引擎仍由 Docker 先啟用限制。無需關閉 AppArmor 或使用特權容器。
- 模型檔驗證失敗時，在根目錄執行 `python3 scripts/fetch-vision.py --check`。重跑 `./run.sh docker-setup` 會依固定版本補回缺少或不符的檔案。檢查可用磁碟、網路及目錄權限。
- Docker 提示已存在公開 Funnel 時，檢查 `tailscale serve status` 和 DNS 名稱。確認公開目的地與主機埠後再由管理員處理。切勿公開轉送 MediaMTX 的 18889、8554、HLS（8888 或 18888）或 9997。

## 相機與手機

| 看到的狀態 | 如何分辨與處理 |
| --- | --- |
| 主機沒有畫面 | `v4l2-ctl -d /dev/video0 --list-formats-ext` 確認節點可擷取。查占用與相機群組，嘗試取消自訂寬高。拔插改變裝置編號後以正確的 `VIDEO_DEVICE` 重建容器。 |
| 主機顯示沒有麥克風 | 預設 Docker 不掛載音訊。要偵測音量需依[部署手冊](SERVICE.md) 驗證裝置和選用覆寫。手機麥克風與主機音量偵測分開。 |
| QR 尚未就緒 | 手機與主機須先登入同一 tailnet。以 `./run.sh docker-tailnet` 明確開啟私人分享，再重新整理連線頁。若選用埠已被占用，另選空閒 HTTPS 埠，不要覆寫其他服務。 |
| 能登入但畫面空白 | 登入後查 `/api/v1/cameras`。`media_ready=false` 檢查 9997 與 MediaMTX。來源 `ready=false` 檢查發布端。若 ready=true，檢查私人網路 UDP/TCP 8189 或手動試 HLS 判斷是否為 ICE 路徑問題。 |
| 相機權限拒絕 | 確認手機使用私人 HTTPS 網址，在瀏覽器允許該網站相機權限，回到分享頁重新開始。 |
| 手機已分享但 AI 沒變 | 觀看和分享不自動切換全站來源。請管理員在監控頁聚焦該鏡頭，確認「AI 智能監控」已開啟。首個遠端關鍵影格最多等待約 7 秒。 |

## 分析、回放與驗證

模型選單顯示舊值時先查 [環境優先序](RUNTIME.md)。若 Jev 停用，先檢查主機允許開關和密鑰是否已讀入，不需列印金鑰。切換相機、暫停或舊世代會使雲端確認失效。顯示未知時先改善照明或遮擋。

無回放時確認正確帳號、錄影來源、實際開關、磁碟空間與本地日期。看得見回放但找不到匯出時確認 UTC 日期。手機停止分享後仍可關閉原錄影，改選新來源須重新確認相機名稱。

驗證器未啟動時確認一般服務已停止、沒有既有分享，執行 `npm ci`，指定支援 H.264 的 Chromium。若流程中斷，先查當次終端機訊息和報告完成時間。瀏覽器尚未開始時既有報告可能來自前次執行。參見 [驗證](TESTING.md) 與 [已知限制](KNOWN_ISSUES.md)。
