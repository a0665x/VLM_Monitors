# 安裝、啟動與更新

[主機快速開始](../README.md) · [環境變數和埠](RUNTIME.md) · [首次登入](ACCOUNTS_ARCHIVE.md) · [排錯](TROUBLESHOOTING.md)

## Docker 主機

準備 Linux ARM64 或 x86_64、USB V4L2 相機、可寫的專案目錄和能執行 Docker 的帳號。Compose 採用 Linux host network。macOS、Windows 的 Docker Desktop 未驗證相機直通。本機 SigLIP 2 走 CPU，不需要 CUDA、Ollama 或 TypeSafe 金鑰。

**首次使用**　互動終端執行 `./run.sh`，選 `w`，或直接用 `./run.sh docker-first`。先檢查 Docker，再確認相機和連接埠。新安裝可在建置前選模型。使用標準 Docker socket 且帳號沒有權限時，可確認本次使用 `sudo` 執行 Docker 指令。這項權限等同主機管理員，請先確認專案來源。拒絕會停止，不改帳號的群組。偵測到同一個 Compose 監控已啟動時，引導會列出網址並退出。

- 按 Enter 使用預設 SigLIP 2。選 Ollama 視覺模型會以 VLM 畫面解說開始。選文字分類器時需再選讀圖模型。需要主機分類服務時會執行 `decision-up` 並檢查該模型的健康狀態。
- 安裝失敗可重新選擇。取消不會啟動相機，已下載的檔案可重用。保留既有模型設定。首次登入後再由使用者啟用 AI 監控。`./run.sh docker-first --dry-run` 只預覽步驟。

**分步安裝與檢查**

