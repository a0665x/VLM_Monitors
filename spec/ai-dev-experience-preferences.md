# 本專案開發偏好

## P-01　行為變更需從操作流程驗收

**active · 2026-12-25 · VLM Monitor 平台功能與操作介面**

依據為使用者當日明確要求的 BDD、spec、Graphify 維護與循環驗證。變更使用者可見行為時，先定義起點、操作和可觀察結果，選擇能揭露該失敗的測試。驗證器從產品入口操作，無須讀取內部程式或資料庫。修正後以相同場景重測，再跑跨頁和跨裝置流程。

驗收以 [BDD](BDD.md)、[測試流程](TESTING.md)、[實測紀錄](ACCEPTANCE.md) 及 [圖譜檢查](GRAPHIFY.md) 對照。文件改字可只測連結、契約和圖譜。外部金鑰、私人路由或硬體缺席時，清楚標示替代證據及尚未實測的邊界。

## P-02　介面應可供未來原生用戶端重用

**active · 2026-12-25 · VLM Monitor 相機與串流功能**

依據為使用者當日明確要求預留 iOS、拆分穩定模組、保留掃碼並使用 WebRTC。變更來源、帳號或媒體時，優先維護與 DOM 無關的契約、同站訊號與生命週期。以 [OpenAPI](openapi-v1.json)、[iOS 整合](IOS_CLIENT.md)、[Gherkin](../tests/behavior/platform.feature) 及 [發布生命週期](../tests/ui/publisher.cjs) 證明結果。HLS 保留為相容播放選項。

## P-03　保留模型選項並控制常駐記憶體

**active · 2026-12-25 · 監控、視覺推論及串流**

使用者要求保留 Laya、Qwen、自訂提示詞及本機視覺模型安裝和解說入口，同時節省 RAM。改變預設模式時應能直接切回先前功能。以 [瀏覽器流程](../tests/integration/vision-browser.cjs) 驗證可操作性，以 [相同影像來源的比較](../tests/integration/camera_stream.py) 分開列出串流用量、模型用量及測量限制。

## P-04　回放先看時間軸，選取後才看事件詳情

**active · 2026-12-25 · 錄影回放與事件**

使用者要求像行車記錄器一樣回放，點選事件才顯示進階資訊。保留連續影片的時間定位，預設只顯示事件摘要。以[回放操作測試](../tests/integration/replay-browser.cjs)確認選取前沒有請求明細與事件截圖，切換事件時只顯示當前選取的內容。
