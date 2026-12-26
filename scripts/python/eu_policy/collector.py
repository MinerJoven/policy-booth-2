# -*- coding: utf-8 -*-
"""
欧洲政策展台 v3.0 — 统一多国官方数据采集、增量检测与自动下架引擎

职责：
1. 读取 config_sources.json，支持官方 JSON API（如英国 GOV.UK Content API）与官方 HTML 站点。
2. 基于 ETag / Last-Modified / 正文 SHA-256 指纹判定是否有实质变更：
   - 新增 URL：以 status='pending', translated=False 写入 raw_text（绝不提前露出未翻译内容）。
   - 正文变更：更新 raw_text & content_hash，置 translated=False，保留旧中文直至新译文通过门禁。
   - 无变化：仅刷新 last_checked_at，零 AI Token 消耗。
3. 存量探活与防误杀自动下架：
   - 跳过 Wayback 历史快照；对其余已上线官方 URL 做 HEAD/GET 探活。
   - 连续 MISS_ARCHIVE_THRESHOLD（默认 3）次返回 404/410 → 自动置 status='archived', is_active=False 并记入 policy_revisions。
   - 单次超时或 5xx 只计告警，不误杀下架。
"""
from __future__ import annotations

import hashlib
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx
from bs4 import BeautifulSoup

from supabase_rest import SupabaseRest

HERE = Path(__file__).resolve().parent
CONFIG_PATH = HERE / "config_sources.json"
MISS_ARCHIVE_THRESHOLD = 3
MAX_RAW_CHARS = 18000

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-GB,en;q=0.9,de;q=0.8,fr;q=0.7",
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def clean_whitespace(text: str) -> str:
    text = re.sub(r"\r\n?", "\n", text or "")
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in text.split("\n")]
    kept = [ln for ln in lines if ln]
    return "\n".join(kept)


def sha256_text(text: str) -> str:
    normalized = re.sub(r"\s+", " ", (text or "").strip().lower())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def make_slug(country_code: str, service_key: str, url: str) -> str:
    h = hashlib.md5(url.encode("utf-8")).hexdigest()[:6]
    base = re.sub(r"[^a-z0-9]+", "-", service_key.lower()).strip("-")
    prefix = country_code.lower()
    if not base.startswith(prefix + "-"):
        base = f"{prefix}-{base}"
    if len(base) > 56:
        base = base[:56].rstrip("-")
    return f"{base}-{h}"


def html_to_clean_text(html: str) -> tuple[str, str]:
    """从官方 HTML 中提取 (title, clean_main_text)，剔除导航/页脚/Cookie 噪音。"""
    soup = BeautifulSoup(html, "lxml")

    title = ""
    h1 = soup.find("h1")
    if h1:
        title = clean_whitespace(h1.get_text(" ", strip=True))
    if not title and soup.title:
        title = clean_whitespace(soup.title.get_text(" ", strip=True))

    for tag in soup(["script", "style", "noscript", "svg", "iframe", "header", "footer", "nav", "aside"]):
        tag.decompose()
    for noisy in soup.select(
        "[class*='cookie'], [id*='cookie'], [class*='breadcrumb'], [class*='share'], [class*='feedback']"
    ):
        noisy.decompose()

    main = soup.find("main") or soup.find("article") or soup.body or soup
    chunks: list[str] = []
    for el in main.find_all(["h1", "h2", "h3", "h4", "p", "li", "td", "th"]):
        txt = re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip()
        if len(txt) < 3:
            continue
        if el.name in ("h1", "h2", "h3", "h4"):
            chunks.append(f"\n## {txt}")
        elif el.name == "li":
            chunks.append(f"- {txt}")
        else:
            chunks.append(txt)

    # 去重相邻重复行
    deduped: list[str] = []
    for c in chunks:
        if not deduped or deduped[-1] != c:
            deduped.append(c)
    text = clean_whitespace("\n".join(deduped))
    return title[:240], text[:MAX_RAW_CHARS]