1. 在專案根目錄跑 `./run.sh docker-install --dry-run` 和 `./run.sh docker-install`。[安裝程式](../scripts/docker-install.sh) 會檢查 Docker Engine、Compose plugin、Buildx、Python 3、curl 和 v4l-utils。新主機依 [Ubuntu](https://docs.docker.com/engine/install/ubuntu/) 或 [Debian](https://docs.docker.com/engine/install/debian/) 套件庫安裝，需要系統管理權限。已有容器環境時保留原套件。若缺 plugin 請用原來源補齊，確認 `docker info` 與 `docker compose version` 成功。Docker 存取權由主機管理員授予。
2. 用 `v4l2-ctl --list-devices` 找相機，再執行 `v4l2-ctl -d /dev/video0 --list-formats-ext` 選影像節點。關閉其他正在擷取同一台相機的應用。預設不需環境檔。需覆寫時只把 [Docker 範例](../config/docker.env.example) 中必要的鍵合併至 Git 忽略的 `.env`，權限設 600。勿覆蓋既有部署的密鑰。
3. 跑 `./run.sh docker-setup --dry-run` 看流程，再跑 `./run.sh docker-setup`。前者只印計畫。後者解析 Compose 實際設定，檢查裝置、連接埠和已知 Funnel 對應，驗證 [模型檔](../scripts/fetch-vision.py)，建置 [映像](../Dockerfile)，以目前 UID/GID 及相機群組啟動 [Compose](../docker-compose.yml)，等候健康檢查並準備固定情境文字向量。首次下載需要 Docker、Debian、PyPI、GitHub Release 和 Hugging Face 連線。後續可重用符合 SHA-256 的檔案。
4. 依終端機提示到 [本機首次設定](http://127.0.0.1:15050/setup) 建立第一個管理員。若略過，執行 `./run.sh docker-account` 重新查看設定碼。首次設定完成後使用 [登入頁](http://127.0.0.1:15050/login)。
5. 跑 `./run.sh docker-status`，分別檢查服務、影像發布與模型檔。登入控制台，確認畫面持續更新，選擇情境並開啟「AI 智能監控」。無影像時即使健康檢查通過，也須檢查裝置。再依[私人手機連線](CLIENT_NETWORK.md) 決定是否開放 tailnet。主機本機觀看不需要任何隧道。

## 模型安裝引導

[Compose](../docker-compose.yml) 採主機網路，預設透過 `http://127.0.0.1:11434` 使用主機 Ollama。容器只呼叫 HTTP API，權重與 GPU 由主機 Ollama 管理，不掛載模型目錄或 Docker socket。已安裝的服務會沿用。缺少 Ollama 時，互動引導會先詢問是否執行官方 Linux 安裝程式，另行確認缺少的系統工具。已安裝但未啟動時，可確認啟動 systemd 服務。非互動模式不代為授權。`./run.sh docker-status` 可檢查容器能否列出所選的本機 Ollama 模型。模型出現在清單只代表連線與檔案正常，仍需在監控頁確認推論。

只有 CPU 的主機建議先用 SigLIP 2 處理多情境。需要畫面解說可先試 Qwen3.5 0.8B。首次載入、輸出長度和主機效能都會影響耗時。若遇到 120 秒逾時，先換小模型。可參考[隔離機驗收數據](ACCEPTANCE.md)。

設定頁可直接下載視覺模型，下載成功後按「使用此模型」。若找不到 Ollama，複製對應指令在主機執行後按「檢查服務」。模型清單空白也可能是服務尚未安裝視覺模型，仍可嘗試下載。

在主機執行 `./run.sh models`，或在 `./run.sh menu` 選 `p`。互動式 `docker-setup` 與原生首次使用流程也會詢問是否開啟引導。預設略過。一般 `up` 和 `restart` 不會加裝選用模型。安裝只寫入主機的模型目錄或本機 Ollama，沿用目前服務設定。

1. 先用 `./run.sh models --dry-run` 查看清單。只用 CV 不需模型。預設 Docker 會為 SigLIP 2 準備權重，原生安裝會為 Ollama 準備 `qwen2.5vl:3b`。雲端 Jev 必須另外授權。
2. 互動選擇編號並確認。輸入 `0` 或在確認時按 Enter 可取消。自動化請用 `--model ID` 明確指定，會直接安裝該項及依賴。無終端且未指定 ID 時只顯示清單。
3. 用 `--check` 檢查本機檔案。SigLIP、Laya 及 Qwen 會核對已固定的權重雜湊，Ollama 使用本機 `show`。此步驟不下載、不載入 GPU，也不代表已能推論。安裝後到管理員設定選擇分析模式和模型，再回監控頁開啟開關。

| ID | 需準備的環境 |
| --- | --- |
| `siglip2` | 下載 ONNX 檔案。原生部署另裝下方的 `requirements-vision.txt` |
| `smolvlm`、`laya` | 主機需 Python 3、curl 和 systemd 使用者服務。自動準備 uv 和 Python 3.11 隔離環境。兩者可直接讀圖 |
| `qwen` | 使用相同分類服務，另需視覺引擎提供文字描述 |
| `ollama:laya` | 本機 Ollama 0.40.4 以上，另需視覺模型 |
| `ollama-laya` | JetPack 6 專用隔離套件，需 tar、zstd 及上述分類服務，另需視覺模型 |
| `ollama:qwen3-vl:2b`、`ollama:llama3.2-vision:11b` 等 | 沿用本機 Ollama，缺少時由互動安裝引導處理，固定連至 `127.0.0.1:11434`。完整名單見 `./run.sh models --dry-run` |

以 [Laya Vision SmolVLM 201M](https://huggingface.co/thaitea/laya-vision) 為例，先確認符合 CC BY-NC-SA 4.0 授權。主機若沒有 uv，[前置安裝程式](../scripts/model-prereqs.sh) 會依架構下載 uv 0.12.19、校驗 SHA-256，放在 `temp/bootstrap/bin/uv`。`uv pip` 只寫入專案隔離環境，無須安裝系統 pip。Docker 使用者也在主機執行這些指令。

```bash
./run.sh models --model smolvlm --dry-run
./run.sh models --model smolvlm
./run.sh models --model smolvlm --check
./run.sh decision-up
./run.sh decision-status
curl -fsS http://127.0.0.1:18051/health
```

確認 `smolvlm.ready` 為真。首次推論才會載入模型。若剛加裝的模型沒有出現，在可中斷分析時以 `./run.sh decision-down` 停止分類服務，再執行 `./run.sh decision-up`。Jetson 的 CUDA 環境須另外準備，參閱[執行環境](RUNTIME.md)。[安裝流程測試](../tests/behavior/test_model_setup.py)以隔離目錄與替代命令檢查取消、預覽、確認及缺檔處理。

## 維護操作

| 操作 | 指令及影響 |
| --- | --- |
| 建置及啟動 | `./run.sh docker-up` 也接受 `up`。使用 `--no-build` 沿用映像，`--follow` 持續讀記錄。 |
| 狀態與記錄 | `./run.sh docker-status`、`./run.sh docker-logs`。分享記錄前移除個人資訊和連線網址。 |
| 重建 | `./run.sh restart` 強制重建容器，`./run.sh rebuild` 另外跳過映像建置快取。更新前先停止錄影、確認匯出完成並備份帳號和資料。 |
| 停止 | `./run.sh docker-down` 僅移除 Compose 容器，保留掛載資料和模型。已啟用的 Tailscale Serve 獨立存在。 |
| 私人分享 | `./run.sh docker-tailnet` 使用現有映像、查驗或建立私人 HTTPS。預設 HTTPS 15443。`--no-tunnel` 不建立新分享，既有 Serve 規則不會被刪除。 |
| 驗收 | 停止一般服務後跑 `./run.sh verify`。只使用測試目錄，詳見 [TESTING](TESTING.md)。 |

不建議跳過啟動腳本直接執行 `docker compose up`，會略過主機裝置群組、模型完整性、私人路由與首次安裝檢查。舊 `--ngrok` 是手動選用的公開 Web 代理，沒有處理 WebRTC 媒體路徑。私人相機請使用 Tailscale Serve。

### 選用 Jev

先閱讀 [TypeSafe 圖像預覽](https://docs.typesafe.ai/images) 的服務限制與資料處理條件。需要此模式才設定 `ALLOW_JEV_IMAGES=1` 和 `TYPESAFE_API_KEY`，預設模型名為 `jev-latest`。重新執行 `./run.sh docker-up --no-build`，暫停監控，在設定選 Jev，回到控制台，開啟「AI 智能監控」時確認相機及傳輸。可用圖示只表示主機已設定。未連線前無法驗證金鑰、額度和模型權限。

停用時先暫停監控、改選 SigLIP 2，再移除密鑰並改回 `ALLOW_JEV_IMAGES=0`，重建容器。金鑰只交給主機。不要把含有環境值的 `docker inspect` 或 Compose 展開結果貼到報告。詳見 [分析契約](ANALYSIS.md)。

### 選用主機音量偵測

先確認 `arecord -l` 有本機輸入。指定實際錄音裝置群組，僅在需要時載入 [音訊覆寫](../config/compose.audio.yml)。此選項把 `/dev/snd` 掛入容器，後續管理使用相同的 Compose 環境。未實測麥克風硬體。

```bash
export AUDIO_GID="$(stat -c %g /dev/snd/pcmC0D0c)"
export COMPOSE_FILE=docker-compose.yml:config/compose.audio.yml
./run.sh docker-setup
```

## 原生服務與外接引擎

原生與 Docker 共用相機和連接埠，擇一啟動。原生 [bootstrap](../scripts/bootstrap-local.sh) 預設準備 Ollama 和 Tailscale，安裝 `qwen2.5vl:3b`，使用 systemd 使用者單元。先核對 [local.env.example](../config/local.env.example) 和 `.env`。原生腳本會由 Bash 載入環境檔，只可使用可信來源。

```bash
./run.sh setup --arch "$(uname -m)" --dry-run
./run.sh setup --arch "$(uname -m)"
./run.sh local-up
./run.sh account-setup
./run.sh local-status
```

- 需要原生 SigLIP 2 時，在原生環境另跑 `temp/bootstrap/bin/uv pip install --python .venv/bin/python -r requirements-vision.txt` 和 `python3 scripts/fetch-vision.py`。再重啟並選本機引擎。
- 原生手機分享跑 `./run.sh local-tailnet`。記錄和停止分別為 `local-logs`、`local-down`。啟停會更新使用者單元的自動啟動狀態。
- 直接提示模式由已安裝的 Ollama 或 vLLM 提供。原生 `./run.sh setup --arch x86_64 --vllm` 針對 x86 CUDA 12.6。`vllm-up`、`vllm-status`、`vllm-logs`、`vllm-down` 管理額外服務。ARM 需另備適配引擎，Docker 不會一併安裝。
- Laya 與 Qwen 共用主機上的 [分類服務](../scripts/decision_server.py)。先安裝 uv，執行 `./run.sh decision-setup --model all`。只需其中一個可改用 `--model laya` 或 `--model qwen`。安裝器使用 Python 3.11 隔離環境及[雜湊驗證](../scripts/fetch-decisions.py)。
- 執行 `./run.sh decision-up`，確認 `curl -fsS http://127.0.0.1:18051/health` 中 `laya.ready` 與 `ready` 分別表示 Laya 及 Qwen 可用。待機時 `loaded=false` 正常。停止用 `./run.sh decision-down`。若 18051 已使用，統一修改 `DECISION_PORT` 並重啟分類器及監控服務。`DECISION_URL` 只覆寫 Qwen 文字服務。
- 需要 [SmolVLM 版 Laya Vision](https://huggingface.co/thaitea/laya-vision) 時，先確認非商業授權符合用途，再執行 `./run.sh decision-setup --model smolvlm`。以 `smolvlm.ready` 確認安裝。這個選項及下方的 Ollama 隔離套件都要單獨選取，既有 `all` 只含 Laya 和 Qwen。
- [Ollama Laya](https://ollama.com/library/laya) 可使用本機 Ollama 0.40.4 或更新版本及 `ollama pull laya`。JetPack 6 主機若要保留既有舊版 Ollama，可執行 `./run.sh decision-setup --model ollama-laya`。安裝需要 curl、tar 和 zstd。隔離版只在使用這個判斷模式時開啟本機動態連接埠，使用獨立模型目錄，切換或閒置會釋放。分類器的 `ollama_laya.ready` 只代表隔離套件。
- VLM 解說、自訂提示及 Qwen 或 Ollama Laya 兩階段模式另需視覺模型。管理員可在「設定」選 Ollama，展開「安裝視覺模型」，確認大小後下載。完成後再選用模型。只允許對本機 Ollama 發起安裝，安裝失敗不會取代原模型。

[2026 年 9 月 x86 實測](LOCAL_VALIDATION.md) 屬歷史環境。本次 Docker、USB、瀏覽器與模型實測範圍在 [驗收紀錄](ACCEPTANCE.md)。
