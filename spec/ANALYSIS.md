# 影像分析與事件

[排程器 AnalysisWorker](../src/services/analysis.py) 決定何時取畫面。[影像分類](../src/services/visual_decisions.py)、[直接提示](../src/pipelines/inference.py) 和 [文字分類](../src/services/decisions.py) 分別產生結果。[伺服器](../src/server.py) 只在 AnalysisThread 注入狀態、串流和錄影回呼。

## 無人值守的主機 CV

[Agent](AGENT_API.md) 可在啟用個人錄影後，明確指定該路由[主機取樣](../src/services/host_motion.py)。主機沿用錄影解碼器的 RGB 影格與擷取時間，縮成 160 × 90，約每 150 ms 檢查一次。不同硬體和解碼時間可能使取樣點與網頁不同。相同時間戳不重算，跨越 1.25 秒會重新起算。比對門檻、三段參考、閃光排除與平緩判定沿用下方規則。監控關閉時暫停，錄影設定更換或服務重啟會解除委派。主機接手後該帳號該路停止發放分頁寫入識別碼。

## CV 多時間間隔絕對差分

CV 回答「這段時間畫面有沒有變化」。預設在瀏覽器執行，與下方八種主機模型模式分開。[切換流程](../static/js/profiles.js)保留其他相機的分析模式和個人錄影。開啟監控後，可見分頁會為分派到 CV 的所有相機取樣，查看別路的 AI 分數時仍持續取樣。

### 取樣與比對

[取樣程式](../static/js/scene.js)每路約每 250 毫秒做一次事件判定，長邊最多 320 像素。沒有新畫面或上次比對尚未完成就略過。每路獨立使用媒體播放時間。首張只留存，之後每張與前一次取樣、最接近一秒前和兩秒前的畫面比對。相同時間的參考畫面只算一次。這使低幀率或掉幀時仍能按秒找參考畫面。

[MotionDetector](../static/js/scene-worker.js)單獨保留前一次取樣，另以至少 0.2 秒的間隔保存最多 12 張歷史畫面。時間倒退、重複或相隔超過 1.25 秒時清空歷史。演算法不保留固定背景，也不做鏡頭位移補償。鏡頭移動本身就是要偵測的變化。

### 連續變化熱圖

[ChangeMap](../static/js/scene-worker.js)只處理目前聚焦相機。每秒最多取 12 張新解碼畫面，與事件判定共用縮圖和 Worker。每個像素只取這次和上一次熱圖取樣的 RGB 平均絕對差，以當前敏感度門檻的一、二、三倍分為青、金、橙。低於門檻即透明。每次重畫整張圖，上一秒和兩秒前的參考影像只參與事件判定。

