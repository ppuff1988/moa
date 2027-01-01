# 介面風格

深色古董風格，手機優先。色碼與變數以 `src/app.css` 為準，這裡只記錄共用的約定。首頁、排行榜與登入頁有各自的版面，不套用以下遊戲畫面的樣式。

## 用詞

| 用                     | 不用               |
| ---------------------- | ------------------ |
| 第 N 輪、本輪          | 回合               |
| 真品／贗品（鑑定結果） | 真／偽             |
| 第一名／第二名（文字） | 皇冠、獎牌圖示     |
| 許愿陣營／老朝奉陣營   | 紅方／黑方         |
| 圖片旁寫「龍」         | 圖片旁寫「龍首」   |
| 句子與按鈕寫「龍首」   | 句子與按鈕寫「龍」 |

三種語言一起修改，見[多語系](development/i18n-plan.md)。伺服器訊息改字時，同步更新 `src/lib/i18n/server-messages/`。

## 顏色

| 用途                       | 變數                                                                     |
| -------------------------- | ------------------------------------------------------------------------ |
| 許愿陣營（綠）             | `--camp-good-bg`、`--camp-good`                                          |
| 老朝奉陣營（紅）           | `--camp-bad-bg`、`--camp-bad`                                            |
| 真、偽、無法鑑定           | `--claim-genuine`、`--claim-fake`、`--claim-unable`，底色加 `-bg`        |
| 彈出視窗與面板的底色、框線 | `--panel-bg`、`--panel-border`                                           |
| 主要按鈕                   | `--gold-button`                                                          |
| 開啟 Discord 語音          | `--discord`、`--discord-bg`、`--discord-border`；方塊用 `.discord-panel` |

不能只用顏色表示狀態，一定要有文字。

## 按鈕

| class         | 用途                                                      |
| ------------- | --------------------------------------------------------- |
| `btn-gold`    | 主要動作，同一時間只放一個                                |
| `btn-quiet`   | 取消、收回、次要動作                                      |
| `btn-text`    | 標題旁的文字按鈕，例如更換連結                            |
| `btn-discord` | 開啟 Discord 語音，標題或入口搭配 `ui/DiscordIcon.svelte` |
| `btn-danger`  | 離開房間、移出玩家等無法直接復原的確認按鈕                |

觸控目標至少 44px。視窗內的表單在 `form` 加上 `panel-form`，標題與輸入框就會套用共用樣式。

## 共用元件

| 元件                              | 用途                                                       |
| --------------------------------- | ---------------------------------------------------------- |
| `ui/ConfirmModal.svelte`          | 確認視窗；離開或移出等動作加上 `danger`，額外選項放在 slot |
| `game/DiscussionDialog.svelte`    | 內容較長的視窗，例如行動歷史                               |
| `game/PlayerPicker.svelte`        | 點選玩家：技能、指派下一位、鑑人                           |
| `game/SkillCard.svelte`           | 一項技能的外框與使用狀態                                   |
| `game/ClaimBadge.svelte`          | 真品／贗品／無法鑑定／被攻擊標籤；公布結果用 `prominent`   |
| `game/ClaimIcon.svelte`           | 被攻擊／無法鑑定的圖示，只用在玩家自述的說法並附文字       |
| `game/OptionPicker.svelte`        | 並排的單選按鈕，例如好壞人判斷、獸首說法與房間設定         |
| `game/RematchPanel.svelte`        | 結算畫面底部的再玩一局，只回報要前往的房間                 |
| `result/RoundPicks.svelte`        | 一輪入選的兩個獸首與真偽                                   |
| `room/DiscordVoiceActions.svelte` | 加入與複製 Discord 語音連結，大廳與遊戲中共用              |
| `room/DiscordLinkField.svelte`    | Discord 邀請連結欄位，建房與更換連結共用                   |
| `room/LobbyNextStep.svelte`       | 大廳底部的下一步，判斷邏輯在 `utils/lobby-step.ts`         |

短暫訊息用 `stores/notifications.ts` 的 `addNotification`，由全站共用的 `notification/NotificationManager.svelte` 顯示在畫面上方。同類型的新訊息會取代舊的；畫面上已經看得到的內容不要再跳訊息。

有新版本時的提示是 `notification/UpdatePrompt.svelte`，房間內不顯示。

選擇類元件只回報選了什麼，不處理送出或儲存。

## 版面

- 遊戲中的主要操作盡量在一個手機畫面內完成；內容較長時，主要按鈕固定在畫面底部。
- 彈出視窗開啟時背景不能捲動。非原生 `dialog` 的視窗在最外層加上 `data-scroll-lock`。
- 至少檢查中文 320／390px 與英文 375px 寬度，不能有整頁水平捲動。
- 被攻擊的玩家輪到自己時跳出一次提醒，外觀與其他確認視窗相同，不用警告圖示或特殊顏色；之後的操作畫面只換說明文字，避免現場被旁人看出來。
