# 技術概覽與演進

[專案導覽](PROJECT_MAP.md) 標示目前的查閱入口。[系統架構](ARCHITECTURE.md) 說明訊號、媒體、分析與儲存如何分工。本頁協助將早期術語對應到現有產品。

| 早期概念 | 現行路徑 |
| --- | --- |
| Jetson 單機示範與 Streamlit 聊天 | Linux ARM64 / amd64 共用 Flask、Gunicorn、Socket.IO。歷史 `src/app.py` 與 `src/modes/` 留存供參考。 |
| 單一相機及 HLS 播放器 | 本機 USB 加多個 WHIP 發布來源，WHEP 預設即時觀看，HLS 相容播放。 |
| 直接轉送媒體埠 | 同站帳號保護訊號，私人 HTTPS 加入及 Tailscale ICE。預設主機 15050，WebRTC 訊號 18889。 |
| 受 Jev 啟發的 Qwen 分類器 | 保留為 `parallel_decision`。Docker 預設 SigLIP 2 直接看圖。官方 Jev 圖像預覽另外選用。 |
| 只顯示風險燈號 | 單次、定時與連續分析可選，呈現來源、時間、個別情境與證據不足。 |
| 伺服器同時負責所有畫面狀態 | v1 相機契約可直接供原生 App 消費，每個用戶端有獨立播放器，錄影按帳號維護。 |

[2026 年 9 月 x86 驗證](LOCAL_VALIDATION.md) 記錄另一台機器上的 Ollama 和 vLLM。當前可重複的 Linux ARM64 驗證方式見 [驗收](ACCEPTANCE.md)。更早的 Streamlit 規格和歷史配置可從 Git 歷史查閱。
