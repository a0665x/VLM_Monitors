# 測試與循環驗證

[BDD 對照](BDD.md) · [當次測量](ACCEPTANCE.md) · [已知限制](KNOWN_ISSUES.md)

## Agent 控制與錄影下載

[權限和契約測試](../tests/behavior/test_agent_api.py) 隨 pytest 執行。另在有 FFmpeg、監控測試依賴與 [MCP SDK](../requirements-agent.txt) 的測試環境執行下列命令。使用隔離環境避免影響正式服務的依賴版本。

```bash
python3 tests/integration/agent_flow.py
```

[整合測試](../tests/integration/agent_flow.py) 使用臨時資料夾、迴路連接埠、模擬模型與合成影像。經 MCP stdio 呼叫真正的服務路由，驗證雙路推論、事件、日誌、暫停、主機 CV、取片、解碼、縮時匯出與撤銷。此測試不需真實金鑰或相機。

## 可重複的自動化測試

以下命令從專案根目錄執行。測試階段容器不需相機、雲端憑證或對外網路。建立映像時需下載依賴。

```bash
docker build --target test -t vlm-monitor:test .
docker run --rm --network none vlm-monitor:test
docker run --rm --network none vlm-monitor:test python -m pytest -q tests/behavior
npm ci
npm test
docker run --rm --network none vlm-monitor:test python tests/integration/camera_stream.py legacy
docker run --rm --network none vlm-monitor:test python tests/integration/camera_stream.py tee
```

[串流比較](../tests/integration/camera_stream.py) 使用合成球、軟體編碼和容器私有的 MediaMTX。記錄接收前的程序 RSS 總和，再解碼 90 幀，tee 另測媒體服務重啟。RSS 會重複計入共用頁，短時間幀率受緩衝影響。

另以 `node tests/integration/vision-browser.cjs` 跑[本機模型介面](../tests/integration/vision-browser.cjs)。需主機 Python 環境、Chromium、Ollama 的 `qwen3.5:latest` 及已啟動的 Laya／Qwen 服務。以暫存帳號與合成圖驗證，不會操作正式監控設定或下載權重。

[Dockerfile](../Dockerfile) 的 test 階段包含 [pytest、pytest-bdd、jsonschema](../requirements-dev.txt) 和 [OpenAPI](openapi-v1.json)。針對單一情境可執行 `python -m pytest -q tests/behavior/test_platform.py -k consent`。原生測試在獨立 Python 3.11 環境安裝 `requirements-dev.txt` 與 `requirements-vision.txt` 後執行相同 pytest 命令。JavaScript 只需 Node 20+，細項可各跑 `node tests/ui/publisher.cjs`、`node tests/ui/settings-autosave.cjs` 和 `node tests/ui/acceptance.cjs`。

`node tests/integration/vision-browser.cjs --ollama-only` 透過[隔離的本機服務](../tests/integration/vision_host.py)與[瀏覽器](../tests/integration/ollama.cjs)測試 B59、B60。使用真實監控 API 和背景下載工作，Ollama 端以測試資料回傳分層進度、標籤和模型能力。檢查字幕預設與停用、通知範圍、下載衝突、重整後更新及明確切換。搭配 `--actions-only` 驗證空清單、名稱與指令解析、失敗重試和行動版。這些流程不下載權重。

## CV 與 Docker 啟動回歸

[控制項驗證](../tests/integration/controls.cjs)模擬主機安裝狀態及縮小容量，驗證切換、重試、明確套用、滾輪縮放、錄影標記及未配對時返回。使用合成影片，不下載模型，不刪除正式錄影。

對照 [B40 至 B50](BDD.md)。從專案根目錄執行下列檢查。瀏覽器流程使用 [隔離測試站](../tests/integration/vision_host.py)及合成串流，需 Playwright、支援 H.264 的 Chromium、已安裝主機相依套件的 Python，以及具備 libx264 編碼器的 FFmpeg。若建立測試片時出現 `Unrecognized option 'preset'`，用 `command -v ffmpeg` 和 `ffmpeg -encoders` 檢查目前環境選到的執行檔。若路徑不同，以 `VLM_CHECK_CHROMIUM`、`VLM_CHECK_PYTHON` 指定執行檔。

