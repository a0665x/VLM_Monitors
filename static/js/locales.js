window.UI_TRANSLATIONS = [
 ["Low sensitivity","低敏","低感度","낮은 감도"],
 ["Sensitive","敏感","高感度","높은 감도"],
 ["Higher sensitivity requires fewer hits to trigger an event.","越敏感，觸發事件所需的命中次數越少。","感度が高いほど、少ない検出回数でイベントが発生します。","감도가 높을수록 더 적은 감지 횟수로 이벤트가 발생합니다."],
 ["Consecutive YES answers before notifying","通知前需連續回答 YES 的次數","通知に必要な連続 YES 回数","알림에 필요한 연속 YES 횟수"],
 ["Only affects VLM notifications. The first YES already records the event.","只影響 VLM 的簡訊與 Webhook 通知。第一次 YES 就會記錄事件。","VLM の通知にのみ適用します。最初の YES でイベントを記録します。","VLM 알림에만 적용됩니다. 첫 YES에서 이벤트를 기록합니다."],
 ["Add model…","新增模型…","モデルを追加…","모델 추가…"],
 ["Browse Ollama vision models","前往 Ollama 視覺模型目錄","Ollama の視覚モデルを探す","Ollama 비전 모델 찾아보기"],
 ["In the new tab, pick a local model and size. Copy the name after ollama run, or paste the entire command here.","在新分頁選擇可在本機執行的模型和大小。複製 ollama run 後面的名稱，也可以直接貼上整行指令。","新しいタブでローカルモデルとサイズを選び、ollama run の後の名前かコマンド全体を貼り付けてください。","새 탭에서 로컬 모델과 크기를 선택하세요. ollama run 뒤의 이름이나 전체 명령을 붙여 넣으세요."],
 ["Ollama model name","Ollama 模型名稱","Ollama モデル名","Ollama 모델 이름"],
 ["Current layer","目前下載層","現在のレイヤー","현재 레이어"],
 ["Download progress","下載進度","ダウンロードの進行状況","다운로드 진행률"],
 ["Model not found. Check the name and size on Ollama.","找不到模型，請到 Ollama 核對名稱和大小。","モデルが見つかりません。Ollama で名前とサイズを確認してください。","모델을 찾을 수 없습니다. Ollama에서 이름과 크기를 확인하세요."],
 ["Not enough space on the host. Free up space and retry.","主機空間不足，請清出空間再試。","ホストの空き容量を増やしてから再試行してください。","호스트에 여유 공간을 확보한 후 다시 시도하세요."],
 ["Downloaded but unavailable for local vision. Check the model or refresh the list.","下載完成，但尚未確認支援本機影像分析。請確認模型或重新整理清單。","ダウンロード済みですが、ローカル画像解析には使用できません。モデルを確認するか一覧を更新してください。","다운로드했지만 로컬 이미지 분석에는 사용할 수 없습니다. 모델을 확인하거나 목록을 새로 고치세요."],
 ["Enter a local Ollama model name, for example molmo3:4b.","請輸入本機版 Ollama 模型名稱，例如 molmo3:4b。","ローカルの Ollama モデル名を入力してください（例 molmo3:4b）。","로컬 Ollama 모델 이름을 입력하세요. 예시 molmo3:4b."],
 ["No local vision models found. Choose Add model… from the Model menu.","尚無可用的本機視覺模型。請在「模型」選單選擇「新增模型…」。","ローカル視覚モデルがありません。「モデル」から「モデルを追加…」を選んでください。","로컬 비전 모델이 없습니다. 모델 메뉴에서 ‘모델 추가…’를 선택하세요."],
 ["Image similarity","影像語意變化","画像の意味の変化","이미지 의미 변화"],
 ["In this browser","本機瀏覽器","このブラウザ","이 브라우저"],
 ["Load vision model","載入影像模型","画像モデルを読み込む","이미지 모델 불러오기"],
 ["Resume with model","載入模型繼續","モデルを再読み込み","모델로 재개"],
 ["Stop sampling","停止取樣","サンプリングを停止","샘플링 중지"],
 ["Select the local vision model. Frames stay in this tab.","選擇本機模型，每 15 秒取一張。影像只在分頁內運算。","ローカルモデルを選択。15 秒ごとにこのタブで処理します。","로컬 모델을 선택하세요. 이 탭에서 15초마다 처리합니다."],
 ["Nearer circles indicate similar views. Larger circles indicate greater change.","圓心越近，畫面越相似。圓越大，與前一張差異越大。","近い円は似た画像、大きな円は前回との差が大きい画像です。","원이 가까울수록 비슷하고 클수록 이전 이미지와 다릅니다."],
 ["Earlier samples","較早","過去","이전"],
 ["Recent samples","較新","最近","최근"],
 ["Sample time","取樣時間","取得時刻","샘플 시간"],
 ["From previous","與前一張差異","前回との差","이전과 차이"],
 ["From start","與起點差異","最初との差","시작과 차이"],
 ["Previous sample","上一張","前の画像","이전 이미지"],
 ["Next sample","下一張","次の画像","다음 이미지"],
 ["View recording","查看錄影","録画を見る","녹화 보기"],
 ["How to read the circles","如何讀取圓圖","円の読み方","그래프 읽기"],
 ["Each circle represents a sample. Position approximates similarity in two dimensions. Values show cosine distance from 0 to 2.","一個圓代表一次取樣。圓心是高維向量的二維投影，位置只供參考。數值是原始向量的餘弦距離，範圍 0 至 2。","各円は取った画像を二次元に投影した近似です。値は元のベクトルのコサイン距離で 0〜2 です。","원은 각 샘플의 2차원 근사 투영입니다. 값은 원본 벡터의 코사인 거리로 0~2입니다."],
 ["Radius grows with the square root of the distance from the previous sample. Long views retain the largest changes.","半徑隨相鄰取樣距離的平方根增加。起點是視野內第一張。取樣密集時，各時段保留差異最大的一張。","半径は隣り合う画像の距離の平方根に比例して増えます。先頭は表示範囲内の最初の画像です。長期間では最大の変化を残します。","반지름은 이전 샘플과 거리의 제곱근에 따라 증가합니다. 범위 내 첫 이미지가 시작점이며 긴 구간에서는 가장 큰 변화를 유지합니다."],
 ["Loading vision model…","正在載入影像模型…","画像モデルを読み込み中…","이미지 모델 불러오는 중…"],
 ["Every 15 s","每 15 秒取樣","15 秒間隔","15초 간격"],
 ["No samples in this range","這段時間沒有取樣","この範囲にサンプルはありません","이 범위에 샘플이 없습니다"],
 ["Sampling stopped","已停止取樣，重新整理會清除紀錄。","停止中。再読み込みで履歴が消えます。","샘플링이 중지되었습니다. 새로고침하면 기록이 삭제됩니다."],
 ["Sampling image…","正在擷取影像向量…","画像を解析中…","이미지 벡터 추출 중…"],
 ["Image sampling failed. Reload the model.","取樣失敗，請重新載入模型。","処理失敗。モデルを再読み込みしてください。","샘플링에 실패했습니다. 모델을 다시 불러오세요."],
 ["Waiting for camera","等待相機畫面","カメラの映像を待機中","카메라 영상 대기 중"],
 ["Start monitoring before loading the model.","請先開啟智能監控，再載入影像模型。","監視をオンにしてからモデルを読み込んでください。","모니터링을 켠 후 모델을 불러오세요."],
 ["Model setup and memory","安裝與記憶體需求","インストールとメモリ","설치와 메모리"],
 ["Separate ViT encoder. Allow about 800 MiB extra RAM at startup. Install if missing.","另用 ViT 提取影像特徵，載入時約需額外 800 MiB 記憶體。若尚未安裝，請在專案目錄執行下方指令。","独立した ViT を使います。起動時に約 800 MiB の空きが必要です。未導入の場合は次のコマンドを実行します。","별도 ViT를 사용하며 시작할 때 약 800 MiB가 추가로 필요합니다. 설치 전이라면 다음 명령을 실행하세요."],
 ["Waiting for active monitoring","開啟智能監控後開始取樣","監視をオンにすると処理が始まります","모니터링을 켜면 시작합니다"],
 ["Choose the installed SigLIP 2 vision_model_fp16.onnx file.","請選擇專案安裝的 SigLIP 2 vision_model_fp16.onnx。","プロジェクトの SigLIP 2 vision_model_fp16.onnx を選んでください。","설치된 SigLIP 2 vision_model_fp16.onnx를 선택하세요."],
 ["Open over localhost or HTTPS.","請用 localhost 或 HTTPS 開啟。","localhost または HTTPS で開いてください。","localhost 또는 HTTPS에서 여세요."],
 ["Change intervals","異動區間","変化の時間帯","변화 구간"],
 ["Motion change","異動","変化","변화"],
 ["VLM answers","VLM 回答區間","VLM の回答履歴","VLM 응답 구간"],
 ["Yes · Y","是 Y","はい Y","예 Y"],
 ["No · N","否 N","いいえ N","아니요 N"],
 ["Answer","回答","回答","응답"],
 ["No answers in this range","這段時間沒有明確回答","この時間帯に明確な回答はありません","이 시간대에 확실한 응답이 없습니다"],
 ["No changes in this range","這段時間沒有異動","この時間帯に変化はありません","이 시간대에 변화가 없습니다"],
 ["This tab only","僅限本分頁","このタブのみ","이 탭만"],
 ["Only this tab keeps “No” answers","「否」僅保留在本分頁","「いいえ」はこのタブにのみ保持","‘아니요’는 이 탭에만 유지"],
 ["Download to the host. The current model stays active until you switch.","下載完成後，按「使用此模型」切換。","ホストにダウンロードします。切り替えるまで現在のモデルを使用します。","호스트로 다운로드합니다. 전환할 때까지 현재 모델을 사용합니다."],
 ["Use this model","使用此模型","このモデルを使う","이 모델 사용"],
 ["Copy command","複製指令","コマンドをコピー","명령 복사"],
 ["Command copied","已複製指令","コピーしました","명령 복사 완료"],
 ["Select Copy to copy this command.","請選擇「複製」以複製指令。","「コピー」を選んでください。","복사를 선택하세요."],
 ["No camera available","沒有可用的相機","カメラがありません","사용 가능한 카메라 없음"],
 ["Scene changes","畫面變化","映像の変化","화면 변화"],
 ["Detection sensitivity","偵測敏感度","検出感度","감지 민감도"],
 ["Very low","極低","最低","최저"],
 ["Low","低","低","낮음"],
 ["Medium","中","中","보통"],
 ["High","高","高","높음"],
 ["Very high","極高","最高","최고"],
 ["Change map","變化熱圖","変化マップ","변화 지도"],
 ["Activity","畫面狀態","映像の状態","화면 상태"],
 ["Stable","平穩","安定","안정"],
 ["Changing","變化中","変化中","변화 중"],
 ["Settling","趨緩中","安定化中","안정화 중"],
 ["Scene changed","畫面有變化","変化を検出","화면 변화 감지"],
 ["Subtle","微弱","弱","약함"],
 ["Strong","強烈","強","강함"],
 ["Keep this tab visible. Changes are saved for the camera you record.","請保持此分頁可見。正在錄影的相機會保存異動區間。","このタブを表示してください。録画中のカメラの変化区間を保存します。","이 탭을 표시하세요. 녹화 중인 카메라의 변화 구간이 저장됩니다."],
 ["Could not save changes to recordings. Check the connection.","異動區間未能寫入錄影紀錄，請檢查連線。","変化区間を保存できません。接続を確認してください。","변화 구간을 저장할 수 없습니다. 연결을 확인하세요."],
 ["Higher sensitivity picks up smaller changes. Camera movement also counts.","敏感度越高，越能察覺細微變化。移動鏡頭也會觸發偵測。","感度を上げると小さな変化も検出します。カメラの動きも検出します。","민감도가 높을수록 작은 변화도 감지합니다. 카메라 움직임도 감지됩니다."],
 ["Absolute difference · Multiple time intervals","絕對差分 · 多時間間隔比對","絶対差分 · 複数の時間間隔","절대 차분 · 다중 시간 간격"],
 ["Switch to CV preview?", "切換至 CV 預覽？", "CV プレビューに切り替えますか？", "CV 미리보기로 전환할까요?"],
 ["Pause host AI? CV runs while this tab is visible. Recording continues and saves change intervals.","要暫停全站 AI 監控嗎？CV 在此分頁可見時運作。錄影會繼續並保存異動區間。","ホストの AI 監視を一時停止しますか？このタブの表示中は CV が動作し、録画を続けて変化区間を保存します。","호스트 AI를 일시 중지할까요? 이 탭이 보일 때 CV가 실행됩니다. 녹화는 계속되며 변화 구간이 저장됩니다."],
 ["Pause and preview", "暫停並預覽", "一時停止してプレビュー", "일시 중지 후 미리보기"],
 ["Local preview", "分頁預覽", "ローカルプレビュー", "로컬 미리보기"],
 ["Could not read the video. Reconnect the camera.", "無法讀取畫面，請重新連線相機。", "映像を読み取れません。カメラを再接続してください。", "영상을 읽을 수 없습니다. 카메라를 다시 연결하세요."],
 ["Monitoring started on the host. CV preview stopped.", "主機已啟動監控，已停止 CV 預覽。", "ホストが監視を開始したため CV プレビューを終了しました。", "호스트에서 모니터링을 시작하여 CV 미리보기를 중지했습니다."],
 ["AI monitoring","AI 智能監控","AI 監視","AI 모니터링"],
 ["Alert sensitivity","靈敏度","感度","민감도"],
 ["Most sensitive","最敏感","高感度","가장 민감"],
 ["Most selective","最保守","低感度","가장 신중"],
 ["Model performance","模型表現","モデルの性能","모델 성능"],
 ["Latest run per model in this browser. GPU and RAM are system averages.","此瀏覽器各模型最近一次的統計。GPU 與 RAM 為整機平均。","このブラウザでの直近の実行。GPU と RAM はシステム全体の平均です。","이 브라우저에서 모델별로 마지막 실행한 통계입니다. GPU와 RAM은 시스템 평균입니다."],
 ["Last result","上次結果","前回の結果","최근 결과"],
 ["Waiting for the first completed inference.","等待第一筆推論結果","最初の推論結果を待っています","첫 추론 결과 대기 중"],
 ["Avg per frame","平均每幀","平均時間／フレーム","프레임당 평균"],
 ["Inferences/s","每秒推論","推論回数／秒","초당 추론"],
 ["{n} samples","{n} 筆","{n} 件","{n}개"],
 ["Turn on AI monitoring to see scores.","開啟 AI 智能監控後顯示分數","AI 監視をオンにしてスコアを表示","점수를 보려면 AI 모니터링을 켜세요"],

 ["Custom prompt · VLM", "自訂提示詞 · VLM", "カスタム指示 · VLM", "사용자 프롬프트 · VLM"],
 ["Describe image · VLM", "畫面解說 · VLM", "映像の説明 · VLM", "화면 설명 · VLM"],
 ["Laya · Local image decisions", "Laya · 本機影像判斷", "Laya · ローカル画像判定", "Laya · 로컬 이미지 판정"],
 ["Laya runs on this host. Uncertain answers are marked unknown.", "Laya 在本機判斷畫面，無法確定時會標示為未知。", "Laya はローカルで判定し、確信がない場合は不明と表示します。", "Laya는 로컬에서 분석하고 불확실한 경우 알 수 없음으로 표시합니다."],
 ["Describe the camera view", "畫面解說", "映像の説明", "화면 설명"],
 ["Ask about the image. Descriptions do not trigger alerts.", "輸入你想問的問題，留空會直接描述畫面。解說不會觸發警報。", "映像について質問できます。空欄の場合は映像を説明します。通知は行いません。", "화면에 대해 질문하세요. 비워 두면 화면을 설명합니다. 알림은 보내지 않습니다."],
 ["Describe what you see.", "例如，桌面上有哪些物品？", "例：机の上に何がありますか？", "예를 들어 책상 위에 무엇이 있나요?"],
 ["Description ready", "已完成畫面解說", "説明が完了しました", "화면 설명 완료"],
 ["Downloads to this host. Choose the installed model above to use it.", "模型會下載到這台主機。完成後，在上方選取模型即可使用。", "この端末に保存されます。完了後に上のリストから選んでください。", "이 호스트에 다운로드합니다. 완료 후 위에서 모델을 선택하세요."],
 ["Download model", "下載模型", "モデルをダウンロード", "모델 다운로드"],
 ["Downloading", "正在下載", "ダウンロード中", "다운로드 중"],
 ["Installed", "已安裝", "インストール済み", "설치됨"],
 ["Download failed. Check Ollama and available disk space.", "下載失敗，請確認 Ollama 服務和剩餘磁碟空間。", "Ollama とディスクの空き容量を確認してください。", "Ollama 및 디스크 공간을 확인하세요."],
 ["This model requires a newer version of Ollama.", "此模型需要更新版本的 Ollama。", "このモデルには新しい Ollama が必要です。", "이 모델을 사용하려면 Ollama를 업데이트하세요."],
 ["Choose an installed vision model.", "請選擇已安裝的視覺模型。", "インストール済みの視覚モデルを選択してください。", "설치된 비전 모델을 선택하세요."],
 ["Laya unavailable. Run ./run.sh decision-setup and ./run.sh decision-up.", "Laya 尚未就緒。請依序執行 ./run.sh decision-setup 和 ./run.sh decision-up。", "Laya の準備ができていません。./run.sh decision-setup と ./run.sh decision-up を実行してください。", "Laya가 준비되지 않았습니다. ./run.sh decision-setup 및 ./run.sh decision-up 을 실행하세요."],
 ["Vision model timed out. Choose a smaller model or retry.", "視覺模型回應逾時，請選小一點的模型或重試。", "応答がタイムアウトしました。小さいモデルを選ぶか、再試行してください。", "시간이 초과되었습니다. 더 작은 모델을 선택하거나 다시 시도하세요."],
 ["Vision model returned an empty answer", "視覺模型沒有輸出，請重試或更換模型。", "視覚モデルから回答がありません。", "비전 모델이 응답하지 않았습니다."],
 ["Enter 1–1000 characters.", "請輸入 1 至 1000 個字。", "1～1000 文字を入力してください。", "1~1000자를 입력하세요."],
 ["Laya image analysis failed. Check the local decision service.", "Laya 分析失敗，請檢查本機分類服務。", "Laya による分析が失敗しました。ローカルサービスを確認してください。", "Laya 분석에 실패했습니다. 로컬 서비스를 확인하세요."],
 ["Unavailable", "無法使用", "利用不可", "사용할 수 없음"],
 ["A model is already downloading.", "另一個模型正在下載。", "別のモデルをダウンロード中です。", "다른 모델을 다운로드하는 중입니다."],
 ["Install models on the Ollama host.", "請在運行 Ollama 的主機上安裝模型。", "Ollama のホストにインストールしてください。", "Ollama 호스트에 모델을 설치하세요."],

 [
  "Monitor",
  "監控",
  "モニター",
  "모니터"
 ],
 [
  "Connect phones",
  "手機連線",
  "スマホを接続",
  "휴대폰 연결"
 ],
 [
  "Settings",
  "設定",
  "設定",
  "설정"
 ],
 [
  "Language",
  "語言",
  "言語",
  "언어"
 ],
 [
  "Display language",
  "顯示語言",
  "表示言語",
  "표시 언어"
 ],
 [
  "Local AI monitoring",
  "本機 AI 監控",
  "ローカル AI 監視",
  "로컬 AI 모니터링"
 ],
 [
  "Live settings",
  "即時生效",
  "すぐに反映",
  "즉시 적용"
 ],
 [
  "Interface only. Prompts and model output stay unchanged.",
  "只變更介面語言，保留提示詞與模型輸出。",
  "表示言語のみ変更します。プロンプトとモデル出力は保持されます。",
  "화면 언어만 변경합니다. 프롬프트와 모델 출력은 유지됩니다."
 ],
 [
  "Service settings",
  "服務設定",
  "サービス設定",
  "서비스 설정"
 ],
 [
  "Inference engine",
  "推論引擎",
  "推論エンジン",
  "추론 엔진"
 ],
 [
  "Switch engines and models without restarting.",
  "切換引擎與模型，無須重新啟動。",
  "再起動せずにエンジンとモデルを切り替えます。",
  "재시작 없이 엔진과 모델을 전환합니다."
 ],
 [
  "Engine",
  "框架",
  "エンジン",
  "엔진"
 ],
 [
  "Model",
  "模型",
  "モデル",
  "모델"
 ],
 [
  "Apply engine & model",
  "套用設定",
  "エンジンとモデルを適用",
  "엔진 및 모델 적용",
  "套用引擎與模型"
 ],
 [
  "Checking…",
  "正在連線…",
  "確認中…",
  "확인 중…"
 ],
 [
  "Ready to apply",
  "引擎已就緒 · 可套用模型",
  "適用できます",
  "적용 가능"
 ],
 [
  "Start the engine and load a vision model first.",
  "尚未就緒，請先啟動引擎並載入視覺模型。",
  "先にエンジンを起動し、画像モデルを読み込んでください。",
  "먼저 엔진을 시작하고 비전 모델을 로드하세요."
 ],
 [
  "Connection failed. Try again.",
  "連線失敗，請稍後重試。",
  "接続できません。再試行してください。",
  "연결에 실패했습니다. 다시 시도하세요."
 ],
 [
  "Saved. The next analysis uses this engine.",
  "已儲存，下一次分析將使用此引擎。",
  "保存しました。次の分析から反映されます。",
  "저장되었습니다. 다음 분석부터 적용됩니다."
 ],
 [
  "Run on the host to start vLLM:",
  "vLLM 未啟動時，在主機執行",
  "vLLM の起動コマンド：",
  "호스트에서 vLLM 시작:"
 ],
 [
  "Unload the other engine's model first if GPU memory is limited.",
  "。單張顯示卡請先停止另一引擎的模型，避免顯存不足。",
  "GPU メモリが不足する場合は、先に他のモデルを停止してください。",
  "GPU 메모리가 부족하면 먼저 다른 엔진의 모델을 해제하세요."
 ],
 [
  "Analysis",
  "分析設定",
  "分析",
  "분석",
  "推論與頻率"
 ],
 [
  "Interval (s)",
  "分析間隔 (s)",
  "間隔（秒）",
  "간격 (초)"
 ],
 [
  "Live text overlay",
  "顯示分析字幕",
  "分析テキストを重ねて表示",
  "분석 텍스트 오버레이",
  "在影像上顯示即時推論文字"
 ],
 [
  "Notifications",
  "通知設定",
  "通知",
  "알림"
 ],
 [
  "Camera & audio",
  "相機與音訊",
  "カメラと音声",
  "카메라 및 오디오"
 ],
 [
  "Audio level detection",
  "聲音音量偵測",
  "音量検知",
  "음량 감지"
 ],
 [
  "Live view",
  "即時影像",
  "ライブ映像",
  "실시간 영상"
 ],
 [
  "Camera",
  "分析來源",
  "カメラ",
  "카메라"
 ],
 [
  "Results",
  "分析結果",
  "分析結果",
  "분석 결과"
 ],
 [
  "Controls",
  "監控操作",
  "操作",
  "제어"
 ],
 [
  "Start monitoring",
  "開始監控",
  "監視を開始",
  "모니터링 시작",
  "開始持續監控"
 ],
 [
  "Pause monitoring",
  "暫停監控",
  "監視を一時停止",
  "모니터링 일시 중지",
  "暫停持續監控"
 ],
 [
  "Continuous monitoring",
  "持續監控",
  "継続監視",
  "연속 모니터링"
 ],
 [
  "Not analyzed",
  "尚未分析",
  "未分析",
  "분석 전"
 ],
 [
  "Analyzing…",
  "正在分析",
  "分析中…",
  "분석 중…"
 ],
 [
  "Detection found",
  "偵測到目標",
  "対象を検出",
  "대상 감지"
 ],
 [
  "No detection",
  "未偵測到目標",
  "対象なし",
  "감지 없음"
 ],
 [
  "Analysis failed",
  "分析失敗",
  "分析に失敗",
  "분석 실패"
 ],
 [
  "Explanation",
  "判斷說明",
  "説明",
  "설명"
 ],
 [
  "Latency",
  "耗時",
  "処理時間",
  "처리 시간"
 ],
 [
  "Last analysis",
  "上次分析",
  "前回の分析",
  "마지막 분석"
 ],
 [
  "Choose a preset to begin.",
  "選擇情境後開始分析。",
  "プリセットを選択してください。",
  "프리셋을 선택하세요."
 ],
 [
  "What should we detect?",
  "偵測情境",
  "何を検出しますか？",
  "무엇을 감지할까요?",
  "你想留意什麼？"
 ],
 [
  "Select a preset",
  "點選卡片即可切換判斷條件",
  "プリセットを選択",
  "프리셋 선택"
 ],
 [
  "Person",
  "有人出現",
  "人物",
  "사람"
 ],
 [
  "People in view",
  "偵測畫面中的人",
  "画面内の人物",
  "화면 속 사람"
 ],
 [
  "Baby distress",
  "寶寶哭鬧",
  "赤ちゃんの異変",
  "아기 울음 징후"
 ],
 [
  "Visual cues only",
  "僅依表情與姿勢判斷",
  "表情と姿勢から判断",
  "표정과 자세로 판단"
 ],
 [
  "Fire",
  "火焰警示",
  "炎",
  "화재"
 ],
 [
  "Visible flames",
  "留意可見火焰",
  "見える炎",
  "보이는 불꽃"
 ],
 [
  "Smoke",
  "煙霧警示",
  "煙",
  "연기"
 ],
 [
  "Visible smoke",
  "留意可見煙霧",
  "見える煙",
  "보이는 연기"
 ],
 [
  "Pets",
  "寵物活動",
  "ペット",
  "반려동물"
 ],
 [
  "Cats and dogs",
  "貓狗是否進入畫面",
  "猫や犬",
  "고양이와 개"
 ],
 [
  "Custom",
  "自訂情境",
  "カスタム",
  "사용자 정의"
 ],
 [
  "Your own criteria",
  "寫下你想觀察的行為",
  "独自の条件",
  "나만의 감지 조건"
 ],
 [
  "Visual cues only. Verify important detections.",
  "僅依畫面判斷；重要結果請人工確認。",
  "画像からの判断です。重要な検出は確認してください。",
  "영상 기반 판단입니다. 중요한 감지 결과는 확인하세요.",
  "影像分析可能誤判。哭鬧情境只看畫面；聲音音量偵測可在設定另行開啟。"
 ],
 [
  "Prompt",
  "提示詞",
  "プロンプト",
  "프롬프트"
 ],
 [
  "Detection prompt",
  "判斷條件 / Prompt",
  "検出プロンプト",
  "감지 프롬프트"
 ],
 [
  "Prompt history",
  "提示詞歷史",
  "プロンプト履歴",
  "프롬프트 기록"
 ],
 [
  "Apply prompt",
  "套用提示詞",
  "プロンプトを適用",
  "프롬프트 적용"
 ],
 [
  "Applied",
  "已套用",
  "適用済み",
  "적용됨"
 ],
 [
  "Unsaved changes",
  "尚未套用",
  "未保存の変更",
  "저장되지 않은 변경",
  "尚未套用 · 按下方按鈕儲存"
 ],
 [
  "Loading…",
  "讀取中…",
  "読み込み中…",
  "불러오는 중…"
 ],
 [
  "Criteria applied",
  "偵測條件已套用",
  "条件を適用しました",
  "감지 조건 적용됨"
 ],
 [
  "Monitoring started",
  "已開始持續監控",
  "監視を開始しました",
  "모니터링 시작됨"
 ],
 [
  "Monitoring paused",
  "已暫停持續監控",
  "監視を一時停止しました",
  "모니터링 일시 중지됨"
 ],
 [
  "Analyzing this frame",
  "正在分析目前影像",
  "現在の映像を分析中",
  "현재 영상 분석 중"
 ],
 [
  "Connect a phone",
  "連接手機",
  "スマホを接続",
  "휴대폰 연결",
  "手機掃碼連線"
 ],
 [
  "Add a phone",
  "加入手機",
  "スマホを追加",
  "휴대폰 추가"
 ],
 [
  "Scan to view cameras",
  "掃碼查看相機",
  "スキャンしてカメラを見る",
  "스캔하여 카메라 보기",
  "手機掃碼，就能看所有相機"
 ],
 [
  "View cameras or share your phone camera.",
  "也可以把手機當作相機，分享給其他已連線的裝置。",
  "カメラを見るか、スマホの映像を共有できます。",
  "카메라를 보거나 휴대폰 카메라를 공유하세요."
 ],
 [
  "Connect your phone to the same Tailscale network.",
  "手機開啟 Tailscale，登入主機所在的網路。",
  "スマホを同じ Tailscale ネットワークに接続。",
  "휴대폰을 같은 Tailscale 네트워크에 연결하세요."
 ],
 [
  "Scan this code to view cameras.",
  "掃右側 QR code，進入「查看所有相機」。",
  "コードをスキャンしてカメラを表示。",
  "QR 코드를 스캔하여 카메라를 보세요."
 ],
 [
  "To stream, choose Share my camera.",
  "要提供影像，點「分享我的相機」。",
  "配信するには「カメラを共有」を選択。",
  "영상을 제공하려면 '내 카메라 공유'를 선택하세요."
 ],
 [
  "Open phone view ↗",
  "開啟手機頁面 ↗",
  "スマホ画面を開く ↗",
  "휴대폰 화면 열기 ↗"
 ],
 [
  "Having trouble connecting?",
  "手機連不上？",
  "接続できませんか？",
  "연결이 안 되나요?"
 ],
 [
  "Enable Tailscale and scan again. Check devices in",
  "先開啟 Tailscale，再掃一次。可到",
  "Tailscale を有効にして再スキャン。確認先：",
  "Tailscale을 켜고 다시 스캔하세요. 확인 위치:"
 ],
 [
  "Device admin",
  "裝置管理",
  "デバイス管理",
  "기기 관리"
 ],
 [
  "Check that both devices are online.",
  "確認主機與手機在線。",
  "両方のデバイスがオンラインか確認してください。",
  "호스트와 휴대폰이 온라인인지 확인하세요."
 ],
 [
  "Refresh",
  "重新檢查",
  "再確認",
  "다시 확인"
 ],
 [
  "Scan with your phone camera",
  "用手機相機掃描",
  "スマホのカメラでスキャン",
  "휴대폰 카메라로 스캔"
 ],
 [
  "Preparing QR code…",
  "正在準備 QR code…",
  "QR コードを準備中…",
  "QR 코드 준비 중…"
 ],
 [
  "Checking connection…",
  "正在確認連線…",
  "接続を確認中…",
  "연결 확인 중…"
 ],
 [
  "Ready to scan",
  "✓ 主機已就緒，可以掃碼加入",
  "スキャンできます",
  "스캔할 수 있습니다"
 ],
 [
  "Connect the host to display a QR code.",
  "完成主機連線後，這裡會顯示 QR code。",
  "ホストの接続後に QR コードが表示されます。",
  "호스트 연결 후 QR 코드가 표시됩니다."
 ],
 [
  "Unable to check the host. Refresh to retry.",
  "暫時無法確認主機，請按重新檢查。",
  "確認できません。再確認してください。",
  "호스트를 확인할 수 없습니다. 다시 확인하세요."
 ],
 [
  "Close",
  "關閉",
  "閉じる",
  "닫기"
 ],
 [
  "Monitor workspace",
  "監控工作台",
  "監視画面",
  "모니터링 화면"
 ],
 [
  "Share this camera",
  "分享此裝置相機",
  "このカメラを共有",
  "이 기기 카메라 공유"
 ],
 [
  "Add another phone",
  "加入其他手機",
  "スマホを追加",
  "다른 휴대폰 추가"
 ],
 [
  "Connection help",
  "連線引導",
  "接続ガイド",
  "연결 안내"
 ],
 [
  "View or share cameras",
  "查看或分享相機",
  "カメラを見る・共有する",
  "카메라 보기 및 공유",
  "查看相機，或分享你的畫面"
 ],
 [
  "Host and shared cameras, all here.",
  "主機相機與其他手機分享的影像，都在這裡。",
  "ホストとスマホの共有映像を表示します。",
  "호스트와 다른 휴대폰의 공유 영상을 볼 수 있습니다."
 ],
 [
  "All cameras",
  "所有相機",
  "すべてのカメラ",
  "모든 카메라",
  "查看所有相機"
 ],
 [
  "Share my camera",
  "分享我的相機",
  "カメラを共有",
  "내 카메라 공유"
 ],
 [
  "Cameras",
  "所有相機",
  "カメラ",
  "카메라"
 ],
 [
  "Select a camera to enlarge.",
  "主機與手機分享的即時影像。點相機名稱可放大觀看。",
  "カメラを選択して拡大。",
  "카메라를 선택하여 확대하세요."
 ],
 [
  "Enlarge & playback options",
  "放大觀看與播放設定",
  "拡大・再生設定",
  "확대 및 재생 설정"
 ],
 [
  "Playback",
  "播放方式",
  "再生方式",
  "재생 방식"
 ],
 [
  "WebRTC live",
  "WebRTC 即時",
  "WebRTC ライブ",
  "WebRTC 실시간"
 ],
 [
  "HLS compatibility",
  "HLS 相容模式",
  "HLS 互換モード",
  "HLS 호환 모드"
 ],
 [
  "AI analysis (optional)",
  "AI 分析（選用）",
  "AI 分析（任意）",
  "AI 분석 (선택)"
 ],
 [
  "Camera for analysis",
  "選擇要分析的相機",
  "分析するカメラ",
  "분석할 카메라"
 ],
 [
  "Use for AI analysis",
  "設為 AI 來源",
  "AI 分析に使用",
  "AI 분석에 사용",
  "交給主機 AI 監控"
 ],
 [
  "AI results",
  "查看主機分析結果",
  "AI 分析結果",
  "AI 분석 결과"
 ],
 [
  "Start sharing and allow camera access.",
  "按「開始分享」並允許使用相機，已登入的裝置就能觀看。",
  "共有を開始し、カメラへのアクセスを許可してください。",
  "공유를 시작하고 카메라 접근을 허용하세요.",
  "按「開始分享相機」並允許鏡頭。其他手機就能在「查看所有相機」看到這個畫面。"
 ],
 [
  "Camera name",
  "相機名稱",
  "カメラ名",
  "카메라 이름"
 ],
 [
  "Lens",
  "鏡頭",
  "カメラ",
  "렌즈"
 ],
 [
  "Rear camera",
  "後置鏡頭",
  "背面カメラ",
  "후면 카메라"
 ],
 [
  "Front camera",
  "前置鏡頭",
  "前面カメラ",
  "전면 카메라"
 ],
 [
  "Share microphone audio",
  "分享麥克風聲音",
  "マイク音声を共有",
  "마이크 오디오 공유"
 ],
 [
  "Start sharing",
  "開始分享",
  "共有を開始",
  "공유 시작",
  "開始分享相機"
 ],
 [
  "Stop sharing",
  "停止分享",
  "共有を停止",
  "공유 중지"
 ],
 [
  "Sharing starts only after you allow camera access.",
  "只在你按下開始並允許相機後分享。",
  "カメラを許可した後に共有が始まります。",
  "카메라 접근을 허용한 후 공유가 시작됩니다."
 ],
 [
  "Keep this page open and your screen awake.",
  "分享時請保持瀏覽器在前景、螢幕開啟。手機鎖屏或切換 App 可能中斷串流。停止會關閉鏡頭與麥克風。",
  "共有中はこのページを開き、画面をオンにしてください。",
  "공유 중에는 페이지와 화면을 켜 두세요."
 ],
 [
  "Host settings ↗",
  "主機設定 ↗",
  "ホスト設定 ↗",
  "호스트 설정 ↗",
  "主機管理與 AI 設定 ↗"
 ],
 [
  "You can watch other cameras while sharing.",
  "查看與分享可以同時使用。分享中切換上方頁籤，不會停止相機。",
  "共有しながら他のカメラを見ることができます。",
  "공유하면서 다른 카메라도 볼 수 있습니다."
 ],
 [
  "Invite a phone",
  "讓另一支手機加入",
  "スマホを招待",
  "휴대폰 초대"
 ],
 [
  "Connect to the same Tailscale network, then scan.",
  "對方先開啟 Tailscale 並登入同一個網路，再掃碼。",
  "同じ Tailscale ネットワークに接続してスキャン。",
  "같은 Tailscale 네트워크에 연결한 후 스캔하세요."
 ],
 [
  "Connected to host",
  "已連上主機",
  "ホストに接続済み",
  "호스트 연결됨"
 ],
 [
  "Host connected. Enable Tailscale sharing.",
  "已連上主機 · Tailscale 分享尚未就緒",
  "ホスト接続済み。Tailscale 共有を有効にしてください。",
  "호스트에 연결되었습니다. Tailscale 공유를 활성화하세요."
 ],
 [
  "Host unavailable. Check Tailscale.",
  "無法連到主機 · 請確認 Tailscale 與主機服務",
  "ホストに接続できません。Tailscale を確認。",
  "호스트에 연결할 수 없습니다. Tailscale을 확인하세요."
 ],
 [
  "No video yet",
  "尚未分享影像",
  "映像待ち",
  "영상 대기 중"
 ],
 [
  "Not streaming yet",
  "這台相機尚未提供影像",
  "このカメラは配信していません",
  "이 카메라는 아직 공유 중이 아닙니다"
 ],
 [
  "Start sharing on the camera device.",
  "請在提供影像的裝置上開始分享，並保持頁面開啟。",
  "カメラ端末で共有を開始してください。",
  "카메라 기기에서 공유를 시작하세요."
 ],
 [
  "Playing · WebRTC",
  "正在播放 · WebRTC 即時影像",
  "再生中 · WebRTC",
  "재생 중 · WebRTC"
 ],
 [
  "Playing · HLS (may be delayed)",
  "正在播放 · HLS 相容模式可能有數秒延遲",
  "再生中 · HLS（遅延あり）",
  "재생 중 · HLS (지연 가능)"
 ],
 [
  "Connecting video. Try HLS if needed.",
  "WebRTC 正在連線；若一直沒有影像，切換 HLS 相容模式並檢查 Tailscale。",
  "映像に接続中。必要に応じて HLS を選択。",
  "영상 연결 중입니다. 필요하면 HLS를 선택하세요."
 ],
 [
  "Allow camera access in your browser.",
  "請允許瀏覽器使用相機…",
  "ブラウザのカメラアクセスを許可してください。",
  "브라우저의 카메라 접근을 허용하세요."
 ],
 [
  "Camera on. Connecting…",
  "鏡頭已開啟，正在建立私人 WebRTC 連線…",
  "カメラ起動済み。接続中…",
  "카메라가 켜졌습니다. 연결 중…"
 ],
 [
  "Sharing · visible to other phones",
  "正在分享 · 其他手機已可在相機清單選擇這台裝置",
  "共有中 · 他のスマホから視聴できます",
  "공유 중 · 다른 휴대폰에서 볼 수 있습니다"
 ],
 [
  "Stopped. Camera and microphone are off.",
  "已停止分享，鏡頭與麥克風已關閉。",
  "停止しました。カメラとマイクはオフです。",
  "공유가 중지되었습니다. 카메라와 마이크가 꺼졌습니다."
 ],
 [
  "Three steps to connect",
  "三步完成連線",
  "接続の3ステップ",
  "연결하는 세 단계"
 ],
 [
  "Enable Tailscale",
  "開啟 Tailscale",
  "Tailscale を有効にする",
  "Tailscale 켜기"
 ],
 [
  "Check your devices",
  "確認裝置在線",
  "デバイスを確認",
  "기기 확인"
 ],
 [
  "View or share",
  "回來觀看或分享",
  "見る・共有する",
  "보기 또는 공유"
 ],
 [
  "Check connection",
  "重新檢查連線",
  "接続を再確認",
  "연결 다시 확인"
 ],
 [
  "Tailscale devices ↗",
  "Tailscale 裝置管理 ↗",
  "Tailscale デバイス ↗",
  "Tailscale 기기 관리 ↗"
 ],
 [
  "Install Tailscale and connect to the host's network.",
  "手機安裝 Tailscale，登入與主機相同的 Tailnet，開啟 VPN 連線。",
  "Tailscale をインストールし、ホストと同じネットワークに接続。",
  "Tailscale을 설치하고 호스트와 같은 네트워크에 연결하세요."
 ],
 [
  "Ask your administrator to check",
  "可請管理員到",
  "管理者に確認を依頼：",
  "관리자에게 확인 요청:"
 ],
 [
  "Confirm both devices are online and allowed to connect.",
  "確認主機與手機在線及存取權限。此頁不會讀取你的管理帳號。",
  "両方の端末の接続状態と権限を確認してください。",
  "두 기기의 온라인 상태와 연결 권한을 확인하세요."
 ],
 [
  "This page confirms host access, not your phone's VPN status.",
  "連到本頁代表可存取主機；瀏覽器無法直接檢查手機是否開啟 Tailscale。影像若連不上，可先切換「相容模式」。",
  "このページはホストへの接続を確認します。VPN 状態は確認できません。",
  "이 페이지는 호스트 연결을 확인하며 휴대폰 VPN 상태는 확인할 수 없습니다."
 ],
 [
  "If the link won't open, enable Tailscale and scan again.",
  "若完全打不開掃碼網址，先開啟 Tailscale 再掃一次。WebRTC 需要 Tailnet 允許連到主機的 UDP／TCP 8189。",
  "開けない場合は Tailscale を有効にして再スキャン。",
  "링크가 열리지 않으면 Tailscale을 켜고 다시 스캔하세요."
 ],
 [
  "Sharing continues while you view other cameras.",
  "相機正在分享；你可以切換到「查看所有相機」，分享會繼續。",
  "他のカメラを見ている間も共有は続きます。",
  "다른 카메라를 보는 동안에도 공유가 계속됩니다."
 ],
 [
  "AI uses one shared camera. Start analysis on the host.",
  "切換觀看不影響其他手機。AI 目前共用一個分析來源；交給主機後，請到主機工作台啟動分析。",
  "AI は1台のカメラを共用します。ホストで分析を開始してください。",
  "AI는 하나의 카메라를 공유합니다. 호스트에서 분석을 시작하세요."
 ],
 [
  "No analysis yet.",
  "主機尚未產生分析結果。",
  "分析結果はまだありません。",
  "아직 분석 결과가 없습니다."
 ],
 [
  "Host is analyzing…",
  "主機正在分析…",
  "ホストが分析中…",
  "호스트 분석 중…"
 ],
 [
  "Connected",
  "已連線",
  "接続済み",
  "연결됨"
 ],
 [
  "Disconnected",
  "未連線",
  "未接続",
  "연결 끊김"
 ],
 [
  "Connecting...",
  "連線中…",
  "接続中…",
  "연결 중…"
 ],
 [
  "Monitoring",
  "分析中",
  "分析対象",
  "분석 대상"
 ],
 [
  "Monitor",
  "選為分析來源",
  "分析対象にする",
  "분석 대상으로 선택"
 ],
 [
  "MONITORED",
  "AI 來源",
  "AI 対象",
  "AI 대상"
 ],
 [
  "ONLINE",
  "在線",
  "オンライン",
  "온라인"
 ],
 [
  "OFFLINE",
  "離線",
  "オフライン",
  "오프라인"
 ],
 [
  "Disconnect",
  "移除來源",
  "接続を解除",
  "연결 해제"
 ],
 [
  "Enable SMS Alerts",
  "啟用簡訊通知",
  "SMS 通知",
  "SMS 알림"
 ],
 [
  "Enable Webhook",
  "啟用 Webhook",
  "Webhook を有効化",
  "Webhook 활성화"
 ],
 [
  "Video Device",
  "影像裝置",
  "映像デバイス",
  "영상 장치"
 ],
 [
  "Audio Device",
  "音訊裝置",
  "音声デバイス",
  "오디오 장치"
 ],
 [
  "Enable Microphone (RTSP)",
  "啟用麥克風",
  "マイクを有効化",
  "마이크 활성화"
 ],
 [
  "Apply & Restart Camera",
  "套用並重啟相機",
  "適用してカメラを再起動",
  "적용 및 카메라 재시작"
 ],
 [
  "Save Configuration",
  "儲存設定",
  "設定を保存",
  "설정 저장"
 ],
 [
  "Auth Token",
  "驗證憑證",
  "認証トークン",
  "인증 토큰"
 ],
 [
  "From Number",
  "發送號碼",
  "送信元番号",
  "발신 번호"
 ],
 [
  "To Number",
  "接收號碼",
  "送信先番号",
  "수신 번호"
 ],
 [
  "Custom Message",
  "通知內容",
  "通知内容",
  "알림 내용"
 ],
 [
  "Webhook URL",
  "Webhook 網址",
  "Webhook URL",
  "Webhook URL"
 ],
 [
  "Alert Cooldown (s)",
  "通知間隔（秒）",
  "通知間隔（秒）",
  "알림 간격 (초)"
 ],
 [
  "Select from history...",
  "選擇歷史提示詞",
  "履歴から選択…",
  "기록에서 선택…"
 ],
 [
  "Running...",
  "執行中…",
  "実行中…",
  "실행 중…"
 ],
 [
  "Host camera",
  "本機相機",
  "ホストカメラ",
  "호스트 카메라"
 ],
 [
  "Analysis failed. Try again.",
  "分析無法完成，請重試。",
  "分析できません。再試行してください。",
  "분석하지 못했습니다. 다시 시도하세요."
 ],
 [
  "Select an engine and model.",
  "請選擇引擎與模型",
  "エンジンとモデルを選択してください。",
  "엔진과 모델을 선택하세요."
 ],
 [
  "Analysis is busy. Wait before switching.",
  "推論執行中，請暫停監控並等待完成後切換",
  "分析中です。完了後に切り替えてください。",
  "분석 중입니다. 완료 후 전환하세요."
 ],
 [
  "Engine unavailable. Previous settings kept.",
  "引擎未就緒或找不到所選模型；原設定已保留",
  "エンジンが利用できません。設定は保持されました。",
  "엔진을 사용할 수 없습니다. 이전 설정이 유지됩니다."
 ],
 [
  "Could not connect or save settings.",
  "無法連線或儲存設定；請確認引擎服務",
  "接続または保存に失敗しました。",
  "연결 또는 설정 저장에 실패했습니다."
 ],
 [
  "Choose a preset",
  "DETECTION SCENARIOS",
  "プリセットを選択",
  "프리셋 선택"
 ],
 [
  "Preferences",
  "PREFERENCES",
  "環境設定",
  "환경 설정"
 ],
 [
  "Private access",
  "PRIVATE ACCESS",
  "プライベート接続",
  "비공개 연결"
 ],
 [
  "Live",
  "LIVE VIEW",
  "ライブ",
  "라이브"
 ],
 [
  "Phone camera",
  "手機相機",
  "スマホカメラ",
  "휴대폰 카메라"
 ],
 [
  "Live",
  "影像在線",
  "配信中",
  "영상 연결됨"
 ],
 [
  "Waiting for video",
  "等待影像",
  "映像を待機中",
  "영상 대기 중"
 ],
 [
  "Checking status",
  "狀態待確認",
  "状態を確認中",
  "상태 확인 중"
 ],
 [
  "Waiting",
  "等待分享",
  "共有を待機中",
  "공유 대기 중"
 ],
 [
  "Enlarge",
  "放大觀看",
  "拡大",
  "확대"
 ],
 [
  "None selected",
  "未選擇",
  "未選択",
  "선택 안 됨"
 ],
 [
  "Monitoring",
  "持續監控中",
  "監視中",
  "모니터링 중"
 ],
 [
  "Paused",
  "已暫停",
  "停止中",
  "일시 정지"
 ],
 [
  "Analyzing…",
  "主機正在分析…",
  "分析中…",
  "분석 중…"
 ],
 [
  "No analysis yet.",
  "主機尚未產生分析結果。",
  "分析結果はまだありません。",
  "아직 분석 결과가 없습니다."
 ],
 [
  "Analyzing current frame",
  "正在分析目前影像",
  "現在の映像を分析中",
  "현재 영상 분석 중"
 ],
 [
  "Monitoring started",
  "已開始持續監控",
  "監視を開始しました",
  "모니터링 시작됨"
 ],
 [
  "Monitoring paused",
  "已暫停持續監控",
  "監視を停止しました",
  "모니터링 일시 정지됨"
 ],
 [
  "Prompt applied",
  "偵測條件已套用",
  "条件を適用しました",
  "조건 적용됨"
 ],
 [
  "Service unavailable. Try again.",
  "服務暫時無法使用",
  "サービスを利用できません。再試行してください。",
  "서비스를 사용할 수 없습니다. 다시 시도하세요."
 ],
 [
  "Playback failed. Check the camera or try WebRTC.",
  "相容播放失敗，請確認來源仍在線，或切回 WebRTC。",
  "再生できません。カメラを確認するか WebRTC をお試しください。",
  "재생에 실패했습니다. 카메라를 확인하거나 WebRTC를 사용하세요."
 ],
 [
  "HLS is unavailable in this browser. Use WebRTC.",
  "此瀏覽器不支援 HLS，請使用 WebRTC。",
  "このブラウザは HLS 非対応です。WebRTC を使用してください。",
  "이 브라우저는 HLS를 지원하지 않습니다. WebRTC를 사용하세요."
 ],
 [
  "Media service unavailable. Run ./run.sh local-restart on the host.",
  "媒體通道狀態尚未就緒。啟用 Tailscale Serve 後，請在主機執行 ./run.sh local-restart。",
  "メディアサービスが利用できません。ホストで ./run.sh local-restart を実行してください。",
  "미디어 서비스가 준비되지 않았습니다. 호스트에서 ./run.sh local-restart를 실행하세요."
 ],
 [
  "Camera sharing needs HTTPS. Open the QR code link.",
  "分享相機需要 HTTPS；請使用 QR code 的私人網址。",
  "カメラ共有には HTTPS が必要です。QR コードのリンクを開いてください。",
  "카메라 공유에는 HTTPS가 필요합니다. QR 코드 링크를 여세요."
 ],
 [
  "H264 encoding unavailable. Use a recent Safari or Chrome.",
  "此瀏覽器缺少 H264 相機編碼，請使用新版 Safari 或 Chrome。",
  "H264 非対応です。最新の Safari または Chrome を使用してください。",
  "H264 인코딩을 지원하지 않습니다. 최신 Safari 또는 Chrome을 사용하세요."
 ],
 [
  "Camera registration failed. Stop sharing and retry.",
  "影像已連接，但來源登記失敗，請停止後重試。",
  "カメラの登録に失敗しました。共有を停止して再試行してください。",
  "카메라 등록에 실패했습니다. 공유를 중지하고 다시 시도하세요."
 ],
 [
  "Connection lost. Retrying; check Tailscale.",
  "影像連線中斷，正在重試。請檢查 Tailscale；",
  "接続が切れました。再接続中です。Tailscale を確認してください。",
  "연결이 끊겼습니다. 재연결 중입니다. Tailscale을 확인하세요."
 ],
 [
  "Allow camera access in browser settings, then start again.",
  "相機權限未允許。請在瀏覽器設定允許相機，再按開始。",
  "ブラウザ設定でカメラを許可し、再度開始してください。",
  "브라우저 설정에서 카메라를 허용한 후 다시 시작하세요."
 ],
 [
  "Keep this page open. Backgrounding may pause the camera.",
  "頁面已移到背景，手機可能暫停相機。回到前景後請確認其他装置仍可觀看。",
  "このページを開いたままにしてください。バックグラウンドではカメラが停止することがあります。",
  "이 페이지를 열어 두세요. 백그라운드에서는 카메라가 일시 정지될 수 있습니다."
 ],
 [
  "Could not check sharing. Try again.",
  "無法讀取分享狀態，請重新檢查。",
  "共有状態を確認できません。再試行してください。",
  "공유 상태를 확인할 수 없습니다. 다시 시도하세요."
 ],
 [
  "Monitoring paused",
  "尚未開始持續監控",
  "監視は停止中です",
  "모니터링 일시 정지됨"
 ],
 [
  "Cameras",
  "相機",
  "カメラ",
  "카메라"
 ],
 [
  "Choose this device's role",
  "此裝置用途",
  "この端末の用途",
  "이 장치의 역할"
 ],
 [
  "Main navigation",
  "Main navigation",
  "メインナビゲーション",
  "주 메뉴"
 ],
 [
  "Engine updated. Ready for the next analysis.",
  "推論引擎已更新，等待下次分析。",
  "エンジンを更新しました。次の分析から適用します。",
  "엔진이 업데이트되었습니다. 다음 분석부터 적용됩니다."
 ],
 [
  "Auto analysis disabled.",
  "已暫停自動分析。",
  "自動分析は停止中です。",
  "자동 분석이 중지되었습니다."
 ],
 [
  "Analysis mode",
  "分析模式",
  "分析モード",
  "분석 모드"
 ],
 [
  "Mode",
  "模式",
  "モード",
  "모드"
 ],
 [
  "Single scenario · Vision",
  "單一情境 · 視覺分析",
  "単一シナリオ · 視覚分析",
  "단일 상황 · 시각 분석"
 ],
 [
  "Multi-scenario · Parallel classifier",
  "多情境 · 平行分類",
  "複数シナリオ · 並列分類",
  "다중 상황 · 병렬 분류"
 ],
 [
  "Vision observations → Qwen 1.5B → scenario scores.",
  "影像觀察 → Qwen 1.5B → 情境分數。",
  "映像の観察 → Qwen 1.5B → シナリオ別スコア。",
  "영상 관찰 → Qwen 1.5B → 상황별 점수."
 ],
 [
  "Multi-scenario classification",
  "多情境分類",
  "複数シナリオの分類",
  "다중 상황 분류"
 ],
 [
  "Apply analysis mode",
  "套用分析模式",
  "分析モードを適用",
  "분석 모드 적용"
 ],
 [
  "Check service",
  "檢查服務",
  "サービスを確認",
  "서비스 확인"
 ],
 [
  "Decision service ready",
  "分類服務已就緒",
  "分類サービス準備完了",
  "분류 서비스 준비됨"
 ],
 [
  "Start the decision service: ./run.sh decision-up",
  "請啟動分類服務：./run.sh decision-up",
  "分類サービスを起動：./run.sh decision-up",
  "분류 서비스 시작: ./run.sh decision-up"
 ],
 [
  "Analysis mode updated.",
  "分析模式已更新。",
  "分析モードを更新しました。",
  "분석 모드가 업데이트되었습니다."
 ],
 [
  "Probability trends",
  "機率曲線",
  "確率の推移",
  "확률 추이"
 ],
 [
  "Present",
  "有",
  "あり",
  "있음"
 ],
 [
  "Absent",
  "無",
  "なし",
  "없음"
 ],
 [
  "Unknown",
  "不確定",
  "不明",
  "불확실"
 ],
 [
  "Analysis unavailable. Previous curves are historical.",
  "分析無法完成；曲線僅為過去結果。",
  "分析できません。グラフは過去の結果です。",
  "분석할 수 없습니다. 그래프는 이전 결과입니다."
 ],
 [
  "Scores ready",
  "分數已更新",
  "スコア更新済み",
  "점수 업데이트됨"
 ],
 [
  "Vision",
  "視覺",
  "視覚",
  "시각"
 ],
 [
  "Classification",
  "分類",
  "分類",
  "분류"
 ],
 [
  "Total",
  "合計",
  "合計",
  "합계"
 ],
 [
  "Keep at least one scenario selected.",
  "請至少保留一個情境。",
  "少なくとも1つ選択してください。",
  "상황을 하나 이상 선택하세요."
 ],
 [
  "Insufficient visual evidence",
  "影像證據不足",
  "映像の根拠が不足しています",
  "영상 근거가 부족합니다"
 ],
 [
  "Scenario scores",
  "情境分數",
  "シナリオ別スコア",
  "상황별 점수"
 ],
 [
  "Relative score (0–100)",
  "相對分數（0–100）",
  "相対スコア（0–100）",
  "상대 점수 (0–100)"
 ],
 [
  "Analysis unavailable. Try again.",
  "分析無法完成，請重試。",
  "分析できません。再試行してください。",
  "분석할 수 없습니다. 다시 시도하세요."
 ],
 [
  "Each bar shows the probability of that event being present. — means insufficient evidence.",
  "每欄代表該情境「有」的機率；— 表示證據不足。",
  "各棒は事象が存在する確率です。— は根拠不足。",
  "각 막대는 해당 상황이 존재할 확률입니다. —는 근거 부족입니다."
 ],
 [
  "Full distribution",
  "完整分佈",
  "全体の分布",
  "전체 분포"
 ],
 [
  "Scenario",
  "情境",
  "シナリオ",
  "상황"
 ],
["System GPU", "系統 GPU", "システム GPU", "시스템 GPU"],
["Includes desktop, browser and AI activity", "包含桌面、瀏覽器與 AI 的用量", "デスクトップ、ブラウザー、AI の使用量を含む", "데스크톱, 브라우저 및 AI 사용량 포함"],
["Multiple scenarios · select one or more", "多情境 · 可複選", "複数シナリオ · 複数選択可", "여러 상황 · 복수 선택 가능"],
["Single scenario · select one card", "單情境 · 選一張卡片", "単一シナリオ · 1 枚選択", "단일 상황 · 카드 하나 선택"],
["Classifier unavailable. Start it or switch to Single scenario.", "分類服務未啟動，請啟動服務或切回單情境。", "分類サービスを起動するか、単一シナリオに切り替えてください。", "분류 서비스를 시작하거나 단일 상황으로 전환하세요."]
,
["Updating scores…", "正在更新分數…", "スコアを更新中…", "점수 업데이트 중…"],
["Candidate scores", "候選分數", "候補スコア", "후보 점수"]
,
["Saved moments", "已儲存片段", "保存したシーン", "저장된 장면"],
["Keep scene changes. Replay the moments that matter.", "保留場景變化，回看重要時刻。", "シーンの変化を保存し、大切な瞬間を再生。", "장면 변화를 저장하고 중요한 순간을 다시 보세요."],
["My timelapse", "我的縮時影片", "マイタイムラプス", "내 타임랩스"],
["Free · 1 camera", "免費 · 1 個相機", "無料 · カメラ 1 台", "무료 · 카메라 1대"],
["Save timelapse", "儲存縮時", "タイムラプスを保存", "타임랩스 저장"],
["Changed scenes are saved more often. Similar scenes are condensed. AI events keep nearby frames.", "變化畫面優先保留，相似畫面精簡儲存，AI 事件加存前後畫面。", "変化した場面を優先して保存。類似場面を圧縮し、AI イベントの前後を保存。", "변화한 장면을 우선 저장하고 유사 장면은 줄이며 AI 이벤트 전후를 보존합니다."],
["Download a day", "下載每日縮時", "日別ダウンロード", "일별 다운로드"],
["The timestamp shows the original capture time in UTC.", "時間戳顯示原始拍攝時間（UTC）。", "タイムスタンプは元の撮影時刻（UTC）です。", "타임스탬프는 원래 촬영 시간(UTC)입니다."],
["Day (UTC)", "日期（UTC）", "日付（UTC）", "날짜(UTC)"],
["Create MP4", "製作 MP4", "MP4 を作成", "MP4 만들기"],
["Download MP4", "下載 MP4", "MP4 をダウンロード", "MP4 다운로드"],
["Frame timestamps (JSON)", "逐格時間紀錄（JSON）", "フレーム時刻（JSON）", "프레임 시간(JSON)"],
["Event timeline", "事件時間軸", "イベント履歴", "이벤트 타임라인"],
["Events come from AI analysis of the selected camera.", "事件來自所選相機的 AI 分析。", "選択したカメラの AI 分析によるイベントです。", "선택한 카메라의 AI 분석 이벤트입니다."],
["Back to monitor", "回到監控", "モニターに戻る", "모니터로 돌아가기"],
["Retention", "保留期限", "保存期間", "보존 기간"],
["days", "天", "日", "일"],
["Host storage", "主機儲存", "ホスト保存", "호스트 저장"],
["saved frames", "已存畫面", "保存フレーム", "저장된 프레임"],
["Creating video…", "正在製作影片…", "動画を作成中…", "동영상 만드는 중…"],
["Video ready", "影片已完成", "動画の準備完了", "동영상 준비 완료"],
["Video export failed", "影片匯出失敗", "動画の書き出し失敗", "동영상 내보내기 실패"],
["No saved events yet.", "尚無儲存事件。", "保存イベントはありません。", "저장된 이벤트가 없습니다."],
["Event snapshot", "事件快照", "イベント画像", "이벤트 이미지"],
["Sign out", "登出", "ログアウト", "로그아웃"]
];

