Feature: Private cameras and stable mobile client behavior
  Background:
    Given 一台已建立管理員並有 USB 影像的私人主機

  Scenario: Guests only see service readiness
    When 未登入的裝置開啟服務
    Then 只知道服務是否啟動且無法查看相機

  Scenario: A native client signs in with cookies and CSRF
    Given 管理員以帳號登入
    When 依照服務公告取得相機
    Then 客戶端取得同站 WHEP 與 HLS 路徑且不含私密設定
    And 登出後原本的登入狀態無法再開啟相機

  Scenario: A signed-in member can share without controlling the host
    Given 一般成員以帳號登入
    When 手機先登記名稱並送出心跳
    Then 手機取得自己的 WHIP 路徑且無法切換主機 AI
    And 手機可以停止自己的分享

  Scenario: A heartbeat alone does not prove playable video
    Given 管理員以帳號登入
    When 手機先登記名稱並送出心跳
    Then 等待畫面的來源不可交給 AI

  Scenario: A disconnected AI source falls back without transferring cloud consent
    Given 管理員以帳號登入
    And 手機正在分享可播放影像
    And 管理員同意這支手機的 Jev 連續分析
    When 手機停止分享
    Then 主機切回 USB 並停止雲端分析
    And 舊的確認不可再次傳送影像

  Scenario Outline: Invalid camera requests have no effect
    Given 一般成員以帳號登入
    When 手機登記不正確的資料 <payload>
    Then 主機拒絕登記並保留原本清單

    Examples:
      | payload                                |
      | {"source_id":"camera"}                 |
      | {"source_id":"agx-local"}              |
      | {"source_id":"-phone"}                 |
      | {"source_id":42}                       |
      | {"source_id":"phone","label":1}        |
      | {"source_id":"phone","media_connected":1} |
      | []                                     |

  Scenario: Private QR contains an address only
    Given 管理員以帳號登入
    When 主機驗證私人 HTTPS 後顯示 QR code
    Then 掃碼只得到私人加入頁且仍需登入

  Scenario: Without a private address the QR stays unavailable
    Given 管理員以帳號登入
    When 主機沒有可驗證的私人 HTTPS 位址
    Then 連線頁說明尚未啟用並且沒有 QR code

  Scenario Outline: Consent must identify the current camera and generation
    Given 管理員以帳號登入
    And 主機允許 Jev 並已設定測試金鑰
    When 管理員以 <grant> 申請雲端分析
    Then 分析被拒絕且持續監控沒有啟動

    Examples:
      | grant                                      |
      | {}                                         |
      | {"cloud_source_id":"agx-local"}            |
      | {"cloud_source_id":"phone","cloud_epoch":0} |
      | {"cloud_source_id":"agx-local","cloud_epoch":-1} |
      | {"cloud_source_id":"agx-local","cloud_epoch":false} |

  Scenario: A media outage is distinguishable from an offline camera
    Given 管理員以帳號登入
    And 手機正在分享可播放影像
    When 媒體控制服務暫時無法連線
    Then 用戶端看到未知狀態且主機不會偷偷更換 AI 來源

  Scenario: An abandoned publisher expires even without a disconnect
    Given 管理員以帳號登入
    And 手機正在分享可播放影像
    And 管理員同意這支手機的 Jev 連續分析
    When 手機失去心跳超過三十秒
    Then 主機切回 USB 並停止雲端分析
    And 舊的確認不可再次傳送影像

  Scenario Outline: Clients agree on the selected image provider
    Given 管理員以帳號登入
    When 主機正在使用 <provider> 影像模式
    Then 手機和主機服務資訊顯示一致的模型名稱

    Examples:
      | provider |
      | siglip2  |
      | jev      |
