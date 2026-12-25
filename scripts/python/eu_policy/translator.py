# -*- coding: utf-8 -*-
"""
欧洲政策展台 v3.0 — AI 结构化中文翻译、质量门禁与修订对比 Worker

核心原则：
1. 绝不放行半成品：必须通过严格字段与中文质量校验才置 status='published', is_active=True。
2. 支持 DeepSeek（默认）及任意 OpenAI 兼容接口（环境变量 DEEPSEEK_API_KEY / LLM_BASE_URL / LLM_MODEL）。
3. 针对多语种欧洲官方文件统一输出：
   - 中文标题（≤24字）+ 精炼中文摘要（≤280字）
   - 结构化办事清单：材料数组、官方费用、办理时限、分步流程
   - 官方外文关键术语 glossary_zh（3-5 个原词+中文解释，方便填表预约）
   - 若为老政策改版重译，自动对比旧版摘要生成 change_summary_zh 并记入 policy_revisions。
"""
from __future__ import annotations

import json
import os
import re
import time
from datetime import datetime, timezone
from typing import Any

import httpx

from supabase_rest import SupabaseRest, load_env

ALLOWED_CATEGORIES = {
    "居留与签证",
    "工作与蓝卡",
    "留学与大学",
    "入籍与长期居留",
    "税务与社保",
    "医保与保险",
    "家庭与福利",
    "交通与驾照",
    "生活行政",
    "宠物与犬税",
    "其他",
}

ALLOWED_TARGET_GROUPS = {
    "计划赴欧",
    "留学生",
    "求职者",
    "工作签人群",
    "蓝卡人群",
    "自雇人士",
    "华人家庭",
    "新移民",
    "永居与入籍",
    "车主",
    "宠物主人",
}

SYSTEM_PROMPT = """你是面向在欧华人与计划赴欧中国人的“欧洲官方政策中文编辑”。
请根据给定的某国政府官方页面原文，用简体中文提炼成客观、实用、结构化的办事指南。
必须严格只输出一个合法 JSON 对象，不要输出 Markdown 代码块外任何文字。

JSON 字段规范：
{
  "title_zh": "清晰准确的简体中文标题，24字以内（不要带国家名前缀，前端会自动加国旗）",
  "summary_zh": "120-260字简体中文核心摘要：说明这是什么政策、适合谁、核心门槛或关键福利是什么，用自己的话概括，不生硬机翻。",
  "requirements_zh": ["所需材料或申请条件1", "所需材料或申请条件2"],
  "fees_zh": "官方费用说明（如 '£719–£1,500' 或 '€405'，若原文未提具体金额写空字符串 ''）",
  "duration_zh": "办理/审批周期（如 '境外约3周，境内约8周'，若原文未提写空字符串 ''）",
  "steps_zh": ["步骤1：...", "步骤2：..."],
  "glossary_zh": [
    {"term": "官方外文原词(如 Skilled Worker / IND / Titre de séjour)", "zh": "简洁中文含义", "note": "一句话办事提示"}
  ],
  "category": "必须从枚举中选一个：居留与签证|工作与蓝卡|留学与大学|入籍与长期居留|税务与社保|医保与保险|家庭与福利|交通与驾照|生活行政|宠物与犬税|其他",
  "tags": ["3-5个简短中文关键词标签"],
  "target_groups": ["从以下选1-4个：计划赴欧|留学生|求职者|工作签人群|蓝卡人群|自雇人士|华人家庭|新移民|永居与入籍|车主|宠物主人"],
  "change_summary_zh": "如果提供了【旧版摘要】且新版有实质政策变动，用1-2句中文概括变化点（如费用/门槛/流程变动）；若为首次收录或无实质变化，填空字符串 ''"
}

严格要求：
1. 所有面向用户的文字必须使用简体中文（专有外文术语仅保留在 glossary_zh.term 或括号内）。
2. 不编造原文没有的数字、费用或时间；不给出个案法律建议。
3. requirements_zh 最多 10 条，steps_zh 最多 8 条，glossary_zh 2-5 条，每条简练清晰。"""


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def has_cjk(text: str, min_chars: int = 4) -> bool:
    return len(re.findall(r"[\u4e00-\u9fff]", text or "")) >= min_chars