window.UI_TRANSLATIONS.push(["Host disk space is low. Recording paused.","主機空間不足，錄影已暫停。","空き容量不足のため録画を一時停止しました。","저장 공간이 부족하여 녹화가 일시 중지되었습니다."],["Storage quota reached. Recording paused.","已達儲存上限，錄影已暫停。","保存上限に達したため録画を一時停止しました。","저장 한도에 도달하여 녹화가 일시 중지되었습니다."]);

window.UI_TRANSLATIONS.push(...[["Sign in", "登入", "ログイン", "로그인"], ["Your cameras and saved moments.", "查看相機與保留片段。", "カメラと保存したシーン。", "카메라와 저장된 순간을 확인하세요."], ["Continue with Google", "使用 Google 登入", "Google で続行", "Google로 계속"], ["Setup code", "初始化代碼", "セットアップコード", "설정 코드"], ["Email", "電子郵件", "メールアドレス", "이메일"], ["Password", "密碼", "パスワード", "비밀번호"], ["Set up your host", "設定主機", "ホストの設定", "호스트 설정"], ["Create administrator", "建立管理員", "管理者を作成", "관리자 만들기"], ["Run ./run.sh account-setup on the host to get the setup code. Create your administrator account below.", "在主機執行 ./run.sh account-setup 取得代碼，並在下方建立管理員帳號。", "ホストで ./run.sh account-setup を実行してコードを取得し、管理者を作成してください。", "호스트에서 ./run.sh account-setup 을 실행하여 코드를 받은 후 관리자 계정을 만드세요."], ["Link Google account", "連結 Google 帳號", "Google アカウントを連携", "Google 계정 연결"]]);

