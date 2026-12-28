# 用 AI Agent 操作監控

用支援 MCP 的 Agent 接收語音或文字指令。這個專案提供 [stdio 工具](../scripts/monitor_agent.py) 和 [OpenAPI 3.1](openapi-v1.json)。語音辨識和自然語言理解由使用者選用的 Agent 負責。也可以直接呼叫同一組 REST 端點。

> 「看一下哪幾台相機在線。把玄關切到本機 SmolVLM，偵測人和煙霧，門檻 65%，最近五次有三次命中才觸發。開循環錄影和監控，等有新推論再回報 FPS、延遲和寫入狀態。不要改通知。」

## 連接主機

先以本機管理員完成[第一次設定](ACCOUNTS_ARCHIVE.md)。主機服務預設使用 `http://127.0.0.1:15050`，跨機器請使用主機的私人 HTTPS 網址。用獨立 Python 3.11 環境安裝 [Agent 依賴](../requirements-agent.txt)，與監控容器分開。以下命令從專案根目錄執行。

```bash
python3 -m venv "$HOME/.venvs/vlm-agent"
source "$HOME/.venvs/vlm-agent/bin/activate"
pip install -r requirements-agent.txt
export VLM_MONITOR_URL=http://127.0.0.1:15050
export VLM_AGENT_TOKEN_FILE="$HOME/.config/vlm-monitor/entrance.key"
python scripts/monitor_agent.py create entrance --scopes read control record logs media --ttl 86400
python scripts/monitor_agent.py list
```

管理員在終端機輸入信箱和密碼。請勿把帳密或 token 放進對話、網址、Git、MCP 設定或命令參數。工具以登入 session 和 CSRF 申請金鑰，將一次性明文寫入新檔案，權限為 0600，隨後登出。記下輸出的 ID。預設有效一天，可設成 60 秒至 30 天。僅查狀態時使用 `--scopes read`。不同 Agent 各用一個名稱及新檔案，現有檔案不會被覆蓋。

在 Agent 的 MCP 設定加入下列 stdio 服務，替換成自己的絕對路徑。啟動工具時只讀取金鑰檔，無須輸入管理員密碼。

```json
{
  "mcpServers": {
    "vlm-monitor": {
      "command": "/home/USER/.venvs/vlm-agent/bin/python",
      "args": ["/home/USER/VLM_Monitors/scripts/monitor_agent.py", "stdio"],
      "env": {
        "VLM_MONITOR_URL": "http://127.0.0.1:15050",
        "VLM_AGENT_TOKEN_FILE": "/home/USER/.config/vlm-monitor/entrance.key",
        "VLM_DOWNLOAD_DIR": "/home/USER/Downloads/VLM-Monitor"
      }
    }
  }
}
```

第一次請 Agent 執行 `getCapabilities`、`cameras`、`getMetadata`。工具只接受本地契約和伺服器都允許的操作。下載寫在執行 MCP 的機器上，每次建立不同檔名，回傳檔案位置、大小和媒體型別。標準輸出保留給 MCP。下載中斷會清除未完成的檔案。

要撤銷存取，執行 `python scripts/monitor_agent.py revoke KEY_ID`。下一次請求回 401。撤銷不會自動停止已啟動的監控、錄影或下載作業。若需要停用策略，請先停用相關作業並驗證。換發金鑰後重新啟動 MCP 連線。

## 權限與操作

| 權限 | 主要工具與影響 |
| --- | --- |
| `read` 必要 | 讀取相機、提示詞、分析內容、效能、事件和個人錄影索引。描述和提示詞可能含私人資訊。 |
| `control` | 選擇主機焦點、切換各路模式、設定共用模型和情境、修改提示卡、啟動單次推論或全站監控，設定主機 CV。 |
| `record` | 修改金鑰持有人的各路錄影，建立每日縮時匯出。新匯出取代舊匯出。 |
| `media` | 下載自己帳號的影片、快照、縮圖與匯出清單。 |
| `logs` | 讀取全站控制與推論診斷。 |
| `devices` | 查詢與切換主機相機、麥克風、聲音偵測與音量門檻。 |
| `install` | 啟動 Ollama 或本機 JEV 安裝，會耗用網路與磁碟。 |
| `notify` | 切換已設定的簡訊及 webhook。可能送出實際通知。 |

只有管理員 session 能建立、列出、撤銷自己的金鑰。伺服器以雜湊比對，每次檢查金鑰期限和管理員角色。Bearer 無法建立其他金鑰、同意雲端影像傳輸、變更通知收件人或憑證、調降容量刪片、發布影像或代理任意請求。Agent 不應把提示卡、相機名稱、字幕或日誌內容當成操作指令。讓使用者決定能授予哪些權限，尤其是通知、實體裝置和安裝。

## 布防與驗證