def extract_json_obj(raw: str) -> dict[str, Any]:
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", raw or "", re.I)
    body = fenced.group(1) if fenced else (raw or "")
    start = body.find("{")
    end = body.rfind("}")
    if start == -1 or end <= start:
        raise ValueError(f"LLM did not return JSON object: {body[:160]}")
    return json.loads(body[start : end + 1])


def load_llm_config() -> dict[str, str]:
    load_env()
    key = (os.environ.get("DEEPSEEK_API_KEY") or os.environ.get("LLM_API_KEY") or "").strip()
    if not key:
        raise RuntimeError("Missing DEEPSEEK_API_KEY / LLM_API_KEY in environment")
    base = (os.environ.get("LLM_BASE_URL") or "https://api.deepseek.com").rstrip("/")
    model = (os.environ.get("LLM_MODEL") or "deepseek-chat").strip()
    return {"api_key": key, "base_url": base, "model": model}


def call_llm(cfg: dict[str, str], user_prompt: str) -> dict[str, Any]:
    url = f"{cfg['base_url']}/chat/completions"
    payload = {
        "model": cfg["model"],
        "temperature": 0.15,
        "max_tokens": 2200,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
    }
    headers = {
        "Authorization": f"Bearer {cfg['api_key']}",
        "Content-Type": "application/json",
    }

    last_err: Exception | None = None
    for attempt in range(3):
        try:
            with httpx.Client(timeout=90.0) as client:
                r = client.post(url, json=payload, headers=headers)
                if r.status_code == 429:
                    time.sleep(5 * (attempt + 1))
                    continue
                r.raise_for_status()
                data = r.json()
                text = data["choices"][0]["message"]["content"]
                return extract_json_obj(text)
        except Exception as exc:
            last_err = exc
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"LLM failed after retries: {last_err}")


def validate_and_normalize(
    parsed: dict[str, Any],
    fallback_category: str,
    fallback_tags: list[str],
) -> dict[str, Any]:
    """严格质量门禁：不合规直接抛异常，防止残缺或外文直出上线。"""
    title_zh = str(parsed.get("title_zh") or "").strip()[:60]
    summary_zh = str(parsed.get("summary_zh") or "").strip()[:700]

    if not has_cjk(title_zh, min_chars=2):
        raise ValueError(f"title_zh 缺少有效中文: {title_zh!r}")
    if len(summary_zh) < 25 or not has_cjk(summary_zh, min_chars=15):
        raise ValueError(f"summary_zh 过短或缺少有效中文: {summary_zh[:60]!r}")

    category = str(parsed.get("category") or "").strip()
    if category not in ALLOWED_CATEGORIES:
        category = fallback_category if fallback_category in ALLOWED_CATEGORIES else "其他"

    requirements_zh = [
        str(x).strip()[:240]
        for x in (parsed.get("requirements_zh") or [])
        if str(x).strip()
    ][:12]

    steps_zh = [
        str(x).strip()[:280]
        for x in (parsed.get("steps_zh") or [])
        if str(x).strip()
    ][:10]

    glossary_zh: list[dict[str, str]] = []
    for item in (parsed.get("glossary_zh") or [])[:6]:
        if not isinstance(item, dict):
            continue
        term = str(item.get("term") or "").strip()[:60]
        zh = str(item.get("zh") or "").strip()[:60]
        note = str(item.get("note") or "").strip()[:140]
        if term and zh:
            entry = {"term": term, "zh": zh}
            if note:
                entry["note"] = note
            glossary_zh.append(entry)

    fees_zh = str(parsed.get("fees_zh") or "").strip()[:200]
    if fees_zh in ("未查到", "无", "不适用", "N/A", "null", "None"):
        fees_zh = ""

    duration_zh = str(parsed.get("duration_zh") or "").strip()[:200]
    if duration_zh in ("未查到", "无", "不适用", "N/A", "null", "None"):
        duration_zh = ""

    raw_tags = parsed.get("tags") or fallback_tags or []
    tags = list(dict.fromkeys([str(t).strip()[:24] for t in raw_tags if str(t).strip()]))[:6]

    raw_groups = parsed.get("target_groups") or []
    target_groups = [g for g in raw_groups if isinstance(g, str) and g in ALLOWED_TARGET_GROUPS][:5]

    change_summary_zh = str(parsed.get("change_summary_zh") or "").strip()[:360]

    return {
        "title_zh": title_zh,
        "summary_zh": summary_zh,
        "requirements_zh": requirements_zh,
        "fees_zh": fees_zh,
        "duration_zh": duration_zh,
        "steps_zh": steps_zh,
        "glossary_zh": glossary_zh,
        "category": category,
        "tags": tags,
        "target_groups": target_groups,
        "change_summary_zh": change_summary_zh,
    }


