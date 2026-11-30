-- 智能素食菜單 Supabase Postgres Schema
-- 請於 Supabase SQL Editor 中執行本檔案

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. 佈告欄貼文
CREATE TABLE IF NOT EXISTS posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nickname text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  diet_type text NOT NULL CHECK (diet_type IN ('vegan', 'ovo', 'lacto', 'ovo_lacto', 'five_pungent')),
  days int NOT NULL CHECK (days >= 1 AND days <= 31),
  meals text[] NOT NULL,
  servings int NOT NULL DEFAULT 2 CHECK (servings >= 1 AND servings <= 50),
  tags text[] NOT NULL DEFAULT '{}',
  prompt_public boolean NOT NULL DEFAULT false,
  prompt text NOT NULL DEFAULT '',
  content jsonb NOT NULL,
  search_text text NOT NULL DEFAULT '',
  like_count int NOT NULL DEFAULT 0,
  report_count int NOT NULL DEFAULT 0,
  hidden boolean NOT NULL DEFAULT false,
  manage_password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_posts_search_trgm ON posts USING gin (search_text gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_posts_diet_days ON posts (diet_type, days);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_likes ON posts (like_count DESC);
CREATE INDEX IF NOT EXISTS idx_posts_tags ON posts USING gin (tags);

-- 2. 按讚紀錄（依裝置 ID 限制每台裝置對同一貼文一讚）
CREATE TABLE IF NOT EXISTS likes (
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  device_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, device_id)
);

-- 3. 留言
CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  dish_id text,
  nickname text NOT NULL,
  body text NOT NULL,
  delete_token_hash text NOT NULL,
  report_count int NOT NULL DEFAULT 0,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comments_post_created ON comments (post_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_comments_post_dish ON comments (post_id, dish_id, created_at ASC);

-- 4. 檢舉紀錄（3 台不同裝置檢舉即自動隱藏）
CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type text NOT NULL CHECK (target_type IN ('post', 'comment')),
  target_id uuid NOT NULL,
  device_id text NOT NULL,
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (target_type, target_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_reports_target ON reports (target_type, target_id);

-- 5. 私人連結（唯讀分享，22 字元隨機 ID）
CREATE TABLE IF NOT EXISTS private_links (
  id text PRIMARY KEY,
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. 頻率限制（依 IP 雜湊）
CREATE TABLE IF NOT EXISTS rate_limits (
  ip_hash text NOT NULL,
  action text NOT NULL,
  window_start timestamptz NOT NULL,
  count int NOT NULL DEFAULT 1,
  PRIMARY KEY (ip_hash, action, window_start)
);

-- 啟用 RLS 並擋掉所有 anon / authenticated 直接存取（僅由後端 service_role 讀寫）
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;

-- 明確授予後端 service_role 對 public schema 與所有資料表之讀寫權限（anon 仍完全受 RLS 阻擋）
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;

-- 既有專案升級遷移（可重複執行）
ALTER TABLE comments ADD COLUMN IF NOT EXISTS dish_id text;
CREATE INDEX IF NOT EXISTS idx_comments_post_dish ON comments (post_id, dish_id, created_at ASC);
