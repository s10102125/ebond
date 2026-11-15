# 一伴一伴｜AI for pets 照護工作台

依照《AI for pets 企劃書》與 Figma 的「Home B｜一伴一伴・溫暖玻璃」（node 51:254）實作的**可操作網頁原型**。

## 執行方式

需要 Node.js 18 或更新版本，無需安裝任何 npm 套件。

```bash
cd ai-for-pets-web
cp .env.example .env
# 編輯 .env，填入 GEMINI_API_KEY
npm start
```

Windows PowerShell 複製設定檔：

```powershell
Copy-Item .env.example .env
npm start
```

瀏覽器開啟 **http://localhost:3000**。

沒有 API Key 也可以測試所有一般功能；只有 Gemini AI 自動排程需要 API Key 和網路連線。可在 https://aistudio.google.com/apikey 建立 Gemini API Key。模型預設 `gemini-2.5-flash`，如帳戶不支援可修改 `.env` 中的 `GEMINI_MODEL`。

## 功能

- **首頁**：今日任務、完成/待辦統計、今日人力、優先關注、週活動長條圖，以及任務狀態篩選。
- **資料管理**：新增、編輯、刪除狗狗（名字、年齡、習慣、照片 URL、上次活動日期、目標活動頻率）與照護人員（能力、排班日期、照片 URL）。
- **一週照護排程**：新增活動、篩選日期、瀏覽一週任務、找出需要關注的狗狗、呼叫 Gemini 產生排程建議並審核套用。
- **紀錄今日狀況**：更新任務狀態、記錄照護成果、延期原因及特殊狀況。
- **統計資料**：完成率、個別計畫達成比例、照護缺口表、歷史折線圖。
- **個人資料**：修改顯示帳號、查看個人任務、匯出/匯入 JSON、重設示範資料。

## Gemini 安全設計

金鑰**只放在後端 `.env`**。前端呼叫本機 `/api/schedule`，伺服器再連接 Gemini API，並且會檢查輸入、輸出與照護人員時段衝突。Gemini 產生的活動只會先出現在「建議排程」，**必須人工確認才會加入**。AI 排程不可作為無人監督的醫療或動物安全決策。

## 目前範圍與限制

本專案為可執行展示版，不是已上線的多人收容所管理系統。狗狗、照護人員、照護紀錄儲存在本機瀏覽器 `localStorage`，沒有資料庫、登入權限或多人同步；真實部署前需另加資料庫、登入驗證、角色權限、備份、API 用量限制、稽核紀錄和隱私保護。

首頁外觀沿用 Figma 設計的色票、側欄寬度、玻璃卡片、圓角、字體與資訊結構。Figma 圖片素材在目前執行環境無法下載，因此狗狗照片和原始 logo 使用示範占位符；有圖片網址時可在資料管理中置換。**並非原始 Figma 所有畫面的逐像素完整複製**；其他功能頁依企劃書延伸同款視覺語言。

「近幾週完成率」使用示範歷史數值，當前活動統計則以本機任務資料計算。計畫達成率為展示用近似指標，正式系統應依每隻動物的個別計畫與週期定義精準計算。

## Google Drive 雲端備份

在左下角帳號選單選「資料備份」，展開「Google Drive 連線設定」。

1. 在 Google Cloud Console 建立專案，啟用 Google Drive API。
2. 設定 Google Auth Platform 的同意畫面；測試模式須把自己的 Google 帳號加入測試使用者。
3. 建立 **網頁應用程式** OAuth 用戶端。授權重新導向 URI 使用畫面顯示的完整網址，預設為 `http://localhost:3000/oauth/google/callback`。
4. 將用戶端 ID 與密鑰填入網頁並儲存，按「連接 Google Drive」，在 Google 視窗完成登入授權。
5. 按「立即備份」會在授權帳號的 Drive 建立獨立 JSON 版本。可按「重新整理」與「載入更多備份」查看版本。
6. 按「查看並還原」先讀取摘要，再按「確認還原」。覆蓋前會保留本機資料，可下載「上次還原前備份」。

Google 授權使用 `drive.file`，只存取本應用程式建立的備份。程式不會自動上傳；備份內容包含個人聯絡資料、照片、狗狗、志工、任務和紀錄，不包含 Gemini API Key 或 OAuth 憑證。單份雲端備份上限 4 MB；較大資料仍可本機匯出。這是版本備份，並非多人即時同步。

用戶端密鑰與更新權杖存放於已忽略的 `.local/google-drive.json`，不在前端及備份內。請勿分享 `.local` 資料夾。Google 外部應用程式在測試模式下的授權可能會失效，遇到提示時重新連接即可。中斷連接會撤銷 Google 授權，保留雲端備份檔案。

後端更新後需在啟動視窗按 Ctrl+C，再執行 `npm start`；瀏覽器按 Ctrl+F5 更新前端。

參考：[Google OAuth 網頁應用程式授權](https://developers.google.com/identity/protocols/oauth2/web-server)、[Google Drive 檔案上傳](https://developers.google.com/workspace/drive/api/guides/manage-uploads)。

執行回歸測試：`node --test tests/server.test.js tests/drive.test.js`。測試使用模擬 Google 回應，不會存取真實帳號。
