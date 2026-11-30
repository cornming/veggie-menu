# 智能素食菜單（SPEC）

> 本文件彙整需求訪談結果，作為後續設計、開發與測試之依據。

## 1. 產品概要

- **名稱**：智能素食菜單（畫面標題）
- **專案位置**：`side_projects/veggie-menu`
- **GitHub Repository**：公開 repo `cornming/veggie-menu`（使用者已確認公開）
- **部署網址**：`veggie-menu.netlify.app`
- **產品形式**：網頁版、手機優先（Mobile-first），部署於 Netlify，未來再評估包成 App。
- **帳號機制**：**不用登入**，使用者以暱稱匿名分享菜單。
- **開發策略**：**一次做完全部功能再上線**（不分階段發布）。

---

## 2. 素食類型（依衛福部素食標示，五類單選，必填）

| 類型 | 蛋 | 奶 | 五辛 |
|---|---|---|---|
| 全素（純素） | ✗ | ✗ | ✗ |
| 蛋素 | ✓ | ✗ | ✗ |
| 奶素 | ✗ | ✓ | ✗ |
| 蛋奶素 | ✓ | ✓ | ✗ |
| 植物五辛素 | ✗ | ✗ | ✓ |

- **五辛定義**：蔥、蒜、韭、蕎（薤）、興渠；依台灣素食習慣，洋蔥亦視為五辛，非五辛素一律避開。
- **酒類**：全素、蛋素、奶素、蛋奶素的菜色都不得使用酒類調味（米酒、料理酒、紹興酒、味醂、紅酒等），也一併加進前端關鍵字黑名單。植物五辛素維持原樣。
- **雙重防線**：除在 AI 系統提示詞明確限制外，AI 輸出後前端須再用關鍵字黑名單檢查一次（例如：肉、魚、蝦、雞蛋、牛奶、起司、蔥、蒜、韭、洋蔥、米酒、料理酒……依所選類型組合過濾），若命中則標記警示並提供「換一道」功能。

---

## 3. 產生菜單的設定

- **日期範圍**：起始日 + 一天／一週（7 天）／一個月（30 天）／自訂 1–31 天。
- **餐次**：使用者自行勾選要規劃的餐次（早餐、午餐、晚餐、點心），每餐可包含多道菜（主食／主菜／配菜／湯等）。
- **每餐道數**：預設為「自動」（早餐 1–2 道、午晚餐 3–4 道），亦可手動指定 1–5 道（已確認）。
- **設定欄位**：
  - 素食類型（必填，見第 2 節）
  - 用餐人數
  - 忌口／過敏食材（例如：花生、菇類）
  - 自由提示詞（例如：「多用當季蔬菜、少油」）
  - 料理時間上限（不限／15 分鐘／30 分鐘／60 分鐘）
  - 預算等級（省錢／一般／寬裕）
  - 營養目標（可複選：高蛋白、低醣、高纖、低鈉）
- **使用模式**：支援「交給 AI 規劃」（提示詞留空）或「給 AI 一些提示」（填寫自由提示詞）。

---

## 4. AI 串接（使用者自備 API Key）

- **協定與欄位**：支援任何 **OpenAI 相容介面**（`/chat/completions`），設定欄位包含 Base URL、API Key、模型名稱。
- **內建預設選項**（可直接帶入，帶入後仍可自行修改；模型名稱讓使用者自填，各預設附一建議值）：
  - Gemini：`https://generativelanguage.googleapis.com/v1beta/openai/`
  - OpenAI：`https://api.openai.com/v1`
  - OpenRouter：`https://openrouter.ai/api/v1`
  - Ollama 本機：`http://localhost:11434/v1`
  - 畫面附 Google AI Studio 免費 Gemini API Key 申請教學。
