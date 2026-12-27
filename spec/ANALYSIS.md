# 影像分析與事件

[排程器 AnalysisWorker](../src/services/analysis.py) 決定何時取畫面。[影像分類](../src/services/visual_decisions.py)、[直接提示](../src/pipelines/inference.py) 和 [文字分類](../src/services/decisions.py) 分別產生結果。[伺服器](../src/server.py) 只在 AnalysisThread 注入狀態、串流和錄影回呼。

## 兩大類別與八種模式

管理員進入「設定 → 分析模式」，先選 VLM 或 JEV，再依選項設定視覺引擎、模型、提示或情境。VLM 包含 `direct`、`describe`。JEV 表示多情境判斷這個類別，只有 `jev` 會將影像送往 TypeSafe。選項尚未安裝時允許查看前置條件。[設定頁](../static/js/profiles.js)自動送出完整組合，由[伺服器](../src/services/profiles.py)驗證並保存。

| 模式 | 畫面如何處理 | 可用條件 | 輸出 |
| --- | --- | --- | --- |
| `siglip2` | 本機 RGB → SigLIP 2 B/16 圖像向量 → 固定文字向量 | Docker 預設，ONNX Runtime CPU、tokenizers 和 [FP16 權重](https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX) | 多情境相對分數，方法 `image_text_ensemble` |
| `laya` | JPEG → [本機 Laya](../scripts/laya_model.py)，最長邊 320 | [獨立分類服務](../scripts/decision_server.py) 的 Laya 權重就緒 | 多情境選項，方法 `laya_image_choice`，棄答為 unknown |
| `smolvlm` | JPEG → [Laya Vision 201M](../scripts/smolvlm_model.py)，最長邊 512 | 本機安裝第三方 SmolVLM 權重及推論程式 | 一圖多題，方法 `smolvlm_image_choice` |
| `ollama_laya` | 視覺模型先讀圖 → [本機 Ollama Laya](../src/services/ollama_decisions.py) 讀取文字 | 具備視覺模型及相容的本機 System One 服務 | 方法 `ollama_systemone`，缺少描述的情境保留 unknown |
| `describe` | JPEG + 獨立問題 → Ollama 或 vLLM | 可用的視覺模型 | 每台相機獨立顯示文字解說，略過事件紀錄與通知 |
| `jev` | 有明確授權的 JPEG → TypeSafe System One 圖像 API | 主機啟用並設定金鑰，使用者確認相機與當前世代 | 多題 choice，方法 `jev_image_choice` |
| `direct` | JPEG + 自訂提示 → [Ollama 或 vLLM](../src/adapters/inference_client.py) | 已有可用視覺模型，原生預設 | 二元判斷、文字解釋，風險事件 `custom` |
| `parallel_decision` | 視覺模型文字觀察 → [獨立 Qwen 分類器](../scripts/decision_server.py) | 視覺模型及回報 `batched_candidate_logits` 的服務 | 舊實驗模式，按候選文字評分 |

監控頁顯示生效中的類別和模型。多情境模式仍可直接勾選情境卡，快速點擊會合併送出。「切換到 VLM」和「新增情境」分開處理。自訂提示與解說問題分開保存，各最多 1000 字。解說問題可以留空。推論失敗和空回答會顯示錯誤。

### 直播中切換模型

[監控與設定](../static/index.html)共用播放器。模型、引擎和情境選擇合併 140 毫秒內的連點。文字停筆 600 毫秒再更新。中文組字期間不送出條件。一次只有一個寫入請求，後續變更沿用成功回應的世代。正在切換時仍標示目前使用的模型。驗證失敗保留原服務，網路錯誤可重試，過期時重新讀取。每次從 Ollama 查最新安裝清單，只快取相同端點、名稱和模型摘要的能力資訊。

[條件監控](../src/pipelines/inference.py)以畫面與使用者條件進行單題比對。[parse_verdict](../src/pipelines/inference.py)只讀完整回答的第一個 YES 或 NO，接受大小寫、前導空白、標點及粗體。YES 觸發影像事件，NO 不觸發。其他非空回答標記 unknown，重設連續命中，保留說明並繼續下一輪。串流中間文字與轉接器的風險猜測不能觸發。通知仍使用各自的設定。

