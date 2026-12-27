# 中史大冒險｜春秋戰國至兩漢・遊戲化溫習系統

完整涵蓋香港初中中史 22 頁課本與筆記（百家爭鳴與稷下學宮、春秋戰國人物與成語、秦朝統一與統治措施、秦亡與楚漢相爭、漢武帝文治武功、東漢盛世與戚宦衰亡）的遊戲化互動溫習網站。

## 功能亮點
- **🗺️ 六大歷史關卡 ＋ 七日反覆溫習計劃**：每日打卡賺 XP、科舉階級晉升（書童 → 狀元）、星數與徽章成就。
- **🧭 逐步引導學習**：拆解每章核心要點，附**記憶口訣**、**考試陷阱提醒**、**遮蔽關鍵詞自測**與即時小檢查。
- **🃏 42 張間隔重複閃卡**：標記「還未記熟」會自動安排 2 張後重考。
- **⚔️ 66 題分關測驗 ＋ 15 題狀元 Boss 戰**：含選擇題、是非陷阱題、關鍵字填空、連擊加分與詳盡解析。
- **🧩 互動記憶小遊戲**：4 回合「配對連連看」＋ 3 回合「歷史時序排排看」。
- **🏥 錯題重溫診療室**：自動收錄所有答錯題目（包括引導小檢查），需**連續答對 2 次**方可修復畢業，並自動診斷最弱關卡。
- **☁️ 免費 Supabase 雲端同步**：學生輸入自訂「學習代號」（可選設 4 位數密碼），即能在手機、iPad、電腦跨裝置同步進度；並支援 `?code=代號` 一鍵分享網址及「龍虎榜／家長進度檢視」。

---

## 三分鐘部署指南（Vercel ＋ 免費 Supabase）

### 步驟 1：建立免費 Supabase 資料庫
1. 前往 [Supabase](https://supabase.com/) 免費登入並按 **New project** 建立新專案（免費方案無需信用卡）。
2. 在左側選單點擊 **SQL Editor** → **New query**。
3. 複製本倉庫內 [`supabase/schema.sql`](./supabase/schema.sql) 的全部內容，貼上並按 **Run** 完成建表。
4. 前往 **Project Settings → API**，記下：
   - **Project URL**（例如 `https://xxxxx.supabase.co`）
   - **anon / publishable key**（或 `service_role` key，因 API 運行於 Vercel 伺服器端，兩者皆安全）

### 步驟 2：一鍵連接 GitHub 到 Vercel
1. 前往 [Vercel](https://vercel.com/) → **Add New… → Project**。
2. 選擇本 GitHub Repository（`chist-adventure`）按 **Import**。
3. 展開 **Environment Variables**，加入以下 2 個變數：
   - `SUPABASE_URL` = 你的 Supabase Project URL
   - `SUPABASE_ANON_KEY` = 你的 Supabase anon key
4. 直接按 **Deploy**（無需任何 Build 指令，約數秒完成部署！）。

> 💡 即使暫未設定 Supabase 變數，網站亦會自動以「本機模式（localStorage）」流暢運作；補上環境變數並按 Redeploy 後即自動開啟雲端同步！

---

## 日後更新內容方式
所有課文重點、口訣、閃卡與題目都集中在 [`data.js`](./data.js)。日後只需修改 `data.js` 並執行：

```bash
git add .
git commit -m "更新中史新章節"
git push
```

Vercel 便會在數秒內自動重新發佈到同一個分享網址！

## 本地測試
```bash
npm test      # 驗證題庫完整性與 API 邏輯
npm run dev   # 啟動本地預覽 http://localhost:3000
```