def fetch_govuk_api(
    http: httpx.Client,
    api_path: str,
    etag: str | None = None,
    last_modified: str | None = None,
    depth: int = 0,
) -> dict[str, Any]:
    """调用英国政府官方 Content API，返回结构化正文与官方更新时间。"""
    url = f"https://www.gov.uk/api/content{api_path}"
    req_headers: dict[str, str] = {}
    if etag:
        req_headers["If-None-Match"] = etag
    if last_modified:
        req_headers["If-Modified-Since"] = last_modified

    r = http.get(url, headers=req_headers)
    if r.status_code == 304:
        return {"status": 304, "changed": False}
    if r.status_code in (404, 410):
        return {"status": r.status_code, "gone": True}
    r.raise_for_status()

    data = r.json()
    # 自动跟随 GOV.UK schema redirect
    if data.get("schema_name") == "redirect" and depth < 2:
        redirects = data.get("redirects") or []
        dest = redirects[0].get("destination") if redirects else None
        if dest and isinstance(dest, str) and dest.startswith("/"):
            return fetch_govuk_api(http, dest, etag=None, last_modified=None, depth=depth + 1)

    title = clean_whitespace(str(data.get("title") or ""))
    desc = clean_whitespace(str(data.get("description") or ""))
    details = data.get("details") or {}

    html_parts: list[str] = []
    if desc:
        html_parts.append(f"<p>{desc}</p>")
    if isinstance(details.get("body"), str):
        html_parts.append(details["body"])
    if isinstance(details.get("parts"), list):
        for part in details["parts"]:
            if not isinstance(part, dict):
                continue
            pt = part.get("title") or ""
            pb = part.get("body") or ""
            if pt:
                html_parts.append(f"<h2>{pt}</h2>")
            if pb:
                html_parts.append(pb)

    _, body_text = html_to_clean_text("\n".join(html_parts))
    return {
        "status": 200,
        "changed": True,
        "title": title,
        "raw_text": body_text,
        "etag": r.headers.get("etag"),
        "last_modified": r.headers.get("last-modified"),
        "official_updated_at": data.get("public_updated_at") or data.get("updated_at"),
    }


def fetch_official_html(
    http: httpx.Client,
    url: str,
    etag: str | None = None,
    last_modified: str | None = None,
) -> dict[str, Any]:
    req_headers: dict[str, str] = {}
    if etag:
        req_headers["If-None-Match"] = etag
    if last_modified:
        req_headers["If-Modified-Since"] = last_modified

    r = http.get(url, headers=req_headers)
    if r.status_code == 304:
        return {"status": 304, "changed": False}
    if r.status_code in (404, 410):
        return {"status": r.status_code, "gone": True}
    r.raise_for_status()

    title, raw_text = html_to_clean_text(r.text)
    return {
        "status": 200,
        "changed": True,
        "title": title,
        "raw_text": raw_text,
        "etag": r.headers.get("etag"),
        "last_modified": r.headers.get("last-modified"),
        "official_updated_at": None,
    }


def load_registry(countries_filter: set[str] | None = None) -> list[dict[str, Any]]:
    data = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    sources = data.get("sources") or []
    result: list[dict[str, Any]] = []
    for src in sources:
        if src.get("enabled", True) is False:
            continue
        cc = str(src["country_code"]).upper()
        if countries_filter and cc not in countries_filter:
            continue
        result.append(src)
    return result


def handle_gone_policy(
    db: SupabaseRest,
    existing: dict[str, Any],
    stats: dict[str, int],
    dry_run: bool,
) -> None:
    """连续 404/410 计数，达到阈值自动归档下架。"""
    miss = int(existing.get("miss_count") or 0) + 1
    now_iso = utc_now_iso()
    if miss >= MISS_ARCHIVE_THRESHOLD and existing.get("status") != "archived":
        print(f"  [ARCHIVE] {existing['service_key']} 连续 {miss} 次 404/410，自动下架")
        stats["archived"] += 1
        if not dry_run:
            db.update(
                "policy_pages",
                {"id": f"eq.{existing['id']}"},
                {
                    "miss_count": miss,
                    "status": "archived",
                    "is_active": False,
                    "last_checked_at": now_iso,
                },
            )
            db.insert(
                "policy_revisions",
                {
                    "policy_id": existing["id"],
                    "country_code": existing.get("country_code") or "DE",
                    "policy_slug": existing.get("slug") or "",
                    "policy_title_zh": existing.get("title_zh") or existing.get("title_orig") or "",
                    "change_type": "archived",
                    "change_summary_zh": f"官方页面连续 {miss} 次检测返回失效（404/410），系统已自动下架归档。",
                    "prev_hash": existing.get("content_hash"),
                    "new_hash": None,
                },
            )
    else:
        print(f"  [MISS {miss}/{MISS_ARCHIVE_THRESHOLD}] {existing['service_key']} 返回 404/410，暂不下架")
        if not dry_run:
            db.update(
                "policy_pages",
                {"id": f"eq.{existing['id']}"},
                {"miss_count": miss, "last_checked_at": now_iso},
            )