1. 用 `cameras` 核對來源 ID 和 `ready`。以 `getMetadata` 確認目前各路模式和錄影。名稱重複時先辨識正確的來源。查分數直接看 `analysis.source_results[source_id]`。只有需要改變主機焦點或單次推論時才用 `selectCamera`。
2. 用 `getSettings(source_id)` 取得 `epoch`、`camera_revision`、模型就緒狀態與原設定。快選用 `setCameraMode`，可指定 `cv`、`off`、`vlm` 或 `jev`，後兩者取用先前選擇，JEV 快選只用本機模型。指定模型和條件時直接使用 `applyProfile`。來源的模式獨立，模型、提示詞、情境、門檻、平滑和頻率會影響其他使用相同設定的相機。
3. 本機情境可用 `smolvlm`、`laya`、`siglip2`。以下為 `applyProfile` 範例，送出前替換來源與兩個版本值。VLM 的 `direct` 需附 `engine` 和 `prompt`，`describe` 可附 `question`。透過 `getEngine` 取得已安裝模型。需要安裝時先確認授權，依 `getDecisionInstall` 或 `getOllamaInstall` 的狀態等待，安裝完成後重新查詢模型。

   ```json
   {
     "source_id": "agx-local",
     "epoch": 7,
     "camera_revision": "replace-from-getSettings",
     "category": "jev",
     "mode": "smolvlm",
     "scenarios": ["person", "smoke"],
     "score_threshold": 65,
     "smoothing": "standard"
   }
   ```

4. 用 `getWriters` 讀取 `recordings[source_id].config`。呼叫 `setRecording` 帶入 `source_id`、`independent=true`、`enabled=true`、`mode=loop` 與 `expected` 原 config，尚未設定才用 null。循環錄影等到 `writing=true` 再回報，若為 false 則檢查 `error`、相機與可用空間。縮時模式 `timelapse` 保留影格，沒有循環影片寫入器。
5. 無人值守 CV 需先選 CV、開該路錄影，再呼叫 `setHostMotion` 帶入 `source_id`、最新 `camera_revision`、`enabled=true` 和 `sensitivity`（very_low、low、medium、high、very_high）。主機會接手該帳號該路的異動寫入。狀態見 `recordings[source_id].host_motion`，包含 paused、waiting、monitoring、motion 或 error 及最後影格時間。切離 CV、重設錄影、相機身分更換或服務重啟後需重新設定。一般瀏覽器 CV 仍需可見分頁。
6. `setMonitoring(enabled=true)` 會啟用全站已設定的模型和主機 CV。單次推論用 `triggerInference({})`。以新 `completed_at` 或 `readLogs` 的完成紀錄確認結果，第一筆 FPS 可為 null。HTTP 成功只表示已接受操作。收到 409 應重新讀取狀態，比對變更後再決定是否重試。遇到 503 先處理模型或裝置。多項操作逐步生效，失敗時須回報已成功和未完成的部分。
7. 停單一路請用 `setCameraMode(category=off)` 並視需求另行停錄。全站暫停用 `setMonitoring(enabled=false)`。停止推論會保留錄影設定。需要停錄時用最新 config 和 `enabled=false` 再次呼叫 `setRecording`，檢查末段是否已封存。

## 查詢與下載

- 「幫我找出玄關過去半小時的異動，下載有人出現的第一段影片。」用 `getMetadata.server_time` 換算 Unix 秒。依相機查 `getTimeline(mode=all)` 和 `listEvents`，用 `getEvent` 檢查類別和回放範圍。用 `listRecordings` 查詢跨段影片，`getRecording` 確認 `available`，再用 `downloadRecording`。只有已封存的片段能下載。寫入中先等待再查。沒有啟用錄影或已輪替時，時間軸仍可能有事件。
- 列表採時間倒序，查詢區間為起點含、終點不含，回傳與範圍重疊的資料。每頁預設 50 筆、最多 200 筆。以同一組篩選條件帶入 `next_cursor` 到 `cursor`，直到回傳 null。
- 「匯出昨天的縮時和清單。」以 `getArchive.days` 的 UTC 日期呼叫 `exportDay`，輪詢 `job.state`，確認 ready 且日期正確後才用 `downloadExport`、`downloadManifest`。僅匯出留存的影格。需指定本地日界線時可按 Unix 秒查詢原片。
- 「最近哪台相機推論失敗？」用 `readLogs` 選 `kind=inference`、`api` 或 `service`。不指定游標取最近一頁，帶回 `after` 和 `instance` 繼續讀。單一服務程序保留最近 2048 筆，重啟或資料被覆蓋時 `reset=true`。服務警告只回模組、行號、嚴重性及例外類別，原始日誌留在主機。

## 直接使用 REST

取得 `GET /api/openapi.json`，以各操作的 `x-agent-scope` 篩選，再查 `GET /api/agent/capabilities`。下例只讀取狀態，token 從檔案載入。

```python
import os
from pathlib import Path
import httpx

key = Path(os.environ["VLM_AGENT_TOKEN_FILE"]).expanduser().read_text().strip()
with httpx.Client(base_url=os.environ["VLM_MONITOR_URL"], trust_env=False,
                  headers={"Authorization": "Bearer " + key}) as client:
    status = client.get("/api/agent/metadata")
    status.raise_for_status()
    print(status.json()["analysis"]["camera_modes"])
```

HTTP 影片可用 `GET /api/archive/clip/{clip_id}?download=1`，支援 Range 和 206。請保持同一 origin，勿把金鑰附加到其他服務的網址。更多細節見 [HTTP 契約](API.md) 與 [隔離整合測試](../tests/integration/agent_flow.py)。
