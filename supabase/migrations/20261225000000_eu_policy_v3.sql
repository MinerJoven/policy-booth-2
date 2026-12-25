-- ============================================================
-- 欧洲政策展台 v3.0 — 数据库平滑升级迁移
-- 目标：在保留全部现有德国 policy_pages (138条) 的前提下，
-- 扩展为泛欧多国政策库，支持原文留存、自动下架、变更雷达、
-- 用户材料清单、纠错反馈与每日同步可观测性。
-- ============================================================

-- 1. 放宽 region_level 约束以支持欧洲多国与欧盟层级
ALTER TABLE policy_pages
  DROP CONSTRAINT IF EXISTS policy_pages_region_level_check;

ALTER TABLE policy_pages
  ADD CONSTRAINT policy_pages_region_level_check
  CHECK (region_level IN ('欧盟', '国家级', '联邦', '州/省', '州', '市', 'Landkreis'));

-- 2. 扩展 policy_pages 列
ALTER TABLE policy_pages
  ADD COLUMN IF NOT EXISTS country_code TEXT NOT NULL DEFAULT 'DE',
  ADD COLUMN IF NOT EXISTS source_lang TEXT NOT NULL DEFAULT 'de',
  ADD COLUMN IF NOT EXISTS title_orig TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS raw_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS glossary_zh JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS target_groups TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS miss_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS official_updated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS change_summary_zh TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS etag TEXT,
  ADD COLUMN IF NOT EXISTS last_modified TEXT;

ALTER TABLE policy_pages
  DROP CONSTRAINT IF EXISTS policy_pages_status_check;

ALTER TABLE policy_pages
  ADD CONSTRAINT policy_pages_status_check
  CHECK (status IN ('pending', 'published', 'archived', 'error'));

-- 3. 无损回填存量 138 条德国政策的新字段
UPDATE policy_pages
SET
  country_code = COALESCE(NULLIF(country_code, ''), 'DE'),
  source_lang = COALESCE(NULLIF(source_lang, ''), 'de'),
  title_orig = CASE WHEN title_orig = '' THEN title_de ELSE title_orig END,
  status = CASE WHEN translated = TRUE THEN 'published' ELSE 'pending' END,
  is_active = TRUE
WHERE title_orig = '' OR country_code IS NULL;

-- 4. 补齐索引
CREATE INDEX IF NOT EXISTS policy_pages_country_code_idx ON policy_pages(country_code);
CREATE INDEX IF NOT EXISTS policy_pages_status_active_idx ON policy_pages(status, is_active);
CREATE INDEX IF NOT EXISTS policy_pages_target_groups_idx ON policy_pages USING GIN(target_groups);
CREATE INDEX IF NOT EXISTS policy_pages_updated_at_idx ON policy_pages(updated_at DESC);
CREATE INDEX IF NOT EXISTS policy_pages_country_cat_idx ON policy_pages(country_code, category);

-- 5. 更新 policy_pages RLS（绝不露出未翻译 pending/error，允许详情页查看已下架 archived 提示）
DROP POLICY IF EXISTS "Policy pages public read" ON policy_pages;
CREATE POLICY "Policy pages public read"
  ON policy_pages FOR SELECT
  USING (translated = TRUE AND status IN ('published', 'archived'));

-- 6. 政策变动雷达表：policy_revisions
CREATE TABLE IF NOT EXISTS policy_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id UUID NOT NULL REFERENCES policy_pages(id) ON DELETE CASCADE,
  country_code TEXT NOT NULL DEFAULT 'DE',
  policy_slug TEXT NOT NULL DEFAULT '',
  policy_title_zh TEXT NOT NULL DEFAULT '',
  change_type TEXT NOT NULL CHECK (change_type IN ('created', 'updated', 'archived', 'restored')),
  change_summary_zh TEXT NOT NULL DEFAULT '',
  prev_hash TEXT,
  new_hash TEXT,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS policy_revisions_policy_id_idx ON policy_revisions(policy_id);
CREATE INDEX IF NOT EXISTS policy_revisions_detected_at_idx ON policy_revisions(detected_at DESC);
CREATE INDEX IF NOT EXISTS policy_revisions_country_idx ON policy_revisions(country_code);

ALTER TABLE policy_revisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Policy revisions public read" ON policy_revisions;
CREATE POLICY "Policy revisions public read"
  ON policy_revisions FOR SELECT
  USING (TRUE);

-- 7. 用户收藏与可勾选材料清单：user_policy_bookmarks
CREATE TABLE IF NOT EXISTS user_policy_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  policy_id UUID NOT NULL REFERENCES policy_pages(id) ON DELETE CASCADE,
  checked_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, policy_id)
);

CREATE INDEX IF NOT EXISTS user_policy_bookmarks_user_idx ON user_policy_bookmarks(user_id);

DROP TRIGGER IF EXISTS user_policy_bookmarks_set_updated_at ON user_policy_bookmarks;
CREATE TRIGGER user_policy_bookmarks_set_updated_at
  BEFORE UPDATE ON user_policy_bookmarks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE user_policy_bookmarks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own bookmarks" ON user_policy_bookmarks;
CREATE POLICY "Users manage own bookmarks"
  ON user_policy_bookmarks
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 8. 用户纠错/过期反馈表：policy_feedback
CREATE TABLE IF NOT EXISTS policy_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id UUID NOT NULL REFERENCES policy_pages(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  user_email TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS policy_feedback_policy_idx ON policy_feedback(policy_id);
CREATE INDEX IF NOT EXISTS policy_feedback_status_idx ON policy_feedback(status);
ALTER TABLE policy_feedback ENABLE ROW LEVEL SECURITY;

-- 9. 每日同步运行记录表：policy_sync_runs（首页看板读取）
CREATE TABLE IF NOT EXISTS policy_sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'partial', 'failed')),
  countries TEXT[] NOT NULL DEFAULT '{}',
  checked_count INTEGER NOT NULL DEFAULT 0,
  created_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  archived_count INTEGER NOT NULL DEFAULT 0,
  translated_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  summary_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS policy_sync_runs_started_idx ON policy_sync_runs(started_at DESC);
ALTER TABLE policy_sync_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Sync runs public read" ON policy_sync_runs;
CREATE POLICY "Sync runs public read"
  ON policy_sync_runs FOR SELECT
  USING (TRUE);

-- 10. 安全的浏览量自增函数
CREATE OR REPLACE FUNCTION increment_policy_view(p_slug TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE policy_pages
  SET view_count = view_count + 1
  WHERE slug = p_slug AND translated = TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION increment_policy_view(TEXT) TO anon, authenticated;
