# VLM Monitor

在 Linux 主機接一台 USB 相機，手機掃碼後就能觀看多個畫面，也能將自己的相機分享給主機。新相機預設用 **CV** 監看畫面變化。需要辨識情境時可選本機 JEV 或 VLM，無須雲端金鑰。

**Server** 管理來源、情境與監控。**Client** 透過 WebRTC 觀看或分享。點選監控畫面可立即切換該路分數、推論 FPS 與耗時。每路可獨立選 CV、VLM、JEV 或關閉偵測。個人錄影也可同時開啟多路，並在「所有相機」時間軸分列回看。

![主機監控頁，顯示兩台相機、AI 來源與情境分數](docs/assets/host-dashboard.jpg)

## 透過 Agent 管理監控

[Agent 串接指南](spec/AGENT_API.md) · [OpenAPI 3.1](spec/openapi-v1.json) · [MCP 工具](scripts/monitor_agent.py)

可以請 Agent 切換相機和模型、啟動推論、確認是否真的在錄影，並依異動時間下載自己的影片。無人值守的主機 CV 可在關閉分頁後持續偵測。管理員自行核發限時金鑰和選擇權限，預設沒有任何 Agent 金鑰。

## 用 Docker 啟動

在 Ubuntu 或 Debian 主機的專案根目錄執行以下指令。可以先啟動服務再接 USB 相機，也可以只用手機分享影像。

```bash
./run.sh
```