```bash
node tests/ui/scene.cjs
node tests/ui/intervals.cjs
node tests/integration/vision-browser.cjs --controls-only
node tests/integration/vision-browser.cjs --locale-only
node tests/integration/vision-browser.cjs --scene-only
node tests/integration/vision-browser.cjs --intervals-only
python -m pytest -q tests/behavior/test_dvr.py tests/behavior/test_model_setup.py
python -m pytest -q tests/behavior/test_operations.py tests/behavior/test_media_runtime.py tests/unit/test_client_network.py tests/unit/test_inference_backends.py
```

- **CV**　確認人物進入、靜止、離開能分段，鏡頭平移也觸發。調整敏感度或切換來源後不可沿用舊歷史。重整後驗證個人錄影中的三段異動和影片，另一帳號不可讀取。
- **HLS**　檢查 8888 可用、已占用、權限錯誤和兩埠均不可用。選用 18888 時，需一併驗證媒體重啟、代理的查詢參數與 Range，以及 Funnel 對實際 HLS 埠的檢查。
- **Snap Docker**　自動測試以模擬引擎核對資料根目錄與映像入口。實際部署時另用 `./run.sh docker-status` 檢查健康狀態、模型與 USB 串流。若容器反覆退出且健康檢查沒有紀錄，先查容器啟動記錄，再依[排錯手冊](TROUBLESHOOTING.md#安裝與啟動)核對核心記錄。

## 分層設定與版面穩定

`node tests/integration/vision-browser.cjs --scores-only` 使用兩路合成畫面，驗證 [B54 與 B55](BDD.md)。檢查門檻上下界判斷、畫布虛線、同分序號、鍵盤調整、儲存、四語版面及手機展開和收合時的即時更新。

`node tests/integration/vision-browser.cjs --match-only` 使用測試帳號和合成紅圓，需本機 Ollama 已安裝 qwen3-vl:2b。持續監控中切換中英文條件，驗證 YES → NO → YES、紅綠框、暫停和提示保存。此項使用實際模型，無需相機或實體麥克風。

`node tests/integration/vision-browser.cjs --describe-only` 使用本機 Ollama 的 Qwen3-VL 2B 與合成紅圓，檢查主機與手機網頁字幕、第二台相機隔離、事件設定停用、錄影操作和切回條件監控。

`node tests/integration/vision-browser.cjs --prompts-only` 使用[隔離瀏覽器流程](../tests/integration/prompts.cjs)驗證五張內建卡片、自訂卡片的完整操作、重載、近期問題、YES / NO 兩處同步、解說獨立、行動版與四語切換。語音部分模擬 Web Speech 事件，覆蓋反白替換、取消、下載確認、權限拒絕、沒有逐字稿及過期結果。這組測試不代表實機辨識成功。另以獨立瀏覽器設定檔、本機語言包和隔離測試音源驗證，逐一記錄語言、語音事件、逐字稿和欄位值。只收到開始與結束事件時，必須保留原文。

`node tests/integration/vision-browser.cjs --profile-only` 以隔離帳號和固定的模型清單檢查同一播放器、模擬本機語音輸入、中文組字、延遲回應、每台相機紅綠提示、減少動態效果、失敗重試、分層選擇、切換、儲存、權重缺失、鍵盤和 axe。檢查預設 5 次中 3 次、快速預設與跨模式保存。[判定測試](../tests/unit/test_triggers.py)另核對非連續命中、重複時間、棄答、不同來源和共用命中時的區間樣本數。另測自訂情境取消、名稱重複、切換確認、重載、表格分數、時間軸列、停用、改名和移除。實際點選情境卡，再模擬五項轉三項，量測桌機及窄螢幕下的時間軸位置、畫布和明細。套件檢查可用 `python3 scripts/fetch-decisions.py --model smolvlm --check` 及 `--model ollama-laya --check`，不會下載或推論。

[情境問題測試](../tests/unit/test_decisions.py)覆蓋 SmolVLM 特定問法、共用預設隔離和自訂條件的原文。分層設定的 Chromium 測試也會核對從 SmolVLM 切換到 Vega、修改自訂條件後的模型問句。檢查標籤與問句時，SigLIP 不應顯示其他模型的問題。

## 系統 GPU 與 Laya 效率

以 `node tests/integration/vision-browser.cjs --metrics-only` 檢查實際資源 API 和受控的資料顯示，包括 GPU 閒置、缺值與 CPU／CUDA 區隔。用 `temp/decision-env/bin/python scripts/benchmark_laya.py --repeat 3` 在 Linux 啟動獨立本機工作程序，使用既有權重和合成 JPEG。每個程序會另占 RAM，與正式工作同時執行時可能拖慢分析。輸出包含新程序冷啟、暖機中位數、裝置、精度、CPU 累計時間占比和 RSS。

選用 CUDA 時指定已具備相容 PyTorch 的獨立 Python，執行 `LAYA_DEVICE=cuda LAYA_CUDNN=0 /path/to/python scripts/benchmark_laya.py --repeat 3`。確認輸出有 `cuda:0` 並檢查實際判斷。見[本機結果和版本差異](ACCEPTANCE.md)。測試結束只釋放自己建立的工作程序。

另加 `LAYA_BATCH=1` 可驗證已配置的 Jetson 同圖批次推論。查詢本機分類服務 `/health` 的 `laya`，核對實際權重裝置、精度、批次、情境數、完成張數與上一輪耗時。Jetson 的 CUDA 記憶體與系統 RAM 共用，不應相加。

執行 `node tests/integration/vision-browser.cjs --timeline-only` 在隔離帳號與合成事件驗證時間軸，涵蓋五種視野、75% 時間線、拖曳、鍵盤、窄畫面、事件分組、影片縮圖、快照、回放定位和快速切換情境。測試替代 SigLIP 就緒檢查，不進行推論。

## 連續回放與單筆事件

[循環錄影測試](../tests/behavior/test_dvr.py)驗證上限保留、覆寫確認、帳號隔離及相鄰區間分組。監控時間軸測試會確認使用者同意前只顯示靜音預覽、預約播放後等到封存才啟動、取消不寫設定、切換模式失敗還原，以及單次分析等待上一輪釋放。錄影頁以合成 H.264 跨三段檔案完整播放 20 秒，檢查自動停止、選單回復與離線提示。測試帳號使用獨立的暫存資料庫。

```bash
docker run --rm --network none vlm-monitor:test python tests/integration/loop_stream.py
docker run --rm --network none vlm-monitor:test python tests/integration/loop_stream.py vp8
node tests/integration/replay-browser.cjs
```

[無外網測試](../tests/integration/loop_stream.py) 在私有網路內架 MediaMTX 和 FFmpeg 合成 640×360 來源，使用與日常錄影相同的 4 秒目標分段，核對檔案格式、解碼結果、時間連續性與停錄。另用主機的 Python、FFmpeg、Chromium 和 npm 測試依賴執行[介面流程](../tests/integration/replay-browser.cjs)，建立一次性帳號與合成影片，檢查跨段播放、時間軸、延遲載入、事件前回看、下載、縮時與窄螢幕。兩者均不錄實體相機。

## USB 熱插拔與手機點擊

[裝置測試](../tests/behavior/test_usb_cameras.py)覆蓋無相機、過濾重複節點、雙 USB 與手機、重新插拔和重啟後插孔對應。在隔離網路下驗證三路 H.264、不同顏色的 RGB 取樣和移除 USB 後的手機連續性。

```bash
docker build --target monitor -t vlm-monitor:usb-check .
docker run --rm -i --network none --user 1000:1000 --cap-drop ALL -e HOME=/tmp -e PYTHONPATH=/app/src:/app vlm-monitor:usb-check python - < tests/integration/usb_hotplug.py
```

[合成測試](../tests/integration/usb_hotplug.py)以 GStreamer 代替實體擷取和手機推流。另跑 `node tests/integration/vision-browser.cjs` 的 `--actions-only`、`--layout-only`、`--scene-only`、`--cameras-only`，核對初次權限查詢失敗、慢速重試、按下期間來源更新、光效邊界與五段控制。實機另驗 iPhone 掃碼和主畫面啟動、雙 USB 拔插、手機同時分享及各路回放。

## 實機黑箱驗證

測試站需空閒的 Linux USB 影像裝置和 [服務埠](RUNTIME.md)、可用的 Docker Compose、Node 20+、支援 H.264 的 Chromium 或 Chrome。先停止自己啟動的一般服務，確認沒有既有轉送。若是正在提供私人分享的主機，改用隔離測試主機。安裝完成後執行下列指令。

```bash
./run.sh verify --dry-run
./run.sh verify
# 自訂連續通過目標與最多輪數
VLM_CHECK_ROUNDS=3 VLM_CHECK_ATTEMPTS=4 ./run.sh verify
```

- [站台準備](../scripts/check-platform.sh) 使用獨立 Compose 專案、[驗收覆寫](../config/compose.acceptance.yml) 和暫存帳號。Jev、Google 登入與外部通知在正常驗證流程不使用。測試全程使用本機 USB 觀看和本機 AI，僅錄製 Chromium 的合成手機畫面。相機、測試帳號與合成錄影在正常結束後釋放或清理。
- [瀏覽器驗證器](../scripts/validate-platform.cjs) 只透過本機網址、測試帳密、可見控制項、網路結果、影片解碼狀態及實際下載檔評估。它不匯入伺服器程式、查資料庫或讀取 app_state。主機和手機為不同瀏覽器 context。可用 `VLM_CHECK_CHROMIUM` 指定執行檔。
- 每輪從登入開始。[判定規則](../scripts/acceptance-policy.cjs) 預設要求連續兩輪成功（`passed`），最多三輪。失敗清空連勝。相同問題連續出現兩次（`repeated-failure`）或達上限仍未通過（`exhausted`）就回傳非零狀態。重試時的幀率及逾時數字差異不影響同一問題的判定。驗證器不會自行修改程式或放寬門檻。維護者依失敗步驟重現、加回歸測試、修正，再執行完整流程。
- 讀取 `temp/verification/acceptance.md` 和 `acceptance.json`。每完成一輪更新報告，開始失敗時先確認時間戳。預設不存畫面。若開啟 `VLM_CHECK_CAPTURE_UI=1`，測試工具會遮罩主要影像與敏感欄位，仍須人工檢查才可分享。
- 如需人工重跑，依 [使用手冊](USER_MANUAL.md) 操作，保留失敗前的使用者動作、條件和實際結果，不附原始 webcam 影像或 Cookie。

### 本專案採用的驗收門檻

| 觀察點 | 通過條件 |
| --- | --- |
| 初次可播放 | 開始等待播放器到第一個可讀畫面少於 8 秒。約 1.05 秒後播放時間前進超過 0.4 秒，扣除瀏覽器丟棄的幀後至少再播放 3 幀。 |
| 連續推論下播放 | 觀察 6 秒，至少 2 組不同結果時間／耗時，平均播放至少 5 fps，最長觀察間距小於 1.5 秒，暫停回應小於 2 秒。以 `totalVideoFrames - droppedVideoFrames` 的增量除以首末取樣實際間隔，每約 200 ms 取樣，無法代表逐幀延遲。 |
| 手機及桌機 | 四種語言與 7 種寬度組合，頁面溢出最多 1 px，主要按鈕、摘要、下拉高度至少 39 px。可用鍵盤操作，收合的面板不受焦點停駐。 |
| 可及性 | 以 axe-core 對登入、結果、設定、裝置、連線、觀看、說明、分享前後及錄影共 10 個狀態執行 WCAG A/AA 相關規則。所有等級的 violations 需為零。報告逐畫面列出 incomplete 的規則名稱，仍需人工判讀。 |
| 分享與回放 | 有媒體軌和真實解碼幀。中斷後重連、拒絕權限、分享中登出都要可觀察。匯出檢查 MP4 標頭、播放、尺寸、時長、JSON 來源和影格數。 |
| 全程 | 未捕獲的瀏覽器例外、非預期 HTTP 失敗及明確操作斷言失敗均需處理。 |

這些是工程回歸門檻。正式可用性認證、辨識準確率與長時間服務品質需另外評估。

## 本機模型基準

已經由 `docker-setup` 取得權重並建置映像時，可獨立執行 [benchmark_decisions.py](../scripts/benchmark_decisions.py)，不用開啟 webcam。預設測試兩張合成圖，每張首次判斷後再各做 5 次暖機量測。

```bash
python3 scripts/fetch-vision.py --check
docker run --rm --network none \
  -v "$PWD/temp/models/siglip2:/models:ro" \
  -v "$PWD/docs/assets:/examples:ro" \
  -e SIGLIP_DIR=/models vlm-monitor:local \
  python scripts/benchmark_decisions.py /examples
```

示範圖獨立使用 [展示站](../scripts/docs_preview.py) 與 `npm run docs:shots`。沒有使用實拍影像。圖譜檢查另見 [GRAPHIFY](GRAPHIFY.md)。
