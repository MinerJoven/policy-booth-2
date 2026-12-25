# -*- coding: utf-8 -*-
"""
欧洲政策展台 v3.0 — 每日自动化总入口（采集 + 增量检测 + 自动下架 + AI 翻译门禁 + 缓存刷新）

用法：
  python scripts/python/eu_policy/run_daily.py
  python scripts/python/eu_policy/run_daily.py --countries EU,UK,NL,FR
  python scripts/python/eu_policy/run_daily.py --collect-only
  python scripts/python/eu_policy/run_daily.py --translate-only --limit 40
  python scripts/python/eu_policy/run_daily.py --dry-run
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
from translator import run_translation  # noqa: E402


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
        print(f"\n[WARN] 缓存刷新请求跳过/失败（可能尚未部署新路由）: {exc}")
        return False


def write_daily_log(report: dict[str, Any]) -> Path:
    logs_dir = PROJECT_ROOT / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)
    day = datetime.now().strftime("%Y-%m-%d")
    log_path = logs_dir / f"eu_policy_daily_{day}.json"
    log_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return log_path


def main() -> None:
    parser = argparse.ArgumentParser(description="欧洲政策展台每日同步与翻译流水线")
    parser.add_argument("--countries", default="", help="逗号分隔国家码，如 EU,UK,NL,FR,CH,AT,IE；留空跑全部")
    parser.add_argument("--collect-only", action="store_true", help="仅采集与探活，不翻译")
    parser.add_argument("--translate-only", action="store_true", help="仅翻译待处理队列")
    parser.add_argument("--skip-de-check", action="store_true", help="跳过存量德国链接巡检")
    parser.add_argument("--limit", type=int, default=45, help="本轮最多翻译条数")
    parser.add_argument("--no-revalidate", action="store_true", help="跳过线上缓存刷新")
    parser.add_argument("--dry-run", action="store_true", help="试跑不写数据库")
    args = parser.parse_args()

    countries = [c.strip().upper() for c in args.countries.split(",") if c.strip()] or None
    db = SupabaseRest()

    run_id: str | None = None
    started_at = utc_now_iso()
    if not args.dry_run:
        try:
            inserted = db.insert(
                "policy_sync_runs",
                {
                    "started_at": started_at,
                    "status": "running",
                    "countries": countries or ["EU", "DE", "UK", "FR", "NL", "CH", "AT", "IE"],
                },
            )
            run_id = inserted[0]["id"] if inserted else None
        except Exception as exc:
            print(f"[WARN] 创建 sync_run 记录失败: {exc}")

    collect_result: dict[str, Any] = {
        "stats": {"checked": 0, "created": 0, "updated": 0, "unchanged": 0, "archived": 0, "errors": 0},
        "countries": countries or [],
    }
    translate_result: dict[str, Any] = {"translated": 0, "failed": 0, "slugs": []}

    try:
        if not args.translate_only:
            collect_result = run_collection(
                db,
                countries=countries,
                check_existing_de=not args.skip_de_check,
                dry_run=args.dry_run,
            )

        if not args.collect_only:
            translate_result = run_translation(
                db,
                limit=args.limit,
                countries=countries,
                dry_run=args.dry_run,
            )

        revalidated = False
        if not args.dry_run and not args.no_revalidate and (
            translate_result["translated"] > 0 or collect_result["stats"]["archived"] > 0
        ):
            revalidated = trigger_revalidate(translate_result["slugs"])

        c_stats = collect_result["stats"]
        total_errors = c_stats["errors"] + translate_result["failed"]
        final_status = "completed" if total_errors == 0 else "partial"

        report = {
            "started_at": started_at,
            "finished_at": utc_now_iso(),
            "status": final_status,
            "dry_run": args.dry_run,
            "countries": collect_result["countries"] or (countries or []),
            "collect": c_stats,
            "translate": {
                "translated": translate_result["translated"],
                "failed": translate_result["failed"],
            },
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
                    "translated_count": translate_result["translated"],
                    "error_count": total_errors,
                    "summary_json": report,
                },
            )

        log_path = write_daily_log(report)
        print("\n" + "=" * 56)
        print(
            f"欧洲政策每日同步完成 [{final_status}] | "
            f"巡检={c_stats['checked']} 新增={c_stats['created']} 修订={c_stats['updated']} "
            f"下架={c_stats['archived']} 翻译上线={translate_result['translated']} 异常={total_errors}"
        )
        print(f"日志已写入: {log_path}")
        print("=" * 56)
    except Exception as exc:
        if run_id and not args.dry_run:
            try:
                db.update(
                    "policy_sync_runs",
                    {"id": f"eq.{run_id}"},
                    {
                        "finished_at": utc_now_iso(),
                        "status": "failed",
                        "summary_json": {"error": str(exc)},
                    },
                )
            except Exception:
                pass
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
