# Google 登入、我的信箱、聖誕老人回信（後端，2026-12-07）

使用者決定：匿名和 Google 登入都保留；登入的意義是保存信（換裝置也看得到）；**Firestore 不存 email**。回信由管理頁人工寫。

## 帳號（`js/services/account-core.js`，包裝 `account.js`）

| 動作 | 做法 |
| --- | --- |
| 寫信 | 不用登入，匿名身分 |
| 用 Google 登入 | 匿名身分**原地升級**（`linkWithPopup`），ID 不變，之前的信和回信都在；手機不允許彈出視窗時改成整頁跳到 Google 再回來（`linkWithRedirect`、`returned()`） |
| 這個 Google 帳號已經有信了 | 不能合併：回傳 `conflict` 與這台裝置上的匿名信數量 `unsaved`，畫面先提醒，使用者同意才 `switchTo` 切過去 |
| 登出 | 變回新的匿名身分；再登入信就回來 |
| LINE、IG、FB 內建瀏覽器 | Google 會擋，回傳 `blocked`，畫面請使用者改用 Safari 或 Chrome 開啟 |
| 畫面拿得到的 | 只有「有沒有登入」與 Google 名字（問候用），**沒有 email** |

Firebase Authentication 本身會記下 Google 帳號的 email（Google 登入機制的一部分，只有專案擁有者在主控台看得到）；網站與 Firestore 都不存。

## 信件與回信（`js/services/wish-repository-core.js`）

- `myWishes()`：自己全部的信（最新在前，最多 60 封），含狀態與回信。
- `replyToWish(uid, id, text)`（管理員）：寫在私人原件上 `reply`、`repliedAt`、`repliedBy`，`replyRead: false`；再寫一次會取代並變回未讀。
- `markReplyRead(id)`（寫信的人）：標成已讀（聖誕襪發光用）。

## 規則（`firestore.rules`，只新增）

- 寄信：`anonymous` 或 `google.com` 的訪客身分（原本只限匿名）。
- 回信：只有管理員能寫，只能動回信四個欄位，內容 1～600 字、不能全空白，時間與署名必須是伺服器時間與自己，必須是未讀。
- 已讀：只有寫信的人、只有在有回信時、只能把 `replyRead` 改成 true。
- 期中版用到的寄信、審核、公開副本規則都沒變。

## 驗證

`npm run test:firebase`：規則 21 項＋兩支整合測試（真的 SDK 跑模擬器）全部通過，其中 `tests/login-reply.integration.test.mjs` 走完：匿名寫信 → Google 登入保留 ID 與信 → 管理員回信 → 我的信箱讀到並標已讀 → 另一台裝置衝突提醒與切換 → 登出變新身分 → LINE 被擋。

## 部署

`firebase.final.json`：期末正式網站 `holymerry-final.web.app` 的部署設定（和 `firebase.hosting.json` 相同、只多 `site`）。