window.UI_TRANSLATIONS.push(...[["Use this phone as a camera", "把這支手機當相機", "このスマホをカメラにする", "이 휴대폰을 카메라로 사용"], ["Share phone camera", "分享手機相機", "スマホのカメラを共有", "휴대폰 카메라 공유"]]);

window.UI_TRANSLATIONS.push(...[["Use this camera for AI", "設為 AI 分析來源", "AI の分析カメラに設定", "AI 분석 카메라로 설정"], ["The host administrator can select this phone for AI analysis.", "主機管理員可以選擇這支手機的影像進行 AI 分析。", "ホスト管理者はこのスマホの映像を AI 分析に選択できます。", "호스트 관리자는 이 휴대폰의 영상을 AI 분석용으로 선택할 수 있습니다."], ["Camera selected. Start analysis from the host dashboard.", "已選為分析來源，請到主機工作台啟動分析。", "カメラを選択しました。ホスト画面で分析を開始してください。", "카메라가 선택되었습니다. 호스트 화면에서 분석을 시작하세요."]]);

window.UI_TRANSLATIONS.push(...[["Recordings", "錄影回放", "録画を見る", "녹화 보기"], ["Record", "錄影", "録画", "녹화"], ["Recording", "錄影中", "録画中", "녹화 중"], ["Recording is off", "錄影已關閉", "録画はオフです", "녹화가 꺼져 있습니다"], ["Timelapse playback", "縮時回放", "タイムラプス再生", "타임랩스 재생"], ["Timelapse", "縮時回放", "タイムラプス", "타임랩스"], ["Recorded frame", "錄影畫面", "録画フレーム", "녹화 화면"], ["No recordings for this day.", "這一天沒有錄影。", "この日の録画はありません。", "이 날짜에 녹화가 없습니다."], ["Play", "播放", "再生", "재생"], ["Pause", "暫停", "一時停止", "일시 중지"], ["Playback time", "回放時間", "再生時刻", "재생 시간"], ["Playback speed", "播放速度", "再生速度", "재생 속도"], ["Scene changes are kept. Quiet periods are condensed.", "保留場景變化，靜止時段自動縮短。", "場面の変化を残し、動きの少ない時間を短縮します。", "장면 변화는 보존하고 정적인 구간은 줄입니다."], ["Previous day", "前一天", "前の日", "이전 날짜"], ["Next day", "後一天", "次の日", "다음 날짜"], ["Recording date", "錄影日期", "録画日", "녹화 날짜"], ["Events", "事件", "イベント", "이벤트"], ["Storage & downloads", "儲存與下載", "保存とダウンロード", "저장 및 다운로드"], ["Older recordings are removed automatically.", "舊錄影會自動清理，不需手動管理。", "古い録画は自動的に削除されます。", "오래된 녹화는 자동으로 정리됩니다."], ["This recording has expired. Choose another moment.", "這段錄影已清理，請選擇其他時間。", "この録画は削除されました。別の時間を選んでください。", "이 녹화는 삭제되었습니다. 다른 시간을 선택하세요."], ["No AI events. You can still replay the day.", "沒有 AI 事件，仍可回放當天畫面。", "AI イベントはありません。この日の映像は再生できます。", "AI 이벤트가 없습니다. 해당 날짜의 영상은 재생할 수 있습니다."], ["No recordings yet. Turn on recording for this camera.", "尚無錄影，開啟右上方錄影即可開始。", "まだ録画がありません。録画をオンにしてください。", "아직 녹화가 없습니다. 녹화를 켜서 시작하세요."]]);