- **金鑰與連線方式**：
  - API Key 僅存於瀏覽器 `localStorage`，**由瀏覽器直接呼叫 AI 服務，不經過我們的伺服器**。
  - 提供「測試連線」按鈕；若遇到 CORS 被擋或 `401` 驗證失敗等狀況，須顯示清楚的錯誤說明。
- **無 Key 可用功能**：即使未設定 API Key，仍可瀏覽佈告欄、套用別人的菜單、手動編輯菜單、使用採買清單、列印或匯出；只有 AI 生成與相關操作需要 Key。
- **菜色資訊與詳細食譜**：
  - 生成菜單時，每道菜包含：**菜名 + 一句簡介 + 主要食材**。
  - 點選「看做法」時，才另外呼叫 AI 產生詳細食譜（依人數調整份量、步驟、烹調時間），產生後快取於該菜單資料中。
- **分批生成機制**：
  - 每次以 7 天為一批生成並顯示進度；若某批失敗，可單獨重試該批。
  - **不限制菜色重複**。
- **結構化輸出與驗證**：要求 AI 回傳 JSON（支援的服務可帶入 `response_format: json_object`），收到回應後使用 `zod` 驗證格式；若解析失敗，自動重試 1 次。
- **健康飲食建議（參考衛生福利部國民健康署「素食飲食指標」8 項）**：
  - 系統提示詞納入國健署「素食飲食指標」8 項原則：
    1. 依據指南擇素食，食物種類多樣化
    2. 全穀雜糧為主食，豆類搭配食更佳
    3. 烹調用油常變化，堅果種子不可少
    4. 深色蔬菜營養高，菇藻紫菜應俱全
    5. 水果正餐同食用，當季在地份量足
    6. 口味清淡保健康，飲食減少油鹽糖
    7. 粗食原味少精製，加工食品慎選食
    8. 健康運動 30 分，適度日曬 20 分
  - **每天一則「今日小建議」**：依當天菜色指出不足之處並建議如何補充（例如：「今天蛋白質偏少，可以加一顆水煮蛋或一杯豆漿」），且建議內容必須符合所選素食類型（例如全素不可建議蛋或奶）。
  - **整份菜單一段總結**：所有批次完成後，再用一次輕量呼叫（僅送菜名清單）產生整份菜單的整體飲食建議總結。
  - **健康飲食參考區塊**：頁面上提供「健康飲食參考」區塊，列出上述 8 項指標並附上國健署官方來源連結（實作時須先確認 `hpa.gov.tw` 上的正確網址，若找不到對應專頁則連至國健署首頁）。

---

## 5. 編輯功能

- **單道「換一道」**：呼叫 AI 重新產生該道菜。
- **手動編輯**：支援手動編輯、新增、刪除菜色。
- **整天重新產生**：呼叫 AI 重新生成指定那一天的菜單。
- **拖曳調整**：支援拖曳調換不同天或不同餐的菜色（`dnd-kit`）。
- **採買清單**：依週將主要食材依名稱合併彙整，提供勾選功能（純前端計算，不需呼叫 AI）。
- **列印與匯出圖片**：提供列印樣式（print CSS）及匯出圖片功能（`html-to-image`）。

---

## 6. 個人資料儲存（不登入）

- **本機儲存**：使用者自己的菜單存於瀏覽器 `localStorage`，支援同時保存多份菜單。
- **匯出／匯入 JSON**：方便使用者備份或手動搬移資料。
- **產生私人連結**：將菜單存成一筆不公開的紀錄到後端（隨機 22 字元 `id`），開啟 `/m/:id` 可檢視唯讀頁面，並提供「匯入到本機」按鈕。

---

## 7. 菜單分享佈告欄

- **貼文內容**：
  - 標題、暱稱、素食類型、天數、餐次、人數、標籤、心得說明
  - 菜單內容以「第 1 天、第 2 天……」呈現，不綁定實際日期
  - 分享時可勾選是否公開當初使用的提示詞
