# Graphify 程式和規格圖譜

只維護一份 `graphify-out/graph.json`。開啟同目錄的 `graph.html` 瀏覽全圖，或以 `spec-graph.html` 搜尋規格、HTTP 操作、Gherkin 名稱、程式和驗收步驟。兩份視圖共用 graph.json。原始碼、測試與 [實測](ACCEPTANCE.md) 才能證明實際行為。

## 下載與離線查閱

取得完整專案後，用瀏覽器開啟[規格搜尋](../graphify-out/spec-graph.html)或[程式全圖](../graphify-out/graph.html)。保留資料夾相對位置才能開啟原始檔。兩個頁面都內嵌資料，無須啟動相機服務或安裝 Graphify。GitHub 上可直接閱讀[報告](../graphify-out/GRAPH_REPORT.md)，原始資料見 [graph.json](../graphify-out/graph.json)。

版控包含兩個視圖、原始圖、報告、社群名稱、manifest、[來源雜湊](../graphify-out/coverage.json)、補充雜湊和[診斷](../graphify-out/diagnostics.json)。`built_at_commit` 指向建立圖譜時的程式版本。只要 Python 3 即可執行 `python3 scripts/graph_evidence.py` 檢查補充來源。擷取快取、個人路徑、用量與工作階段紀錄只在本機保存。

## 查詢前檢查

在專案根目錄操作。以下指令假設 Graphify 安裝在自己的 Python 環境，且使用本機 Codex 技能。其他安裝方式請改用能匯入 graphify 的 Python。

```bash
graphify --version
graph_python="$(head -1 "$(command -v graphify)" | cut -c 3-)"
"$graph_python" "$HOME/.codex/skills/project-spec-graph-onboarding/scripts/graph_status.py" --root "$PWD"
python3 scripts/graph_evidence.py
git status --short --branch
```

若本機有 `graphify-out/checkpoint.json`，可查範圍、批次狀態及待驗項目。前一項檢查涵蓋 Graphify 偵測的程式及語意檔案。第二項檢查補充檔案雜湊、Gherkin、OpenAPI 與瀏覽器斷言入口。Git 提交相同仍可能有本機變更。若任何檢查未通過，先核對 [專案導覽](PROJECT_MAP.md) 中的原始碼。

```bash
graphify explain "src/services/analysis.py::AnalysisWorker"
graphify query "SigLIP" --budget 450
graphify query "WHEP" --budget 450
graphify path "src/server.py::AnalysisThread" "src/shared/state.py::AppState" --undirected
```

## 建立與更新

1. 在根目錄使用 `$project-spec-graph-onboarding` 和 `$graphify`。掃描依 `.gitignore` 和 [範圍設定](../.graphifyignore)。排除帳號、相機資料、截圖、錄影、模型快取、第三方前端程式、環境檔和備份。沒有 `.codegraph/` 時不建立或呼叫 CodeGraph。
2. 更新程式 AST，對所有變更的 Markdown 與 HTML 重新抽取語意，檢查每個檔案都有來源節點和行號。只跑 `graphify update .` 不能確認文件語意同步，也可能遺失補充節點。
3. 在合併 AST 和語意到 `graphify-out/.graphify_extract.json` **之後、叢集分析之前**，以 `python3 scripts/graph_evidence.py --attach` 連接 [Gherkin](../tests/behavior/platform.feature)、[瀏覽器步驟](../scripts/validate-platform.cjs)、[OpenAPI](openapi-v1.json)、[Dockerfile](../Dockerfile) 及頁面實際引用的 CSS。這個[處理器](../scripts/graph_evidence.py) 只替換自己標記的補充節點。OpenAPI 的方法與路徑從 Python 路由裝飾器對應，CSS 僅建立檔案引用。未經此步驟的原生匯出不保證包含全部操作。
4. 以增補後的合併資料執行 Graphify 分析，更新社群名稱、JSON、報告與 manifest。執行 `graphify export html` 和 `python3 scripts/render-spec-graph.py` 匯出視圖。[規格視圖產生器](../scripts/render-spec-graph.py) 只讀已建立的 graph.json。本機全圖另內嵌瀏覽器函式庫，若重新匯出請再確認離線可讀性。
5. 檢查來源檔雜湊、ID 唯一性、邊的端點、代表符號與需求查詢。測試瀏覽器鍵盤、篩選、原始檔連結及手機寬度。完成後更新 checkpoint。發布前依 [.gitignore](../.gitignore) 的清單核對輸出，診斷內的工具安裝路徑改用套件相對位置。程式與規格先提交，再更新圖譜以保留來源版本。

`EXTRACTED` 代表明示連結，`INFERRED` 代表推論，`AMBIGUOUS` 表示有疑義。無向邊可能合併重複聯繫。僅有檔案節點的來源不能假定已解析全部內部符號。