window.UI_TRANSLATIONS.push(["Choose camera", "選擇相機", "カメラを選択", "카메라 선택"]);

window.UI_TRANSLATIONS.push(...[["Connecting camera…", "正在連接相機…", "カメラに接続中…", "카메라 연결 중…"], ["Reconnecting camera…", "正在重新連接相機…", "カメラに再接続中…", "카메라 다시 연결 중…"], ["Tap play to watch", "點播放開始觀看", "再生ボタンを押してください", "재생 버튼을 눌러 시청하세요"], ["This browser cannot play this stream.", "此瀏覽器無法播放這個串流。", "このブラウザでは再生できません。", "이 브라우저에서는 재생할 수 없습니다."]]);

window.UI_TRANSLATIONS.push(["Saving…","儲存中…","保存中…","저장 중…"],["Settings saved","已儲存設定","設定を保存しました","설정 저장됨"],["Settings saved automatically","設定會自動儲存","設定は自動保存されます","설정이 자동 저장됩니다"],["Finish editing to save","完成編輯後自動儲存","編集完了後に自動保存","편집 완료 후 자동 저장"]);

window.UI_TRANSLATIONS.push(["Continuous analysis","連續分析","連続解析","연속 분석"],["No wait","不等待","待機なし","대기 없음"],["Analyze the latest frame as soon as the previous analysis finishes.","每輪分析完成後立即分析最新影格。","解析完了後、最新フレームをすぐに解析します。","분석이 끝나면 최신 프레임을 즉시 분석합니다."]);