首張、換相機、時間不增或相隔超過 1.25 秒時不畫熱區。慢速來源有新畫面時按該路上次判定時間決定是否一併偵測。鏡頭移動後靜止，熱圖可以先清空，事件仍可能顯示「趨緩中」。[畫面配置](design.md#cv-畫面變化)將熱圖和 WebRTC 影像分開。

### 分數與區間

[AbsoluteDifference](../static/js/scene-worker.js)對每個像素取 R、G、B 三個通道差值的絕對值，再算平均。達到該級門檻才算命中。依近到遠，首次命中取權重 1、0.85 或 0.70，其他間隔每多命中一次加 0.12。下表是內部參數，介面只顯示敏感度名稱。

| 偵測敏感度 | 通道平均絕對差門檻（0 至 255） | 最低加權面積占比（相對取樣畫面） |
| --- | ---: | ---: |
| 極低 | 55 | 0.045 |
| 低 | 45 | 0.030 |
| 中（預設） | 36 | 0.018 |
| 高 | 27 | 0.009 |
| 極高 | 19 | 0.004 |

本次把舊版「極低」對應到「中」，舊版「中」對應到「極高」。同時降低對小幅亮度差與小面積變動的敏感度，保留五個等級及原本的時間確認機制。歷史區間仍顯示當時選用的等級。

分母取 6 與「取樣寬 × 高 × 面積占比」中的較大值。整體分數為像素權重總和除以分母。近期分數只計算與前一次取樣相比命中的像素數，沿用相同分母。

| 轉換 | 判斷與結果 |
| --- | --- |
| 平穩 → 變化中 | 連續兩次整體分數達 1，且排除中間那張畫面後再比對仍達 0.6。起點回溯至第一次達標，降低單張閃光與恢復原狀造成的誤判。 |
| 變化中 → 趨緩中 | 近期分數未達 0.6 持續至少 0.5 秒。長時間隔仍可支持原區間，若近期分數回升則恢復「變化中」。 |
| 異動 → 平穩 | 整體分數低於 0.6，且距上次達到 0.6 已滿 0.75 秒。結束本段，之後須重新確認才會開新段。 |

[測試](../tests/ui/scene.cjs)涵蓋相機平移、緩慢位移、人物停留、單幀閃光與不同取樣率。策略的 `extract` 產生特徵，`compare` 回傳整體與近期分數。時間判定與[異動保存](ACCOUNTS_ARCHIVE.md#cv-異動區間)由外層共用。SuperPoint 和光流法尚未實作，也沒有與絕對差分的 CPU、GPU 對照結果。

## 主機 AI 的兩大類別與八種模式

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

VLM 的 `direct` 只套用一個問題。監控頁和設定頁的[提示詞卡片](../static/js/prompt-cards.js)共用內建五題、具名卡片和近期問題。選取或儲存卡片會填入編輯欄，沿用該頁提交提示的流程，不切換至 JEV、不變更情境清單，也不覆寫 `describe` 的問題。[PromptStore](../src/services/prompts.py) 將具名卡片另存於 `data/private/prompt_cards.json`，獨立於 `data/risk_prompt.json` 和最近 50 題的 `data/prompt_history.json`。編輯或移除時核對舊內容，避免覆寫其他分頁的修改。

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

每台相機在一輪成功推論中，為每個啟用的情境各產生一次結果。[判定器](../src/services/triggers.py)以相機、設定世代和情境 ID 分開保留結果。先檢查原始 present 分數，再統計最近五次。模型選擇 present、未棄答，且有效分數大於或等於 `score_threshold / 100` 才算命中。門檻為 JEV 各路及各情境共用的 0 至 100 整數，未設定時採 50。低於門檻的 present 在判定歷史標為 `below`，仍保留原始評分。低分、缺分、absent、unknown 和棄答各占一格且不命中。重複或過時的取樣、串流播放、重送狀態和無新畫面的輪次均不推進視窗。重啟監控、切換設定世代、移除來源或推論錯誤會重設相應的狀態。

固定看最近 5 次推論，預設累計命中 3 次就觸發。[五段控制](../static/js/actions.js)與 CV 同向，左側低敏至右側敏感，JEV 依次需命中 5、4、3、2、1 次，無須連續。選取位置不顯示數字，圖表保留實際命中次數。視窗尚未填滿但已達命中數時立即觸發。命中數低於要求就解除。例子「中、未中、中、未中、中」在第五次觸發，下一次未中時解除。視窗以推論次數計算，模型慢或多台相機輪流使用 GPU 不會把推論間隔誤算為未命中。

[分析程序](../src/services/analysis.py)以同一份判定控制紅框、[時間軸](../src/services/timeline.py)和事件錄影。首次觸發時回溯到視窗內最早的一次命中，快照取確認當下。持續觸發或重新觸發仍有共用命中時只延長原區間，每次命中只累計一次。解除後，以全新證據觸發時才建立下一筆。舊事件不重算。

[分數柱](../static/js/decisions.js)使用最新一次推論的 present 分數乘以 100，X 軸只保留啟用的情境。[警報圓點](../static/js/trigger-preview.js)與輔助文字依後端的 active 狀態顯示。圖表以水平虛線標示門檻，圖例列出所需命中次數。前端顯示分數到小數第二位，判斷使用後端原始值。每路推論序號只在接受新影格結果時遞增，連續同分次數比較該路全部啟用情境的 present 分數。重送狀態不增加次數。

所有多情境結果都標示 `calibrated=false`。不得把分數宣稱為發生機率或把 unknown 當作安全。多情境通過觸發條件後才寫入時間軸，並為已啟用錄影的同來源建立事件。只有直接提示的二元風險路徑會依次數門檻與冷卻呼叫 [通知](../src/services/notifier.py)。[分析程序](../src/services/analysis.py)在第一次 YES 就建立事件。連續 YES 次數只決定何時發送簡訊或 Webhook，預設三次。其他回答會重設計數。

### Jev 同意與傳輸

[官方圖像說明](https://docs.typesafe.ai/images) 將此能力列為預覽。參照 [API 文件](https://docs.typesafe.ai/api)，傳送 `POST https://api.typesafe.ai/v1/systemone`，附 Bearer 金鑰及 `TypeSafe-Danger-Zone-Images: true`。每次請求使用隨機資產識別碼，將 JPEG base64 放進 `assets`，在 `state` 引用影像，並以 `questions` 指定每個情境的選項。僅接收完整且對應的 answers 及合法分布，逾時、拒絕或格式錯誤均中止該輪。無靜默轉送到其他模型。

1. 必須同時有 `ALLOW_JEV_IMAGES=1` 和非空 `TYPESAFE_API_KEY`。設定介面回報 configured，未測試金鑰時 `verified=false`。預設 `JEV_MODEL=jev-latest`。
2. 必須先暫停監控才能切入 Jev。單次與啟動監控都需明確同意並傳入 `cloud_source_id` 和整數 `cloud_epoch`，對應當下來源及 `analysis_epoch`。持續監控只傳送本次確認的來源，可附上明列的 `cloud_sources`。省略清單時僅傳焦點相機。斷線、重新註冊或稍後接入的其他相機不會自動取得傳送權限。
3. 在推論前重新檢查授權。切相機、來源離線切回 USB、暫停或重置設定會撤銷同意。已送達第三方的請求無法收回。重新開始須再次確認。測試採用 [HTTP 模擬和停用檢查](../tests/behavior/test_visual_decisions.py)，沒有對外傳送實拍影像。

## 多鏡頭分析與即時分數

[路由表](../src/services/camera_modes.py)將實際模型模式按來源 ID 存入 temp/camera-modes.json。新來源預設 CV，升級保留原主機已存設定。各相機可用不同模式，情境、平滑視窗規格、提示詞、VLM 引擎與排程由主機共用。只換焦點不發送來源切換請求。單獨改模式只清該路結果，共用設定變動才重設共同世代。

[AnalysisWorker](../src/services/analysis.py) 在每輪開始時取得各上線來源的最新影格參照，沿用各自的擷取時間。沒有新影格的相機可略過。這是同一輪取樣，各相機沒有硬體對時。主機指定相機使用原有來源讀取器，其餘手機與錄影共用 [ArchiveCapture](../src/services/archive_capture.py)。CV 與關閉的相機跳過主機模型。一般本機模型依序處理，TypeSafe Jev 每輪最多四個授權請求並行。單次分析只取主機指定來源。

畫面解說模式由[分析程序](../src/services/analysis.py)為每個來源保留最新一次完整解說。即使開頭是 YES 也不會計入命中。主機指定來源為解說時停用聲音觸發、簡訊與 Webhook，離開時還原原有設定。循環錄影繼續。即時推論文字開關在此模式只控制焦點相機是否逐字顯示，完整答案一律顯示在對應畫面上方。切換分析設定時清空舊結果。Qwen3-VL 透過 [Ollama](../src/adapters/ollama_client.py) 要求關閉思考模式，保留可見答案的輸出空間。

每台相機的完成時間、模式、分數、延遲與觸發視窗透過 `source_results` 更新。模型 FPS 取最近至多八次成功完成的單調時間，以間隔數除以首尾秒差，包含等待與排隊。首筆、失效或已暫停時顯示破折號。推論時間為模型請求耗時。主機指定來源保留直接提示通知，各路按自己的時間戳記寫入事件。多台相機時，其中一路失敗可獨立重試。

### 兩路 SmolVLM 合批

本機 CUDA 分類器支援合批且有兩路新影格、共用 1 至 5 個情境時，[分析程序](../src/services/analysis.py)在同一輪配對，不額外等待。單獨影格、CPU、超過五項情境、舊版服務或失敗時逐路處理。合批耗時是兩張共同請求的實測時間，每路 FPS 各計一次。預覽用的 CV 不送入模型。

[SmolVLM](../scripts/smolvlm_model.py)按相機排列影像特徵，再為各自的情境展開。鎖定版本的 Transformers 使用 `mm_encoder_outputs.image.pooler_output` 傳入影像特徵。舊參數會讓不同圖片產生固定分數。未知介面拒絕載入。2026-12-28 在 RTX 2080 Ti 上用[合成圖驗證](../tests/integration/smolvlm_pair.py)，確認兩圖有不同分數，正序和反序皆與單張推論一致。四情境、12 次暖機後測量，兩張逐路中位 231 ms，合批 212 ms。合成圖只驗證傳遞與分派。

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

`temp/analysis-settings.json` 保存間隔、連續模式與分析字幕偏好。新安裝和舊檔案未指定時，串流字幕預設開啟。畫面解說完成後的回答仍可查看。`temp/decision-settings.json` 保存模式、情境、分數門檻、推論視窗與解說問題，`temp/engine-settings.json` 保存設定頁引擎與模型。重啟後自動監控預設關閉。Docker 的 `temp/` 位於容器內，實際掛載見 [RUNTIME](RUNTIME.md)。[PromptStore](../src/services/prompts.py) 維護提示與歷史。驗證由 [連續分析測試](../tests/unit/test_continuous_analysis.py)、[舊分類器測試](../tests/unit/test_decisions.py) 和 [BDD](BDD.md) 涵蓋。