def run_collection(
    db: SupabaseRest,
    countries: list[str] | None = None,
    check_existing_de: bool = True,
    dry_run: bool = False,
) -> dict[str, Any]:
    countries_filter = {c.strip().upper() for c in countries if c.strip()} if countries else None
    sources = load_registry(countries_filter)

    # 一次性拉取现有索引，避免 N+1 查询
    existing_rows = db.select(
        "policy_pages",
        select="id,service_key,slug,country_code,title_zh,title_orig,source_url,content_hash,etag,last_modified,status,is_active,miss_count,translated",
        limit=5000,
    )
    by_key = {row["service_key"]: row for row in existing_rows}

    stats: dict[str, int] = {
        "checked": 0,
        "created": 0,
        "updated": 0,
        "unchanged": 0,
        "archived": 0,
        "errors": 0,
    }
    touched_countries: set[str] = set()
    registry_keys: set[str] = set()

    def process_single_entry(
        src: dict[str, Any],
        entry: dict[str, Any],
    ) -> tuple[str, dict[str, Any] | None]:
        """线程安全抓取单条，返回 (action, payload)，写库回到主线程统一串行执行。"""
        sk = entry["service_key"]
        url = entry["url"]
        cc = str(src["country_code"]).upper()
        adapter = src.get("adapter", "official_html")
        existing = by_key.get(sk)

        try:
            with httpx.Client(headers=HEADERS, follow_redirects=True, timeout=20.0) as c_http:
                if adapter == "govuk_api":
                    res = fetch_govuk_api(
                        c_http,
                        entry["api_path"],
                        etag=existing.get("etag") if existing else None,
                        last_modified=existing.get("last_modified") if existing else None,
                    )
                else:
                    res = fetch_official_html(
                        c_http,
                        url,
                        etag=existing.get("etag") if existing else None,
                        last_modified=existing.get("last_modified") if existing else None,
                    )
            return ("ok", {"src": src, "entry": entry, "existing": existing, "res": res, "cc": cc})
        except Exception as exc:
            return ("err", {"sk": sk, "error": str(exc)})

    with ThreadPoolExecutor(max_workers=6) as pool:
        for src in sources:
            cc = str(src["country_code"]).upper()
            touched_countries.add(cc)
            entries_list = src["entries"]
            print(f"\n== 采集 {cc} · {src['source_name']} ({len(entries_list)} 项) ==")
            for e in entries_list:
                registry_keys.add(e["service_key"])

            futures = [pool.submit(process_single_entry, src, entry) for entry in entries_list]
            for fut in as_completed(futures):
                status_tag, data = fut.result()
                stats["checked"] += 1
                if status_tag == "err" or not data:
                    stats["errors"] += 1
                    print(f"  [ERR] {data['sk'] if data else '?'}: {data['error'] if data else 'unknown'}")
                    continue

                entry = data["entry"]
                existing = data["existing"]
                res = data["res"]
                sk = entry["service_key"]
                url = entry["url"]

                try:
                    if res.get("gone"):
                        if existing:
                            handle_gone_policy(db, existing, stats, dry_run)
                        else:
                            print(f"  [SKIP 404] 新条目 {sk} 不可达")
                            stats["errors"] += 1
                        continue

                    now_iso = utc_now_iso()

                    if not res.get("changed"):
                        stats["unchanged"] += 1
                        if existing and not dry_run:
                            db.update(
                                "policy_pages",
                                {"id": f"eq.{existing['id']}"},
                                {"last_checked_at": now_iso, "miss_count": 0},
                            )
                        print(f"  [304] {sk} 未变更")
                        continue

                    raw_text = res.get("raw_text") or ""
                    title_orig = res.get("title") or sk
                    if len(raw_text) < 120:
                        print(f"  [WARN] {sk} 正文过短({len(raw_text)} chars)，跳过写入")
                        stats["errors"] += 1
                        continue

                    new_hash = sha256_text(raw_text)

                    if existing and existing.get("content_hash") == new_hash and existing.get("translated"):
                        stats["unchanged"] += 1
                        if not dry_run:
                            patch: dict[str, Any] = {
                                "last_checked_at": now_iso,
                                "miss_count": 0,
                                "etag": res.get("etag"),
                                "last_modified": res.get("last_modified"),
                            }
                            if existing.get("status") == "archived":
                                patch["status"] = "published"
                                patch["is_active"] = True
                            db.update("policy_pages", {"id": f"eq.{existing['id']}"}, patch)
                        print(f"  [SAME] {sk}")
                        continue

                    if existing:
                        stats["updated"] += 1
                        print(f"  [CHANGED] {sk} 正文更新({len(raw_text)} chars)，排队重译")
                        if not dry_run:
                            db.update(
                                "policy_pages",
                                {"id": f"eq.{existing['id']}"},
                                {
                                    "source_url": url,
                                    "title_orig": title_orig,
                                    "title_de": title_orig,
                                    "raw_text": raw_text,
                                    "content_hash": new_hash,
                                    "etag": res.get("etag"),
                                    "last_modified": res.get("last_modified"),
                                    "official_updated_at": res.get("official_updated_at"),
                                    "translated": False,
                                    "miss_count": 0,
                                    "last_fetched_at": now_iso,
                                    "last_checked_at": now_iso,
                                },
                            )
                        continue

                    stats["created"] += 1
                    print(f"  [NEW] {sk} ({len(raw_text)} chars) -> 待翻译")
                    if not dry_run:
                        new_row = {
                            "service_key": sk,
                            "slug": make_slug(cc, sk, url),
                            "country_code": cc,
                            "source_lang": src.get("source_lang", "en"),
                            "title_orig": title_orig,
                            "title_de": title_orig,
                            "title_zh": "",
                            "summary_zh": "",
                            "raw_text": raw_text,
                            "requirements_zh": [],
                            "fees_zh": "",
                            "duration_zh": "",
                            "steps_zh": [],
                            "glossary_zh": [],
                            "region_level": entry.get("region_level") or src["region_level"],
                            "region_name": entry.get("region_name") or src["region_name"],
                            "category": entry.get("category") or "其他",
                            "tags": entry.get("tags") or [],
                            "target_groups": [],
                            "publisher": entry.get("publisher") or src["publisher"],
                            "source_url": url,
                            "source_name": entry.get("source_name") or src["source_name"],
                            "translated": False,
                            "status": "pending",
                            "is_active": False,
                            "miss_count": 0,
                            "content_hash": new_hash,
                            "etag": res.get("etag"),
                            "last_modified": res.get("last_modified"),
                            "official_updated_at": res.get("official_updated_at"),
                            "last_fetched_at": now_iso,
                            "last_checked_at": now_iso,
                        }
                        db.upsert("policy_pages", new_row, on_conflict="service_key")
                except Exception as exc:
                    stats["errors"] += 1
                    print(f"  [ERR] {sk}: {exc}")

    with httpx.Client(headers=HEADERS, follow_redirects=True, timeout=20.0) as http:
        # 存量德国等老记录的轻量存活巡检（HEAD 请求检测 404/410 下架，不动 Wayback）
        if check_existing_de and (not countries_filter or "DE" in countries_filter):
            de_rows = [
                r
                for r in existing_rows
                if r.get("service_key") not in registry_keys
                and r.get("is_active") is True
                and r.get("source_url")
                and "web.archive.org" not in str(r.get("source_url"))
                and "make-it-in-germany.com" not in str(r.get("source_url"))
            ]
            if de_rows:
                touched_countries.add("DE")
                print(f"\n== 存量德国官方链接存活巡检 ({len(de_rows)} 条) ==")
                for row in de_rows:
                    stats["checked"] += 1
                    try:
                        r = http.head(row["source_url"], timeout=10.0)
                        if r.status_code in (405, 403):
                            r = http.get(row["source_url"], timeout=12.0)
                        if r.status_code in (404, 410):
                            handle_gone_policy(db, row, stats, dry_run)
                        elif r.status_code < 400:
                            stats["unchanged"] += 1
                            if not dry_run and int(row.get("miss_count") or 0) > 0:
                                db.update(
                                    "policy_pages",
                                    {"id": f"eq.{row['id']}"},
                                    {"miss_count": 0, "last_checked_at": utc_now_iso()},
                                )
                    except Exception:
                        # 网络抖动不下架
                        pass
                    time.sleep(0.15)

    return {"stats": stats, "countries": sorted(touched_countries)}