window.UI_TRANSLATIONS.push(
  ["Server console","主機控制台","サーバー管理","서버 관리"],
  ["Open client","開啟用戶端","クライアントを開く","클라이언트 열기"],
  ["Camera client","相機用戶端","カメラビューア","카메라 클라이언트"],
  ["AI source","AI 分析來源","AI 解析元","AI 분석 대상"],
  ["AI source updated","已更新 AI 分析來源","AI 解析元を変更しました","AI 분석 대상이 변경되었습니다"],
  ["Server processing","主機處理","サーバー処理","서버 처리"],
  ["Wait after each analysis","每次分析後等待","解析後の待ち時間","분석 후 대기"],
  ["Cloud preview","雲端預覽版","クラウド試用版","클라우드 미리 보기"],
  ["Preview client","預覽用戶端","クライアントを確認","클라이언트 미리 보기"],
  ["SigLIP 2 · Local image analysis","SigLIP 2 · 本機多情境影像分析","SigLIP 2 · ローカル画像解析","SigLIP 2 · 로컬 이미지 분석"],
  ["Jev · Cloud preview","Jev · 雲端預覽版","Jev · クラウド試用版","Jev · 클라우드 미리 보기"],
  ["Vision + Qwen · Local classifier","視覺模型 + Qwen · 本機分類器","視覚モデル + Qwen · ローカル分類","비전 + Qwen · 로컬 분류기"],
  ["Analyze several scenarios locally. The first analysis loads the model.","在主機上一次分析多個情境。首次分析需要載入模型。","複数の条件を端末上で解析します。初回のみモデルを読み込みます。","서버에서 여러 상황을 동시에 분석합니다. 처음에 모델을 불러옵니다."],
  ["Use one prompt with the selected vision model.","使用所選視覺模型，依照一個提示詞判斷。","選択した視覚モデルで一つの条件を判定します。","선택한 비전 모델에 한 가지 조건을 적용합니다."],
  ["Check the vision engine below.","請確認下方的視覺引擎狀態。","以下の視覚エンジンを確認してください。","아래 비전 엔진을 확인하세요."],
  ["Install SigLIP 2 with ./run.sh docker-setup","請在主機執行 ./run.sh docker-setup 安裝 SigLIP 2。","./run.sh docker-setup で SigLIP 2 を導入してください。","./run.sh docker-setup 명령으로 SigLIP 2를 설치하세요."],
  ["Jev requires TYPESAFE_API_KEY and ALLOW_JEV_IMAGES=1 on the server.","如需 Jev，請在主機設定 TYPESAFE_API_KEY 和 ALLOW_JEV_IMAGES=1。","Jev にはサーバーで TYPESAFE_API_KEY と ALLOW_JEV_IMAGES=1 の設定が必要です。","Jev를 사용하려면 서버에서 TYPESAFE_API_KEY 및 ALLOW_JEV_IMAGES=1을 설정하세요."],
  ["Jev image transfer disabled by host","主機未啟用 Jev 影像傳送。","サーバー側で Jev への画像送信が無効です。","서버에서 Jev 이미지 전송을 비활성화했습니다."],
  ["Jev configured. Connection not tested.","Jev 已設定，尚未驗證雲端連線。","Jev 設定済み。接続は未確認です。","Jev 설정 완료. 연결은 확인되지 않았습니다."],
  ["Each analysis sends an image to TypeSafe. You must confirm before starting.","每次分析都會傳送一張影像到 TypeSafe，啟動前需確認。","解析ごとに画像を TypeSafe に送信します。開始前に確認が必要です。","분석할 때마다 TypeSafe로 이미지를 전송합니다. 시작 전 동의가 필요합니다."],
  ["Send images to Jev?","允許傳送影像給 Jev？","Jev に画像を送信しますか？","Jev로 이미지를 전송할까요?"],
  ["Share frames until you pause monitoring or switch cameras.","持續傳送影像，直到暫停監控或切換相機。","監視を一時停止するかカメラを切り替えるまで画像を送信します。","모니터링을 중지하거나 카메라를 전환할 때까지 이미지를 전송합니다."],
  ["TypeSafe processes these images outside your network. Charges may apply.","TypeSafe 會在你的網路之外處理影像，可能產生費用。","外部の TypeSafe で画像が処理され、料金が発生する場合があります。","외부 TypeSafe에서 이미지를 처리하며 요금이 발생할 수 있습니다."],
  ["Pause monitoring before enabling cloud analysis.","請先暫停監控，再切換到雲端分析。","クラウド解析への変更前に監視を一時停止してください。","클라우드 분석으로 전환하기 전에 모니터링을 일시 중지하세요."],
  ["Cancel","取消","キャンセル","취소"],
  ["Allow transfer","同意傳送","送信を許可","전송 허용"],
  ["Relative scores only. Verify important events. Notifications are off in this mode.","分數只供比較，重要事件請人工確認。此模式不發送通知。","スコアは相対値です。重要な事象は目視で確認してください。このモードでは通知はありません。","상대 점수입니다. 중요한 상황은 직접 확인하세요. 이 모드에서는 알림이 전송되지 않습니다."],
  ["Check the USB camera. Retrying automatically.","請檢查 USB 相機，系統會自動重試。","USB カメラを確認してください。自動で再接続します。","USB 카메라를 확인하세요. 자동으로 다시 연결합니다."],
  ["Waiting for this device to share video.","等待此裝置開始分享影像。","この端末からの映像を待っています。","기기의 영상 공유를 기다리는 중입니다."],
  ["Trying HLS compatibility…","正在切換至 HLS 相容模式…","HLS 互換モードに切り替え中…","HLS 호환 모드로 전환 중…"],
  ["This browser cannot share video. Use Safari or Chrome.","此瀏覽器不支援分享影像，請使用 Safari 或 Chrome。","映像を共有できません。Safari または Chrome を使用してください。","이 브라우저에서 영상을 공유할 수 없습니다. Safari 또는 Chrome을 사용하세요."],
  ["Video service unavailable. Retrying…","影像服務暫時無法使用，正在重試…","映像サービスに再接続中…","영상 서비스에 다시 연결 중…"],
  ["Enable private HTTPS on the server to create a QR code.","請在主機啟用私人 HTTPS 以產生 QR code。","サーバーで非公開 HTTPS を有効にして QR コードを作成してください。","서버에서 비공개 HTTPS를 켜면 QR 코드가 생성됩니다."],
  ["For a native installation, use ./run.sh local-tailnet.","原生安裝請改用 ./run.sh local-tailnet。","ネイティブ環境では ./run.sh local-tailnet を実行してください。","직접 설치한 경우 ./run.sh local-tailnet을 사용하세요."],
  ["Sign in on a trusted device. Watching does not turn on your camera.","請在信任的裝置登入。觀看影像不會開啟這台裝置的鏡頭。","信頼できる端末からログインしてください。視聴だけではカメラは起動しません。","신뢰할 수 있는 기기에서 로그인하세요. 시청만으로 카메라가 켜지지 않습니다."],
  ["Use the one-time code shown by ./run.sh docker-account or ./run.sh account-setup on the server.","請在主機執行 ./run.sh docker-account 或 ./run.sh account-setup 取得一次性設定碼。","サーバーで ./run.sh docker-account または ./run.sh account-setup を実行して初期コードを取得してください。","서버에서 ./run.sh docker-account 또는 ./run.sh account-setup을 실행해 일회용 코드를 받으세요."],
  ["Show password","顯示密碼","パスワードを表示","비밀번호 표시"],
  ["Hide password","隱藏密碼","パスワードを隠す","비밀번호 숨기기"]
);

window.UI_TRANSLATIONS.push(
  ["Administrator","管理員","管理者","관리자"],
  ["Link Google account","連結 Google 帳號","Google アカウントを連携","Google 계정 연결"],
  ["Sharing via WebRTC","正在透過 WebRTC 分享","WebRTC で共有中","WebRTC 공유 중"],
  ["Mic on","麥克風已開啟","マイクオン","마이크 켜짐"],
  ["Mic off","麥克風已關閉","マイクオフ","마이크 꺼짐"],
  ["Waiting for permission…","等待相機授權…","カメラの許可を待機中…","카메라 권한 대기 중…"]
);
window.UI_TRANSLATIONS.push(
  ["No microphone available to the host.","主機目前沒有可用的麥克風。","ホストに利用可能なマイクがありません。","호스트에 사용할 수 있는 마이크가 없습니다."],
  ["Microphone unavailable","無法開啟麥克風","マイクを利用できません","마이크를 사용할 수 없습니다"],
  ["Volume threshold","音量門檻","音量のしきい値","볼륨 임곗값"],
  ["Volume detection only. The host video has no audio.","僅偵測音量，主機視訊不包含聲音。","音量検知のみ。ホストの映像には音声が含まれません。","볼륨만 감지합니다. 호스트 영상에는 소리가 없습니다."]
);

window.UI_TRANSLATIONS.push(
  ["Offline","已離線","オフライン","오프라인"],
  ["One camera at a time","每個帳號一次可錄製一台相機","アカウントごとにカメラ1台","계정당 카메라 한 대씩 녹화"],
  ["Storage used","已用儲存空間","使用中の容量","사용 중인 저장 공간"]
);

window.UI_TRANSLATIONS.push(
 ["Record and analyze the same camera to save AI events.","開啟錄影，並讓 AI 分析同一台相機，即可保存事件。","録画と AI 分析で同じカメラを選ぶと、イベントが保存されます。","같은 카메라로 녹화와 AI 분석을 켜면 이벤트가 저장됩니다."],
 ["Download this video segment","下載事件所在片段","この録画区間をダウンロード","해당 영상 구간 다운로드"],
 ["Loop recording","循環錄影","ループ録画","순환 녹화"],
 ["Recording mode","錄影模式","録画モード","녹화 모드"],
 ["Playback type","回放類型","再生の種類","재생 유형"],
 ["Recording camera","錄影相機","録画カメラ","녹화 카메라"],
 ["Video playback","影片回放","動画再生","영상 재생"],
 ["Recorded video","連續錄影","連続録画","연속 녹화"],
 ["Event timeline","事件時間軸","イベントタイムライン","이벤트 타임라인"],
 ["−10s · Back 10 seconds","−10s · 倒退 10 秒","−10s · 10 秒戻る","−10s · 10초 뒤로"],
 ["+10s · Forward 10 seconds","+10s · 前進 10 秒","+10s · 10 秒進む","+10s · 10초 앞으로"],
 ["Timeline scale","時間軸範圍","時間軸の範囲","타임라인 범위"],
 ["Recorded","有錄影","録画あり","녹화됨"],
 ["All footage","全部時段","すべての時間帯","전체 시간"],
 ["1 hour","1 小時","1 時間","1시간"],
 ["10 minutes","10 分鐘","10 分","10분"],
 ["1 minute","1 分鐘","1 分","1분"],
 ["Gaps in recording are skipped.","播放時會跳過沒有錄影的時段。","録画のない時間帯はスキップします。","녹화되지 않은 구간은 건너뜁니다."],
 ["No video here. Moved to the nearest recording.","此時沒有影片，已移至鄰近的錄影。","この時刻の動画がないため、近い録画に移動しました。","가까운 녹화 구간으로 이동했습니다."],
 ["Full screen","全螢幕","全画面","전체 화면"],
 ["Exit full screen","退出全螢幕","全画面を終了","전체 화면 종료"],
 ["Older events","載入更早的事件","以前のイベントを表示","이전 이벤트 보기"],
 ["Loading event…","正在讀取事件…","イベントを読み込み中…","이벤트 불러오는 중…"],
 ["Snapshot expired.","事件截圖已過期。","画像の保存期限が切れています。","스냅샷이 만료되었습니다."],
 ["Event time","發生時間","発生時刻","발생 시각"],
 ["Analysis time","分析耗時","分析時間","분석 시간"],
 ["Model","模型","モデル","모델"],
 ["Relative scores","各情境出現分數","各項目の相対スコア","상대 점수"],
 ["Scores are not calibrated probabilities.","分數未經校準，請以畫面確認。","スコアは未校正です。映像を確認してください。","보정되지 않은 점수입니다. 영상을 확인하세요."],
 ["No analysis details were saved for this event.","這筆事件沒有保存分析細節。","このイベントに分析の詳細はありません。","저장된 분석 세부 정보가 없습니다."],
 ["No continuous video at this time.","此時沒有連續錄影。","この時刻の連続録画はありません。","이 시각의 연속 녹화가 없습니다."],
 ["Replay from 5 s before","從事件前 5 秒回放","5 秒前から再生","5초 전부터 재생"],
 ["Waiting for the first recording…","正在等待第一段錄影…","最初の録画を待っています…","첫 녹화를 기다리는 중…"],
 ["Choose another day or start recording.","請選別的日期，或開啟錄影。","別の日を選ぶか、録画を開始してください。","다른 날짜를 선택하거나 녹화를 시작하세요."],
 ["Video interrupted. Retrying…","錄影暫時中斷，正在重試…","録画が中断されました。再試行中…","녹화가 중단되어 다시 시도 중…"],
 ["Loop recording saves video without sound. Old footage is overwritten when storage fills up.","循環錄影只保存影像。容量不足時會先覆寫最舊的錄影。","ループ録画は映像のみ保存し、容量が不足すると古い録画から上書きします。","순환 녹화는 영상만 저장하고 공간이 부족하면 오래된 녹화부터 덮어씁니다."],
 ["Daily exports use the sampled frames.","每日 MP4 匯出使用縮時影格。","日別の MP4 出力にはタイムラプスを使用します。","일일 MP4 내보내기는 타임랩스 영상을 사용합니다."]
);

window.UI_TRANSLATIONS.push(
 ["Event timeline","事件時間軸","イベントのタイムライン","이벤트 타임라인"],
 ["Time range","時間範圍","表示期間","시간 범위"],
 ["Earlier","往前","過去へ","이전"],
 ["Later","往後","未来へ","다음"],
 ["Now","現在","現在","현재"],
 ["Drag or use arrow keys to pan","拖曳或用左右鍵移動時間軸","ドラッグまたは左右キーで移動","드래그 또는 방향키로 이동"],
 ["Drag to move · Select an event for details","左右拖曳移動時間，點選事件查看詳情","ドラッグで移動、選択して詳細を表示","드래그로 이동 · 이벤트를 선택하여 자세히 보기"],
 ["Trigger intervals","觸發區間","検出区間","감지 구간"],
 ["No triggers in this range","此範圍沒有觸發紀錄","この期間の検出なし","이 범위에 감지 없음"],
 ["Timeline unavailable","時間軸暫時無法讀取","タイムラインを取得できません","타임라인을 불러올 수 없습니다"],
 ["Trigger samples","觸發次數","検出回数","감지 횟수"],
 ["Peak score","最高相對分數","最高スコア","최고 점수"],
 ["Replay at event","從事件回放","検出時から再生","이벤트부터 재생"],
 ["No recording at this time","這個時段沒有錄影","この時間に録画なし","이 시간에 녹화 없음"],
 ["Last inference","最近推論","最新の推論","최근 추론"],
 ["Focus camera","聚焦此鏡頭","このカメラを表示","이 카메라 집중"],
 ["Focused","目前聚焦","選択中","선택됨"],
 ["One mode for all live cameras","所有上線鏡頭共用同一分析模式","全カメラで同じ分析モードを使用","모든 카메라에 동일한 분석 모드 사용"],
 ["Share frames from the listed cameras until paused or switched. New cameras require confirmation.","持續傳送上列鏡頭的影格，直到暫停或切換鏡頭。新鏡頭需要再次確認。","停止または切り替えまで上記のカメラの画像を送信。新規カメラは再確認が必要です。","일시 정지 또는 전환 전까지 위 카메라 영상을 전송합니다. 새 카메라는 확인이 필요합니다."],
 ["Waiting for permission","待確認傳送","許可待ち","승인 대기"],
 ["Applying…","套用中…","適用中…","적용 중…"],
 ["Event type","事件類型","イベント種別","이벤트 유형"],
 ["Next event","下一個事件","次のイベント","다음 이벤트"],
 ["Previous event","上一個事件","前のイベント","이전 이벤트"]
);