- **互動與瀏覽功能**：
  - 依素食類型篩選
  - 依天數篩選（一天／一週／一個月）
  - 按讚（不登入，以裝置 ID 限制每台裝置對同一貼文按一次），可依最新／最多讚排序
  - 一鍵「套用到我的菜單」（選擇開始日期後匯入本機）
  - 關鍵字搜尋（搜尋菜名、食材等）
  - 標籤（例如：快速、便當、學生……）
  - 留言功能
  - 分享到 LINE 或社群（Web Share API + LINE 分享連結）與預覽圖
- **修改與刪除**：
  - **貼文**：分享時設定一組「管理密碼」（後端以 `scrypt` 雜湊後儲存，前端本機同時記住），憑密碼可修改或刪除貼文。
  - **留言**：留言時自動產生一組刪除憑證存於本機（後端存雜湊值），憑證可刪除自己的留言。
- **檢舉與自動隱藏**：任何人皆可檢舉貼文或留言；累計達 3 台不同裝置檢舉即自動隱藏。
- **管理員後台（`/admin`）**：透過 Netlify 環境變數 `ADMIN_PASSWORD` 驗證身分，可檢視被檢舉或已隱藏的內容，並執行刪除或取消隱藏。
- **防濫用機制與取捨說明**：
  - 依 IP 雜湊值限制頻率（例如每小時最多發文 10 篇、留言 30 則）。
  - 單篇貼文內容上限 `200KB`。
  - 裝置 ID 存於瀏覽器 `localStorage`，若使用者清除瀏覽器資料將會重置（此為免登入架構下的設計取捨，須於專案文件說明清楚）。
- **LINE 分享預覽**：透過 Netlify Edge Function 依 `/board/:id` 動態插入 `og:title` 與 `og:description`，預覽圖採用一張固定圖片。

---

## 8. 技術架構

### 8.1 前端與測試
- **技術棧**：React + TypeScript + Vite
- **常用套件**：React Router、`zod`、`dnd-kit`、`html-to-image`
- **測試框架**：`vitest`
- **視覺風格**：溫暖清新路線（米白底 + 橄欖綠、手寫感標題字、卡片式菜單），手機優先並支援深色模式。

### 8.2 後端與資料庫
- **後端**：Netlify Functions（所有資料讀寫皆經由 Functions，使用 Supabase service role key，金鑰僅存於 Netlify 環境變數）＋ Netlify Edge Function（處理社群分享 `og` 標籤）。
- **資料庫**：Supabase Postgres，啟用 RLS 擋掉所有 `anon` 角色存取。
  - `posts`：`id` (uuid)、`nickname`、`title`、`description`、`diet_type`、`days`、`meals` (`text[]`)、`servings`、`tags` (`text[]`)、`prompt_public`、`prompt`、`content` (`jsonb`)、`search_text`、`like_count`、`report_count`、`hidden`、`manage_password_hash`、`created_at`、`updated_at`。（`search_text` 建立 `pg_trgm` 索引，搜尋採 `ILIKE`）
  - `likes`：`post_id`、`device_id`、`created_at`，`PK(post_id, device_id)`
  - `comments`：`id`、`post_id`、`nickname`、`body`、`delete_token_hash`、`report_count`、`hidden`、`created_at`
  - `reports`：`target_type`、`target_id`、`device_id`、`reason`、`created_at`，`UNIQUE(target_type, target_id, device_id)`
  - `private_links`：`id` (`text` PK)、`content` (`jsonb`)、`created_at`
  - `rate_limits`：`ip_hash`、`action`、`window_start`、`count`

### 8.3 API 草案
- `GET /api/posts`、`POST /api/posts`
- `GET /api/posts/:id`、`PATCH /api/posts/:id`、`DELETE /api/posts/:id`
- `POST /api/posts/:id/like`
- `GET /api/posts/:id/comments`、`POST /api/posts/:id/comments`
- `DELETE /api/comments/:id`
- `POST /api/report`
- `POST /api/private-links`、`GET /api/private-links/:id`
- `/api/admin/*`