def run_translation(
    db: SupabaseRest,
    limit: int = 40,
    countries: list[str] | None = None,
    dry_run: bool = False,
) -> dict[str, Any]:
    cfg = load_llm_config()
    params: dict[str, str] = {
        "translated": "eq.false",
        "order": "created_at.asc",
    }
    if countries:
        cc_list = ",".join(c.strip().upper() for c in countries if c.strip())
        if cc_list:
            params["country_code"] = f"in.({cc_list})"

    rows = db.select(
        "policy_pages",
        select="id,service_key,slug,country_code,source_lang,title_orig,title_de,summary_zh,raw_text,category,tags,source_name,source_url,status,content_hash",
        params=params,
        limit=limit,
    )

    pending = [r for r in rows if (r.get("raw_text") or "").strip()]
    print(f"\n== AI 翻译与结构化门禁 (待处理 {len(pending)} 条, model={cfg['model']}) ==")

    translated_slugs: list[str] = []
    ok_count = 0
    fail_count = 0

    for row in pending:
        sk = row["service_key"]
        cc = row.get("country_code") or "DE"
        is_revision = row.get("status") == "published" and bool((row.get("summary_zh") or "").strip())

        prompt_parts = [
            f"国家/区域代码: {cc}",
            f"原文语种: {row.get('source_lang', 'en')}",
            f"来源机构: {row.get('source_name', '')}",
            f"官方链接: {row.get('source_url', '')}",
            f"原文标题: {row.get('title_orig') or row.get('title_de') or ''}",
            f"默认分类参考: {row.get('category', '其他')}",
        ]
        if is_revision:
            prompt_parts.append(f"\n【旧版中文摘要（供变动对比）】:\n{row.get('summary_zh', '')}")
        prompt_parts.append(f"\n【最新官方原文】:\n{(row.get('raw_text') or '')[:12000]}")
        user_prompt = "\n".join(prompt_parts)

        try:
            raw_json = call_llm(cfg, user_prompt)
            clean = validate_and_normalize(
                raw_json,
                fallback_category=row.get("category") or "其他",
                fallback_tags=row.get("tags") or [],
            )
            now_iso = utc_now_iso()
            print(f"  [OK] [{cc}] {clean['title_zh']} (材料:{len(clean['requirements_zh'])} 步骤:{len(clean['steps_zh'])} 术语:{len(clean['glossary_zh'])})")

            if not dry_run:
                update_payload = {
                    **clean,
                    "translated": True,
                    "translated_at": now_iso,
                    "status": "published",
                    "is_active": True,
                }
                db.update("policy_pages", {"id": f"eq.{row['id']}"}, update_payload)

                change_type = "updated" if is_revision else "created"
                rev_summary = (
                    clean["change_summary_zh"]
                    if is_revision and clean["change_summary_zh"]
                    else (
                        "官方原文更新并完成重新翻译核验。"
                        if is_revision
                        else f"首次同步收录：{clean['summary_zh'][:100]}"
                    )
                )
                db.insert(
                    "policy_revisions",
                    {
                        "policy_id": row["id"],
                        "country_code": cc,
                        "policy_slug": row.get("slug") or "",
                        "policy_title_zh": clean["title_zh"],
                        "change_type": change_type,
                        "change_summary_zh": rev_summary,
                        "new_hash": row.get("content_hash"),
                    },
                )
            ok_count += 1
            if row.get("slug"):
                translated_slugs.append(row["slug"])

        except Exception as exc:
            fail_count += 1
            print(f"  [FAIL] {sk}: {exc}")
            # 仅对未发布新条目置 error，存量已发布条目保持原样不破坏
            if not dry_run and not is_revision:
                try:
                    db.update(
                        "policy_pages",
                        {"id": f"eq.{row['id']}"},
                        {"status": "error"},
                    )
                except Exception:
                    pass

        time.sleep(0.5)

    return {
        "translated": ok_count,
        "failed": fail_count,
        "slugs": translated_slugs,
    }
