# 欧洲政策展台 — 每日自动同步与维护说明（原生 Gemini 模式）

本流水线**不需要任何外部大模型 API Key**，由 Antigravity Scheduled Automation 里的 **Gemini** 原生完成翻译与结构化提炼，Python 只负责确定性的官方抓取、增量指纹比对、404 防误杀下架、严格质量门禁校验与写库刷新缓存。

## 1. 每日 Automation 标准三步闭环

```bash
# 第 1 步：抓取各国官方源 + 存量链接存活/下架检测 + 导出待翻译 JSON
python -u scripts/python/eu_policy/run_daily.py --export-pending

# 第 2 步：若输出 PENDING_COUNT > 0，由 Automation 里的 Gemini 读取
#          data/pending_translate.json，翻译提炼后写入 data/translated_batch.json

# 第 3 步：严格质量门禁校验 + 原子入库 Supabase + 刷新线上缓存 + 写日报
python -u scripts/python/eu_policy/run_daily.py --import-translated
```

若第 1 步输出 `PENDING_COUNT=0`（各国官网今日无实质更新），脚本会自动落盘同步日志并结束，零多余消耗。

## 2. 所需环境变量（仅写变量名，禁止入库明文）

| 变量名 | 用途 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL` | Supabase 项目地址 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 前端只读 Publishable Key |
| `SUPABASE_SECRET_KEY`（或 `SUPABASE_SERVICE_ROLE_KEY`） | 服务端/流水线写库与缓存刷新鉴权 |
| `REVALIDATE_SECRET` | 可选，缓存刷新密钥（未配时回退 `SUPABASE_SECRET_KEY`） |

## 3. 新增国家或官方页面

编辑 `scripts/python/eu_policy/config_sources.json`，在 `sources` 下添加对应国家的官方页面或 API 条目即可，无需修改 Python 代码。支持适配器：
- `govuk_api`：英国 GOV.UK Content API（自动跟重定向并读 `public_updated_at`）。
- `official_html`：欧盟及各国政府官网静态页（支持 `ETag` / `Last-Modified` / `SHA-256` 增量判定）。

## 4. 自动下架与质量门禁规则

- **防误杀下架**：单次超时或 5xx 仅记告警不下架；同一官方 URL 连续 3 次返回 `404` / `410`，自动标记 `status='archived', is_active=false` 并写入 `policy_revisions`。
- **零半成品铁律**：新页面写入时为 `status='pending', translated=false`（RLS 屏蔽，前台不可见）；Gemini 翻译结果必须通过中文完整性与结构化 JSON 校验后才切为 `published`。
- **变动雷达**：已上线政策若正文指纹变化，重译时自动对比旧摘要生成 `change_summary_zh`，同步展示在 `/updates`。
