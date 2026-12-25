# 欧洲政策展台 — 每日自动同步与维护说明

## 1. 一键运行命令

在仓库根目录 `D:\Policy2.0\policy-booth-2` 下执行：

```bash
# 每日全量增量同步（采集 + 存活/下架检测 + AI 翻译门禁 + 刷新线上缓存）
python scripts/python/eu_policy/run_daily.py

# 仅跑指定国家（示例：欧盟、英国、荷兰、法国）
python scripts/python/eu_policy/run_daily.py --countries EU,UK,NL,FR

# 仅采集不翻译 / 仅翻译队列 / 预览试跑
python scripts/python/eu_policy/run_daily.py --collect-only
python scripts/python/eu_policy/run_daily.py --translate-only --limit 40
python scripts/python/eu_policy/run_daily.py --dry-run
```

## 2. 所需环境变量（仅写变量名，禁止入库明文）

| 变量名 | 用途 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL` | Supabase 项目地址 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 前端只读 Publishable Key |
| `SUPABASE_SECRET_KEY`（或 `SUPABASE_SERVICE_ROLE_KEY`） | 服务端/流水线写入与缓存刷新鉴权 |
| `DEEPSEEK_API_KEY`（或 `LLM_API_KEY`） | AI 中文翻译与结构化提炼密钥 |
| `LLM_BASE_URL` / `LLM_MODEL` | 可选，默认 `https://api.deepseek.com` / `deepseek-chat` |
| `REVALIDATE_SECRET` | 可选，缓存刷新密钥（未配时回退 `SUPABASE_SECRET_KEY`） |

## 3. 新增国家或官方页面

编辑 `scripts/python/eu_policy/config_sources.json`，在 `sources` 下添加对应国家的官方页面或 API 条目即可，无需修改 Python 代码。支持适配器：
- `govuk_api`：英国 GOV.UK Content API（自动跟重定向并读 `public_updated_at`）。
- `official_html`：欧盟及各国政府官网静态页（支持 `ETag` / `Last-Modified` / `SHA-256` 增量判定）。

## 4. 自动下架与质量门禁规则

- **防误杀下架**：单次超时或 5xx 仅记告警不下架；同一官方 URL 连续 3 次返回 `404` / `410`，自动标记 `status='archived', is_active=false` 并写入 `policy_revisions`。
- **零半成品铁律**：新页面写入时为 `status='pending', translated=false`（RLS 屏蔽，前台不可见）；AI 翻译结果必须通过中文完整性与结构化 JSON 校验后才切为 `published`。
- **变动雷达**：已上线政策若正文指纹变化，重译时自动对比旧摘要生成 `change_summary_zh`，同步展示在 `/updates`。
