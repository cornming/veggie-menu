# 智能素食菜單（veggie-menu）

依衛生福利部素食標示（全素／蛋素／奶素／蛋奶素／植物五辛素）與國民健康署「素食飲食指標」設計的素食菜單規劃網站與匿名分享佈告欄。

## 功能一覽
- **AI 智慧規劃**：支援任何 OpenAI 相容介面（Gemini、OpenAI、OpenRouter、本機 Ollama），API Key 僅存於瀏覽器 `localStorage` 並直連 AI 服務；支援一天／一週／整月（7 天分批生成）與自訂提示詞。
- **健康建議**：系統內建國健署 8 項素食飲食指標，產出「今日小建議」與「整份菜單總結」。
- **飲食守門員**：前端依素食類型自動以關鍵字黑名單二次檢查（含非五辛素避開五辛與酒類調味）。
- **編輯與工具**：單道「換一道」、手動編排、整天重生、`dnd-kit` 跨天跨餐拖曳、每週採買清單、JSON 匯出／匯入、私人唯讀連結（`/m/:id`）、列印與匯出圖片。
- **菜單分享佈告欄**：免登入匿名分享、依素食類型／天數／標籤篩選、關鍵字搜尋、按讚、一鍵套用到本機日曆、留言、檢舉自動隱藏、LINE／社群預覽（Netlify Edge Function）、管理員後台（`/admin`）。

## 免登入設計取捨說明
本服務採免登入設計，按讚、檢舉去重與貼文／留言管理皆仰賴本機 `localStorage` 保存 `device_id` 與管理密碼／刪除憑證；若使用者清除瀏覽器資料或更換瀏覽器，裝置識別碼將會重置（後端另有依 IP 雜湊之每小時頻率限制與單篇 `200KB` 上限防護）。

## 部署與環境變數（支援 Vercel 與 Netlify）
1. 在 Supabase 建立專案後，於 SQL Editor 執行 `supabase/schema.sql`。
2. **Vercel 部署（推薦）**：
   - 於 Vercel 匯入 `cornming/veggie-menu`（會自動讀取 `vercel.json` 與 `api/` Serverless Functions）。
   - 於 **Project Settings → Environment Variables** 設定以下 4 個環境變數：
     - `SUPABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `ADMIN_PASSWORD`
     - `RATE_LIMIT_SALT`（建議填入隨機長字串）
3. **Netlify 部署（備用）**：
   - 同樣設定上述 4 個環境變數，建置設定位於 `netlify.toml`。
4. 本機開發與驗證：
   - `npm test -- --run`
   - `npm run build`