[畫面邊框](../static/js/app.js)讀取各來源的已確認事件。偵測中為綠色，已觸發為紅色，等待、切換、權限不足、判讀不明與錯誤另以文字提示。焦點來源可顯示音量觸發。過期結果停止閃動，暫停會清空影像事件。減少動態效果時保留靜態邊框與文字。

### 具名自訂情境

[情境表單](../static/js/scenarios.js)以穩定 ID、顯示名稱和可觀察條件建立項目。兩個入口在使用者確認名稱和條件後都會自動更新。[條件驗證](../src/services/decisions.py)保留停用項目，只傳遞本輪已選條件。變更會更新分析版本並清除舊分數，事件和回放以 `custom:當時名稱` 保存標籤。時間軸與分數表不顯示條件全文。SigLIP 只在記憶體保留目前的自訂文字向量，變更時才重新編碼。兩階段模型使用簡短編號分開各題的描述，漏答保留未知。TypeSafe Jev 會收到影像和已選條件，變更設定後需要重新同意。

### Laya、SmolVLM 和 Qwen

#### 六情境問題與模型選擇

[情境問題](../src/services/decisions.py)依影像判斷器組合。SmolVLM 對人員採用直接問句，寵物列出犬、幼犬、貓、幼貓，寶寶哭鬧則看臉部緊繃、眼睛與嘴形。煙霧和火焰保留原問題。自訂條件依使用者儲存的文字，不根據名稱猜測或改寫。Vega、文字分類器和雲端服務各自沿用原本的內建問題。桌面物品此次只更改本機該筆設定，沒有把使用者資料寫進預設值。

管理員設定載入 [API](API.md) 回傳的兩種本地影像模型內建問題。展開[模型判斷的問題](../static/js/profiles.js)顯示所選模型的條件原文，切換模型或修改自訂條件後不得沿用原條件的分數。模型的推論資料和警報平滑分開。提示詞來自[實拍比較](ACCEPTANCE.md)，分數和觸發條件不保證能跨模型通用。

