# -*- coding: utf-8 -*-
"""跨平台 Supabase PostgREST 轻量客户端（仅依赖 httpx，不绑定任何系统路径）。"""
from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_SUPABASE_URL = "https://naxlnlokfbfzqnswxmag.supabase.co"


def load_env() -> None:
    """加载 .env / .env.local（不覆盖已设置的系统环境变量）。"""
    for name in (".env.local", ".env"):
        p = PROJECT_ROOT / name
        if p.exists():
            load_dotenv(p, override=False)


class SupabaseRest:
    def __init__(self) -> None:
        load_env()
        self.url = (
            os.environ.get("SUPABASE_URL")
            or os.environ.get("NEXT_PUBLIC_SUPABASE_URL")
            or DEFAULT_SUPABASE_URL
        ).rstrip("/")
        self.key = (
            os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
            or os.environ.get("SUPABASE_SECRET_KEY")
            or ""
        ).strip()
        if not self.key:
            raise RuntimeError(
                "Missing SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY in environment"
            )
        self.client = httpx.Client(
            base_url=f"{self.url}/rest/v1",
            headers={
                "apikey": self.key,
                "Authorization": f"Bearer {self.key}",
                "Content-Type": "application/json",
            },
            timeout=30.0,
        )

    def close(self) -> None:
        self.client.close()

    def select(
        self,
        table: str,
        select: str = "*",
        params: dict[str, Any] | None = None,
        limit: int | None = None,
    ) -> list[dict[str, Any]]:
        query = {"select": select}
        if params:
            query.update(params)
        if limit is not None:
            query["limit"] = str(limit)
        r = self.client.get(f"/{table}", params=query)
        r.raise_for_status()
        data = r.json()
        return data if isinstance(data, list) else []

    def insert(self, table: str, payload: dict[str, Any] | list[dict[str, Any]]) -> list[dict[str, Any]]:
        r = self.client.post(
            f"/{table}",
            json=payload,
            headers={"Prefer": "return=representation"},
        )
        r.raise_for_status()
        data = r.json()
        return data if isinstance(data, list) else [data]

    def upsert(
        self,
        table: str,
        payload: dict[str, Any] | list[dict[str, Any]],
        on_conflict: str,
    ) -> list[dict[str, Any]]:
        r = self.client.post(
            f"/{table}",
            params={"on_conflict": on_conflict},
            json=payload,
            headers={"Prefer": "resolution=merge-duplicates,return=representation"},
        )
        r.raise_for_status()
        data = r.json()
        return data if isinstance(data, list) else [data]

    def update(
        self,
        table: str,
        match_params: dict[str, str],
        payload: dict[str, Any],
    ) -> list[dict[str, Any]]:
        r = self.client.patch(
            f"/{table}",
            params=match_params,
            json=payload,
            headers={"Prefer": "return=representation"},
        )
        r.raise_for_status()
        data = r.json()
        return data if isinstance(data, list) else [data]