### 8.4 菜單 JSON 結構（貼文、私人連結、本機共用同一結構）
```json
{
  "version": 1,
  "settings": {
    "dietType": "vegan | ovo | lacto | ovo_lacto | five_pungent",
    "meals": ["breakfast", "lunch", "dinner", "snack"],
    "servings": 2,
    "avoid": ["花生"],
    "prompt": "",
    "timeLimit": 30,
    "budget": "normal",
    "goals": ["high_protein"]
  },
  "days": [
    {
      "dayIndex": 1,
      "date": "2026-12-01",
      "meals": [
        {
          "type": "lunch",
          "dishes": [
            {
              "id": "uuid",
              "name": "菜名",
              "desc": "一句簡介",
              "ingredients": ["食材A", "食材B"],
              "recipe": {
                "servings": 2,
                "timeMinutes": 20,
                "steps": ["步驟1", "步驟2"]
              }
            }
          ]
        }
      ],
      "tip": "今日小建議"
    }
  ],
  "summary": "整份菜單總結建議"
}
```
> 註：分享至佈告欄時省略或忽略 `date` 欄位，僅以 `dayIndex`（「第 1 天、第 2 天」）呈現。

### 8.5 部署與專案規範
- 支援 **Vercel**（`vercel.json` + `api/` Serverless Functions，先執行 `npm test -- --run && npm run build`，輸出目錄 `dist`）與 **Netlify**（`netlify.toml`）。
- 兩邊皆須設定 4 個環境變數：`SUPABASE_URL`、`SUPABASE_SERVICE_ROLE_KEY`、`ADMIN_PASSWORD`、`RATE_LIMIT_SALT`。
- 遵守 `side_projects/AGENTS.md` 規範：
  - 使用公開 repo `cornming/veggie-menu`（使用者已確認公開）。
  - Git commit 身分使用 `cornming <19969233+cornming@users.noreply.github.com>`。
  - 推送後須確認線上部署成功。
  - 上線後同步更新作品集 `cornming.github.io` 的 `_data/projects.yml` 與 `assets/js/stats.js`。

---

## 9. 風險與注意事項

1. **免費額度與休眠限制**：Netlify Free 方案每月 300 點；Supabase Free 方案資料庫上限 500 MB、每月流量 5 GB、最多 2 個啟用中的專案，且沒有自動備份功能；若連續 7 天沒有活動會自動暫停，但資料不會遺失，可在 Dashboard 一鍵恢復。Pro 方案每月 US\$25 起。
2. **瀏覽器直連 CORS 問題**：部分 OpenAI 相容服務或自架節點可能封鎖瀏覽器跨來源請求（CORS），須提供清楚的錯誤提示與說明。
3. **Token 用量提醒**：整月（最多 31 天）× 多餐 × 多道菜的 token 消耗較高，且由使用者自備 API Key 負擔，須在介面生成前明確提示。
4. **開發範圍較大**：一次完成所有功能再上線，整體設計、前後端與測試工作量較大。

---

## 10. 已確認事項與待辦事項

### 已確認事項
1. 非五辛素（全素、蛋素、奶素、蛋奶素）的菜色皆避開酒類調味（例如米酒、料理酒、紹興酒、味醂、紅酒等）。
2. 每餐道數預設「自動」（早餐 1–2 道、午晚餐 3–4 道），並可手動指定 1–5 道。
3. Supabase 採用 Free 方案即可（免付費）。

### 待辦事項
1. 使用者建立 Supabase 專案，並於部署時填入 Project URL 與 `service_role` key（此金鑰僅存於 Netlify 環境變數，不進 repo）。
2. Netlify 站台建立完成後，由使用者自行於 Netlify 環境變數設定管理員密碼（`ADMIN_PASSWORD`）。