[第三方 Laya Vision](https://systemonemodels.org/examples/tools/laya-vision-smolvlm/) 使用 SmolVLM 骨幹。[權重](https://huggingface.co/thaitea/laya-vision)適用 CC BY-NC-SA 4.0，限非商業用途。[推論程式](https://github.com/r33drichards/laya-vision)與原有 Laya 套件隔離。安裝時核對固定版本和 SHA-256，啟動後只讀本機檔案。

[Ollama Laya](https://ollama.com/library/laya) 採用 ModernBERT-large 判斷文字。直接處理影像的本機 `laya` 走 [Vega / Qwen3.5-0.8B](https://huggingface.co/nandakishorm/vega-U)。選用 Ollama Laya 時，影像只傳給使用者在設定選定的視覺引擎。第二階段把逐項證據交給本機 `/v1/systemone`。主機有[隔離套件](../scripts/ollama_laya.py)時優先使用，與其他本機分類器共用互斥鎖及釋放機制。一般安裝則檢查原本的 Ollama 僅連向本機，並核對版本和模型標籤。

未設定裝置的安裝預設使用 CPU FP32，逐題計算。這台 Jetson 使用 CUDA BF16 與[同圖批次推論](../scripts/laya_batch.py)。視覺編碼每張圖只做一次，每個問題各有獨立的因果序列及有效長度，保留原本的特徵層、候選項和棄答判斷。視覺分塊原本用的 Conv3d 每列恰好只有一塊，改以相同權重和偏差做線性投影。低精度計算仍可能產生分數差異。「設定 → 模型表現」在取得判斷後標出該次工作的裝置與精度，舊服務未回報時仍顯示「主機處理」。頁首的系統 GPU 包含桌面、瀏覽器和其他應用程式。定時模式的秒數表示每次完成後的等待時間。見[效率實測](ACCEPTANCE.md)。

[官方 Laya](https://huggingface.co/convaiinnovations/laya) 使用 Qwen3.5-0.8B 視覺骨幹。固定 [套件版本](../requirements-laya.txt)，直接使用該版本 VegaVision 及 Laya 選項轉換，省去第二份文字模型。預測集合不唯一或模型棄答時回傳 `abstained=true` 和 `probabilities=null`。第三方 Vision Laya GGUF 未接入。歷史實驗見 [STRUCTURED_DECISIONS](STRUCTURED_DECISIONS.md)。

`parallel_decision` 由已選視覺模型整理逐項證據，再交給 [Qwen2.5 文字分類器](../scripts/decision_model.py) 評分。兩階段會花較長時間，可能同時占用兩個模型的記憶體。Laya 和文字分類器共用一個按需建立的子程序，互切會釋放前一個。獨立的 Ollama 使用 `keep_alive`，預設 `num_ctx=2048`，Qwen3.5 和 Qwen3.6 關閉思考輸出。安裝及待機時間見 [部署步驟](SERVICE.md)。

### 本機分數

`person`、`baby`、`fire`、`smoke`、`pet` 可同時成立。嬰兒僅依可見表情與姿勢，寵物描述以貓狗為主。每類取多個固定描述的單位向量平均，另取中性場景作參考。畫面縮至 224×224，正規化後取圖像單位向量。令 `d` 為該類相似度減去中性相似度。

- 灰階標準差小於 3，或 `abs(d) < 0.01` 時棄答。`state=unknown`、`abstained=true`、`probabilities=null`。畫面顯示破折號。
- 其餘以正負號判定 present / absent。顯示值用 `sigmoid(50 × d)` 表示相對強弱，另一側取補數，unknown 欄為 0。各情境獨立，無須加總成 100%。
- 向量快取鍵包含模型檔特徵與固定文字。啟動時可先算文字向量，直播僅保留視覺編碼器。首次載入和暖機效能分開評估。參見 [離線測量](../scripts/benchmark_decisions.py)。

### 推論視窗與警報

每台相機在一輪成功推論中，為每個啟用的情境各產生一次結果。[判定器](../src/services/triggers.py)以相機、設定世代和情境 ID 分開保留結果。只計入模型選擇 present 且未棄答的結果。absent、unknown 和棄答各占一格且不命中。重複或過時的取樣、串流播放、重送狀態和無新畫面的輪次均不推進視窗。重啟監控、切換設定世代、移除來源或推論錯誤會重設相應的狀態。

固定看最近 5 次推論，預設累計命中 3 次就觸發。設定的靈敏度等級即所需命中次數。1 級最敏感，5 級最保守，命中可不連續。視窗尚未填滿但已達命中數時立即觸發。命中數低於要求就解除。例子「中、未中、中、未中、中」在第五次觸發，下一次未中時解除。視窗以推論次數計算，模型慢或多台相機輪流使用 GPU 不會把推論間隔誤算為未命中。

[分析程序](../src/services/analysis.py)以同一份判定控制紅框、[時間軸](../src/services/timeline.py)和事件錄影。首次觸發時回溯到視窗內最早的一次命中，快照取確認當下。持續觸發或重新觸發仍有共用命中時只延長原區間，每次命中只累計一次。解除後，以全新證據觸發時才建立下一筆。舊事件不重算。

[分數柱](../static/js/decisions.js)使用最新一次推論的 present 分數乘以 100，X 軸只保留啟用的情境。[警報圓點](../static/js/trigger-preview.js)與輔助文字依後端的 active 狀態顯示。圖表省略命中比例和歷史小格，前端不另行計數。

所有多情境結果都標示 `calibrated=false`。不得把分數宣稱為發生機率或把 unknown 當作安全。多情境通過觸發條件後才寫入時間軸，並為已啟用錄影的同來源建立事件。只有直接提示的二元風險路徑會依次數門檻與冷卻呼叫 [通知](../src/services/notifier.py)。

### Jev 同意與傳輸

[官方圖像說明](https://docs.typesafe.ai/images) 將此能力列為預覽。參照 [API 文件](https://docs.typesafe.ai/api)，傳送 `POST https://api.typesafe.ai/v1/systemone`，附 Bearer 金鑰及 `TypeSafe-Danger-Zone-Images: true`。每次請求使用隨機資產識別碼，將 JPEG base64 放進 `assets`，在 `state` 引用影像，並以 `questions` 指定每個情境的選項。僅接收完整且對應的 answers 及合法分布，逾時、拒絕或格式錯誤均中止該輪。無靜默轉送到其他模型。

1. 必須同時有 `ALLOW_JEV_IMAGES=1` 和非空 `TYPESAFE_API_KEY`。設定介面回報 configured，未測試金鑰時 `verified=false`。預設 `JEV_MODEL=jev-latest`。
2. 必須先暫停監控才能切入 Jev。單次與啟動監控都需明確同意並傳入 `cloud_source_id` 和整數 `cloud_epoch`，對應當下來源及 `analysis_epoch`。持續監控只傳送本次確認的來源，可附上明列的 `cloud_sources`。省略清單時僅傳焦點相機。斷線、重新註冊或稍後接入的其他相機不會自動取得傳送權限。
3. 在推論前重新檢查授權。切相機、來源離線切回 USB、暫停或重置設定會撤銷同意。已送達第三方的請求無法收回。重新開始須再次確認。測試採用 [HTTP 模擬和停用檢查](../tests/behavior/test_visual_decisions.py)，沒有對外傳送實拍影像。

## 全站單一模式與多鏡頭

[AnalysisWorker](../src/services/analysis.py) 在每輪開始時取得各上線來源的最新影格參照，沿用各自的擷取時間。沒有新影格的相機可略過。這是同一輪取樣，各相機沒有硬體對時。焦點相機使用原有來源讀取器，其餘手機與錄影共用 [ArchiveCapture](../src/services/archive_capture.py)。本機模型依序處理同一批來源，避免複製權重。Jev 本輪最多四個並行請求。一次分析只取焦點鏡頭。

畫面解說模式由[分析程序](../src/services/analysis.py)為每個來源保留最新一次完整解說。即使開頭是 YES 也不會計入命中。解說期間停用聲音觸發、簡訊與 Webhook，離開時還原原有設定。循環錄影繼續。即時推論文字開關在此模式只控制焦點相機是否逐字顯示，完整答案一律顯示在對應畫面上方。切換分析設定時清空舊結果。Qwen3-VL 透過 [Ollama](../src/adapters/ollama_client.py) 要求關閉思考模式，保留可見答案的輸出空間。

每台相機的完成時間、模式、延遲及觸發摘要透過 `source_results` 更新。焦點相機提供主畫面詳細結果與原有的直接提示通知，其餘相機各自寫入事件時間軸。失敗的背景鏡頭標示錯誤。暫停、切換或來源身分變更後捨棄舊結果。

## 排程與生命週期

| 條件 | 可觀察行為 |
| --- | --- |
| 單次與定時 | `trigger` 與監控共用非阻塞鎖。忙碌回 409。定時在一輪結束後才計算下次等待。 |
| 遠端首幀 | [frames.py](../src/shared/frames.py) 以條件變數等候可解碼遠端影格，最長約 7 秒。超過 3 秒的舊影格不可重用。 |
| 連續模式 | 需另開自動監控。以來源、世代與時間識別重複影格。沒有新影格時約 50 ms 後再查，佇列僅保留最新一張。 |
| 切換或暫停 | 清除可見風險、次數與歷史，遞增世代。舊結果、錯誤和文字串流不覆蓋新畫面。本機模式切換來源後可延續監控。 |
| 異常 | 推論例外停止自動分析，清除雲端授權並呈現失敗。尚無影格時顯示等待。更換引擎遇忙碌回 409，無法載入或儲存回 503，保留先前選擇。 |

取樣與編碼在鎖外。SigLIP 2 直接用唯讀 RGB，其他路徑才做 JPEG，Docker 預設最長邊 768。這個限制不降低播放解析度。焦點相機在記憶體最多保留最近 7 次推論的結果。錄影與推論互相獨立，參見 [帳號與錄影](ACCOUNTS_ARCHIVE.md)。

## 儲存位置

`temp/analysis-settings.json` 保存間隔與連續模式，`temp/decision-settings.json` 保存模式、情境、推論視窗與解說問題，`temp/engine-settings.json` 保存設定頁引擎與模型。重啟後自動監控預設關閉。Docker 的 `temp/` 位於容器內，實際掛載見 [RUNTIME](RUNTIME.md)。[PromptStore](../src/services/prompts.py) 維護提示與歷史。驗證由 [連續分析測試](../tests/unit/test_continuous_analysis.py)、[舊分類器測試](../tests/unit/test_decisions.py) 和 [BDD](BDD.md) 涵蓋。