window.UI_TRANSLATIONS.push(
 ["Before you continue","操作前請確認","操作の前に","계속하기 전에"],
 ["Connect this camera first. Check the USB connection or start sharing on the phone.","請先接好 USB 相機，或在手機上開始分享影像。","USB カメラを接続するか、スマートフォンで映像の共有を開始してください。","USB 카메라를 연결하거나 휴대폰에서 영상 공유를 시작하세요."],
 ["Saved footage stays available. New events will have no video.","已儲存的畫面仍可回放。停止後，新事件將沒有錄影。","保存済みの映像は残ります。以降のイベントは録画されません。","저장된 영상은 남습니다. 이후 이벤트는 녹화되지 않습니다."],
 ["Timelapse saves snapshots only. New events will have no continuous video.","縮時只儲存定時擷取的畫面。之後的事件將沒有連續影片。","タイムラプスでは静止画のみ保存されます。以降のイベントに連続映像はありません。","타임랩스는 사진만 저장합니다. 이후 이벤트에는 연속 영상이 없습니다."],
 ["Stop recording","停止錄影","録画を停止","녹화 중지"],
 ["Switch recording","切換錄影","録画を切り替える","녹화 전환"],
 ["Start loop recording","開啟循環錄影","ループ録画を開始","순환 녹화 시작"],
 ["Start timelapse","開啟縮時錄影","タイムラプスを開始","타임랩스 시작"],
 ["Loop recording on","循環錄影中","ループ録画中","순환 녹화 중"],
 ["Check recording","查看錄影狀態","録画状態を確認","녹화 상태 확인"],
 ["Request failed","連線失敗，請檢查主機後重試。","接続に失敗しました。ホストを確認してください。","연결에 실패했습니다. 호스트를 확인하세요."],
 ["Recording changed in another window. Check the camera and try again.","其他視窗已變更錄影設定。請檢查目前的相機再重試。","別の画面で録画設定が変わりました。カメラを確認してください。","다른 창에서 녹화 설정을 변경했습니다. 카메라를 확인하세요."],
 ["Drag to move · Select an event to replay","拖曳平移 · 點選事件回放","ドラッグで移動 · イベントを選択して再生","드래그하여 이동 · 이벤트를 눌러 재생"],
 ["Replay this event?","要回放這個事件嗎？","このイベントを再生しますか？","이 이벤트를 재생할까요?"],
 ["No footage was saved here or it has been overwritten. Recording only saves future footage.","當時未錄影，或影片已被覆寫。現在開啟錄影只能保存之後的畫面。","未録画または上書き済みです。録画を開始すると今後の映像が保存されます。","녹화되지 않았거나 이미 덮어썼습니다. 지금 녹화를 켜면 이후 영상만 저장됩니다."],
 ["Only a snapshot is available for this event.","這個事件只保留了快照，要查看嗎？","このイベントには静止画のみ残っています。","이 이벤트에는 사진만 남아 있습니다."],
 ["View snapshot","查看快照","静止画を表示","사진 보기"],
 ["Play from 10 s before the event until 10 s after it ends.","從事件開始前 10 秒播放，到事件結束後 10 秒自動停止。","イベント開始の10秒前から終了の10秒後まで再生します。","이벤트 시작 10초 전부터 종료 10초 후까지 재생합니다."],
 ["The latest segment is still being saved. Playback will continue when it is ready.","最新片段仍在寫入，存好後會自動接續播放。","最新の映像を保存中です。完了後に再生が続きます。","최신 구간을 저장 중입니다. 저장이 끝나면 자동으로 재생합니다."],
 ["Only part of this time range was recorded.","此時段錄影不完整，只播放連續且涵蓋事件的部分。","この時間帯は一部のみ録画されています。イベントを含む連続部分を再生します。","이 시간대의 일부만 녹화되었습니다. 이벤트를 포함한 연속 구간만 재생합니다."],
 ["Play when ready","存好後自動播放","保存後に再生","저장 후 자동 재생"],
 ["Waiting for the next segment…","正在等待錄影片段寫入…","映像の保存を待っています…","구간을 저장하는 중입니다…"],
 ["Press Play to continue.","請按「播放」繼續。","再生ボタンを押してください。","재생 버튼을 눌러 계속하세요."],
 ["Today is the latest available day.","已到今天，請選擇今天或更早的日期。","今日以前の日付を選んでください。","오늘 또는 이전 날짜를 선택하세요."],
 ["Analysis is already running","分析進行中，請等這一輪完成再試。","分析が終わるまでお待ちください。","현재 분석이 끝날 때까지 기다리세요."],
 ["Switch camera","切換相機","カメラを切り替える","카메라 전환"],
 ["Switching cameras pauses Jev. Start monitoring again to confirm the new cameras.","切換相機會暫停 Jev。切換後請重新啟動監控，確認要傳送畫面的相機。","切り替えると Jev は一時停止します。監視を再開して送信するカメラを確認してください。","카메라 전환 시 Jev가 일시 정지됩니다. 모니터링을 다시 시작해 전송할 카메라를 확인하세요."],
 ["This camera is already selected.","目前已選取這台相機。","このカメラは選択済みです。","이미 선택한 카메라입니다."],
 ["Enter a prompt first.","請先輸入自訂提示詞。","先にプロンプトを入力してください。","먼저 프롬프트를 입력하세요."],
 ["Open settings","前往設定","設定を開く","설정 열기"],
 ["Pause monitoring?","要暫停持續監控嗎？","監視を一時停止しますか？","모니터링을 일시 정지할까요?"],
 ["Settings changed. Check the camera and try again.","設定已變更，請確認相機後再試。","設定が変わりました。カメラを確認してください。","설정이 변경되었습니다. 카메라를 확인하세요."],
 ["Save Twilio credentials and a recipient before enabling SMS.","請先在通知設定儲存 Twilio 帳號資料和收件人號碼，再啟用簡訊通知。","通知設定に Twilio の情報と宛先を保存してから SMS を有効にしてください。","알림 설정에 Twilio 정보와 수신자 번호를 저장한 후 SMS를 켜세요."],
 ["Enter a valid webhook URL first.","請先在通知設定填入有效的 Webhook 網址。","通知設定に有効な Webhook URL を入力してください。","알림 설정에 올바른 Webhook URL을 입력하세요."],
 ["Turn off continuous analysis to set an interval.","請先關閉「連續分析」，再調整分析間隔。","間隔を設定するには連続分析をオフにしてください。","간격을 설정하려면 연속 분석을 끄세요."],
 ["Jev needs a new transfer confirmation. Pause monitoring before changing these settings.","Jev 必須重新確認影像傳送。套用設定後，請按「開始持續監控」確認要傳送的相機。","Jev は映像送信の再確認が必要です。設定後に監視を開始してカメラを確認してください。","Jev는 전송을 다시 확인해야 합니다. 설정 후 모니터링을 시작하고 카메라를 확인하세요."],
 ["Check Twilio credentials and try again.","請檢查 Twilio 帳號資料後重試。","Twilio の認証情報を確認してください。","Twilio 계정 정보를 확인하세요."],
 ["Missing required fields","請填妥帳號、權杖及發送號碼。","アカウント、トークン、発信番号を入力してください。","계정, 토큰, 발신자 번호를 입력하세요."],
 ["Failed to update config","設定更新失敗，請確認連線後重試。","設定を更新できません。接続を確認してください。","설정을 업데이트할 수 없습니다. 연결을 확인하세요."],
 ["Failed to update notifications","通知設定更新失敗，請確認連線後重試。","通知設定を更新できません。接続を確認してください。","알림 설정을 업데이트할 수 없습니다. 연결을 확인하세요."],
 ["Failed to switch device","切換失敗，請確認裝置已連線。","機器の接続を確認してください。","기기 연결을 확인하세요."],
 ["Failed to trigger analysis","無法開始分析，請檢查相機與模型設定。","カメラとモデル設定を確認してください。","카메라와 모델 설정을 확인하세요."],
 ["Failed to update prompt","提示詞更新失敗，請檢查內容後重試。","プロンプトの内容を確認してください。","프롬프트 내용을 확인하세요."]
);
window.UI_TRANSLATIONS.push(
 ["Only the last seven days of event history are available.","事件紀錄只保留最近七天。","イベント履歴は過去7日間のみです。","이벤트 기록은 최근 7일만 표시됩니다."],
 ["You are viewing the latest events. Drag right to see earlier times.","已在最新時間。往右拖曳可查看更早的事件。","最新の時刻です。右へドラッグすると過去に移動できます。","최신 시점입니다. 오른쪽으로 끌어 이전 기록을 보세요."],
 ["This is the first event in this group.","這是此群組的第一個事件。","このグループの最初のイベントです。","이 그룹의 첫 이벤트입니다."],
 ["This is the last event in this group.","這是此群組的最後一個事件。","このグループの最後のイベントです。","이 그룹의 마지막 이벤트입니다."],
 ["Full screen is unavailable for this recording.","此裝置無法全螢幕播放這段錄影，請使用頁面播放器。","この録画は全画面にできません。ページ内で再生してください。","이 녹화는 전체 화면을 지원하지 않습니다. 페이지에서 재생하세요."]
);
window.UI_TRANSLATIONS.push(
 ["Latest playable stretch","此視野最近可回放的連續時段","表示範囲内の最新の連続録画","현재 범위의 최신 연속 녹화"],
 ["No video in this view","此視野尚無可回放的影片","表示範囲に動画はありません","현재 범위에 재생할 영상이 없습니다"]
);
window.UI_TRANSLATIONS.push(
 ["Configure analysis","設定分析","分析を設定","분석 설정"],
 ["Applied configuration","目前生效","適用中の設定","현재 적용된 설정"],
 ["Analysis category","分析類別","分析の種類","분석 유형"],
 ["Custom prompts and descriptions","自訂提示詞與畫面解說","カスタム指示と映像の説明","사용자 프롬프트 및 화면 설명"],
 ["Multi-scenario decisions","多情境判斷","複数のシナリオの判定","다중 시나리오 판단"],
 ["Vision task","視覺任務","映像タスク","시각 작업"],
 ["Decision model","判斷模型","判定モデル","판단 모델"],
 ["Vision engine","視覺引擎","映像エンジン","비전 엔진"],
 ["Custom prompt","自訂提示詞","カスタム指示","사용자 프롬프트"],
 ["Description question","畫面解說問題","映像についての質問","화면 설명 질문"],
 ["Scenarios","情境","シナリオ","시나리오"],
 ["Proposed configuration","準備套用","変更後の設定","적용할 설정"],
 ["Discard changes","還原","変更を破棄","변경 취소"],
 ["Apply settings","套用設定","設定を適用","설정 적용"],
 ["Changes not applied","尚未套用，監控仍沿用原設定","未適用です。監視は元の設定で続きます。","적용 전입니다. 기존 설정으로 모니터링합니다."],
 ["Settings match the active configuration.","與目前生效的設定相同","適用中の設定と同じです。","현재 설정과 동일합니다."],
 ["Needs setup","需設定","要設定","설정 필요"],
 ["Local image decisions in one batch. Noncommercial weights (CC BY-NC-SA 4.0).","本機一次判斷多個情境。權重限非商業用途（CC BY-NC-SA 4.0）。","複数の判定を端末で一括実行。重みは非商用限定（CC BY-NC-SA 4.0）。","여러 항목을 로컬에서 한 번에 판단합니다. 가중치는 비상업용입니다(CC BY-NC-SA 4.0)."],
 ["A vision model describes the frame. Qwen scores the observations locally.","先由視覺模型描述畫面，再由本機 Qwen 判斷各個情境。","映像モデルの説明を元に端末の Qwen が判定します。","비전 모델의 설명을 로컬 Qwen이 평가합니다."],
 ["TypeSafe Jev · Cloud","TypeSafe Jev · 雲端","TypeSafe Jev · クラウド","TypeSafe Jev · 클라우드"],
 ["A vision model describes the frame. Ollama Laya judges the text locally.","先由視覺模型描述畫面，再交給本機 Ollama Laya 判讀文字。","映像モデルの説明文を端末の Ollama Laya が判定します。","비전 모델이 설명한 텍스트를 로컬 Ollama Laya가 판단합니다."],
 ["Install Laya Vision with ./run.sh decision-setup --model smolvlm","請在主機執行 ./run.sh decision-setup --model smolvlm 安裝 Laya Vision","ホストで ./run.sh decision-setup --model smolvlm を実行してください。","호스트에서 ./run.sh decision-setup --model smolvlm 을 실행하세요."],
 ["Ollama Laya requires Ollama 0.40.4+ and ollama pull laya.","請先將 Ollama 更新到 0.40.4 以上，再執行 ollama pull laya。","Ollama 0.40.4 以降に更新し、ollama pull laya を実行してください。","Ollama 0.40.4 이상으로 업데이트 후 ollama pull laya 를 실행하세요."],
 ["Model loaded","模型已載入","モデル読み込み済み","모델 로드됨"],
 ["Ready on this host","本機已就緒","ホストで準備完了","호스트 준비 완료"],
 ["Vision engine ready","視覺引擎已就緒","映像エンジンの準備完了","비전 엔진 준비 완료"],
 ["Refresh settings and try again.","請重新讀取設定後再試。","設定を再読込してお試しください。","설정을 새로 고친 뒤 다시 시도하세요."],
 ["Settings changed. Refresh before applying.","其他設定已變更。請先按「檢查服務」重新讀取。","設定が変わりました。サービス確認で再読込してください。","설정이 변경되었습니다. 서비스를 확인하여 새로 고치세요."],
 ["Settings changed. The latest configuration was reloaded.","設定已變更，已重新載入最新設定。","変更後の設定を再読込しました。","변경된 최신 설정을 불러왔습니다."],
 ["Start monitoring to confirm image transfer.","開始監控時會再次確認是否傳送影像。","監視開始時に映像の送信を確認します。","모니터링 시작 전 이미지 전송을 확인합니다."],
 ["Could not save settings; previous mode retained.","儲存失敗，已保留原本設定。","保存できないため、元の設定を維持しました。","저장에 실패하여 이전 설정이 유지됩니다."],
 ["Updating · previous scores","更新中，暫時顯示上次分數","更新中。前回のスコアを表示中","업데이트 중으로 이전 점수를 표시합니다"],
 ["Updating scores…","正在更新分數…","スコアを更新中…","점수 업데이트 중…"],
 ["Off","未啟用","オフ","꺼짐"]
);
window.UI_TRANSLATIONS.push(["On demand","隨需啟動","オンデマンド","필요할 때 시작"]);
window.UI_TRANSLATIONS.push(["For lower memory use, try qwen3-vl:2b.","若要節省記憶體，可選 qwen3-vl:2b。","メモリ使用量を抑えるには qwen3-vl:2b を選択できます。","메모리 사용량을 줄이려면 qwen3-vl:2b를 선택하세요."]);
window.UI_TRANSLATIONS.push(
 ["Add scenario","新增情境","シナリオを追加","시나리오 추가"],
 ["Custom scenario","自訂情境","カスタムシナリオ","사용자 시나리오"],
 ["Name it and add a score","命名後新增獨立分數欄","名前とスコア欄を追加","이름을 지정하고 점수 열 추가"],
 ["Edit VLM prompt","編輯 VLM 單題提示詞","VLM の指示を編集","VLM 프롬프트 편집"],
 ["Save as new scenario","另存為新情境","新しいシナリオとして保存","새 시나리오로 저장"],
 ["Edit scenario","編輯情境","シナリオを編集","시나리오 편집"],
 ["Edit","編輯","編集","편집"],
 ["Remove","移除","削除","삭제"],
 ["Remove scenario?","要移除這個情境嗎？","このシナリオを削除しますか？","이 시나리오를 삭제할까요?"],
 ["Earlier events will remain available.","已記錄的事件仍可回放。","過去のイベントは残ります。","이전 이벤트는 유지됩니다."],
 ["Scenario name","情境名稱","シナリオ名","시나리오 이름"],
 ["Delivery package","例如，門口包裹","例：玄関の荷物","예시) 현관 앞 택배"],
 ["Visible condition","判斷條件（描述畫面中看得到的事物）","判定条件（映像で確認できるもの）","판단 조건 (화면에 보이는 내용)"],
 ["Is a package visible by the door?","例如，門口地上是否有包裹？","例：玄関に荷物がありますか？","예시) 현관 앞에 택배가 있나요?"],
 ["Enter a name (1–24 characters) and a condition (1–240 characters).","請填寫情境名稱（1–24 字）和判斷條件（1–240 字）。","名前を1～24文字、条件を1～240文字で入力してください。","이름(1~24자)과 조건(1~240자)을 입력하세요."],
 ["This scenario name is already in use.","已有同名情境，請換個名稱。","この名前はすでに使われています。","이미 사용 중인 이름입니다."],
 ["You can save up to 12 custom scenarios.","最多可儲存 12 個自訂情境。","カスタムシナリオは12件まで保存できます。","사용자 시나리오는 12개까지 저장할 수 있습니다."],
 ["Update draft","更新草稿","下書きを更新","초안 업데이트"],
 ["Add to draft","加入草稿","下書きに追加","초안에 추가"],
 ["Add and enable","新增並啟用","追加して有効化","추가 및 활성화"],
 ["Apply settings to update monitoring. Earlier events keep their original names.","按「套用設定」後才會更新監控，歷史事件保留原名。","設定の適用後に監視を更新します。過去のイベント名は変わりません。","설정을 적용하면 모니터링이 바뀝니다. 이전 이벤트 이름은 그대로 유지됩니다."],
 ["Scenario added. Waiting for the next frame.","已新增情境，等待下一次分析。","追加しました。次の分析を待っています。","추가했습니다. 다음 분석을 기다리는 중입니다."],
 ["Scenario added. Turn on AI monitoring to see scores.","已新增情境。開啟 AI 智能監控即可查看分數。","追加しました。AI 監視をオンにするとスコアが表示されます。","추가했습니다. AI 모니터링을 켜면 점수가 표시됩니다."],
 ["Each scenario gets a score and a timeline row.","每個情境都有獨立分數欄和事件時間軸列。","シナリオごとにスコアとタイムライン行を追加します。","시나리오별로 점수와 타임라인 행을 추가합니다."],
 ["Select scenarios to score. Edit names and conditions in Settings.","點選卡片可啟用或停用計分。要修改名稱或判斷條件，請到「設定」。","カードで判定を切り替え、設定で名前や条件を編集します。","카드로 점수를 켜고 끌 수 있습니다. 이름과 조건은 설정에서 편집하세요."],
 ["One VLM prompt at a time. Add a scenario for multiple scores.","VLM 每次判斷一題。需要多個分數欄，請按「新增情境」。","VLM は1回に1問です。複数のスコアにはシナリオを追加してください。","VLM은 한 번에 한 항목을 판단합니다. 여러 점수를 보려면 시나리오를 추가하세요."],
 ["Vega reads the image directly with Qwen3.5-0.8B. Uncertain answers are marked unknown.","Vega 透過 Qwen3.5-0.8B 直接判讀影像，無法確定時標為未知。","Vega が Qwen3.5-0.8B で画像を直接判定し、不確実なら不明とします。","Vega가 Qwen3.5-0.8B로 영상을 직접 판단하며 불확실하면 알 수 없음으로 표시합니다."],
 ["A vision model describes the frame. Laya uses ModernBERT-large to judge the text locally.","先由視覺模型描述畫面，再由 Laya 的 ModernBERT-large 在本機判斷文字。","視覚モデルの説明文を Laya の ModernBERT-large がローカルで判定します。","비전 모델의 설명을 Laya의 ModernBERT-large가 로컬에서 판단합니다."],
 ["Each analysis sends the image and selected conditions to TypeSafe. Confirm before starting.","每次分析會傳送影像和已勾選的判斷條件到 TypeSafe，開始前須確認。","画像と選択した条件を毎回 TypeSafe に送信します。開始前に確認してください。","분석마다 이미지와 선택한 조건을 TypeSafe에 전송합니다. 시작 전에 확인하세요."]
);
window.UI_TRANSLATIONS.push(["Waiting for the current analysis to finish…","正在等這次分析完成，隨後會套用設定…","現在の分析が終わり次第、設定を適用します…","현재 분석이 끝나면 설정을 적용합니다…"]);
window.UI_TRANSLATIONS.push(
 ["Event triggers","事件觸發條件","イベントの発生条件","이벤트 발생 조건"],
 ["Restore trigger defaults","還原預設觸發條件","発生条件を初期値に戻す","발생 조건 초기화"],
 ["Minimum score","最低分數","最低スコア","최소 점수"],
 ["Consecutive rounds","連續輪數","連続回数","연속 횟수"],
 ["Merge gap (s)","合併間隔（秒）","統合間隔（秒）","병합 간격(초)"],
 ["Record an event after the present score reaches the minimum for consecutive rounds. A miss resets the count.","模型連續判為「出現」且每輪都達到最低分數，才會記錄事件。未達標或未知會重新計數。","「あり」のスコアが指定回数連続で最低値に達すると記録します。未達や不明で回数をリセットします。","지정한 횟수만큼 연속으로 감지되고 매번 최소 점수를 충족하면 기록합니다. 미달 또는 알 수 없음이면 횟수가 초기화됩니다."],
 ["Merge a new qualifying run into the same event if it starts within the gap. Set 0 to keep runs separate.","中斷後在合併間隔內再次開始連續達標，就併入同一事件。設為 0 秒可分開記錄。","中断後、指定時間内に始まった連続検出は同じイベントに統合します。0 秒で別々に記録します。","중단 후 지정한 간격 안에 다시 연속 감지가 시작되면 같은 이벤트로 병합합니다. 0초로 설정하면 따로 기록합니다."],
 ["Use whole numbers for score (0–100), rounds (1–30) and merge time (0–300 s).","請輸入整數，分數為 0–100、連續輪數為 1–30、合併間隔為 0–300 秒。","スコアは0～100、連続回数は1～30、統合間隔は0～300秒の整数を指定してください。","점수는 0~100, 연속 횟수는 1~30, 병합 간격은 0~300초 범위의 정수로 입력하세요."],
 ["Dashed line = minimum score. The count shows consecutive rounds. A check marks a confirmed event.","虛線為分數門檻，下方顯示連續達標輪數。出現 ✓ 才會記錄事件。","破線は最低スコア、下の数字は連続回数です。✓ でイベントを記録します。","점선은 최소 점수이며 아래 숫자는 연속 횟수입니다. ✓ 표시가 나오면 이벤트가 기록됩니다."],
 ["Not triggered","未觸發","未検出","미발생"],
 ["Confirming","確認中","確認中","확인 중"],
 ["Triggered","已觸發","検出済み","발생"]
);
window.UI_TRANSLATIONS.push(
 ["Try rule","試算","試算","미리 보기"],
 ["Trial on recent scores","近期分數試算","最近のスコアで試算","최근 점수로 미리 보기"],
 ["Refresh preview","更新試算","再計算","새로 고침"],
 ["Events · current → draft","事件數 · 目前 → 草稿","イベント数・現在 → 下書き","이벤트 수 · 현재 → 초안"],
 ["Qualifying rounds","達標輪數","条件を満たした回数","기준 충족 횟수"],
 ["Longest streak","最長連續輪數","最多連続回数","최장 연속 횟수"],
 ["Revert this row","復原此列","この行を元に戻す","이 행 되돌리기"],
 ["How do rounds and merging work?","連續輪數與合併間隔怎麼算？","連続回数と統合間隔の仕組み","연속 횟수와 병합 간격 계산 방법"],
 ["Last sample","最後取樣","最終サンプル","마지막 샘플"],
 ["Typical wait after first hit","首次達標後約需等待","初回検出後の待ち時間","첫 감지 후 예상 대기"],
 ["Select a scenario name to try a new threshold on recent camera scores.","點選情境名稱，可用目前相機的近期分數試算新門檻。","シナリオ名を選ぶと、現在のカメラの直近のスコアで新しい条件を試せます。","시나리오 이름을 선택해 현재 카메라의 최근 점수로 새 기준을 시험하세요."],
 ["No scores yet. Run monitoring on this camera first.","還沒有分數，請先為這台相機啟動監控。","スコアがありません。このカメラの監視を開始してください。","점수가 없습니다. 이 카메라의 모니터링을 시작하세요."],
 ["No round qualified. Check the score or the model answer.","沒有任何一輪達標。請查看分數門檻和模型判定。","条件を満たした回がありません。しきい値と判定を確認してください。","기준에 도달한 회차가 없습니다. 기준 점수와 모델 판정을 확인하세요."],
 ["The qualifying rounds were too short to confirm an event.","有達標，但連續輪數不足。","条件を満たしましたが、連続回数が足りません。","기준을 충족했으나 연속 횟수가 부족합니다."],
 ["A dot marks a new event. Short interruptions are merged.","白點代表新事件，間隔內再次達標會合併。","白い点は新しいイベントです。短い中断は統合されます。","흰 점은 새 이벤트입니다. 짧은 중단은 병합됩니다."],
 ["Enable this scenario and run monitoring first.","請先啟用這個情境、套用設定並開始監控。","シナリオを有効にし、設定を適用してから監視を開始してください。","먼저 시나리오를 활성화하고 설정을 적용한 후 모니터링을 시작하세요."],
 ["Apply the new model or condition before trying recent scores.","模型或判斷條件已變更，請先套用並取得新分數。","新しいモデルや条件を適用してからスコアを取得してください。","새 모델이나 조건을 적용하고 새 점수를 받으세요."],
 ["Up to 120 recent rounds on this camera. No events are saved. Apply settings to use the draft.","取目前相機最近最多 120 輪，從零開始試算，不寫入事件。按「套用設定」才生效。","現在のカメラの直近最大120回を使い、ゼロから試算します。イベントは保存されません。設定を適用すると有効になります。","이 카메라의 최근 최대 120회를 처음부터 계산합니다. 이벤트를 저장하지 않습니다. 설정을 적용하면 반영됩니다."]
);

