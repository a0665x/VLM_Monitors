# VLM Monitor

[English](README.md) · **繁體中文**

以 Linux 主機建立本地優先的多路 AI 監控控制台。接上 USB 相機或透過 WebRTC 分享手機相機，即可在瀏覽器觀看多路影像，並為每路設定視覺事件。本機分析模式不需要雲端 API 金鑰。

[事件情境](#事件情境) · [介面截圖](#最新介面) · [快速啟動](#用-docker-啟動) · [手機用戶端](#手機觀看與分享) · [模型選擇](#分析模式與模型) · [Agent API](#透過-agent-管理監控)

- **多路相機監控：** 服務執行時可接入或拔除 USB 相機，同時觀看 USB 與手機影像，切換選取來源時保留其他畫面。
- **每路獨立分析：** 選擇 CV、JEV（多情境判斷）、VLM（畫面描述與提示詞）或關閉，查看指定來源的分數、推論 FPS 與耗時。
- **私人 WebRTC 連線：** 掃描 QR code，透過私人 Tailscale 網路登入；獲授權的用戶可觀看及分享相機，錄影和帳號資料保留在主機。

## 最新介面

主機控制台整合多路影像、獨立分析模式、情境卡片、推論分數與錄影控制。

![繁體中文主機控制台：兩路相機、獨立偵測模式、內建與自訂情境](docs/assets/host-dashboard.jpg)

[查看完整主機畫面](docs/assets/host-dashboard-full.jpg) · [截圖來源與重現方式](docs/DEMO_ASSETS.md)

> 2027-01-02 以目前 main WebUI（基礎版本 `2011d58`）實際擷取。相機畫面、分數、事件區間、帳號名稱與 QR code 均為隔離的文件示範資料，並非即時推論、實際錄影或 FPS 實測。

## 事件情境

依照居家或其他已取得授權的使用空間設定想要關注的視覺條件。內建情境及自訂範例均透過同一個情境卡片介面呈現。

| 分類 | 事件範例 | 可用方式／範圍 |
| --- | --- | --- |
| 防火安全 | 可見火焰、煙霧 | 內建：火焰警示、煙霧警示 |
| 居家安全 | 有人出現 | 內建：有人出現 |
| 居家安全 | 疑似闖入／非預期進入 | 自訂範例；僅描述可見的進入，不能判斷身分、授權或意圖 |
| 門口 | 門外有人／訪客 | 自訂範例；需要相符的鏡頭視野 |
| 嬰幼兒照護 | 寶寶可見哭鬧或不適 | 內建：寶寶哭鬧；僅依視覺線索，非音訊辨識 |
| 長者照護 | 疑似跌倒／有人倒在地板上 | 自訂範例；需人工確認，非跌倒診斷 |
| 寵物 | 可見貓狗 | 內建：寵物活動 |
| 其他畫面變化 | 移動或自訂視覺條件 | 依分析模式選擇 CV 或自訂情境 |

事件可依相機呈現在時間軸上。透過來源選單切換單路的情境時間軸與「所有相機」總覽，每路各有自己的軌道。以下是虛構的示範區間，並非實際監控資料。

![按情境分列的單路事件時間軸](docs/assets/event-timeline.jpg)

![所有相機時間軸，獨立顯示來源軌道](docs/assets/all-cameras-timeline.jpg)

| 客廳情境分數 | 廚房情境分數 |
| --- | --- |
| ![客廳的人物與寵物示意分數](docs/assets/scores-person-pet.jpg) | ![廚房的火焰與煙霧示意分數](docs/assets/scores-fire-smoke.jpg) |

畫面中的自訂情境只是已配置的示例，不是新增的預訓練模型或已獨立驗證的偵測器；示例分數保持未知。本專案不能取代經認證的煙霧警報器、醫療監測設備、緊急應變系統或人工照護。僅在獲授權的相機和空間使用。

## 用 Docker 啟動

在 Ubuntu 或 Debian 主機的專案根目錄執行；可先啟動服務再接 USB 相機，也可以只用手機分享影像。

```bash
./run.sh
```

首次安裝選 `w`（新目錄按 Enter）。[引導流程](spec/SERVICE.md#docker-主機) 會檢查 Docker、詢問所需權限、讓你選模型，再建置與啟動監控。不安裝只看流程可用 `./run.sh docker-first --dry-run`。

1. 多台 USB 相機與手機可同時顯示。首次接入優先使用 `/dev/video0` 作為主鏡頭，指定偏好可用 `VIDEO_DEVICE=/dev/video2 ./run.sh`。模型選擇按 Enter 預設安裝 SigLIP 2（約 785 MB，CPU）。其他模型會安裝所選依賴，無須預裝 uv、pip 或 Ollama。
2. 在主機開啟 [建立管理員](http://127.0.0.1:15050/setup)，使用終端機顯示的一次性設定碼。需要重新查看時執行 `./run.sh docker-account`。請勿把設定碼放進 QR 或聊天紀錄。
3. 登入 [主機控制台](http://127.0.0.1:15050/)，確認預覽會動，選擇鏡頭與情境後開啟「AI 智能監控」。影像邊緣以流光表示監控中，警報時轉為紅框。
4. 在「錄影回放」選擇來源和日期，需要保存時才開啟錄影。回放為場景變化和事件取樣，匯出包含 MP4 與時間戳記 JSON。

| 日常操作 | 指令 |
| --- | --- |
| 檢查服務、影像及模型 | `./run.sh docker-status` |
| 追蹤服務記錄 | `./run.sh docker-logs` |
| 停止服務並保留帳號與錄影 | `./run.sh docker-down` |
| 沿用映像重新啟動 | `./run.sh docker-up --no-build` |
| 互動式選單 | `./run.sh menu` |

原生安裝、依賴、環境檔、權限及模型設定見 [部署手冊](spec/SERVICE.md) 和 [執行環境](spec/RUNTIME.md)。

## 手機觀看與分享

1. 主機和手機登入同一個私人 Tailscale 網路。主機執行 `./run.sh docker-tailnet` 開啟私人 HTTPS，回到「手機連線」掃碼。QR 只含加入網址，仍須登入。可在主機預覽 [用戶端](http://127.0.0.1:15050/join)。
2. 在「所有相機」點選畫面放大。即時播放使用 WebRTC（WHEP），相容播放可選 HLS。
3. 選「分享我的相機」，填名稱、選鏡頭並按「開始分享」。僅在有意分享時允許相機權限，麥克風預設關閉。透過 WebRTC（WHIP）推流時保持頁面在前景，結束時按「停止分享」。

![主機的繁中手機連線頁與示範 QR code](docs/assets/qr-join.jpg)

| 手機多路觀看 | 放大單路影像 |
| :---: | :---: |
| <img src="docs/assets/phone-watch.jpg" alt="繁中手機多路觀看" width="280"> | <img src="docs/assets/phone-focus.jpg" alt="繁中單路放大與播放設定" width="280"> |
| **分享手機相機** | **個人錄影與回放** |
| <img src="docs/assets/phone-share.jpg" alt="繁中手機相機分享選項" width="280"> | <img src="docs/assets/recordings.jpg" alt="繁中錄影回放與事件時間軸" width="280"> |

手機畫面為目前自適應 WebUI 的瀏覽器擷取，不是原生 iOS App 或實體手機驗收截圖。

## 分析模式與模型

| 模式 | 使用方式 |
| --- | --- |
| CV | 無須模型權重即可監看畫面變化，五段敏感度 |
| JEV | 對多個視覺條件進行判斷，可選本機 SigLIP 2、SmolVLM 或 Laya |
| VLM | 以可用的本機視覺模型描述畫面或自訂視覺提示詞 |
| 關閉 | 只觀看，不進行偵測 |

設定頁集中顯示分析類別、模型、分析頻率、情境、分數門檻、敏感度與循環錄影容量。

<details>
<summary>展開繁中主機設定畫面</summary>

![繁中分析模式、門檻與錄影容量設定](docs/assets/host-settings.jpg)

</details>

使用 Ollama 時，在「設定 → 分析模式 → 視覺引擎」選 Ollama，再選「模型 → 新增模型…」。從 [Ollama 視覺模型目錄](https://ollama.com/search?c=vision) 挑選本機版本，貼上名稱（例如 `molmo3:4b`）或整行 `ollama run molmo3:4b`，按「下載模型」。安裝完成後須選取新模型才會切換。Docker 透過主機網路連到 `127.0.0.1:11434`，共用同一份權重。

加裝其他模型可執行 `./run.sh models` 或在選單按 `p`。先看用途、容量及依賴，輸入 `0` 可略過。Docker 預設準備 SigLIP 2，原生安裝預設拉取 Ollama 的 `qwen2.5vl:3b`。加裝模型不會切換監控模式。

```bash
./run.sh models --dry-run
./run.sh models --model smolvlm --dry-run
```

| 需求 | 選擇方式 |
| --- | --- |
| 偵測畫面變化或移動 | [CV 畫面變化](spec/design.md#cv-畫面變化)；瀏覽器 CV 需保持分頁可見 |
| 本機看圖判斷多個情境 | SigLIP 2、`smolvlm` 或 `laya` |
| 先看圖再做文字分類 | `qwen` 或 `ollama:laya`，另需視覺模型 |
| 解說畫面或自訂提示 | Ollama Qwen VL／Llama Vision 或可用的 vLLM 引擎 |

參考 [模型安裝](spec/SERVICE.md#模型安裝引導)、[分析模式](spec/ANALYSIS.md) 與 [實測驗收](spec/ACCEPTANCE.md)。SigLIP 2 分數未校準，畫面證據不足時可顯示未知。選用 [TypeSafe Jev](https://docs.typesafe.ai/images) 會將影像傳給第三方，預設關閉，需主機金鑰、明確啟用傳輸及確認所選相機。

## 透過 Agent 管理監控

[Agent 串接指南](spec/AGENT_API.md) · [OpenAPI 3.1](spec/openapi-v1.json) · [MCP 工具](scripts/monitor_agent.py)

獲授權的 Agent 可使用有限權限的監控控制、查詢錄影狀態及下載使用者自己的錄影。無人值守的主機 CV 可在關閉分頁後持續偵測。管理員自行核發限時金鑰並選擇權限，預設沒有 Agent 金鑰。

## 圖譜、示範與開發

[規格搜尋](graphify-out/spec-graph.html) 和 [完整圖譜](graphify-out/graph.html) 均可離線開啟。GitHub 可閱讀 [圖譜報告](graphify-out/GRAPH_REPORT.md)、[模型實測](spec/ACCEPTANCE.md) 和 [設計規範](spec/design.md)。[監控動效](docs/assets/ui-glass-20261227/monitor-demo.mp4) 與 [CV 示範](docs/assets/ui-cv-20261227/monitor-demo.mp4) 為先前的合成畫面示範，非本次最新截圖。

若要完整驗收，主機需有空閒 USB 相機、Node.js 20+ 及支援 H.264 的 Chromium，先停止自己啟動的監控服務，再執行：

```bash
npm ci
./run.sh verify
```

驗證器使用獨立測試帳號；實拍畫面只用於本機觀看與分析，錄影測試只用模擬手機。結果在 `temp/verification/acceptance.md` 和 `acceptance.json`。

[BDD](spec/BDD.md) · [測試方法](spec/TESTING.md) · [專案導覽](spec/PROJECT_MAP.md) · [Graphify](spec/GRAPHIFY.md) · [iOS 整合](spec/IOS_CLIENT.md) · [排錯](spec/TROUBLESHOOTING.md)
