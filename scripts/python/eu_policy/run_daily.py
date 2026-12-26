# -*- coding: utf-8 -*-
"""
欧洲政策展台 v3.0 — 每日自动化总入口（原生 Gemini Automation 协作模式）

标准三步零外部 LLM 成本闭环（由 Antigravity Scheduled Automation 里的 Gemini 直接执行）：
  1. 采集 + 探活下架 + 导出待翻译队列：
     python -u scripts/python/eu_policy/run_daily.py --export-pending
     -> 写入 data/pending_translate.json（如无新增/修订则直接完成同步记录并退出）

  2. Automation 内的 Gemini 读取 data/pending_translate.json，
     直接用简体中文翻译并提炼结构化办事指南，写入 data/translated_batch.json。

  3. 质量门禁校验 + 原子入库 Supabase + 刷新线上缓存 + 写日报：
     python -u scripts/python/eu_policy/run_daily.py --import-translated

仍保留可选 --use-external-llm 参数作为备用，日常默认零外部模型调用。
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from collector import run_collection  # noqa: E402
from supabase_rest import PROJECT_ROOT, SupabaseRest  # noqa: E402
from translator import run_translation, validate_and_normalize  # noqa: E402

DATA_DIR = PROJECT_ROOT / "data"
PENDING_FILE = DATA_DIR / "pending_translate.json"
TRANSLATED_FILE = DATA_DIR / "translated_batch.json"
RUN_CONTEXT_FILE = DATA_DIR / "current_sync_run.json"


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def trigger_revalidate(slugs: list[str]) -> bool:
    site = (os.environ.get("NEXT_PUBLIC_SITE_URL") or "https://policy-booth-2.vercel.app").rstrip("/")
    secret = (
        os.environ.get("REVALIDATE_SECRET")
        or os.environ.get("SUPABASE_SECRET_KEY")
        or os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
        or ""
    ).strip()
    if not secret:
        return False
    try:
        r = httpx.post(
            f"{site}/api/revalidate",
            headers={"Authorization": f"Bearer {secret}"},
            json={"slugs": slugs[:80]},
            timeout=15.0,
        )
        print(f"\n== 触发线上缓存刷新 ({site}/api/revalidate): HTTP {r.status_code} ==")
        return r.status_code == 200
    except Exception as exc:
        print(f"\n[WARN] 缓存刷新请求跳过/失败: {exc}")
        return False


def write_daily_log(report: dict[str, Any]) -> Path:
    logs_dir = PROJECT_ROOT / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)
    day = datetime.now().strftime("%Y-%m-%d")
    log_path = logs_dir / f"eu_policy_daily_{day}.json"
    log_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return log_path


def export_pending_for_gemini(
    db: SupabaseRest,
    countries: list[str] | None,
    limit: int,
) -> list[dict[str, Any]]:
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

    items: list[dict[str, Any]] = []
    for row in rows:
        raw_text = (row.get("raw_text") or "").strip()
        if not raw_text:
            continue
        is_revision = row.get("status") == "published" and bool((row.get("summary_zh") or "").strip())
        items.append(
            {
                "id": row["id"],
                "service_key": row["service_key"],
                "slug": row.get("slug") or "",
                "country_code": row.get("country_code") or "DE",
                "source_lang": row.get("source_lang") or "en",
                "source_name": row.get("source_name") or "",
                "source_url": row.get("source_url") or "",
                "title_orig": row.get("title_orig") or row.get("title_de") or "",
                "default_category": row.get("category") or "其他",
                "default_tags": row.get("tags") or [],
                "is_revision": is_revision,
                "prev_summary_zh": (row.get("summary_zh") or "") if is_revision else "",
                "content_hash": row.get("content_hash"),
                "raw_text": raw_text[:10000],
            }
        )

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    PENDING_FILE.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")

    # 同步按国家分片到 data/batches/<CC>.json，便于并行翻译或大批量处理
    batches_dir = DATA_DIR / "batches"
    batches_dir.mkdir(parents=True, exist_ok=True)
    for old_f in batches_dir.glob("*.json"):
        old_f.unlink()
    by_cc: dict[str, list[dict[str, Any]]] = {}
    for it in items:
        by_cc.setdefault(it["country_code"], []).append(it)
    for cc, lst in by_cc.items():
        (batches_dir / f"{cc}.json").write_text(
            json.dumps(lst, ensure_ascii=False, indent=2), encoding="utf-8"
        )
    return items


def cmd_export_pending(args: argparse.Namespace) -> None:
    countries = [c.strip().upper() for c in args.countries.split(",") if c.strip()] or None
    db = SupabaseRest()
    started_at = utc_now_iso()
    run_id: str | None = None

    try:
        if not args.dry_run:
            try:
                inserted = db.insert(
                    "policy_sync_runs",
                    {
                        "started_at": started_at,
                        "status": "running",
                        "countries": countries
                        or [
                            "EU", "DE", "UK", "FR", "NL", "IE", "CH", "SE", "ES", "AT", "IT",
                            "FI", "DK", "NO", "BE", "PT", "PL",
                        ],
                    },
                )
                run_id = inserted[0]["id"] if inserted else None
            except Exception as exc:
                print(f"[WARN] 创建 sync_run 记录失败: {exc}")

        collect_result = run_collection(
            db,
            countries=countries,
            check_existing_de=not args.skip_de_check,
            dry_run=args.dry_run,
        )
        c_stats = collect_result["stats"]
        pending_items = export_pending_for_gemini(db, countries, args.limit)

        ctx = {
            "run_id": run_id,
            "started_at": started_at,
            "countries": collect_result["countries"] or (countries or []),
            "collect": c_stats,
            "pending_count": len(pending_items),
        }
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        RUN_CONTEXT_FILE.write_text(json.dumps(ctx, ensure_ascii=False, indent=2), encoding="utf-8")

        # 如果没有待翻译条目，直接收尾并刷新缓存（如有下架）
        if len(pending_items) == 0:
            revalidated = False
            if not args.dry_run and not args.no_revalidate and c_stats["archived"] > 0:
                revalidated = trigger_revalidate([])
            final_status = "completed" if c_stats["errors"] == 0 else "partial"
            report = {
                "started_at": started_at,
                "finished_at": utc_now_iso(),
                "status": final_status,
                "translator": "gemini-native",
                "countries": ctx["countries"],
                "collect": c_stats,
                "translate": {"translated": 0, "failed": 0},
                "revalidated": revalidated,
            }
            if run_id and not args.dry_run:
                db.update(
                    "policy_sync_runs",
                    {"id": f"eq.{run_id}"},
                    {
                        "finished_at": report["finished_at"],
                        "status": final_status,
                        "countries": report["countries"],
                        "checked_count": c_stats["checked"],
                        "created_count": c_stats["created"],
                        "updated_count": c_stats["updated"],
                        "archived_count": c_stats["archived"],
                        "translated_count": 0,
                        "error_count": c_stats["errors"],
                        "summary_json": report,
                    },
                )
            log_path = write_daily_log(report)
            print("\n" + "=" * 56)
            print(
                f"PENDING_COUNT=0 | 巡检={c_stats['checked']} 新增={c_stats['created']} "
                f"修订={c_stats['updated']} 下架={c_stats['archived']} 异常={c_stats['errors']}"
            )
            print(f"无待翻译条目，今日同步已完成。日志: {log_path}")
            print("=" * 56)
        else:
            print("\n" + "=" * 56)
            print(
                f"PENDING_COUNT={len(pending_items)} | 巡检={c_stats['checked']} "
                f"新增={c_stats['created']} 修订={c_stats['updated']} 下架={c_stats['archived']}"
            )
            print(f"待翻译队列已导出: {PENDING_FILE}")
            print(f"请由 Gemini 翻译并写入: {TRANSLATED_FILE}，随后执行 --import-translated")
            print("=" * 56)
    finally:
        db.close()


def cmd_import_translated(args: argparse.Namespace) -> None:
    raw_list: list[Any] = []
    if args.import_dir:
        import_dir = Path(args.import_dir)
        if not import_dir.exists():
            raise FileNotFoundError(f"未找到翻译结果目录: {import_dir}")
        for fp in sorted(import_dir.glob("*.json")):
            chunk = json.loads(fp.read_text(encoding="utf-8"))
            if isinstance(chunk, dict) and isinstance(chunk.get("items"), list):
                chunk = chunk["items"]
            if isinstance(chunk, list):
                raw_list.extend(chunk)
    else:
        if not TRANSLATED_FILE.exists():
            raise FileNotFoundError(f"未找到翻译结果文件: {TRANSLATED_FILE}")
        loaded = json.loads(TRANSLATED_FILE.read_text(encoding="utf-8"))
        if isinstance(loaded, dict) and isinstance(loaded.get("items"), list):
            loaded = loaded["items"]
        if not isinstance(loaded, list):
            raise ValueError("translated_batch.json 必须是 JSON 数组（或包含 items 数组的对象）")
        raw_list = loaded

    pending_map: dict[str, dict[str, Any]] = {}
    if PENDING_FILE.exists():
        for p in json.loads(PENDING_FILE.read_text(encoding="utf-8")):
            pending_map[p["service_key"]] = p

    ctx: dict[str, Any] = {}
    if RUN_CONTEXT_FILE.exists():
        ctx = json.loads(RUN_CONTEXT_FILE.read_text(encoding="utf-8"))

    db = SupabaseRest()
    ok_count = 0
    fail_count = 0
    slugs: list[str] = []

    try:
        print(f"\n== Gemini 翻译结果质量门禁校验与入库 ({len(raw_list)} 条) ==")
        for item in raw_list:
            if not isinstance(item, dict):
                fail_count += 1
                continue
            sk = str(item.get("service_key") or "").strip()
            if not sk:
                fail_count += 1
                print("  [FAIL] 缺少 service_key")
                continue

            meta = pending_map.get(sk)
            if not meta:
                rows = db.select(
                    "policy_pages",
                    select="id,service_key,slug,country_code,category,tags,status,summary_zh,content_hash",
                    params={"service_key": f"eq.{sk}"},
                    limit=1,
                )
                if not rows:
                    fail_count += 1
                    print(f"  [FAIL] 数据库未找到 service_key={sk}")
                    continue
                r0 = rows[0]
                meta = {
                    "id": r0["id"],
                    "service_key": sk,
                    "slug": r0.get("slug") or "",
                    "country_code": r0.get("country_code") or "DE",
                    "default_category": r0.get("category") or "其他",
                    "default_tags": r0.get("tags") or [],
                    "is_revision": r0.get("status") == "published" and bool((r0.get("summary_zh") or "").strip()),
                    "content_hash": r0.get("content_hash"),
                }

            try:
                clean = validate_and_normalize(
                    item,
                    fallback_category=meta.get("default_category") or "其他",
                    fallback_tags=meta.get("default_tags") or [],
                )
                now_iso = utc_now_iso()
                cc = meta.get("country_code") or "DE"
                is_revision = bool(meta.get("is_revision"))

                if not args.dry_run:
                    db.update(
                        "policy_pages",
                        {"id": f"eq.{meta['id']}"},
                        {
                            **clean,
                            "translated": True,
                            "translated_at": now_iso,
                            "status": "published",
                            "is_active": True,
                        },
                    )
                    change_type = "updated" if is_revision else "created"
                    rev_summary = (
                        clean["change_summary_zh"]
                        if is_revision and clean["change_summary_zh"]
                        else (
                            "官方原文更新并由 Gemini 完成重新翻译核验。"
                            if is_revision
                            else f"首次同步收录：{clean['summary_zh'][:100]}"
                        )
                    )
                    db.insert(
                        "policy_revisions",
                        {
                            "policy_id": meta["id"],
                            "country_code": cc,
                            "policy_slug": meta.get("slug") or "",
                            "policy_title_zh": clean["title_zh"],
                            "change_type": change_type,
                            "change_summary_zh": rev_summary,
                            "new_hash": meta.get("content_hash"),
                        },
                    )
                ok_count += 1
                if meta.get("slug"):
                    slugs.append(meta["slug"])
                print(
                    f"  [OK] [{cc}] {clean['title_zh']} "
                    f"(材料:{len(clean['requirements_zh'])} 步骤:{len(clean['steps_zh'])} 术语:{len(clean['glossary_zh'])})"
                )
            except Exception as exc:
                fail_count += 1
                print(f"  [FAIL] {sk}: {exc}")

        revalidated = False
        c_stats = ctx.get("collect") or {
            "checked": 0,
            "created": 0,
            "updated": 0,
            "unchanged": 0,
            "archived": 0,
            "errors": 0,
        }
        if not args.dry_run and not args.no_revalidate and (ok_count > 0 or c_stats.get("archived", 0) > 0):
            revalidated = trigger_revalidate(slugs)

        total_errors = int(c_stats.get("errors", 0)) + fail_count
        final_status = "completed" if total_errors == 0 else "partial"
        report = {
            "started_at": ctx.get("started_at") or utc_now_iso(),
            "finished_at": utc_now_iso(),
            "status": final_status,
            "translator": "gemini-native",
            "countries": ctx.get("countries") or [],
            "collect": c_stats,
            "translate": {"translated": ok_count, "failed": fail_count},
            "revalidated": revalidated,
        }

        run_id = ctx.get("run_id")
        if run_id and not args.dry_run:
            db.update(
                "policy_sync_runs",
                {"id": f"eq.{run_id}"},
                {
                    "finished_at": report["finished_at"],
                    "status": final_status,
                    "countries": report["countries"],
                    "checked_count": c_stats.get("checked", 0),
                    "created_count": c_stats.get("created", 0),
                    "updated_count": c_stats.get("updated", 0),
                    "archived_count": c_stats.get("archived", 0),
                    "translated_count": ok_count,
                    "error_count": total_errors,
                    "summary_json": report,
                },
            )

        # 清理本轮临时队列文件（保留日志）
        if not args.dry_run and fail_count == 0:
            for tmp in (PENDING_FILE, TRANSLATED_FILE, RUN_CONTEXT_FILE):
                if tmp.exists():
                    tmp.unlink()

        log_path = write_daily_log(report)
        print("\n" + "=" * 56)
        print(
            f"欧洲政策每日同步完成 [{final_status}] (Gemini 原生翻译) | "
            f"巡检={c_stats.get('checked', 0)} 新增={c_stats.get('created', 0)} "
            f"修订={c_stats.get('updated', 0)} 下架={c_stats.get('archived', 0)} "
            f"翻译上线={ok_count} 异常={total_errors}"
        )
        print(f"日志已写入: {log_path}")
        print("=" * 56)
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="欧洲政策展台每日同步流水线（原生 Gemini Automation 模式）")
    parser.add_argument("--export-pending", action="store_true", help="采集、探活下架，并导出待翻译 JSON 供 Gemini 直接翻译")
    parser.add_argument("--import-translated", action="store_true", help="校验 Gemini 写好的翻译 JSON 并原子入库 + 刷新缓存")
    parser.add_argument("--import-dir", default="", help="可选：批量导入指定目录下的所有国家翻译 JSON")
    parser.add_argument("--use-external-llm", action="store_true", help="可选备用：使用外部 OpenAI 兼容模型翻译")
    parser.add_argument("--countries", default="", help="逗号分隔国家码，留空跑全部已启用国家")
    parser.add_argument("--skip-de-check", action="store_true", help="跳过存量德国链接存活巡检")
    parser.add_argument("--limit", type=int, default=400, help="本轮最多导出/翻译条数")
    parser.add_argument("--no-revalidate", action="store_true", help="跳过线上缓存刷新")
    parser.add_argument("--dry-run", action="store_true", help="试跑不写数据库")
    args = parser.parse_args()

    if args.import_translated:
        cmd_import_translated(args)
        return

    if args.export_pending or not args.use_external_llm:
        cmd_export_pending(args)
        return

    # 备用分支：仅当显式传 --use-external-llm 时调用外部模型
    countries = [c.strip().upper() for c in args.countries.split(",") if c.strip()] or None
    db = SupabaseRest()
    try:
        collect_result = run_collection(db, countries=countries, check_existing_de=not args.skip_de_check, dry_run=args.dry_run)
        translate_result = run_translation(db, limit=args.limit, countries=countries, dry_run=args.dry_run)
        if not args.dry_run and not args.no_revalidate and translate_result["translated"] > 0:
            trigger_revalidate(translate_result["slugs"])
        print("外部模型备用模式完成:", collect_result["stats"], translate_result["translated"])
    finally:
        db.close()


if __name__ == "__main__":
    main()