window.UI_TRANSLATIONS.push(
 ["Watch a condition · YES / NO","條件監控 · YES / NO","条件監視 · YES / NO","조건 모니터링 · YES / NO"],
 ["Watch for a visible condition every round.","每輪依照你寫的條件比對畫面。","毎回、指定条件と映像を照合します。","매번 지정한 조건과 화면을 비교합니다."],
 ["Live preview","即時預覽","ライブプレビュー","실시간 미리보기"],
 ["Back to monitor","返回監控","監視に戻る","모니터로 돌아가기"],
 ["Update scenario","更新情境","シナリオを更新","시나리오 업데이트"],
 ["Selections take effect automatically. Text updates when you stop typing.","選好就會切換，文字和數字會在停筆後自動更新。","選択は自動反映され、入力が止まると内容が更新されます。","선택은 바로 적용되고 입력을 멈추면 내용이 갱신됩니다."],
 ["Changes are automatic. Earlier events keep their original names.","情境會自動更新，過去的事件保留原名。","変更は自動反映され、過去のイベントは元の名前を保持します。","변경 사항은 자동으로 적용되며 이전 이벤트의 이름은 유지됩니다."],
 ["Return to active model","回到目前使用的設定","現在の設定に戻る","현재 설정으로 돌아가기"],
 ["Previous configuration stays active.","監控仍使用上一次成功的設定。","前の設定で監視を続けます。","기존 설정으로 계속 모니터링합니다."],
 ["Retry","重試","再試行","재시도"],
 ["Switching…","切換中…","切り替え中…","전환 중…"],
 ["Editing…","輸入中…","入力中…","입력 중…"],
 ["Detecting","偵測中","検出中","감지 중"],
 ["Describing","解說中","説明中","설명 중"],
 ["Inconclusive","無法判讀","判定不能","판단 불가"],
 ["Waiting for a result","等待分析結果","結果を待機中","결과 대기 중"],
 ["YES · Match","YES · 條件符合","YES · 一致","YES · 일치"],
 ["NO · No match","NO · 條件不符","NO · 不一致","NO · 불일치"],
 ["NO · Watching","NO · 持續偵測中","NO · 監視中","NO · 감지 중"],
 ["Describe what to watch for. Each round starts with YES or NO. Only YES opens an event.","用一句話描述要留意的狀況。每輪只看回答開頭的 YES 或 NO，只有 YES 會觸發影像事件。","監視条件を入力します。毎回、回答の先頭が YES の場合のみ映像イベントが発生します。","감시할 조건을 입력하세요. 매번 답변이 YES로 시작할 때만 영상 이벤트가 발생합니다."],
 ["For example, is a package visible by the door?","例如，門口地上有沒有包裹？","例：玄関に荷物がありますか？","예를 들어 문 앞에 소포가 있나요?"],
 ["Dictate","口述取代條件","音声入力","음성 입력"],
 ["Stop","停止","停止","중지"],
 ["Listening on this device…","正在本機聆聽…","端末で聞き取り中…","기기에서 듣는 중…"],
 ["Local dictation unavailable. Type the condition or use keyboard dictation.","無法在此裝置使用本機語音辨識，可打字或用鍵盤的聽寫功能。","端末での音声認識は利用できません。文字入力かキーボードの音声入力をご利用ください。","기기 음성 인식이 불가능합니다. 직접 입력하거나 키보드 음성 입력을 사용하세요."],
 ["Recent scores are simulated only. Editing a rule updates monitoring automatically.","最多試算最近 120 輪，不會補發事件。修改門檻會自動用於接下來的監控。","直近120回の試算はイベントを記録しません。設定は自動反映されます。","최근 120회 모의 결과는 기록하지 않습니다. 변경 사항은 자동 적용됩니다."],
 ["Events · before → after","事件數 · 修改前 → 修改後","イベント数・変更前 → 変更後","이벤트 수 · 변경 전 → 변경 후"]
);

window.UI_TRANSLATIONS.push(["Switch to VLM","切換到 VLM","VLM に切り替え","VLM으로 전환"]);


window.UI_TRANSLATIONS.push(
    ['Latest inference scores','本次推論分數','今回の推論スコア','이번 추론 점수'],
    ['Last {size} inferences · {count} hits to alert','最近 {size} 次推論，命中 {count} 次觸發','直近 {size} 回の推論で {count} 回一致すると発報','최근 추론 {size}회 중 {count}회 감지 시 경보'],
    ['Alarm smoothing','警報平滑','アラートの平滑化','경보 평활화'],
    ['Inference window','推論視窗','推論ウィンドウ','추론 구간'],
    ['Each camera counts matches per scenario. They do not have to be consecutive.','每台相機分別計算各情境的命中次數，無須連續命中。','カメラとシナリオごとに一致を数えます。連続する必要はありません。','카메라와 상황별로 따로 집계합니다. 연속 감지할 필요는 없습니다.'],
    ['Only the red border and timeline use smoothing. Bars show the latest scores.','紅框與時間軸使用平滑結果，柱狀圖顯示本次推論的分數。','赤枠とタイムラインは平滑化し、棒グラフは最新のスコアを表示します。','빨간 테두리와 타임라인에만 적용됩니다. 막대는 최신 점수입니다.'],
    ['Model questions','模型判斷的問題','モデルへの質問','모델 질문'],
    ['Hit','命中','一致','감지'],['Miss','未命中','不一致','미감지'],['Hits','命中','一致','감지'],
    ['Alarm','警報','アラート','경보'],['Oldest → Latest','舊 → 新','過去 → 最新','과거 → 최신'],
    ['Invalid smoothing preset.','請選擇有效的推論視窗。','有効な推論ウィンドウを選択してください。','유효한 추론 구간을 선택하세요.'],
    ['If prompted, enter your password in the host terminal. The QR code appears automatically.','如需授權，請在主機終端機輸入密碼。完成後會自動顯示 QR code。','必要に応じてホストの端末でパスワードを入力すると、QR コードが自動表示されます。','필요하면 호스트 터미널에 암호를 입력하세요. QR 코드가 자동으로 나타납니다.']
);

window.UI_TRANSLATIONS.push(
    ['Hits to alert in the last 5 inferences','近 5 次推論，命中幾次觸發？','直近5回の推論で発報する一致回数','최근 추론 5회 중 경보에 필요한 감지 횟수'],
    ['Event preview','事件預覽','イベントのプレビュー','이벤트 미리보기'],
    ['Event details','事件詳情','イベントの詳細','이벤트 상세'],
    ['Play event','播放事件','イベントを再生','이벤트 재생'],
    ['Storage limit','容量上限','容量の上限','저장 용량 한도'],
    ['Storage unit','容量單位','容量の単位','용량 단위'],
    ['Storage used','已用容量','使用量','사용량'],
    ['Storage limit changed','錄影已變更，請確認最新容量再試一次。','録画が変更されました。容量を再確認してください。','녹화가 변경되었습니다. 용량을 확인하고 다시 시도하세요.'],
    ['Reduce storage limit?','調低容量上限？','容量の上限を下げますか？','저장 용량 한도를 줄일까요?'],
    ['This will remove the oldest {count} clips.','將刪除最舊的 {count} 段錄影，無法復原。','古い録画から {count} 件削除します。元に戻せません。','가장 오래된 녹화 {count}개가 삭제됩니다. 복구할 수 없습니다.'],
    ['Reduce limit','調低並刪除','上限を下げて削除','한도 줄이고 삭제']
);

window.UI_TRANSLATIONS.push(
    ['Descriptions do not trigger events.','畫面解說不觸發事件。','画面解説ではイベントは発生しません。','화면 설명에서는 이벤트가 발생하지 않습니다.'],
    ['Show the description as it is generated','逐字顯示解說','生成中の解説を逐次表示','생성 중인 설명 실시간 표시']
);