首次安裝選 `w`（新目錄按 Enter）。[引導流程](spec/SERVICE.md#docker-主機) 會檢查 Docker、詢問需要的系統權限、讓你選模型，再建置與啟動監控。只想先看流程可用 `./run.sh docker-first --dry-run`。

1. 多台 USB 相機與手機可同時顯示。首次接入優先使用 `/dev/video0` 作為主鏡頭。指定偏好可用 `VIDEO_DEVICE=/dev/video2 ./run.sh`。不確定選哪個模型時按 Enter，安裝 SigLIP 2（約 785 MB，CPU）。選擇其他模型會安裝所選依賴，無須預裝 uv、pip 或 Ollama。
2. 在主機開啟 [建立管理員](http://127.0.0.1:15050/setup)，使用終端機顯示的一次性設定碼。需要重新查看時執行 `./run.sh docker-account`。請勿把設定碼放進 QR 或聊天紀錄。
3. 登入 [主機控制台](http://127.0.0.1:15050/)，確認預覽會動，選擇鏡頭與情境，打開「AI 智能監控」。影像邊緣以流光表示監控中，警報時轉為紅框。
4. 在「錄影回放」另選來源和日期，需要保存時才開啟錄影。回放為場景變化和事件取樣，匯出包含 MP4 和時間戳記 JSON。

| 日常操作 | 指令 |
| --- | --- |
| 檢查服務、影像及模型 | `./run.sh docker-status` |
| 追蹤服務記錄 | `./run.sh docker-logs` |
| 停止服務並保留帳號與錄影 | `./run.sh docker-down` |
| 沿用映像重新啟動 | `./run.sh docker-up --no-build` |
| 互動式選單 | `./run.sh menu` |

安裝依賴、環境檔、權限、模型選擇與原生服務見 [部署手冊](spec/SERVICE.md) 和 [執行環境](spec/RUNTIME.md)。

## 選擇模型

在「設定 → 分析模式 → 視覺引擎」選 Ollama，再選「模型 → 新增模型…」。從 [Ollama 視覺模型目錄](https://ollama.com/search?c=vision)挑選本機版本，貼上名稱（例如 `molmo3:4b`）或整行 `ollama run molmo3:4b`，按「下載模型」。安裝完成後清單自動更新，選取新模型才會切換。Docker 透過主機網路連到 `127.0.0.1:11434`，共用同一份權重。

加裝其他模型可執行 `./run.sh models` 或在 `./run.sh menu` 按 `p`。先看用途、容量和依賴，再確認安裝一項。輸入 `0` 可略過。Docker 預設準備 SigLIP 2，原生安裝預設拉取 Ollama 的 `qwen2.5vl:3b`。加裝模型不會切換監控模式。

```bash
./run.sh models --dry-run
./run.sh models --model smolvlm --dry-run
```

| 需求 | 選擇方式 |
| --- | --- |
| 偵測人物進出或鏡頭移動 | 網頁選 [CV 畫面變化](spec/design.md#cv-畫面變化)，選擇五段敏感度。保持分頁可見，開啟個人錄影可保存異動區間，無須下載權重 |
| 本機看圖判斷多個情境 | Docker 內建 SigLIP 2，或選 `smolvlm`、`laya` |
| 先看圖再做文字分類 | 選 `qwen` 或 `ollama:laya`，另需視覺模型 |
| 解說畫面或自訂提示 | 選 Ollama 的 Qwen VL 或 Llama Vision |

範例與離線檢查見[模型安裝引導](spec/SERVICE.md#模型安裝引導)。權重由安裝器下載。個人錄影、帳號與環境檔保留在本機。

## 手機觀看與分享

1. 主機和手機登入同一個私人 Tailscale 網路。主機執行 `./run.sh docker-tailnet` 開啟私人 HTTPS，回到「手機連線」掃碼。QR 只含加入網址，仍須登入。尚未開啟分享時，可以在主機試用 [用戶端](http://127.0.0.1:15050/join)。
2. 在「所有相機」點選畫面放大。正常使用 WebRTC（WHEP），相容播放可選 HLS。
3. 要分享手機相機時，選「分享我的相機」，填名稱、選鏡頭並按「開始分享」。允許相機權限，麥克風預設關閉。透過 WebRTC（WHIP）推流，請保持頁面在前景。結束時按「停止分享」。

| 用戶端觀看 | 分享相機 | 個人錄影 |
| --- | --- | --- |
| ![手機多路觀看](docs/assets/phone-watch.jpg) | ![手機推流選項](docs/assets/phone-share.jpg) | ![個人回放與日期選擇](docs/assets/recordings.jpg) |

## 分析能力

- 本機 **SigLIP 2** 直接比較畫面和情境文字，可同時選人、嬰兒可見哭鬧、火焰、煙霧、貓狗。分數未校準，畫面證據不足時顯示未知。請勿將結果當成安全警報保證。
- 選用 [TypeSafe Jev 圖像預覽](https://docs.typesafe.ai/images) 會將影像傳給第三方，預設關閉。需要主機金鑰、啟用傳輸，並在操作時確認所選相機。
- 自訂提示使用 Ollama 或 vLLM。保留舊版視覺描述搭配 Qwen 文字分類，可在 [分析說明](spec/ANALYSIS.md) 比較各模式。

畫面採用[合成情境與示意分數](docs/DEMO_ASSETS.md)。實際效能和測試範圍見 [驗收紀錄](spec/ACCEPTANCE.md)。

## 圖譜與示範

下載專案後直接開啟 [規格搜尋](graphify-out/spec-graph.html) 或 [完整圖譜](graphify-out/graph.html)，兩者皆可離線使用。GitHub 上可閱讀[圖譜報告](graphify-out/GRAPH_REPORT.md)、[模型實測](spec/ACCEPTANCE.md)和[設計規範](spec/design.md)。[監控動效](docs/assets/ui-glass-20261227/monitor-demo.mp4)與 [CV 示範](docs/assets/ui-cv-20261227/monitor-demo.mp4)均採合成畫面。

## 驗收與開發

主機有空閒 USB 相機、Node.js 20+ 與支援 H.264 的 Chromium 時，先停止自己啟動的監控服務，再執行下列指令。驗證器使用獨立測試帳號，實拍畫面只用於本機觀看與分析，錄影只用模擬手機。

```bash
npm ci
./run.sh verify
```

結果在 `temp/verification/acceptance.md` 和 `acceptance.json`。查閱 [BDD](spec/BDD.md) · [測試方法](spec/TESTING.md) · [專案導覽](spec/PROJECT_MAP.md) · [Graphify](spec/GRAPHIFY.md) · [iOS 整合](spec/IOS_CLIENT.md) · [排錯](spec/TROUBLESHOOTING.md)。

## English quick start

Run `./run.sh models --dry-run` to list optional models. Run `./run.sh models` for the interactive installer.

Run `./run.sh docker-install` and `./run.sh docker-setup` on Linux with a USB camera. Use the host-only setup code at [the local setup page](http://127.0.0.1:15050/setup). Select a source and scenarios, then turn on **AI monitoring**. For a phone on your tailnet, run `./run.sh docker-tailnet`, scan the QR code and sign in. Playback uses WHEP, publishing uses WHIP, and analysis runs locally by default.