window.UI_TRANSLATIONS.push(
    ['Server · VLM Monitor','主機 · VLM Monitor','サーバー · VLM Monitor','서버 · VLM Monitor'],
    ['Sign in · VLM Monitor','登入 · VLM Monitor','ログイン · VLM Monitor','로그인 · VLM Monitor'],
    ['Client · VLM Monitor','用戶端 · VLM Monitor','クライアント · VLM Monitor','클라이언트 · VLM Monitor'],
    ['Recordings · VLM Monitor','錄影 · VLM Monitor','録画 · VLM Monitor','녹화 · VLM Monitor'],
    ['Scan with your phone to view or share a camera','手機掃描後可查看或分享相機','スマホで読み取ってカメラを表示または共有','휴대폰으로 스캔하여 카메라 보기 또는 공유'],
    ['Choose a previous prompt','選擇先前的提示詞','以前のプロンプトを選択','이전 프롬프트 선택'],
    ['Loading host AI status…','主機 AI 狀態讀取中…','ホストの AI 状態を確認中…','호스트 AI 상태 불러오는 중…'],
    ['Example: Living room phone','例如：客廳手機','例：リビングのスマホ','예: 거실 휴대폰'],
    ['QR code to view and share cameras','加入相機查看與分享頁面的 QR code','カメラの表示と共有用 QR コード','카메라 보기 및 공유용 QR 코드'],
    ['Available cameras','可觀看相機','表示できるカメラ','사용 가능한 카메라'],
    ['Looking for cameras…','正在尋找相機…','カメラを検索中…','카메라 찾는 중…'],
    ['Loading sources','正在讀取來源','ソースを読み込み中','소스 불러오는 중'],
    ['Connecting to host…','正在連接主機…','ホストに接続中…','호스트에 연결 중…'],
    ['Waiting for analysis…','等待分析…','分析待ち…','분석 대기 중…'],
    ['Confidence Score','信心分數','信頼度','신뢰도'],
    ['FPS: --','影格率：--','フレームレート：--','프레임 속도: --'],
    ['RISK DETECTED!','偵測到風險！','リスクを検出','위험 감지'],
    ['Threshold','門檻','しきい値','임계값'],
    ['Twilio SID','Twilio 帳號 SID','Twilio アカウント SID','Twilio 계정 SID'],
    ['Vision Model','視覺模型','視覚モデル','비전 모델'],
    ['Cannot connect to host.','無法連線到主機。','ホストに接続できません。','호스트에 연결할 수 없습니다.'],
    ['Failed to save configuration','設定儲存失敗','設定を保存できません','설정을 저장할 수 없습니다'],
    ['Model updated. Restarting analysis with new model...','模型已更新，正在重新啟動分析…','モデルを更新し、分析を再開中…','모델 업데이트 완료. 분석을 다시 시작하는 중…'],
    ['Twilio configuration saved!','已儲存 Twilio 設定。','Twilio の設定を保存しました。','Twilio 설정을 저장했습니다.'],
    ['Volume trigger','音量觸發','音量トリガー','음량 감지'],
    ['Sound detection enabled','已開啟聲音偵測','音声検出を有効にしました','소리 감지 켜짐'],
    ['Sound detection disabled','已關閉聲音偵測','音声検出を無効にしました','소리 감지 꺼짐'],
    ['Settings changed','設定已變更','設定が変更されました','설정이 변경되었습니다'],
    ['Saving event video… This preview will update automatically.','正在儲存事件影片，預覽會自動更新。','イベント動画を保存中です。プレビューは自動更新されます。','이벤트 영상 저장 중입니다. 미리보기가 자동으로 갱신됩니다.'],
    ['No video was saved for this event.','這個事件沒有儲存影片。','このイベントの動画は保存されませんでした。','이 이벤트의 영상이 저장되지 않았습니다.'],
    ['Could not load the recording. Check the connection and try again.','無法載入錄影，請檢查連線後再試。','録画を読み込めません。接続を確認して再試行してください。','녹화를 불러올 수 없습니다. 연결을 확인하고 다시 시도하세요.'],
    ['Sign-in failed','登入失敗','ログインできません','로그인 실패'],
    ['Google sign-in could not be completed. Ask the host administrator to check account access and OAuth settings.','Google 登入失敗，請聯絡主機管理員檢查帳號權限與 OAuth 設定。','Google にログインできません。管理者に権限と OAuth 設定を確認してください。','Google 로그인 실패. 관리자에게 계정 권한과 OAuth 설정 확인을 요청하세요.'],
    ['Email or password is incorrect','電子郵件或密碼錯誤','メールアドレスまたはパスワードが違います','이메일 또는 비밀번호가 잘못되었습니다'],
    ['Invalid password','密碼無效','パスワードが無効です','잘못된 비밀번호'],
    ['Enter a valid email','請輸入有效的電子郵件地址','有効なメールアドレスを入力してください','올바른 이메일을 입력하세요'],
    ['Use a password with 6–128 characters','密碼長度須為 6 到 128 個字元','パスワードは 6～128 文字です','비밀번호는 6~128자여야 합니다'],
    ['Invalid setup code','設定碼錯誤','設定コードが無効です','잘못된 설정 코드'],
    ['Setup already complete','已完成首次設定','初期設定が完了しています','초기 설정이 완료되었습니다'],
    ['Request expired. Reload the page.','請求已過期，請重新載入頁面。','期限切れです。ページを再読み込みしてください。','요청이 만료되었습니다. 페이지를 새로고침하세요.'],
    ['Sign in required','請先登入','ログインしてください','로그인이 필요합니다'],
    ['Administrator access required','需要管理員權限','管理者権限が必要です','관리자 권한이 필요합니다'],
    ['Invalid source','無效的影像來源','無効なソース','잘못된 소스'],
    ['Camera belongs to another account','此相機屬於其他帳號','別アカウントのカメラです','다른 계정의 카메라입니다'],
    ['Register this camera first','請先登記這台相機','先にカメラを登録してください','카메라를 먼저 등록하세요'],
    ['Camera publishing is not authorized','未獲授權分享此相機','カメラの共有が許可されていません','카메라 공유 권한이 없습니다'],
    ['Camera is unavailable','相機暫時無法使用','カメラを使用できません','카메라를 사용할 수 없습니다'],
    ['Export already running','正在匯出，請稍候','エクスポート中です','이미 내보내는 중입니다'],
    ['Invalid camera','無效的相機','無効なカメラ','잘못된 카메라'],
    ['Invalid playback day','回放日期無效','無効な再生日','잘못된 재생 날짜'],
    ['Invalid recording mode','錄影模式無效','無効な録画モード','잘못된 녹화 모드'],
    ['Invalid storage limit','儲存上限無效','無効な容量制限','잘못된 저장 한도'],
    ['No frames for this day','當天沒有影像','この日の画像はありません','이 날짜의 이미지가 없습니다'],
    ['Invalid timeline window','時間軸區間無效','無効な時間範囲','잘못된 시간 범위'],
    ...[1,3,8,24].map(n=>[n+' h',n+' 小時',n+' 時間',n+'시간']),
    ['7 d','7 天','7 日','7일'],
    ...['+10','−10','5'].map(n=>[n+'s',n+' 秒',n+' 秒',n+'초'])
);

window.UI_TRANSLATIONS.push(
    ['Stop camera sharing?','停止分享相機？','カメラの共有を停止しますか？','카메라 공유를 중지할까요?'],
    ['Leaving this page stops sharing this camera.','離開此頁會停止分享這台相機。','ページを離れると、このカメラの共有が停止します。','이 페이지를 나가면 카메라 공유가 중지됩니다.'],
    ['Stop and leave','停止並離開','停止して移動','중지하고 나가기'],
    ['Video available','有錄影','録画あり','녹화 영상 있음'],
    ['Ctrl + scroll to zoom','Ctrl ＋ 滾輪縮放','Ctrl ＋ ホイールで拡大縮小','Ctrl + 스크롤로 확대 및 축소'],
    ['Zoom in','放大','拡大','확대'],
    ['Zoom out','縮小','縮小','축소'],
    ['Deleted video cannot be recovered.','影片刪除後無法復原。','削除した録画は復元できません。','삭제된 영상은 복구할 수 없습니다.'],
    ['Storage limit updated','已更新容量上限','容量上限を更新しました','저장 한도를 변경했습니다'],
    ['Installing in the background…','正在背景安裝…','バックグラウンドでインストール中…','백그라운드에서 설치 중…'],
    ['Install and start','安裝並啟動','インストールして起動','설치 및 시작'],
    ['Install the local model to use it here.','先安裝這個本機模型即可使用。','利用するにはローカルモデルをインストールしてください。','먼저 로컬 모델을 설치하세요.'],
    ['Install Laya on the host with Ollama 0.40.4 or later.','請在主機上透過 Ollama 0.40.4 以上版本安裝 Laya。','ホストで Ollama 0.40.4 以降を使って Laya をインストールしてください。','호스트에서 Ollama 0.40.4 이상을 사용해 Laya를 설치하세요.'],
    ['Checking local files…','正在檢查本機檔案…','ローカルファイルを確認中…','로컬 파일 확인 중…'],
    ['Setting up the classifier…','正在設定分類服務…','分類サービスを設定中…','분류 서비스 설정 중…'],
    ['Preparing model files…','正在準備模型檔案…','モデルファイルを準備中…','모델 파일 준비 중…'],
    ['Verifying model files…','正在驗證模型檔案…','モデルファイルを検証中…','모델 파일 검증 중…'],
    ['Starting the classifier…','正在啟動分類服務…','分類サービスを起動中…','분류 서비스 시작 중…'],
    ['Model ready','模型已就緒','モデルの準備ができました','모델 준비 완료'],
    ['Installation failed','安裝失敗','インストール失敗','설치 실패'],
    ['Cannot reach the local installer','無法連線至主機安裝服務','インストーラーに接続できません','설치 서비스에 연결할 수 없습니다'],
    ['Cannot check installation progress','無法取得安裝進度','進捗を確認できません','설치 진행 상황을 확인할 수 없습니다'],
    ['Checking model availability…','正在確認模型能否使用…','モデルの状態を確認中…','모델 상태 확인 중…'],
    ['Run ./run.sh up on the host, then retry.','請在主機執行 ./run.sh up 後重試。','ホストで ./run.sh up を実行して再試行してください。','호스트에서 ./run.sh up 실행 후 다시 시도하세요.'],
    ['Reconnecting to the host…','正在重新連線至主機…','ホストに再接続中…','호스트에 다시 연결 중…'],
    ['Check the host connection, disk space and classifier service, then retry.','請檢查主機網路、硬碟空間與分類服務後再試。','ホストの接続、空き容量、分類サービスを確認して再試行してください。','호스트 연결, 디스크 공간 및 분류 서비스를 확인한 후 다시 시도하세요.'],
    ['Your current mode stays active until you switch.','切換前會繼續使用目前模式。','切り替えるまで現在のモードを維持します。','전환하기 전까지 현재 모드를 유지합니다.'],
    ['You can test other modes while this runs.','安裝期間可切換到其他模式測試。','インストール中も他のモードを試せます。','설치 중에도 다른 모드를 테스트할 수 있습니다.'],
    ['{done} of {total} files','已完成 {done} / {total} 個檔案','{total} ファイル中 {done} 件完了','파일 {total}개 중 {done}개 완료']
);
window.UI_TRANSLATIONS.push(
    ['Detection mode','偵測模式','検知モード','감지 모드'],
    ['Off','關閉','オフ','끄기'],
    ['Inference','推論耗時','推論時間','추론 시간'],
    ['Completed frames per second for this camera, including waits. Time is for the latest inference.','這路相機每秒完成的推論幀數，包含等待時間。耗時為最近一次推論所需時間。','待機を含めてこのカメラで毎秒処理したフレーム数と、直近の推論時間です。','대기 시간을 포함한 이 카메라의 초당 처리 프레임 수와 최근 추론 시간입니다.'],
    ['Set up this camera?','要設定這路相機嗎？','このカメラを設定しますか？','이 카메라를 설정할까요?'],
    ['Choose a model for this camera.','請為這路相機選擇模型。','このカメラのモデルを選択してください。','이 카메라의 모델을 선택하세요.']
);
window.UI_TRANSLATIONS.push(
    ['Two-camera batch','雙路合批耗時','2台の一括推論','두 카메라 일괄 추론']
);
window.UI_TRANSLATIONS.push(
    ['Score threshold','分數門檻','スコアのしきい値','점수 기준'],
    ['Only Present scores at or above the threshold count as hits. Each camera uses its last five results per scenario.','只有判定「出現」且分數達到門檻才算命中。每台相機的每個情境各自統計最近五次結果。','「あり」と判定され、スコアがしきい値以上の場合にヒットと数えます。カメラとシナリオごとに直近5回の結果を使います。','감지로 판정되고 점수가 기준 이상일 때만 적중으로 계산합니다. 카메라와 시나리오별로 최근 5회 결과를 사용합니다.'],
    ['Required hits','所需命中次數','必要なヒット数','필요한 적중 횟수'],
    ['Timing for all VLM and JEV cameras','分析頻率（所有 VLM 和 JEV 相機共用）','全 VLM・JEV カメラの分析間隔','모든 VLM 및 JEV 카메라의 분석 주기'],
    ['Continuous mode uses the next available frame. Otherwise, the interval starts after each round.','開啟後會接著分析最新影格。關閉時，每輪分析結束後會等待指定秒數。','連続分析では最新のフレームをすぐに分析します。オフの場合は各分析の終了後に指定した秒数だけ待ちます。','연속 모드는 최신 프레임을 바로 분석합니다. 끄면 분석이 끝날 때마다 지정된 시간만큼 기다립니다.'],
    ['Wait between rounds','每輪等待','分析後の待機時間','분석 후 대기 시간'],
    ['Same scores','連續同分','同一スコアの連続回数','연속 동일 점수'],
    ['Score threshold must be an integer from 0 to 100.','分數門檻必須是 0 到 100 的整數。','しきい値は0から100の整数で指定してください。','점수 기준은 0에서 100 사이의 정수여야 합니다.']
);
window.UI_TRANSLATIONS.push(
    ['Add card','新增卡片','カードを追加','카드 추가'],
    ['Edit card','編輯卡片','カードを編集','카드 편집'],
    ['Remove card','移除卡片','カードを削除','카드 삭제'],
    ['Remove card?','要移除卡片嗎？','カードを削除しますか？','카드를 삭제할까요?'],
    ['The current prompt and its history will be kept.','目前的提示詞和歷史紀錄都會保留。','現在のプロンプトと履歴は保持されます。','현재 프롬프트와 기록은 유지됩니다.'],
    ['Save and use','儲存並套用','保存して使用','저장 후 사용'],
    ['Card name','卡片名稱','カード名','카드 이름'],
    ['Recent prompts','最近使用的提示詞','最近のプロンプト','최근 프롬프트'],
    ['Show fewer','收合','折りたたむ','접기'],
    ['Show all','全部顯示','すべて表示','모두 보기'],
    ['Reload prompt cards','重新載入提示詞卡片','プロンプトカードを再読み込み','프롬프트 카드 다시 불러오기'],
    ['This card name is already in use.','已有同名卡片，請換個名稱。','このカード名はすでに使用されています。','이미 사용 중인 카드 이름입니다.'],
    ['A card already uses this prompt.','已有卡片使用這段提示詞。','同じプロンプトのカードがあります。','같은 프롬프트를 사용하는 카드가 있습니다.'],
    ['Prompt cards changed. Try again.','卡片已變更，請重新開啟卡片。','カードが変更されました。開き直してください。','카드가 변경되었습니다. 카드를 다시 여세요.'],
    ['Enter a card name and a prompt.','請輸入卡片名稱和提示詞。','カード名とプロンプトを入力してください。','카드 이름과 프롬프트를 입력하세요.'],
    ['Use 1–24 characters for the name and 1–1000 for the prompt.','名稱限 1–24 字，提示詞限 1–1000 字。','名前は1～24文字、プロンプトは1～1000文字で入力してください。','이름은 1~24자, 프롬프트는 1~1000자로 입력하세요.'],
    ['Could not save prompt cards.','無法儲存提示詞卡片。','カードを保存できませんでした。','프롬프트 카드를 저장하지 못했습니다.'],
    ['Dictate on this device','在此裝置口述輸入','この端末で音声入力','이 기기에서 음성 입력'],
    ['Cancel dictation','取消口述','音声入力をキャンセル','음성 입력 취소'],
    ['Checking on-device speech recognition…','正在檢查裝置端語音辨識…','端末の音声認識を確認中…','기기 음성 인식 확인 중…'],
    ['Download the speech pack?','要下載語音包嗎？','音声パックをダウンロードしますか？','음성 팩을 다운로드할까요?'],
    ['Your browser needs a language pack for on-device dictation. Audio stays on this device.','瀏覽器需要下載語音包才能在本機辨識。語音只會在這台裝置處理。','端末で音声入力するには言語パックが必要です。音声はこの端末でのみ処理されます。','기기에서 음성을 인식하려면 브라우저에 언어 팩이 필요합니다. 오디오는 이 기기에서만 처리됩니다.'],
    ['Download','下載','ダウンロード','다운로드'],
    ['Downloading speech pack…','正在下載語音包…','音声パックをダウンロード中…','음성 팩 다운로드 중…'],
    ['The speech pack is downloading. Try again shortly.','語音包下載中，請稍後再試。','音声パックをダウンロード中です。しばらくしてからお試しください。','음성 팩 다운로드 중입니다. 잠시 후 다시 시도하세요.'],
    ['Speech pack ready. Tap the microphone to dictate.','語音包已就緒，請點麥克風開始口述。','音声パックの準備ができました。マイクを押してください。','음성 팩이 준비되었습니다. 마이크를 눌러 말하세요.'],
    ['The speech pack is not ready. Restart your browser or use keyboard dictation.','語音包尚未就緒，請重新啟動瀏覽器或使用鍵盤聽寫。','音声パックを利用できません。ブラウザーを再起動するか、キーボードの音声入力をお試しください。','음성 팩이 준비되지 않았습니다. 브라우저를 다시 시작하거나 키보드의 음성 입력을 사용하세요.'],
    ['Allow microphone access in your browser and try again.','請在瀏覽器允許使用麥克風後再試。','ブラウザーでマイクを許可してからもう一度お試しください。','브라우저에서 마이크 접근을 허용한 후 다시 시도하세요.'],
    ['No microphone available. Check your input device.','無法使用麥克風，請檢查輸入裝置。','マイクを利用できません。入力機器を確認してください。','마이크를 사용할 수 없습니다. 입력 기기를 확인하세요.'],
    ['No transcript returned. Try again or use keyboard dictation.','瀏覽器未傳回文字，請再試一次或改用鍵盤聽寫。','文字起こしの結果がありません。再試行するかキーボードの音声入力をお使いください。','변환된 텍스트가 없습니다. 다시 시도하거나 키보드 받아쓰기를 사용하세요.'],
    ['No speech detected. Try again.','沒有辨識到語音，請再試一次。','音声を認識できませんでした。もう一度お試しください。','음성이 감지되지 않았습니다. 다시 시도하세요.'],
    ['Dictation is too long. Try a shorter phrase.','口述內容超過字數限制，請縮短後再試。','文字数の上限を超えました。短く話してください。','입력 길이를 초과했습니다. 더 짧게 말하세요.']
);
